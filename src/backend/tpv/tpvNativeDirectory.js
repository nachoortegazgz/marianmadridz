import { auth } from "@wix/essentials";
import { contactsV5 } from "@wix/crm";
import { extendedBookings } from "@wix/bookings";

const queryExtendedBookingsElevated = auth.elevate(extendedBookings.queryExtendedBookings);
const searchContactsElevated = auth.elevate(contactsV5.searchContacts);
const getContactElevated = auth.elevate(contactsV5.getContact);

const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function _cleanText(value, maxLength = 100) {
    return String(value ?? "").trim().slice(0, maxLength);
}

function _maskedEmailHint(value) {
    const email = _cleanText(value, 254);
    const separator = email.lastIndexOf("@");
    if (separator < 1 || separator === email.length - 1) return null;
    const localPart = email.slice(0, separator);
    const domain = email.slice(separator + 1);
    return localPart.slice(0, 1) + "•••@" + domain;
}

function _contactDisplayName(contact) {
    const name = [contact?.name?.first, contact?.name?.last]
        .map((part) => _cleanText(part, 80))
        .filter(Boolean)
        .join(" ");
    return name ||
        _cleanText(contact?.company?.name, 120) ||
        "Cliente sin nombre";
}

/**
 * Search the native Wix Contacts directory.
 * identityId is retained only as a transport-compatibility key for #htmlTPV;
 * its value is the native Wix Contact _id, never a synthetic identity.
 */
export async function searchTpvContacts(search) {
    const expression = _cleanText(search, 100);
    if (expression.length < 2) throw new Error("TPV_CUSTOMER_SEARCH_TOO_SHORT");

    const response = await searchContactsElevated(
        {
            search: {
                expression,
                mode: "OR",
                fuzzy: true,
            },
            sort: [{ fieldName: "_createdDate", order: "ASC" }],
            cursorPaging: { limit: 20 },
        },
        { nameFormat: "BY_FIRST_NAME" }
    );

    return {
        items: (response?.contacts || [])
            .filter((contact) => typeof contact?._id === "string" && GUID_RE.test(contact._id))
            .map((contact) => ({
                identityId: contact._id,
                displayName: _contactDisplayName(contact),
                emailHint: _maskedEmailHint(contact?.email?.email),
            })),
        pagingMetadata: response?.pagingMetadata || null,
    };
}

/**
 * Re-resolve the selected Contact on the server before persisting a sale.
 * Client-provided labels, email addresses and phone numbers are never trusted.
 */
export async function resolveTpvContact(contactId) {
    const id = _cleanText(contactId, 64);
    if (!id) return null;
    if (!GUID_RE.test(id)) throw new Error("TPV_CUSTOMER_NOT_ALLOWED");

    let contact;
    try {
        contact = await getContactElevated(id);
    } catch (error) {
        const status = Number(error?.status || error?.httpStatus || error?.details?.httpStatus);
        const code = String(error?.code || error?.errorCode || "").toUpperCase();
        if (status === 404 || code === "CONTACT_NOT_FOUND" || code === "NOT_FOUND") return null;
        throw new Error("TPV_CUSTOMER_LOOKUP_FAILED");
    }

    if (!contact?._id || !GUID_RE.test(String(contact._id))) return null;
    return {
        contactId: contact._id,
        displayName: _contactDisplayName(contact),
    };
}

/**
 * Return only professionals that have both:
 * 1) a unique STAFF mapping in MapaStaff; and
 * 2) a current native Wix Bookings service-provider record.
 *
 * MapaStaff.resourceId is the TPV professional key; staffMemberId is the
 * distinct Wix Bookings Staff Member ID. Names are display-only.
 */
export async function listCustomerBookings(contactId, options = {}) {
    const id = _cleanText(contactId, 64);
    if (!GUID_RE.test(id)) throw new Error("TPV_CUSTOMER_NOT_ALLOWED");

    const limit = Number(options.limit ?? 50);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new Error("TPV_INVALID_BOOKINGS_PAGING");
    }
    const cursor = _cleanText(options.cursor, 16000);
    if (String(options.cursor || "").length > 16000) {
        throw new Error("TPV_INVALID_BOOKINGS_CURSOR");
    }

    const result = await queryExtendedBookingsElevated(
        {
            filter: {
                "booking.contactDetails.contactId": id,
                "booking.status": {
                    $in: ["CONFIRMED", "PENDING", "CREATED"],
                },
            },
            sort: [{
                fieldName: "booking.startDate",
                order: "DESC",
            }],
            cursorPaging: {
                limit,
                ...(cursor ? { cursor } : {}),
            },
        },
        {
            withBookingAllowedActions: true,
        }
    );

    const items = (result?.extendedBookings || []).map((entry) => {
        const booking = entry?.booking || {};
        const bookingId = _cleanText(booking._id || booking.id, 64);
        const bookedEntity = booking.bookedEntity || {};
        const slot = bookedEntity.slot || bookedEntity.schedule || {};
        const resource = slot.resource || {};
        const location = slot.location || {};
        const startDate = booking.startDate || slot.startDate || null;
        const endDate = booking.endDate || slot.endDate || null;
        const paymentStatus = String(booking.paymentStatus || "");
        if (!GUID_RE.test(bookingId) ||
            !["CREATED", "CONFIRMED", "PENDING"].includes(String(booking.status || "")) ||
            !startDate || !endDate ||
            !["UNDEFINED", "NOT_PAID", "PAID", "PARTIALLY_PAID", "REFUNDED", "EXEMPT", "FAILED"].includes(paymentStatus)) {
            throw new Error("TPV_BOOKING_RECORD_INVALID");
        }
        return {
            bookingId,
            serviceId: slot.serviceId || null,
            scheduleId: slot.scheduleId || null,
            serviceName: bookedEntity.title || null,
            startDate,
            endDate,
            status: booking.status,
            paymentStatus,
            selectedPaymentOption: booking.selectedPaymentOption || null,
            totalParticipants: Number(booking.totalParticipants || 1),
            staffName: resource.name || null,
            locationName: location.name || location.formattedAddress || null,
            revision: booking.revision || null,
            doubleBooked: booking.doubleBooked === true,
            allowedActions: entry.allowedActions || null,
        };
    });

    return {
        items,
        pagingMetadata: result?.pagingMetadata || null,
    };
}

