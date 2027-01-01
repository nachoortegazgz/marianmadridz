import test from 'node:test';
import assert from 'node:assert/strict';

const { mocks } = await import('./loader.mjs');
const staff = await import('../staff.js');

const RESOURCE_ID = '11111111-1111-4111-8111-111111111111';
const STAFF_MEMBER_ID = '22222222-2222-4222-8222-222222222222';
const CONTACT_ID = '33333333-3333-4333-8333-333333333333';
const WORKING_HOURS_SCHEDULE_ID = '44444444-4444-4444-8444-444444444444';
const EVENTS_SCHEDULE_ID = '55555555-5555-4555-8555-555555555555';

test('STAFF-SDK-01 separates working-hours schedule IDs from the staff events schedule ID', async () => {
  staff.invalidateStaffCache();
  const calls = [];
  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async (query, options) => {
      calls.push({ query, options });
      return {
        staffMembers: [{
          _id: STAFF_MEMBER_ID,
          resourceId: RESOURCE_ID,
          name: 'Ana',
          serviceProvider: true,
          resource: {
            _id: RESOURCE_ID,
            workingHoursSchedules: [{ _id: WORKING_HOURS_SCHEDULE_ID }],
            eventsSchedule: { _id: EVENTS_SCHEDULE_ID },
          },
          associatedWixIdentity: {
            identificationData: { contactId: CONTACT_ID, memberId: '66666666-6666-4666-8666-666666666666', wixUserId: '88888888-8888-4888-8888-888888888888' },
            connection: { status: 'CONNECTED' },
          },
        }],
        pagingMetadata: { hasNext: false, cursors: {} },
      };
    },
  };

  const byResource = await staff.findStaffByResourceId(RESOURCE_ID);
  assert.deepEqual(byResource, {
    staffMemberId: STAFF_MEMBER_ID,
    resourceId: RESOURCE_ID,
    identityStatus: 'CONNECTED',
    contactId: CONTACT_ID,
    memberId: '66666666-6666-4666-8666-666666666666',
    wixUserId: '88888888-8888-4888-8888-888888888888',
    displayName: 'Ana',
    roleWebsite: '',
    workingHoursScheduleIds: [WORKING_HOURS_SCHEDULE_ID],
    workingHoursScheduleId: WORKING_HOURS_SCHEDULE_ID,
    eventsScheduleId: EVENTS_SCHEDULE_ID,
    scheduleId: EVENTS_SCHEDULE_ID,
  });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].query.filter, { resourceId: { $eq: RESOURCE_ID } });
  assert.deepEqual(calls[0].options.fields, ['RESOURCE_DETAILS', 'ASSOCIATED_IDENTITY_STATUS']);

  const byContact = await staff.findStaffByContactId(CONTACT_ID);
  assert.equal(byContact.resourceId, RESOURCE_ID);
  assert.equal(byContact.staffMemberId, STAFF_MEMBER_ID);
  const byWixUser = await staff.findStaffByWixUserId('88888888-8888-4888-8888-888888888888');
  assert.equal(byWixUser.resourceId, RESOURCE_ID);
  assert.equal(byWixUser.staffMemberId, STAFF_MEMBER_ID);
  assert.deepEqual(calls[1].query.filter, {
    "associatedWixIdentity.identificationData.wixUserId": { $eq: '88888888-8888-4888-8888-888888888888' },
    serviceProvider: { $exists: true },
  });
  assert.deepEqual(calls[1].options.fields, ['RESOURCE_DETAILS', 'ASSOCIATED_IDENTITY_STATUS']);
  assert.equal(await staff.getStaffEventsScheduleId(RESOURCE_ID), EVENTS_SCHEDULE_ID);
});

test('STAFF-SDK-03 missing events schedule fails closed instead of using working-hours schedule', async () => {
  staff.invalidateStaffCache();
  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async () => ({
      staffMembers: [{
        _id: STAFF_MEMBER_ID,
        resourceId: RESOURCE_ID,
        name: 'Ana',
        resource: {
          workingHoursSchedules: [{ _id: WORKING_HOURS_SCHEDULE_ID }],
        },
      }],
      pagingMetadata: { hasNext: false, cursors: {} },
    }),
  };

  const result = await staff.findStaffByResourceId(RESOURCE_ID);
  assert.equal(result.workingHoursScheduleId, WORKING_HOURS_SCHEDULE_ID);
  assert.equal(result.eventsScheduleId, '');
  assert.equal(result.scheduleId, '');
  assert.equal(await staff.getStaffEventsScheduleId(RESOURCE_ID), null);
});

test('STAFF-SDK-02 disconnected and pending identities preserve all identificationData IDs', async () => {
  for (const status of ['DISCONNECTED', 'PENDING']) {
    staff.invalidateStaffCache();
    mocks.sdk['bookings::staffMembers'] = {
      queryStaffMembers: async () => ({
        staffMembers: [{
          _id: STAFF_MEMBER_ID,
          resourceId: RESOURCE_ID,
          name: 'Ana',
          serviceProvider: true,
          associatedWixIdentity: {
            identificationData: {
              contactId: CONTACT_ID,
              memberId: '66666666-6666-4666-8666-666666666666',
              wixUserId: '88888888-8888-4888-8888-888888888888',
            },
            connection: { status },
          },
        }],
        pagingMetadata: { hasNext: false, cursors: { next: '' } },
      }),
    };

    const byResource = await staff.findStaffByResourceId(RESOURCE_ID);
    assert.equal(byResource.identityStatus, status);
    assert.equal(byResource.contactId, CONTACT_ID);
    assert.equal(byResource.memberId, '66666666-6666-4666-8666-666666666666');
    assert.equal(byResource.wixUserId, '88888888-8888-4888-8888-888888888888');

    staff.invalidateStaffCache();
    const byContact = await staff.findStaffByContactId(CONTACT_ID);
    assert.equal(byContact.contactId, CONTACT_ID);
    assert.equal(byContact.memberId, '66666666-6666-4666-8666-666666666666');

    const byWixUser = await staff.findStaffByWixUserId('88888888-8888-4888-8888-888888888888');
    assert.equal(byWixUser.wixUserId, '88888888-8888-4888-8888-888888888888');
    assert.equal(byWixUser.identityStatus, status);
  }
});


test('SECWEB-MEMBER-01 manager identity matches canonical Wix contactId and fails closed on mismatch', async () => {
  const { STAFF } = await import('../internalConfig.js');
  const memberId = '55555555-5555-4555-8555-555555555555';
  const contactId = '66666666-6666-4666-8666-666666666666';
  const resourceId = STAFF.IDS[0];
  staff.invalidateStaffCache();
  mocks.members._current = { _id: memberId, contactId };
  mocks.auth._tokenInfo = { active: true, subjectType: 'MEMBER', subjectId: memberId, siteId: '188bed94-177c-4bc9-a9f0-35080d874f3e' };

  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async (query = {}) => {
      const requested = query?.filter?.resourceId?.$eq || '';
      const rows = [{
        _id: '77777777-7777-4777-8777-777777777777',
        resourceId,
        name: 'Marian',
        serviceProvider: true,
        resource: { workingHoursSchedules: [], eventsSchedule: {} },
        associatedWixIdentity: {
          identificationData: { contactId, memberId },
          connection: { status: 'CONNECTED' },
        },
      }];
      return {
        staffMembers: requested && requested !== resourceId ? [] : rows,
        pagingMetadata: { hasNext: false, cursors: {} },
      };
    },
  };

  const securityWeb = await import('../security.web.js');
  try {
    const result = await securityWeb.checkStaffCollaboratorAccess({ traceId: 'member-sdk-manager-match' });
    assert.equal(result.status, 'SUCCESS');
    assert.equal(result.data.isMarianManager, true);
    assert.equal(result.data.isAdmin, true);
    assert.equal(result.data.isCajero, true);

    staff.invalidateStaffCache();
    mocks.members._current = { _id: '99999999-9999-4999-8999-999999999999', contactId };
    const denied = await securityWeb.checkStaffCollaboratorAccess({ traceId: 'member-sdk-manager-mismatch' });
    assert.equal(denied.status, 'SUCCESS');
    assert.equal(denied.data.isMarianManager, false);
    assert.equal(denied.data.authorized, false);
  } finally {
    mocks.members._current = null;
    mocks.auth._tokenInfo = { active: false, subjectType: 'UNKNOWN', subjectId: '' };
    staff.invalidateStaffCache();
  }
});

test('SECURITY-STAFF-GUARD-01 returns traceable UNAUTHORIZED and FORBIDDEN outcomes', async () => {
  const security = await import('../security.js');
  const staff = await import('../staff.js');
  const memberId = '66666666-6666-4666-8666-666666666666';
  const contactId = '77777777-7777-4777-8777-777777777777';

  try {
    mocks.members._current = null;
    mocks.auth._tokenInfo = { active: false, subjectType: 'VISITOR', subjectId: '' };
    await assert.rejects(
      security.requireStaffCollaboratorAccess('guard-unauthenticated'),
      (error) => error.code === 'UNAUTHORIZED' && error.traceId === 'guard-unauthenticated'
    );

    mocks.members._current = { _id: memberId, contactId };
    mocks.auth._tokenInfo = { active: true, subjectType: 'MEMBER', subjectId: memberId, siteId: '188bed94-177c-4bc9-a9f0-35080d874f3e' };
    staff.invalidateStaffCache();
    mocks.sdk['bookings::staffMembers'] = {
      queryStaffMembers: async () => ({
        staffMembers: [],
        pagingMetadata: { hasNext: false, cursors: {} },
      }),
    };
    await assert.rejects(
      security.requireStaffCollaboratorAccess('guard-non-staff'),
      (error) => error.code === 'FORBIDDEN' && error.traceId === 'guard-non-staff'
    );
  } finally {
    mocks.members._current = null;
    mocks.auth._tokenInfo = { active: false, subjectType: 'UNKNOWN', subjectId: '' };
    delete mocks.sdk['bookings::staffMembers'];
    staff.invalidateStaffCache();
  }
});

test('SECURITY-TPV-STAFF-01 MEMBER TPV guard uses exact Wix member role without Bookings Staff mapping', async () => {
  const security = await import('../security.js');
  const memberId = '21212121-2121-4121-8121-212121212121';
  const contactId = '22222222-2222-4222-8222-222222222222';
  mocks.members._current = { _id: memberId, contactId };
  mocks.memberRoles._roles = [{ _id: 'a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc', title: 'STAFF MIEMBROS ROL' }];
  mocks.memberRoles._error = null;
  mocks.auth._tokenInfo = { active: true, subjectType: 'MEMBER', subjectId: memberId, siteId: '188bed94-177c-4bc9-a9f0-35080d874f3e' };
  try {
    const access = await security.getTpvStaffCollaboratorAccessContext('tpv-member-access');
    assert.equal(access.identityType, 'MEMBER');
    assert.equal(access.memberId, memberId);
    assert.equal(access.memberRole, 'STAFF MIEMBROS ROL');
    assert.equal(access.authorized, true);
    await security.requireTpvStaffCollaboratorAccess('tpv-member-staff');
    await assert.rejects(
      security.requireTpvMarianManager('tpv-member-manager'),
      (error) => error.message.startsWith('ACCESS_DENIED:') && error.traceId === 'tpv-member-manager'
    );

    mocks.auth._tokenInfo = { active: true, subjectType: 'MEMBER', subjectId: '24242424-2424-4424-8424-242424242424', siteId: '188bed94-177c-4bc9-a9f0-35080d874f3e' };
    await assert.rejects(
      security.requireTpvStaffCollaboratorAccess('tpv-member-token-mismatch'),
      (error) => error.code === 'FORBIDDEN' && error.traceId === 'tpv-member-token-mismatch'
    );

    mocks.auth._tokenInfo = { active: true, subjectType: 'VISITOR', subjectId: '25252525-2525-4525-8525-252525252525', siteId: '188bed94-177c-4bc9-a9f0-35080d874f3e' };
    await assert.rejects(
      security.requireTpvStaffCollaboratorAccess('tpv-visitor-denied'),
      (error) => error.code === 'TPV_AUTHENTICATION_REQUIRED' && error.traceId === 'tpv-visitor-denied'
    );
  } finally {
    mocks.members._current = null;
    mocks.memberRoles._roles = [];
    mocks.memberRoles._error = null;
    mocks.auth._tokenInfo = { active: false, subjectType: 'UNKNOWN', subjectId: '' };
    staff.invalidateStaffCache();
  }
});
test('SECURITY-TPV-COLLABORATOR-02 USER manager access is bound to explicit Bookings ADMIN mapping', async () => {
  const security = await import('../security.js');
  const userId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const resourceId = 'e556070a-6d6a-402e-8422-11133033ea76';
  staff.invalidateStaffCache();
  mocks.members._current = null;
  mocks.memberRoles._roles = [
    { _id: 'a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc', title: 'STAFF MIEMBROS ROL' },
    { _id: '3a929562-bc31-46ac-8799-6daec4be5db2', title: 'PROPIETARIO MIEMBROS ROL' },
    { name: 'Admin' },
  ];
  mocks.memberRoles._error = new Error('USER roles are not bound to this token subject');
  mocks.auth._tokenInfo = { active: true, subjectType: 'USER', subjectId: userId, siteId: '188bed94-177c-4bc9-a9f0-35080d874f3e' };
  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async () => ({
      staffMembers: [{
        _id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        resourceId,
        name: 'Configured manager',
        serviceProvider: true,
        associatedWixIdentity: {
          connection: { status: 'CONNECTED' },
          identificationData: { wixUserId: userId },
        },
        resource: {},
      }],
      pagingMetadata: { hasNext: false, cursors: { next: '' } },
    }),
  };
  try {
    const access = await security.getTpvStaffCollaboratorAccessContext('guard-user-explicit-admin');
    assert.equal(access.authenticated, true);
    assert.equal(access.authorized, true);
    assert.equal(access.identityType, 'USER');
    assert.equal(access.wixUserId, userId);
    assert.equal(access.memberRole, null);
    assert.equal(access.roleWebsite, 'ADMIN');
    assert.equal(access.resourceId, resourceId);
    assert.equal(access.staffMemberId, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
    await security.requireTpvStaffCollaboratorAccess('guard-user-explicit-admin-staff');
    assert.equal(await security.requireTpvMarianManager('guard-user-explicit-admin-manager'), true);
  } finally {
    mocks.members._current = null;
    mocks.memberRoles._roles = [];
    mocks.memberRoles._error = null;
    mocks.auth._tokenInfo = { active: false, subjectType: 'UNKNOWN', subjectId: '' };
    delete mocks.sdk['bookings::staffMembers'];
    staff.invalidateStaffCache();
  }
});

test('SECURITY-STAFF-GUARD-03 duplicate Bookings mappings for one Wix USER fail closed', async () => {
  const userId = '12121212-1212-4121-8121-121212121212';
  staff.invalidateStaffCache();
  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async () => ({
      staffMembers: [
        {
          _id: '13131313-1313-4131-8131-131313131313',
          resourceId: '14141414-1414-4141-8141-141414141414',
          serviceProvider: true,
          associatedWixIdentity: {
            identificationData: { wixUserId: userId },
            connection: { status: 'CONNECTED' },
          },
          resource: {},
        },
        {
          _id: '15151515-1515-4151-8151-151515151515',
          resourceId: '16161616-1616-4161-8161-161616161616',
          serviceProvider: true,
          associatedWixIdentity: {
            identificationData: { wixUserId: userId },
            connection: { status: 'CONNECTED' },
          },
          resource: {},
        },
      ],
      pagingMetadata: { hasNext: false, cursors: { next: '' } },
    }),
  };
  try {
    await assert.rejects(
      staff.findStaffByWixUserId(userId, 'duplicate-user-staff'),
      (error) => error.code === 'STAFF_IDENTITY_AMBIGUOUS' && error.traceId === 'duplicate-user-staff'
    );
  } finally {
    delete mocks.sdk['bookings::staffMembers'];
    staff.invalidateStaffCache();
  }
});

test('SECURITY-TPV-COLLABORATOR-04 MEMBER STAFF role does not inherit manager access from Bookings attribution', async () => {
  const security = await import('../security.js');
  const memberId = '17171717-1717-4171-8171-171717171717';
  const contactId = '27272727-2727-4272-8272-272727272727';
  let bookingsLookups = 0;
  mocks.members._current = { member: { _id: memberId, contactId } };
  mocks.memberRoles._roles = [{ _id: 'a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc', title: 'STAFF MIEMBROS ROL' }];
  mocks.memberRoles._error = null;
  mocks.auth._tokenInfo = { active: true, subjectType: 'MEMBER', subjectId: memberId, siteId: '188bed94-177c-4bc9-a9f0-35080d874f3e' };
  staff.invalidateStaffCache();
  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async () => {
      bookingsLookups += 1;
      return { staffMembers: [], pagingMetadata: { hasNext: false, cursors: {} } };
    },
  };
  try {
    const access = await security.requireTpvStaffCollaboratorAccess('member-staff-access');
    assert.equal(access.identityType, 'MEMBER');
    assert.equal(access.memberRole, 'STAFF MIEMBROS ROL');
    assert.equal(access.authorized, true);
    await assert.rejects(
      security.requireTpvMarianManager('member-staff-manager'),
      { code: 'ACCESS_DENIED' }
    );
    assert.equal(bookingsLookups, 0, 'Bookings attribution must not grant MEMBER manager privileges');
  } finally {
    mocks.members._current = null;
    mocks.memberRoles._roles = [];
    mocks.memberRoles._error = null;
    mocks.auth._tokenInfo = { active: false, subjectType: 'UNKNOWN', subjectId: '' };
    delete mocks.sdk['bookings::staffMembers'];
    staff.invalidateStaffCache();
  }
});

test('SECURITY-TPV-COLLABORATOR-05 USER authorization uses exact Bookings identity without unbound Wix role lookup', async () => {
  const security = await import('../security.js');
  const userId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  mocks.members._current = null;
  mocks.memberRoles._roles = [];
  mocks.memberRoles._error = new Error('Wix role lookup unavailable for non-admin collaborator');
  mocks.auth._tokenInfo = { active: true, subjectType: 'USER', subjectId: userId, siteId: '188bed94-177c-4bc9-a9f0-35080d874f3e' };
  staff.invalidateStaffCache();
  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async () => ({
      staffMembers: [{
        _id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        resourceId: '07f7344f-e7e4-4c53-854b-47fd82ac8d40',
        name: 'Connected Stylist',
        serviceProvider: true,
        associatedWixIdentity: {
          identificationData: { wixUserId: userId },
          connection: { status: 'CONNECTED' },
        },
        resource: {},
      }],
      pagingMetadata: { hasNext: false, cursors: { next: '' } },
    }),
  };
  try {
    const context = await security.getTpvStaffCollaboratorAccessContext('guard-user-bookings-no-wix-role');
    assert.equal(context.authenticated, true);
    assert.equal(context.authorized, true);
    assert.equal(context.memberRole, null);
    assert.equal(context.roleWebsite, 'ESTILISTA');
    await security.requireTpvStaffCollaboratorAccess('guard-user-bookings-no-wix-role-guard');
    await assert.rejects(
      security.requireTpvMarianManager('guard-user-bookings-no-wix-role-manager'),
      { code: 'ACCESS_DENIED' }
    );
  } finally {
    mocks.members._current = null;
    mocks.memberRoles._roles = [];
    mocks.memberRoles._error = null;
    mocks.auth._tokenInfo = { active: false, subjectType: 'UNKNOWN', subjectId: '' };
    delete mocks.sdk['bookings::staffMembers'];
    staff.invalidateStaffCache();
  }
});

test('STAFF-SDK-04 pagination cap never returns an apparently complete partial staff result', async () => {
  staff.invalidateStaffCache();
  let calls = 0;
  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async () => {
      calls += 1;
      return {
        staffMembers: calls === 1 ? [{
          _id: STAFF_MEMBER_ID,
          resourceId: RESOURCE_ID,
          name: 'Ana',
          resource: {},
        }] : [],
        pagingMetadata: {
          hasNext: true,
          cursors: { next: 'cursor-' + calls },
        },
      };
    },
  };

  await assert.rejects(
    staff.findStaffByResourceId(RESOURCE_ID),
    { code: 'STAFF_PAGINATION_LIMIT_EXCEEDED' }
  );
  assert.equal(calls, 20);

  staff.invalidateStaffCache();
  calls = 0;
  await assert.rejects(
    staff.listStaff(),
    { code: 'STAFF_PAGINATION_LIMIT_EXCEEDED' }
  );
  assert.equal(calls, 20);
});

test('STAFF-CONFIG-01 cache limits and API timeout come only from canonical SDK_CONFIG', async () => {
  const { SDK_CONFIG } = await import('../internalConfig.js');
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../staff.js', import.meta.url), 'utf8');

  assert.deepEqual(SDK_CONFIG.CACHE, {
    STAFF_TTL_MS: 300000,
    STAFF_MAX_ENTRIES: 100,
    SERVICES_TTL_MS: 120000,
    SERVICES_MAX_ENTRIES: 500,
    DAYS_CACHE_VERSION: "v1",
  });
  assert.equal(SDK_CONFIG.TIMEOUTS.API_MS, 15000);
  assert.match(source, /const CACHE_TTL_MS = SDK_CONFIG\.CACHE\.STAFF_TTL_MS;/);
  assert.match(source, /const CACHE_MAX_ENTRIES = SDK_CONFIG\.CACHE\.STAFF_MAX_ENTRIES;/);
  assert.match(source, /const API_TIMEOUT_MS = SDK_CONFIG\.TIMEOUTS\.API_MS;/);
  assert.doesNotMatch(source, /SDK_CONFIG\?\.CACHE|SDK_CONFIG\?\.TIMEOUTS\?\.API_MS/);
});


test('STAFF-SDK-05 provider outages and malformed responses are not converted to missing staff', async () => {
  staff.invalidateStaffCache();
  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async () => { throw Object.assign(new Error('network unavailable'), { code: 'ECONNRESET' }); },
  };
  await assert.rejects(
    staff.findStaffByResourceId(RESOURCE_ID),
    { code: 'STAFF_PROVIDER_UNAVAILABLE' }
  );

  staff.invalidateStaffCache();
  await assert.rejects(
    staff.listStaff(),
    { code: 'STAFF_PROVIDER_UNAVAILABLE' }
  );

  staff.invalidateStaffCache();
  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async () => ({ pagingMetadata: { hasNext: false, cursors: {} } }),
  };
  await assert.rejects(
    staff.findStaffByResourceId(RESOURCE_ID),
    { code: 'STAFF_PROVIDER_RESPONSE_INVALID' }
  );

  staff.invalidateStaffCache();
  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async () => ({ staffMembers: [] }),
  };
  await assert.rejects(
    staff.findStaffByResourceId(RESOURCE_ID),
    { code: 'STAFF_PROVIDER_RESPONSE_INVALID' }
  );
});

test('SECURITY-STAFF-01 staff provider outage propagates through authorization instead of denying as absent', async () => {
  staff.invalidateStaffCache();
  mocks.members._current = {
    _id: '66666666-6666-4666-8666-666666666666',
    contactId: CONTACT_ID,
  };
  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async () => { throw Object.assign(new Error('Bookings unavailable'), { code: 'ECONNRESET' }); },
  };

  const security = await import('../security.js');
  try {
    await assert.rejects(security.isAdmin('staff-provider-outage'), {
      code: 'STAFF_PROVIDER_UNAVAILABLE',
    });
  } finally {
    mocks.members._current = null;
    staff.invalidateStaffCache();
  }
});

test('SECURITY-STAFF-02 member provider outage is distinct from an unauthenticated member', async () => {
  const security = await import('../security.js');
  mocks.members._error = new Error('Members unavailable');
  try {
    await assert.rejects(security.isAdmin('member-provider-outage'), {
      code: 'MEMBER_IDENTITY_PROVIDER_UNAVAILABLE',
    });
  } finally {
    delete mocks.members._error;
    mocks.members._current = null;
  }
});


test('STAFF-SDK-06 CRM provider errors are not converted to an unlinked contact', async () => {
  staff.invalidateStaffCache();
  mocks.sdk['crm::contactsV5'] = {
    getContact: async () => { throw Object.assign(new Error('CRM unavailable'), { code: 'ECONNRESET' }); },
  };
  await assert.rejects(
    staff.getSiteMemberIdByContactId(CONTACT_ID),
    { code: 'STAFF_PROVIDER_UNAVAILABLE' }
  );

  mocks.sdk['crm::contactsV5'] = {
    getContact: async () => null,
  };
  await assert.rejects(
    staff.getSiteMemberIdByContactId(CONTACT_ID),
    { code: 'STAFF_PROVIDER_RESPONSE_INVALID' }
  );
});


test('TIME-CLOCK-IDENTITY-01 horario uses centralized identity and preserves staff provider errors', async () => {
  staff.invalidateStaffCache();
  mocks.members._current = {
    _id: '66666666-6666-4666-8666-666666666666',
    contactId: CONTACT_ID,
  };
  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async () => { throw Object.assign(new Error('Bookings unavailable'), { code: 'ECONNRESET' }); },
  };

  const horario = await import('../horario.web.js');
  try {
    const result = await horario.getMyStaffContext({ traceId: 'timeclock-staff-provider-outage' });
    assert.equal(result.status, 'ERROR');
    assert.equal(result.error.code, 'STAFF_PROVIDER_UNAVAILABLE');
  } finally {
    mocks.members._current = null;
    staff.invalidateStaffCache();
  }
});


test('SECURITY-TPV-IDENTITY-01 accepts active MEMBER identity independently of staff record', async () => {
  const security = await import('../security.js');
  const userId = '66666666-6666-4666-8666-666666666666';
  const memberId = '77777777-7777-4777-8777-777777777777';
  const siteId = '188bed94-177c-4bc9-a9f0-35080d874f3e';
  let staffLookupCount = 0;

  try {
    mocks.wixData._reset();
    mocks.auth._tokenInfo = { active: true, subjectType: 'USER', subjectId: userId, siteId };
    const collaborator = await security.getTpvIdentityContext('tpv-wix-user');
    assert.equal(collaborator.operatorId, 'WIX_USER:' + userId);
    assert.equal(collaborator.identityKind, 'USER');
    assert.equal(collaborator.wixUserId, userId);
    assert.equal(collaborator.identityResolved, true);

    mocks.auth._tokenInfo = { active: true, subjectType: 'MEMBER', subjectId: memberId, siteId };
    staff.invalidateStaffCache();
    mocks.sdk['bookings::staffMembers'] = {
      queryStaffMembers: async () => {
        staffLookupCount += 1;
        return {
          staffMembers: [],
          pagingMetadata: { hasNext: false, cursors: {} },
        };
      },
    };
    const memberWithoutStaffRecord = await security.getTpvIdentityContext('tpv-member-without-staff-record');
    assert.equal(memberWithoutStaffRecord.operatorId, 'WIX_MEMBER:' + memberId);
    assert.equal(memberWithoutStaffRecord.identityKind, 'MEMBER');
    assert.equal(memberWithoutStaffRecord.identityResolved, true);

    const memberWithoutCanonicalStaffRole = await security.getTpvIdentityContext('tpv-member-without-canonical-staff-role');
    assert.equal(memberWithoutCanonicalStaffRole.operatorId, 'WIX_MEMBER:' + memberId);
    assert.equal(memberWithoutCanonicalStaffRole.identityResolved, true);
    assert.equal(staffLookupCount, 0, 'TPV identity attribution must not query the staff directory');

    mocks.auth._tokenInfo = { active: true, subjectType: 'MEMBER', subjectId: memberId, siteId: 'different-site' };
    const crossSiteMember = await security.getTpvIdentityContext('tpv-cross-site-member');
    assert.equal(crossSiteMember.identityResolved, true);

    mocks.auth._tokenInfo = { active: false, subjectType: 'VISITOR', subjectId: '', siteId };
    await assert.rejects(
      () => security.getTpvIdentityContext('tpv-visitor-authentication'),
      { code: 'TPV_AUTHENTICATION_REQUIRED' }
    );

    mocks.auth._tokenInfo = null;
    await assert.rejects(
      () => security.getTpvIdentityContext('tpv-missing-token'),
      { code: 'TPV_AUTHENTICATION_REQUIRED' }
    );
  } finally {
    mocks.auth._tokenInfo = { active: false, subjectType: 'UNKNOWN', subjectId: '' };
    mocks.members._current = null;
    delete mocks.sdk['bookings::staffMembers'];
    staff.invalidateStaffCache();
    mocks.wixData._reset();
  }
});
