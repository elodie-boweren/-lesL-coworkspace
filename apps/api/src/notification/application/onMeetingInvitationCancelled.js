const { meetingInvitationCancelledEmail } = require('./mailTemplates');

function createOnMeetingInvitationCancelled({ emailSender }) {
  return async function onMeetingInvitationCancelled(event) {
    for (const invitee of event.invitees ?? []) {
      await emailSender.send(
        meetingInvitationCancelledEmail({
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

module.exports = { createOnMeetingInvitationCancelled };
