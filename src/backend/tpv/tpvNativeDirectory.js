import { auth } from "@wix/essentials";
import { contactsV5 } from "@wix/crm";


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

