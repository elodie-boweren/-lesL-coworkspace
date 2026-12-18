const { createExportBookingsPdf } = require('../src/reporting/application/exportBookingsPdf');
const {
  createPdfkitBookingExport,
} = require('../src/reporting/infrastructure/pdfkitBookingExport');

describe('ExportBookingsPdf (acceptance AD-A04)', () => {
  it('renders a PDF buffer named after the export day', async () => {
    const exportBookingsPdf = createExportBookingsPdf({
      bookingExport: {
        async listAll() {
          return [
            {
              startsAt: new Date('2027-03-15T09:00:00.000Z'),
              endsAt: new Date('2027-03-15T10:00:00.000Z'),
              status: 'CONFIRMED',
              title: 'Daily',
              spaceName: 'Salle Gamma',
              memberEmail: 'ada@example.com',
              memberFirstName: 'Ada',
              memberLastName: 'Lovelace',
            },
          ];
        },
      },
      pdfRenderer: createPdfkitBookingExport(),
      now: () => new Date('2026-12-18T10:00:00.000Z'),
    });

    const file = await exportBookingsPdf();

    expect(file.contentType).toBe('application/pdf');
    expect(file.filename).toBe('reservations-2026-12-18.pdf');
    expect(Buffer.isBuffer(file.buffer)).toBe(true);
    expect(file.buffer.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('still produces a PDF when there are no bookings', async () => {
    const exportBookingsPdf = createExportBookingsPdf({
      bookingExport: {
        async listAll() {
          return [];
        },
      },
      pdfRenderer: createPdfkitBookingExport(),
      now: () => new Date('2026-12-18T10:00:00.000Z'),
    });

    const file = await exportBookingsPdf();
    expect(file.buffer.subarray(0, 4).toString()).toBe('%PDF');
  });
});
