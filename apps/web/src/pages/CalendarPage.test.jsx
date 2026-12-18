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

function mockCalendarFetch({ bookResult, recurringResult, bookStatus = 201 } = {}) {
  return vi.fn().mockImplementation((url, options) => {
    const path = String(url);
    if (path.includes('/availability/week')) {
      return Promise.resolve(jsonResponse(WEEK));
    }
    if (path.includes('/spaces')) {
      return Promise.resolve(jsonResponse(SPACES));
    }
    if (path.includes('/members/directory')) {
      return Promise.resolve(
        jsonResponse([
          { id: 'colleague-1', firstName: 'Grace', lastName: 'Hopper' },
          { id: 'colleague-2', firstName: 'Alan', lastName: 'Turing' },
        ]),
      );
    }
    if (path === '/api/bookings/recurring' && options?.method === 'POST') {
      return Promise.resolve(
        jsonResponse(
          recurringResult ?? {
            recurringBookingId: 'series-1',
            created: [{ id: 'b1' }, { id: 'b2' }, { id: 'b3' }, { id: 'b4' }],
            conflicts: [{ date: '2027-03-22', code: 'SLOT_ALREADY_BOOKED' }],
          },
          bookStatus,
        ),
      );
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

async function selectMondayMorningSlot() {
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
  return screen.getByRole('form', { name: /réserver salle gamma/i });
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

    const form = await selectMondayMorningSlot();
    expect(screen.getByText('nouveau créneau')).toBeInTheDocument();
    expect(within(form).getByLabelText(/^date$/i)).toHaveValue('15/03/2027');
    expect(within(form).getByLabelText(/^récurrence$/i)).toHaveValue('NONE');
    expect(within(form).getByLabelText(/événement privé/i)).toBeChecked();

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
        visibility: 'PRIVATE',
      }),
    );
  });

  it('lets the organizer invite colleagues when booking a meeting room', async () => {
    const fetchMock = mockCalendarFetch();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithRouter('/calendrier', { member: MEMBER });

    const form = await selectMondayMorningSlot();
    expect(await within(form).findByText('Grace Hopper')).toBeInTheDocument();
    await user.click(within(form).getByRole('checkbox', { name: /grace hopper/i }));
    await user.click(within(form).getByRole('button', { name: /confirmer la réservation/i }));

    const bookCall = fetchMock.mock.calls.find(
      ([url, options]) => url === '/api/bookings' && options?.method === 'POST',
    );
    expect(JSON.parse(bookCall[1].body).inviteeIds).toEqual(['colleague-1']);
  });

  it('posts a weekly series with conflicts reported', async () => {
    const fetchMock = mockCalendarFetch();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWithRouter('/calendrier', { member: MEMBER });

    const form = await selectMondayMorningSlot();
    await user.selectOptions(within(form).getByLabelText(/^récurrence$/i), 'WEEKLY');
    expect(within(form).getByLabelText(/^récurrence$/i)).toHaveDisplayValue(/tous les lundis/i);
    const untilField = within(form).getByRole('textbox', { name: /^jusqu'au$/i });
    await user.clear(untilField);
    await user.type(untilField, '12/04/2027');
    await user.click(within(form).getByLabelText(/ouvert aux autres membres/i));
    await user.click(within(form).getByRole('button', { name: /confirmer la réservation/i }));

    expect(await screen.findByText(/4 réservations créées/i)).toBeInTheDocument();
    expect(screen.getByText(/1 créneau en conflit a été ignoré/i)).toBeInTheDocument();

    const recurringCall = fetchMock.mock.calls.find(
      ([url, options]) => url === '/api/bookings/recurring' && options?.method === 'POST',
    );
    expect(recurringCall).toBeTruthy();
    expect(JSON.parse(recurringCall[1].body)).toEqual({
      spaceId: 'room-1',
      frequency: 'WEEKLY',
      weekday: 1,
      slotStart: expect.stringMatching(/^\d{2}:\d{2}$/),
      slotEnd: expect.stringMatching(/^\d{2}:\d{2}$/),
      startDate: '2027-03-15',
      endDate: '2027-04-12',
      visibility: 'PUBLIC',
    });
  });
});
