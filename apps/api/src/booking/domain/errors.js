const { DomainError } = require('../../shared/domainError');
const { BookingRules } = require('./bookingRules');

class InvalidTimeSlotError extends DomainError {
  constructor(message = 'Le créneau horaire est invalide.') {
    super('INVALID_TIME_SLOT', message);
  }
}
class InvalidBookingDurationError extends DomainError {
  constructor() {
    super(
      'INVALID_BOOKING_DURATION',
      `Une réservation dure entre ${BookingRules.MIN_DURATION_MINUTES} minutes et ${BookingRules.MAX_DURATION_MINUTES / 60} heures.`,
    );
  }
}
class OutsideOpeningHoursError extends DomainError {
  constructor() {
    super('OUTSIDE_OPENING_HOURS', 'Les réservations sont possibles uniquement entre 9 h et 19 h.');
  }
}
class InvalidWeekStartError extends DomainError {
  constructor() {
    super(
      'INVALID_WEEK_START',
      'Indiquez le lundi de la semaine au format aaaa-mm-jj (Europe/Paris).',
    );
  }
}
class TimeSlotInPastError extends DomainError {
  constructor() {
    super('BOOKING_IN_PAST', 'Impossible de réserver un créneau dans le passé.');
  }
}
class InvalidEventVisibilityError extends DomainError {
  constructor() {
    super('INVALID_EVENT_VISIBILITY', 'Visibilité de l’événement invalide.');
  }
}
class SlotAlreadyBookedError extends DomainError {
  constructor() {
    super('SLOT_ALREADY_BOOKED', 'Cet espace est déjà réservé sur ce créneau.');
  }
}
class MemberAlreadyBookedError extends DomainError {
  constructor() {
    super('MEMBER_ALREADY_BOOKED', 'Vous avez déjà une réservation sur ce créneau.');
  }
}
class BookingNotOwnedError extends DomainError {
  constructor() {
    super('BOOKING_NOT_OWNED', 'Vous ne pouvez modifier que vos propres réservations.');
  }
}
class BookingAlreadyCancelledError extends DomainError {
  constructor() {
    super('BOOKING_ALREADY_CANCELLED', 'Cette réservation est déjà annulée.');
  }
}
class ModificationDeadlinePassedError extends DomainError {
  constructor() {
    super(
      'MODIFICATION_DEADLINE_PASSED',
      'Une réservation ne peut plus être modifiée ni annulée moins d’1 h avant son début.',
    );
  }
}
class MemberCannotBookError extends DomainError {
  constructor() {
    super('MEMBER_CANNOT_BOOK', 'Seuls les comptes actifs peuvent réserver un espace.');
  }
}
class SpaceNotBookableError extends DomainError {
  constructor() {
    super('SPACE_NOT_BOOKABLE', 'Cet espace n’est plus disponible à la réservation.');
  }
}
class SpaceNotFoundError extends DomainError {
  constructor() {
    super('SPACE_NOT_FOUND', 'Espace introuvable.');
  }
}
class BookingNotFoundError extends DomainError {
  constructor() {
    super('BOOKING_NOT_FOUND', 'Réservation introuvable.');
  }
}
class InvalidRecurrenceRuleError extends DomainError {
  constructor(message = 'La règle de récurrence est invalide.') {
    super('INVALID_RECURRENCE_RULE', message);
  }
}
class RecurrenceHorizonExceededError extends DomainError {
  constructor() {
    super(
      'RECURRENCE_HORIZON_EXCEEDED',
      `Une série récurrente ne peut pas dépasser ${BookingRules.MAX_RECURRENCE_MONTHS} mois.`,
    );
  }
}
class InvitationsOnlyForMeetingRoomsError extends DomainError {
  constructor() {
    super(
      'INVITATIONS_ONLY_FOR_MEETING_ROOMS',
      'Les invitations par e-mail sont réservées aux salles de réunion.',
    );
  }
}
class InvalidInviteeError extends DomainError {
  constructor(message = 'Un des collègues sélectionnés est introuvable ou inactif.') {
    super('INVALID_INVITEE', message);
  }
}
class BookingAlreadyEndedError extends DomainError {
  constructor() {
    super('BOOKING_ALREADY_ENDED', 'Cette réservation est déjà terminée.');
  }
}

module.exports = {
  InvalidTimeSlotError,
  InvalidBookingDurationError,
  OutsideOpeningHoursError,
  InvalidWeekStartError,
  TimeSlotInPastError,
  InvalidEventVisibilityError,
  SlotAlreadyBookedError,
  MemberAlreadyBookedError,
  BookingNotOwnedError,
  BookingAlreadyCancelledError,
  ModificationDeadlinePassedError,
  MemberCannotBookError,
  SpaceNotBookableError,
  SpaceNotFoundError,
  BookingNotFoundError,
  InvalidRecurrenceRuleError,
  RecurrenceHorizonExceededError,
  InvitationsOnlyForMeetingRoomsError,
  InvalidInviteeError,
  BookingAlreadyEndedError,
};
