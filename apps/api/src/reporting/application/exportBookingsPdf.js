/**
 * ExportBookingsPdf — admin report of every booking (AD-A04).
 */
function createExportBookingsPdf({ bookingExport, pdfRenderer, now = () => new Date() }) {
  return async function exportBookingsPdf() {
    const bookings = await bookingExport.listAll();
    const generatedAt = now();
    const buffer = await pdfRenderer.render(bookings, { generatedAt });
    const stamp = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(generatedAt);
    return {
      buffer,
      filename: `reservations-${stamp}.pdf`,
      contentType: 'application/pdf',
    };
  };
}

module.exports = { createExportBookingsPdf };
