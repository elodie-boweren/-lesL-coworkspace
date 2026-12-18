const { RecurrenceFrequency } = require('./recurrenceFrequency');
const { InvalidRecurrenceRuleError } = require('./errors');

const TIME_OF_DAY = /^([01]\d|2[0-3]):([0-5]\d)$/;

function parseTimeOfDay(value, label) {
  const match = TIME_OF_DAY.exec(String(value ?? ''));
  if (!match) {
    throw new InvalidRecurrenceRuleError(`Heure ${label} invalide (attendu HH:MM).`);
  }
  return { hour: Number(match[1]), minute: Number(match[2]), raw: match[0] };
}

/**
 * Value object: how a series repeats (frequency + optional weekday + daily time range).
 * Weekday uses ISO numbering: 1 = Monday … 7 = Sunday.
 */
class RecurrenceRule {
  constructor({ frequency, weekday = null, slotStart, slotEnd }) {
    this.frequency = frequency;
    this.weekday = weekday;
    this.slotStart = slotStart;
    this.slotEnd = slotEnd;
    Object.freeze(this);
  }

  static create({ frequency, weekday = null, slotStart, slotEnd }) {
    if (!Object.values(RecurrenceFrequency).includes(frequency)) {
      throw new InvalidRecurrenceRuleError('Fréquence de récurrence invalide.');
    }

    const start = parseTimeOfDay(slotStart, 'de début');
    const end = parseTimeOfDay(slotEnd, 'de fin');
    if (end.hour * 60 + end.minute <= start.hour * 60 + start.minute) {
      throw new InvalidRecurrenceRuleError(
        'L’heure de fin doit être postérieure à l’heure de début.',
      );
    }

    let normalizedWeekday = weekday == null ? null : Number(weekday);
    if (frequency === RecurrenceFrequency.WEEKLY) {
      if (!Number.isInteger(normalizedWeekday) || normalizedWeekday < 1 || normalizedWeekday > 7) {
        throw new InvalidRecurrenceRuleError(
          'Le jour de la semaine est requis (1 = lundi … 7 = dimanche).',
        );
      }
    } else {
      normalizedWeekday = null;
    }

    return new RecurrenceRule({
      frequency,
      weekday: normalizedWeekday,
      slotStart: start.raw,
      slotEnd: end.raw,
    });
  }

  slotStartParts() {
    return parseTimeOfDay(this.slotStart, 'de début');
  }

  slotEndParts() {
    return parseTimeOfDay(this.slotEnd, 'de fin');
  }
}

module.exports = { RecurrenceRule };
