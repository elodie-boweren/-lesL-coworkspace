const {
  bookingConfirmationEmail,
  bookingReminderEmail,
  bookingCancellationEmail,
  newMemberPendingEmail,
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
});
