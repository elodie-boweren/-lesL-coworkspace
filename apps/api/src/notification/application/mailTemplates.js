/**
 * French email bodies for MVP notifications (DOMAIN.md §3.4).
 * Use cases will call these once Booking / Identity emit events.
 */

function bookingConfirmationEmail({ to, memberName, spaceName, startsAt, endsAt }) {
  const when = formatSlot(startsAt, endsAt);
  return {
    to,
    subject: "Confirmation de votre réservation — CoWork'Space",
    text: [
      `Bonjour ${memberName || ''},`.trim(),
      '',
      `Votre réservation est confirmée.`,
      `Espace : ${spaceName}`,
      `Créneau : ${when}`,
      '',
      'À bientôt,',
      "L'équipe CoWork'Space",
    ].join('\n'),
  };
}

function bookingReminderEmail({ to, memberName, spaceName, startsAt, endsAt }) {
  const when = formatSlot(startsAt, endsAt);
  return {
    to,
    subject: "Rappel — réservation demain — CoWork'Space",
    text: [
      `Bonjour ${memberName || ''},`.trim(),
      '',
      'Rappel : vous avez une réservation dans moins de 24 h.',
      `Espace : ${spaceName}`,
      `Créneau : ${when}`,
      '',
      "L'équipe CoWork'Space",
    ].join('\n'),
  };
}

function bookingCancellationEmail({ to, memberName, spaceName, startsAt, endsAt }) {
  const when = formatSlot(startsAt, endsAt);
  return {
    to,
    subject: "Annulation de réservation — CoWork'Space",
    text: [
      `Bonjour ${memberName || ''},`.trim(),
      '',
      'Votre réservation a été annulée.',
      `Espace : ${spaceName}`,
      `Créneau : ${when}`,
      '',
      "L'équipe CoWork'Space",
    ].join('\n'),
  };
}

function newMemberPendingEmail({ to, memberEmail, memberName }) {
  return {
    to,
    subject: "Nouvel inscrit en attente de validation — CoWork'Space",
    text: [
      'Bonjour,',
      '',
      "Un nouveau membre vient de s'inscrire et attend votre validation.",
      `Nom : ${memberName || '—'}`,
      `Email : ${memberEmail}`,
      '',
      "Connectez-vous à l'espace admin pour approuver ou refuser le compte.",
      '',
      "L'équipe CoWork'Space",
    ].join('\n'),
  };
}

function formatSlot(startsAt, endsAt) {
  const start = startsAt instanceof Date ? startsAt.toISOString() : String(startsAt);
  const end = endsAt instanceof Date ? endsAt.toISOString() : String(endsAt);
  return `${start} → ${end}`;
}

module.exports = {
  bookingConfirmationEmail,
  bookingReminderEmail,
  bookingCancellationEmail,
  newMemberPendingEmail,
};
