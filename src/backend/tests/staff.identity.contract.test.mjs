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
            identificationData: { contactId: CONTACT_ID, memberId: '66666666-6666-4666-8666-666666666666' },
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

test('STAFF-SDK-02 disconnected staff identity never exposes a Contact ID', async () => {
  staff.invalidateStaffCache();
  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async () => ({
      staffMembers: [{
        _id: STAFF_MEMBER_ID,
        resourceId: RESOURCE_ID,
        name: 'Ana',
        associatedWixIdentity: {
          identificationData: { contactId: CONTACT_ID },
          connection: { status: 'DISCONNECTED' },
        },
      }],
      pagingMetadata: { hasNext: false, cursors: {} },
    }),
  };

  const result = await staff.findStaffByResourceId(RESOURCE_ID);
  assert.equal(result.identityStatus, 'DISCONNECTED');
  assert.equal(result.contactId, '');
});


test('SECWEB-MEMBER-01 manager identity matches canonical Wix contactId and fails closed on mismatch', async () => {
  const { STAFF } = await import('../internalConfig.js');
  const memberId = '55555555-5555-4555-8555-555555555555';
  const contactId = '66666666-6666-4666-8666-666666666666';
  const resourceId = STAFF.IDS[0];
  staff.invalidateStaffCache();
  mocks.members._current = { _id: memberId, contactId };

  mocks.sdk['bookings::staffMembers'] = {
    queryStaffMembers: async (query = {}) => {
      const requested = query?.filter?.resourceId?.$eq || '';
      const rows = [{
        _id: '77777777-7777-4777-8777-777777777777',
        resourceId,
        name: 'Marian',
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

    staff.invalidateStaffCache();
    mocks.members._current = { _id: '99999999-9999-4999-8999-999999999999', contactId };
    const denied = await securityWeb.checkStaffCollaboratorAccess({ traceId: 'member-sdk-manager-mismatch' });
    assert.equal(denied.status, 'SUCCESS');
    assert.equal(denied.data.isMarianManager, false);
    assert.equal(denied.data.authorized, false);
  } finally {
    mocks.members._current = null;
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


test('SECURITY-TPV-AUTH-01 accepts Wix users and resolves Members by login role from MapaStaff', async () => {
  const security = await import('../security.js');
  const userId = '66666666-6666-4666-8666-666666666666';
  const memberId = '77777777-7777-4777-8777-777777777777';
  const stylistResourceId = '07f7344f-e7e4-4c53-854b-47fd82ac8d40';
  const scheduleId = '55555555-5555-4555-8555-555555555555';
  const staffMemberId = '88888888-8888-4888-8888-888888888888';

  mocks.wixData._reset();
  mocks.wixData._seed('MapaStaff', [{
    _id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    recordType: 'STAFF',
    staffMemberId,
    resourceId: stylistResourceId,
    scheduleId,
    memberId: userId,
    rolWebsite: 'ESTILISTA ROL',
  }]);
  mocks.auth._tokenInfo = { active: true, subjectType: 'USER', subjectId: userId };
  const collaborator = await security.getMyCajeroContext('tpv-wix-user');
  assert.equal(collaborator.isCollaborator, true);
  assert.equal(collaborator.rolWebsite, 'ESTILISTA');
  assert.equal(collaborator.operatorResourceId, stylistResourceId);
  assert.equal(collaborator.memberId, userId);

  mocks.wixData._reset();
  await assert.rejects(security.getMyCajeroContext('tpv-wix-user-without-role'), { code: 'ACCESS_DENIED' });

  const seedMember = (overrides = {}) => {
    mocks.wixData._reset();
    mocks.wixData._seed('MapaStaff', [{
      _id: '99999999-9999-4999-8999-999999999999',
      recordType: 'STAFF',
      staffMemberId,
      resourceId: stylistResourceId,
      scheduleId,
      memberId,
      rolWebsite: 'ADMIN ROL',
      ...overrides,
    }]);
    mocks.auth._tokenInfo = { active: true, subjectType: 'MEMBER', subjectId: memberId };
  };

  // The login-linked CMS role is authoritative; the legacy resource map does
  // not override an explicit role.
  seedMember({ rolWebsite: 'ADMIN ROL' });
  const admin = await security.getMyCajeroContext('tpv-member-admin');
  assert.equal(admin.isCollaborator, false);
  assert.equal(admin.rolWebsite, 'ADMIN');
  assert.equal(admin.operatorResourceId, stylistResourceId);
  assert.equal(admin.profesionalId, stylistResourceId);
  assert.equal(admin.operatorId, memberId);

  // GESTION can operate without a Bookings resource.
  seedMember({ resourceId: '', rolWebsite: 'GESTION ROL' });
  const manager = await security.getMyCajeroContext('tpv-member-gestion');
  assert.equal(manager.rolWebsite, 'GESTION');
  assert.equal(manager.operatorResourceId, null);

  // An unmapped resource is not a denial when the login role is valid.
  seedMember({ resourceId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', rolWebsite: 'ADMIN ROL' });
  const unmappedAdmin = await security.getMyCajeroContext('tpv-member-unmapped-resource');
  assert.equal(unmappedAdmin.rolWebsite, 'ADMIN');
  assert.equal(unmappedAdmin.operatorResourceId, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

  // Legacy rows without a CMS role keep the resource allowlist.
  seedMember({ rolWebsite: '' });
  const legacy = await security.getMyCajeroContext('tpv-member-legacy-resource');
  assert.equal(legacy.rolWebsite, 'ESTILISTA');

  // An explicit unsupported role never falls back to the resource allowlist.
  seedMember({ rolWebsite: 'STAFF ROL' });
  await assert.rejects(security.getMyCajeroContext('tpv-member-unsupported-role'), {
    code: 'ACCESS_DENIED',
    reason: 'TPV_MEMBER_ROLE_REQUIRED',
  });

  // A member with more than one MapaStaff row is ambiguous and fails closed.
  mocks.wixData._reset();
  mocks.wixData._seed('MapaStaff', [{
    _id: '99999999-9999-4999-8999-999999999999',
    recordType: 'STAFF',
    staffMemberId,
    resourceId: stylistResourceId,
    scheduleId,
    memberId,
    rolWebsite: 'ADMIN ROL',
  }]);
  mocks.auth._tokenInfo = { active: true, subjectType: 'MEMBER', subjectId: memberId };
  const operator = await security.getMyCajeroContext('tpv-member-staff');
  assert.equal(operator.isCollaborator, false);
  assert.equal(operator.rolWebsite, 'ADMIN');
  assert.equal(operator.operatorResourceId, stylistResourceId);
  assert.equal(operator.profesionalId, stylistResourceId);
  assert.equal(operator.operatorId, memberId);

  mocks.wixData._reset();
  const gestionResourceId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  mocks.wixData._seed('MapaStaff', [{
    _id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    recordType: 'STAFF',
    staffMemberId,
    resourceId: gestionResourceId,
    scheduleId,
    memberId,
    rolWebsite: 'ROL GESTION',
  }]);
  const gestion = await security.getMyCajeroContext('tpv-member-gestion');
  assert.equal(gestion.rolWebsite, 'GESTION');
  assert.equal(gestion.operatorResourceId, gestionResourceId);
  assert.equal(gestion.operatorId, memberId);

  mocks.wixData._reset();
  const nonStaffResourceId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  mocks.wixData._seed('MapaStaff', [{
    _id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    recordType: 'STAFF',
    staffMemberId,
    resourceId: nonStaffResourceId,
    scheduleId,
    memberId,
    rolWebsite: 'ESTILISTA ROL',
  }]);
  const stylist = await security.getMyCajeroContext('tpv-member-stylist');
  assert.equal(stylist.rolWebsite, 'ESTILISTA');
  assert.equal(stylist.operatorResourceId, nonStaffResourceId);

  const roleAliases = [
    ['ROL ADMIN', 'ADMIN'],
    ['GESTION ROL', 'GESTION'],
    ['ROL ESTILISTA', 'ESTILISTA'],
  ];
  for (const [storedRole, expectedRole] of roleAliases) {
    mocks.wixData._reset();
    mocks.wixData._seed('MapaStaff', [{
      _id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      recordType: 'STAFF',
      staffMemberId,
      resourceId: nonStaffResourceId,
      scheduleId,
      memberId,
      rolWebsite: storedRole,
    }]);
    const aliasOperator = await security.getMyCajeroContext('tpv-member-role-alias');
    assert.equal(aliasOperator.rolWebsite, expectedRole, storedRole);
    assert.equal(aliasOperator.operatorResourceId, nonStaffResourceId);
  }

  mocks.wixData._reset();
  mocks.wixData._seed('MapaStaff', [{
    _id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    recordType: 'STAFF',
    staffMemberId,
    resourceId: nonStaffResourceId,
    scheduleId,
    memberId,
    rolWebsite: 'CLIENTE',
  }]);
  await assert.rejects(security.getMyCajeroContext('tpv-member-invalid-role'), { code: 'ACCESS_DENIED' });

  mocks.auth._tokenInfo = { active: true, subjectType: 'VISITOR', subjectId: userId };
  await assert.rejects(security.getMyCajeroContext('tpv-visitor'), {
    code: 'ACCESS_DENIED',
    reason: 'TPV_AUTHENTICATED_MEMBER_REQUIRED',
  });
  mocks.auth._tokenInfo = { active: false, subjectType: 'UNKNOWN', subjectId: '' };
  await assert.rejects(security.getMyCajeroContext('tpv-unknown'), {
    code: 'ACCESS_DENIED',
    reason: 'TPV_AUTHENTICATED_MEMBER_REQUIRED',
  });

  mocks.auth._tokenInfo = { active: false, subjectType: 'UNKNOWN', subjectId: '' };
  mocks.wixData._reset();
});
