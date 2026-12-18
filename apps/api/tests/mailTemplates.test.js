const {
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
} = require('../src/notification/application/mailTemplates');

describe('mailTemplates', () => {
  const slot = {
    startsAt: new Date('2026-12-01T09:00:00.000Z'),
    endsAt: new Date('2026-12-01T11:00:00.000Z'),
  };

  it('builds booking confirmation for the member', () => {
    const mail = bookingConfirmationEmail({
      to: 'member@cowork.local',
      memberName: 'Ada',
      spaceName: 'Desk 12',
      ...slot,
    });

    expect(mail.to).toBe('member@cowork.local');
    expect(mail.subject).toMatch(/Confirmation/i);
    expect(mail.text).toContain('Desk 12');
    expect(mail.text).toContain('Ada');
    // 09:00Z → 10:00 Europe/Paris in winter — no raw ISO for members.
    expect(mail.text).toMatch(/de 10:00 à 12:00/);
    expect(mail.text).not.toMatch(/T09:00:00/);
  });

  it('builds 24h reminder', () => {
    const mail = bookingReminderEmail({
      to: 'member@cowork.local',
      memberName: 'Ada',
      spaceName: 'Salle A',
      ...slot,
    });

    expect(mail.subject).toMatch(/Rappel/i);
    expect(mail.text).toMatch(/24 h/i);
  });

  it('builds cancellation email', () => {
    const mail = bookingCancellationEmail({
      to: 'member@cowork.local',
      memberName: 'Ada',
      spaceName: 'Salle A',
      ...slot,
    });

    expect(mail.subject).toMatch(/Annulation/i);
    expect(mail.text).toMatch(/annul/i);
  });

  it('builds modification accepted email', () => {
    const mail = bookingModificationAcceptedEmail({
      to: 'member@cowork.local',
      memberName: 'Ada',
      spaceName: 'Salle A',
      previousStartsAt: new Date('2026-12-01T09:00:00.000Z'),
      previousEndsAt: new Date('2026-12-01T10:00:00.000Z'),
      startsAt: new Date('2026-12-01T14:00:00.000Z'),
      endsAt: new Date('2026-12-01T16:00:00.000Z'),
    });

    expect(mail.subject).toMatch(/Modification.*confirmée/i);
    expect(mail.text).toMatch(/acceptée/i);
    expect(mail.text).toContain('Nouveau créneau');
  });

  it('builds modification rejected email (conflict)', () => {
    const mail = bookingModificationRejectedEmail({
      to: 'member@cowork.local',
      memberName: 'Ada',
      spaceName: 'Salle A',
      requestedStartsAt: slot.startsAt,
      requestedEndsAt: slot.endsAt,
    });

    expect(mail.subject).toMatch(/refusée/i);
    expect(mail.text).toMatch(/conflit/i);
    expect(mail.text).toMatch(/inchangée/i);
  });

  it('builds a meeting invitation without creating an attendee booking', () => {
    const mail = meetingInvitationEmail({
      to: 'grace@cowork.local',
      memberName: 'Grace Hopper',
      organizerName: 'Ada Lovelace',
      spaceName: 'Salle Gamma',
      ...slot,
    });

    expect(mail.subject).toMatch(/Invitation/);
    expect(mail.text).toContain('Ada Lovelace vous invite');
    expect(mail.text).toContain('Salle Gamma');
    expect(mail.text).toMatch(/ne crée pas de réservation/i);
  });

  it('builds meeting invitation cancel and reschedule emails', () => {
    const cancelled = meetingInvitationCancelledEmail({
      to: 'grace@cowork.local',
      memberName: 'Grace',
      organizerName: 'Ada Lovelace',
      spaceName: 'Salle Gamma',
      ...slot,
    });
    expect(cancelled.subject).toMatch(/annulée/i);
    expect(cancelled.text).toMatch(/annulée/);

    const moved = meetingInvitationRescheduledEmail({
      to: 'grace@cowork.local',
      memberName: 'Grace',
      organizerName: 'Ada Lovelace',
      spaceName: 'Salle Gamma',
      previousStartsAt: slot.startsAt,
      previousEndsAt: slot.endsAt,
      startsAt: new Date('2026-12-01T14:00:00.000Z'),
      endsAt: new Date('2026-12-01T16:00:00.000Z'),
    });
    expect(moved.subject).toMatch(/déplacée/i);
    expect(moved.text).toContain('Nouveau créneau');
  });

  it('builds admin notification for new pending member', () => {
    const mail = newMemberPendingEmail({
      to: 'admin@cowork.local',
      memberEmail: 'newbie@cowork.local',
      memberName: 'Bob',
    });

    expect(mail.to).toBe('admin@cowork.local');
    expect(mail.subject).toMatch(/attente/i);
    expect(mail.text).toContain('newbie@cowork.local');
  });

  it('builds registration approved email for the member', () => {
    const mail = registrationApprovedEmail({
      to: 'newbie@cowork.local',
      memberName: 'Bob',
    });

    expect(mail.to).toBe('newbie@cowork.local');
    expect(mail.subject).toMatch(/validée/i);
    expect(mail.text).toMatch(/réserver/i);
  });

  it('builds password reset email with link', () => {
    const mail = passwordResetEmail({
      to: 'member@cowork.local',
      memberName: 'Ada',
      resetUrl: 'https://cowork.local/reset?token=abc',
    });

    expect(mail.subject).toMatch(/mot de passe/i);
    expect(mail.text).toContain('https://cowork.local/reset?token=abc');
  });

  it('requires resetUrl for password reset', () => {
    expect(() => passwordResetEmail({ to: 'a@b.c' })).toThrow(/resetUrl/);
  });

  it('builds email verification link', () => {
    const mail = emailVerificationEmail({
      to: 'newbie@cowork.local',
      memberName: 'Bob',
      verificationUrl: 'https://cowork.local/verify?token=xyz',
    });

    expect(mail.subject).toMatch(/e-mail/i);
    expect(mail.text).toContain('https://cowork.local/verify?token=xyz');
  });
});
