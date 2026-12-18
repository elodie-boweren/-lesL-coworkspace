const { z } = require('zod');
const { AccountStatus } = require('../domain/accountStatus');

const listMembersQuery = z.object({
  status: z.enum(Object.values(AccountStatus)).optional(),
});

const memberIdParams = z.object({
  id: z.uuid({ error: 'Identifiant de membre invalide.' }),
});

function toMemberResponse(member) {
  return {
    id: member.id,
    email: member.email.value,
    role: member.role,
    accountStatus: member.accountStatus,
    firstName: member.firstName,
    lastName: member.lastName,
  };
}

async function adminMemberRoutes(app) {
  app.get(
    '/admin/members',
    {
      onRequest: [app.authenticate, app.requireAdmin],
      schema: {
        tags: ['Admin'],
        summary: 'List members (optionally filtered by status)',
        security: [{ bearerAuth: [] }],
        querystring: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              enum: Object.values(AccountStatus),
            },
          },
        },
      },
    },
    async (request) => {
      const { status } = listMembersQuery.parse(request.query ?? {});
      const members = await app.identity.listMembers({ status });
      return members.map(toMemberResponse);
    },
  );

  app.post(
    '/admin/members/:id/approve',
    {
      onRequest: [app.authenticate, app.requireAdmin],
      schema: {
        tags: ['Admin'],
        summary: 'Approve a pending registration',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
      },
    },
    async (request) => {
      const { id } = memberIdParams.parse(request.params);
      const member = await app.identity.approveRegistration({ memberId: id });
      return toMemberResponse(member);
    },
  );

  app.post(
    '/admin/members/:id/deactivate',
    {
      onRequest: [app.authenticate, app.requireAdmin],
      schema: {
        tags: ['Admin'],
        summary: 'Deactivate an active member',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
      },
    },
    async (request) => {
      const { id } = memberIdParams.parse(request.params);
      // Free upcoming slots before locking the account out.
      await app.booking.cancelFutureBookingsForMember({ memberId: id });
      const member = await app.identity.deactivateMember({ memberId: id });
      return toMemberResponse(member);
    },
  );

  app.post(
    '/admin/members/:id/reactivate',
    {
      onRequest: [app.authenticate, app.requireAdmin],
      schema: {
        tags: ['Admin'],
        summary: 'Reactivate an inactive member',
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
      },
    },
    async (request) => {
      const { id } = memberIdParams.parse(request.params);
      const member = await app.identity.reactivateMember({ memberId: id });
      return toMemberResponse(member);
    },
  );
}

module.exports = adminMemberRoutes;
