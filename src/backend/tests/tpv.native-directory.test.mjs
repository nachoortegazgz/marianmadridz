import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { mocks } from "./loader.mjs";
import {
    searchTpvContacts,
    resolveTpvContact,
} from "../tpv/tpvNativeDirectory.js";

const CONTACT_ID = "085ccffa-6686-427f-a310-9b5e3058ebbc";

beforeEach(() => {
    mocks.wixData._reset();
    mocks.sdk["crm::contactsV5"] = {
        searchContacts: async () => ({
            contacts: [{
                _id: CONTACT_ID,
                name: { first: "Ana", last: "García" },
                email: { email: "ana@example.es" },
            phone: { phone: "+34 600 000 000" },
                phone: { phone: "+34600000000" },
            }],
            pagingMetadata: { cursors: {}, hasNext: false },
        }),
        getContact: async (contactId) => contactId === CONTACT_ID
            ? {
                _id: CONTACT_ID,
                name: { first: "Ana", last: "García" },
                email: { email: "ana@example.es" },
            }
            : null,
    };
});

test("TPV-NATIVE-DIRECTORY-01 searches native Wix Contacts and retains the widget transport key", async () => {
    const result = await searchTpvContacts("Ana");
    assert.deepEqual(result.items, [{
        identityId: CONTACT_ID,
        displayName: "Ana García",
        emailHint: "a•••@example.es",
        phoneHint: "••••0000",
    }]);
    assert.doesNotMatch(JSON.stringify(result.items), /ana@example\.es|\+34600000000|\+34 600 000 000/);
});

test("TPV-NATIVE-DIRECTORY-02 re-resolves a selected native Contact before a sale", async () => {
    const contact = await resolveTpvContact(CONTACT_ID);
    assert.deepEqual(contact, {
        contactId: CONTACT_ID,
        displayName: "Ana García",
    });
    assert.equal(await resolveTpvContact("99999999-9999-4999-8999-999999999999"), null);
});
