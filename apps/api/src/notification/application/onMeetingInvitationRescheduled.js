const { meetingInvitationRescheduledEmail } = require('./mailTemplates');

function createOnMeetingInvitationRescheduled({ emailSender }) {
  return async function onMeetingInvitationRescheduled(event) {
    for (const invitee of event.invitees ?? []) {
      await emailSender.send(
        meetingInvitationRescheduledEmail({
          to: invitee.email,
          memberName: invitee.memberName,
          organizerName: event.organizerName,
          spaceName: event.spaceName,
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          previousStartsAt: event.previousStartsAt,
          previousEndsAt: event.previousEndsAt,
          title: event.title,
        }),
      );
    }
  };
}

module.exports = { createOnMeetingInvitationRescheduled };
