import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonResponse, MEMBER, renderWithRouter } from '../test/renderWithRouter.jsx';

const SPACES = [
  {
    id: 'room-1',
    name: 'Salle Gamma',
    spaceType: 'MEETING_ROOM',
    capacity: 12,
    equipment: [{ id: 'eq-1', label: 'vidéoprojecteur' }],
  },
];

const WEEK = {
  spaceId: 'room-1',
  weekStart: '2027-03-15',
  weekEnd: '2027-03-20',
  slots: [
    {
      startsAt: '2027-03-16T09:00:00.000Z',
      endsAt: '2027-03-16T10:00:00.000Z',
      kind: 'BUSY',
    },
    {
      startsAt: '2027-03-17T08:00:00.000Z',
      endsAt: '2027-03-17T10:00:00.000Z',
      kind: 'MINE',
    },
  ],
};

function mockCalendarFetch({ bookResult, bookStatus = 201 } = {}) {
  return vi.fn().mockImplementation((url, options) => {
    const path = String(url);
    if (path.includes('/availability/week')) {
      return Promise.resolve(jsonResponse(WEEK));
    }
    if (path.includes('/spaces')) {
      return Promise.resolve(jsonResponse(SPACES));
    }
    if (path === '/api/bookings' && options?.method === 'POST') {
      return Promise.resolve(
        jsonResponse(
          bookResult ?? {
            id: 'booking-1',
            spaceId: 'room-1',
            memberId: MEMBER.id,
            status: 'CONFIRMED',
          },
          bookStatus,
        ),
      );
    }
    return Promise.resolve(jsonResponse({}));
  });
}

describe('CalendarPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2027-03-17T10:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads weekly availability for the selected space', async () => {
    const fetchMock = mockCalendarFetch();
    vi.stubGlobal('fetch', fetchMock);
    renderWithRouter('/calendrier', { member: MEMBER });

    expect(await screen.findByRole('heading', { name: /semaine du/i })).toBeInTheDocument();
    expect(await screen.findByText(/10:00–11:00/)).toBeInTheDocument();
    expect(screen.getByText(/09:00–11:00/)).toBeInTheDocument();

    const availabilityCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes('/availability/week'),
    );
    expect(availabilityCall?.[0]).toContain('spaceId=room-1');
    expect(availabilityCall?.[0]).toContain('weekStart=2027-03-15');
  });

  it('opens the book form from a grid selection and posts a booking', async () => {
    const fetchMock = mockCalendarFetch();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithRouter('/calendrier', { member: MEMBER });

    await screen.findByText(/10:00–11:00/);
    const column = screen.getByTestId('day-column-2027-03-15');
    vi.spyOn(column, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      left: 0,
      bottom: 275,
      right: 100,
      width: 100,
      height: 275,
      x: 0,
      y: 0,
      toJSON() {},
    });

    fireEvent.mouseDown(column, { clientY: 55, button: 0 });
    fireEvent.mouseUp(column, { clientY: 55, button: 0 });

    expect(screen.getByText('nouveau créneau')).toBeInTheDocument();
    const form = screen.getByRole('form', { name: /réserver salle gamma/i });
    expect(within(form).getByLabelText(/^date$/i)).toHaveValue('15/03/2027');

    await user.click(within(form).getByRole('button', { name: /confirmer la réservation/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/réservation confirmée/i);
    const bookCall = fetchMock.mock.calls.find(
      ([url, options]) => url === '/api/bookings' && options?.method === 'POST',
    );
    expect(bookCall).toBeTruthy();
    expect(JSON.parse(bookCall[1].body)).toEqual(
      expect.objectContaining({
        spaceId: 'room-1',
        startsAt: expect.stringMatching(/T/),
        endsAt: expect.stringMatching(/T/),
      }),
    );
  });
});
