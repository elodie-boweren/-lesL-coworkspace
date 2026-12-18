/**
 * French email bodies for MVP notifications.
 * Aligned with docs/use-cases.md (main) — System automated emails.
 */

const { BookingRules } = require('../../booking/domain/bookingRules');

const parisDateFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: BookingRules.TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const parisTimeFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: BookingRules.TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function bookingConfirmationEmail({ to, memberName, spaceName, startsAt, endsAt }) {
  const when = formatSlot(startsAt, endsAt);
  return {
    to,
    subject: "Confirmation de votre réservation — CoWork'Space",
    text: [
      greet(memberName),
      '',
      'Votre réservation est confirmée.',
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
      greet(memberName),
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
      greet(memberName),
      '',
      'Votre réservation a été annulée.',
      `Espace : ${spaceName}`,
      `Créneau : ${when}`,
      '',
      "L'équipe CoWork'Space",
    ].join('\n'),
  };
}

/**
 * Modification de réservation acceptée (nouveau créneau enregistré).
 * Use case: Send modification email — booking changed.
 */
function bookingModificationAcceptedEmail({
  to,
  memberName,
  spaceName,
  startsAt,
  endsAt,
  previousStartsAt,
  previousEndsAt,
}) {
  const when = formatSlot(startsAt, endsAt);
  const previous =
    previousStartsAt && previousEndsAt ? formatSlot(previousStartsAt, previousEndsAt) : null;

  return {
    to,
    subject: "Modification de réservation confirmée — CoWork'Space",
    text: [
      greet(memberName),
      '',
      'Votre demande de modification de réservation a été acceptée.',
      `Espace : ${spaceName}`,
      previous ? `Ancien créneau : ${previous}` : null,
      `Nouveau créneau : ${when}`,
      '',
      "L'équipe CoWork'Space",
    ]
      .filter((line) => line !== null)
      .join('\n'),
  };
}

/**
 * Modification refusée (ex. conflit de créneau / BK-03).
 * Use case: Send modification email — booking unchanged.
 */
function bookingModificationRejectedEmail({
  to,
  memberName,
  spaceName,
  requestedStartsAt,
  requestedEndsAt,
  reason,
}) {
  const requested =
    requestedStartsAt && requestedEndsAt ? formatSlot(requestedStartsAt, requestedEndsAt) : '—';

  return {
    to,
    subject: "Modification de réservation refusée — CoWork'Space",
    text: [
      greet(memberName),
      '',
      'Votre demande de modification de réservation a été refusée.',
      `Espace : ${spaceName}`,
      `Créneau demandé : ${requested}`,
      `Motif : ${reason || 'Le créneau demandé est en conflit avec une réservation existante.'}`,
      '',
      'Votre réservation actuelle reste inchangée.',
      '',
      "L'équipe CoWork'Space",
    ].join('\n'),
  };
}

/** Admin: nouvel inscrit en attente (MemberRegistered). */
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

/**
 * Membre: inscription validée par l'admin.
 * Use case: Send registration validation email.
 */
function registrationApprovedEmail({ to, memberName }) {
  return {
    to,
    subject: "Votre inscription est validée — CoWork'Space",
    text: [
      greet(memberName),
      '',
      "Bonne nouvelle : votre inscription à CoWork'Space a été validée par un administrateur.",
      'Vous pouvez maintenant vous connecter et réserver un espace.',
      '',
      "L'équipe CoWork'Space",
    ].join('\n'),
  };
}

/**
 * Membre: lien de réinitialisation du mot de passe.
 * Use case: Send reset link.
 */
function passwordResetEmail({ to, memberName, resetUrl }) {
  if (!resetUrl) {
    throw new Error('passwordResetEmail requires resetUrl');
  }

  return {
    to,
    subject: "Réinitialisation de votre mot de passe — CoWork'Space",
    text: [
      greet(memberName),
      '',
      'Vous avez demandé à réinitialiser votre mot de passe.',
      'Cliquez sur le lien ci-dessous (valable une durée limitée) :',
      resetUrl,
      '',
      "Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.",
      '',
      "L'équipe CoWork'Space",
    ].join('\n'),
  };
}

/**
 * Membre: vérifier son adresse email (token link).
 * Use case: Send email verification.
 */
function emailVerificationEmail({ to, memberName, verificationUrl }) {
  if (!verificationUrl) {
    throw new Error('emailVerificationEmail requires verificationUrl');
  }

  return {
    to,
    subject: "Vérifiez votre adresse e-mail — CoWork'Space",
    text: [
      greet(memberName),
      '',
      "Merci de vous être inscrit(e) sur CoWork'Space.",
      'Pour continuer, confirmez votre adresse e-mail en cliquant sur le lien :',
      verificationUrl,
      '',
      "L'équipe CoWork'Space",
    ].join('\n'),
  };
}

function meetingInvitationEmail({
  to,
  memberName,
  organizerName,
  spaceName,
  startsAt,
  endsAt,
  title,
}) {
  const when = formatSlot(startsAt, endsAt);
  const organizer = organizerName || 'Un collègue';
  return {
    to,
    subject: `Invitation — ${spaceName} — CoWork'Space`,
    text: [
      greet(memberName),
      '',
      `${organizer} vous invite à une réunion.`,
      title ? `Objet : ${title}` : null,
      `Espace : ${spaceName}`,
      `Créneau : ${when}`,
      '',
      'Cette invitation ne crée pas de réservation sur votre calendrier.',
      '',
      "L'équipe CoWork'Space",
    ]
      .filter((line) => line !== null)
      .join('\n'),
  };
}

function meetingInvitationCancelledEmail({
  to,
  memberName,
  organizerName,
  spaceName,
  startsAt,
  endsAt,
  title,
}) {
  const when = formatSlot(startsAt, endsAt);
  const organizer = organizerName || 'l’organisateur';
  return {
    to,
    subject: `Réunion annulée — ${spaceName} — CoWork'Space`,
    text: [
      greet(memberName),
      '',
      `La réunion à laquelle ${organizer} vous avait invité a été annulée.`,
      title ? `Objet : ${title}` : null,
      `Espace : ${spaceName}`,
      `Créneau : ${when}`,
      '',
      "L'équipe CoWork'Space",
    ]
      .filter((line) => line !== null)
      .join('\n'),
  };
}

function meetingInvitationRescheduledEmail({
  to,
  memberName,
  organizerName,
  spaceName,
  startsAt,
  endsAt,
  previousStartsAt,
  previousEndsAt,
  title,
}) {
  const when = formatSlot(startsAt, endsAt);
  const previous =
    previousStartsAt && previousEndsAt ? formatSlot(previousStartsAt, previousEndsAt) : null;
  const organizer = organizerName || 'l’organisateur';
  return {
    to,
    subject: `Réunion déplacée — ${spaceName} — CoWork'Space`,
    text: [
      greet(memberName),
      '',
      `La réunion à laquelle ${organizer} vous avait invité a été déplacée.`,
      title ? `Objet : ${title}` : null,
      `Espace : ${spaceName}`,
      previous ? `Ancien créneau : ${previous}` : null,
      `Nouveau créneau : ${when}`,
      '',
      "L'équipe CoWork'Space",
    ]
      .filter((line) => line !== null)
      .join('\n'),
  };
}

function greet(memberName) {
  return `Bonjour ${memberName || ''},`.trim();
}

function toDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Human-readable slot in Europe/Paris, e.g. "Lundi 1 décembre 2026, de 10:00 à 12:00". */
function formatSlot(startsAt, endsAt) {
  const start = toDate(startsAt);
  const end = toDate(endsAt);
  if (!start || !end) return '—';

  const day = parisDateFormatter.format(start);
  const dayLabel = day.charAt(0).toUpperCase() + day.slice(1);
  const startTime = parisTimeFormatter.format(start);
  const endTime = parisTimeFormatter.format(end);
  return `${dayLabel}, de ${startTime} à ${endTime}`;
}

module.exports = {
  bookingConfirmationEmail,
  bookingReminderEmail,
  bookingCancellationEmail,
  bookingModificationAcceptedEmail,
  bookingModificationRejectedEmail,
  meetingInvitationEmail,
  meetingInvitationCancelledEmail,
  meetingInvitationRescheduledEmail,
  newMemberPendingEmail,
  registrationApprovedEmail,
  passwordResetEmail,
  emailVerificationEmail,
};
