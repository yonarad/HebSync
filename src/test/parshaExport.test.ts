import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createGoogleEvent, fetchEventsInRange } from '../utils/googleApiEvents';
import { exportAnnualParsha, getParshaExportRange } from '../utils/parshaExport';

vi.mock('../utils/googleApiEvents', () => ({
  createGoogleEvent: vi.fn(),
  fetchEventsInRange: vi.fn(),
}));

describe('annual weekly readings', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('generates Saturday readings with exclusive all-day end dates', () => {
    const range = getParshaExportRange(new Date(2026, 11, 24), true);
    expect(range.start).toBe('2026-12-24');
    expect(range.end).toBe('2027-12-24');
    expect(range.items.length).toBeGreaterThan(45);
    for (const item of range.items) {
      expect(new Date(item.date + 'T12:00:00').getDay()).toBe(6);
      expect(new Date(item.endDate + 'T12:00:00').getDay()).toBe(0);
      expect(item.title).toBeTruthy();
    }
  });

  it('skips existing readings and reports individual failures', async () => {
    const range = getParshaExportRange(new Date(2026, 11, 24));
    const items = range.items.slice(0, 3);
    vi.mocked(fetchEventsInRange).mockResolvedValue([
      { extendedProperties: { private: { hebSyncType: 'weeklyParsha', parshaDate: items[0].date } } },
    ]);
    vi.mocked(createGoogleEvent).mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('failed'));
    expect(await exportAnnualParsha('calendar', items, range.start, range.end))
      .toEqual({ added: 1, skipped: 1, failed: 1 });
    expect(createGoogleEvent).toHaveBeenCalledTimes(2);
    expect(createGoogleEvent).toHaveBeenCalledWith('calendar', expect.objectContaining({
      start: { date: items[1].date },
      end: { date: items[1].endDate },
    }));
  });

  it('does not create events when the existing-event check fails', async () => {
    vi.mocked(fetchEventsInRange).mockRejectedValue(new Error('unavailable'));
    const range = getParshaExportRange(new Date(2026, 11, 24));
    await expect(exportAnnualParsha('calendar', range.items, range.start, range.end)).rejects.toThrow();
    expect(createGoogleEvent).not.toHaveBeenCalled();
  });
});
