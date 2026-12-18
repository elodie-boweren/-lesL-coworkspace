const { ZodError } = require('zod');
const { DomainError } = require('../domainError');

const STATUS_BY_CODE = {
  INVALID_EMAIL: 400,
  INVALID_TOKEN: 400,
  EMAIL_ALREADY_VERIFIED: 409,
  EMAIL_ALREADY_USED: 409,
  INVALID_CREDENTIALS: 401,
  ACCOUNT_NOT_ACTIVE: 403,
  INVALID_ACCOUNT_STATUS: 422,
  MEMBER_NOT_FOUND: 404,
  INVALID_PROFILE_PHOTO: 400,
  INVALID_SPACE_TYPE: 400,
  INVALID_SPACE_NAME: 400,
  INVALID_CAPACITY: 400,
  SPACE_NOT_FOUND: 404,
  SPACE_NAME_TAKEN: 409,
  INVALID_EQUIPMENT_LABEL: 400,
  EQUIPMENT_NOT_FOUND: 404,
  EQUIPMENT_LABEL_TAKEN: 409,
  EQUIPMENT_IN_USE: 409,
  EQUIPMENT_ALREADY_ATTACHED: 409,
  EQUIPMENT_NOT_ATTACHED: 404,
  EQUIPMENT_NOT_ALLOWED_ON_DESK: 422,
  INVALID_SPACE_PHOTO: 400,
  INVALID_TIME_SLOT: 400,
  INVALID_BOOKING_DURATION: 400,
  OUTSIDE_OPENING_HOURS: 400,
  INVALID_WEEK_START: 400,
  BOOKING_IN_PAST: 400,
  SLOT_ALREADY_BOOKED: 409,
  MEMBER_ALREADY_BOOKED: 409,
  MEMBER_CANNOT_BOOK: 403,
  SPACE_NOT_BOOKABLE: 422,
  BOOKING_NOT_FOUND: 404,
  BOOKING_NOT_OWNED: 403,
  BOOKING_ALREADY_CANCELLED: 409,
  MODIFICATION_DEADLINE_PASSED: 422,
  INVALID_RECURRENCE_RULE: 400,
  RECURRENCE_HORIZON_EXCEEDED: 422,
  INVITATIONS_ONLY_FOR_MEETING_ROOMS: 422,
  INVALID_INVITEE: 400,
  BOOKING_ALREADY_ENDED: 422,
};

function errorHandler(error, request, reply) {
  if (error instanceof ZodError) {
    return reply.code(400).send({
      code: 'VALIDATION_ERROR',
      message: 'Certains champs sont invalides.',
      details: error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
  }
  if (error instanceof DomainError) {
    return reply.code(STATUS_BY_CODE[error.code] ?? 422).send({
      code: error.code,
      message: error.message,
      details: error.details,
    });
  }
  if (error.statusCode && error.statusCode < 500) {
    return reply
      .code(error.statusCode)
      .send({ code: error.code ?? 'BAD_REQUEST', message: error.message });
  }
  request.log.error(error);
  return reply
    .code(500)
    .send({ code: 'INTERNAL_ERROR', message: 'Une erreur inattendue est survenue.' });
}

module.exports = { errorHandler };
