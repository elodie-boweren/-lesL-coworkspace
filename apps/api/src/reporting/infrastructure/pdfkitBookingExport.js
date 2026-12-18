const PDFDocument = require('pdfkit');

const PARIS_DATE = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});
const PARIS_TIME = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const PARIS_STAMP = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  dateStyle: 'short',
  timeStyle: 'short',
});

function memberLabel(row) {
  const name = [row.memberFirstName, row.memberLastName].filter(Boolean).join(' ').trim();
  return name || row.memberEmail || '—';
}

function statusLabel(status) {
  if (status === 'CANCELLED') return 'Annulée';
  if (status === 'CONFIRMED') return 'Confirmée';
  return status ?? '—';
}

function slotLabel(startsAt, endsAt) {
  return `${PARIS_DATE.format(startsAt)}  ${PARIS_TIME.format(startsAt)}–${PARIS_TIME.format(endsAt)}`;
}

function createPdfkitBookingExport() {
  return {
    /**
     * @param {Array<object>} bookings
     * @param {{ generatedAt?: Date }} [options]
     * @returns {Promise<Buffer>}
     */
    render(bookings, { generatedAt = new Date() } = {}) {
      return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 40, size: 'A4' });
        const chunks = [];
        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        doc.fontSize(16).text("CoWork'Space — Réservations", { align: 'left' });
        doc.moveDown(0.3);
        doc
          .fontSize(10)
          .fillColor('#444444')
          .text(
            `Export du ${PARIS_STAMP.format(generatedAt)} · ${bookings.length} réservation${bookings.length > 1 ? 's' : ''}`,
          );
        doc.moveDown();
        doc.fillColor('#111111');

        if (bookings.length === 0) {
          doc.fontSize(11).text('Aucune réservation à exporter.');
        } else {
          for (const booking of bookings) {
            const title = booking.title ? ` · ${booking.title}` : '';
            doc.fontSize(11).text(slotLabel(booking.startsAt, booking.endsAt));
            doc
              .fontSize(10)
              .fillColor('#333333')
              .text(
                `${booking.spaceName} · ${memberLabel(booking)} · ${statusLabel(booking.status)}${title}`,
              );
            doc.fillColor('#111111');
            doc.moveDown(0.6);
          }
        }

        doc.end();
      });
    },
  };
}

module.exports = { createPdfkitBookingExport };
