const { meetingInvitationEmail } = require('./mailTemplates');

function createOnMeetingInvitationSent({ emailSender }) {
  return async function onMeetingInvitationSent(event) {
    for (const invitee of event.invitees ?? []) {
      await emailSender.send(
        meetingInvitationEmail({
          to: invitee.email,
          memberName: invitee.memberName,
          organizerName: event.organizerName,
          spaceName: event.spaceName,
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          title: event.title,
        }),
      );
    }
  };
}

module.exports = { createOnMeetingInvitationSent };
