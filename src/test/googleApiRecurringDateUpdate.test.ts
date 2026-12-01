import { beforeEach, describe, expect, it, vi } from 'vitest';

const { fetchEvent, updateEvent } = vi.hoisted(() => ({
  fetchEvent: vi.fn(),
  updateEvent: vi.fn(),
}));

vi.mock('../utils/googleApiEvents', () => ({
  createGoogleEvent: vi.fn(),
  deleteEvent: vi.fn(),
  fetchEvent,
  updateEvent,
}));

import { updateRecurringEventScope } from '../utils/googleApiRecurring';

describe('updateRecurringEventScope Hebrew date changes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('recalculates the series and keeps its current occurrence count by default', async () => {
    fetchEvent.mockResolvedValue({
      id: 'series-1',
      calendarId: 'calendar-1',
      summary: 'Birthday',
      start: { date: '2026-04-02' },
      end: { date: '2026-04-02' },
      recurrence: ['RDATE;VALUE=DATE:20270422,20280411'],
      extendedProperties: {
        private: { appIdentifier: 'MyHebrewCalendar', eventID: 'stable-id' },
      },
    });
    updateEvent.mockResolvedValue({ id: 'series-1', summary: 'Birthday updated' });

    await updateRecurringEventScope(
      { id: 'instance-1', recurringEventId: 'series-1', calendarId: 'calendar-1' },
      { summary: 'Birthday updated' },
      'series',
      { year: 5787, month: 'Iyyar', day: 10, fallback: 'skip' },
    );

    expect(updateEvent).toHaveBeenCalledOnce();
    const [, seriesId, patch] = updateEvent.mock.calls[0];
    expect(seriesId).toBe('series-1');
    expect(patch.summary).toBe('Birthday updated');
    expect(patch.start.date).toBe('2027-05-17');
    expect(patch.recurrence).toHaveLength(1);
    expect(patch.recurrence[0]).toMatch(/^RDATE;VALUE=DATE:/);
    expect(patch.extendedProperties.private).toMatchObject({
      appIdentifier: 'MyHebrewCalendar',
      eventID: 'stable-id',
      originalHebrewYear: '5787',
      originalHebrewMonth: 'Iyyar',
      originalHebrewDay: '10',
      missingDateFallback: 'skip',
      occurrenceCount: '3',
    });
  });

  it('uses an explicitly requested new occurrence count', async () => {
    fetchEvent.mockResolvedValue({
      id: 'series-1',
      calendarId: 'calendar-1',
      start: { date: '2026-04-02' },
      recurrence: ['RDATE;VALUE=DATE:20270422,20280411'],
    });
    updateEvent.mockResolvedValue({ id: 'series-1' });

    await updateRecurringEventScope(
      { id: 'series-1', calendarId: 'calendar-1', recurrence: ['RDATE;VALUE=DATE:20270422'] },
      {},
      'series',
      { year: 5787, month: 'Iyyar', day: 10, fallback: 'skip', occurrenceCount: 2 },
    );

    const [, , patch] = updateEvent.mock.calls[0];
    expect(patch.extendedProperties.private.occurrenceCount).toBe('2');
    expect(patch.recurrence).toHaveLength(1);
  });
});
