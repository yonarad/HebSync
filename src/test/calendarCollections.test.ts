import { describe, expect, it } from 'vitest';
import { getCollectionRange, HOLIDAY_GROUPS } from '../utils/calendarCollections';

describe('calendar collections', () => {
  it('generates selected groups over the requested period without duplicate keys', () => {
    const range = getCollectionRange(new Date(2026, 0, 1), 3, true, 'he-x-NoNikud', [...HOLIDAY_GROUPS], false);
    expect(range.start).toBe('2026-01-01');
    expect(range.end).toBe('2029-01-01');
    expect(range.items.length).toBeGreaterThan(100);
    expect(new Set(range.items.map(item => item.holidayKey)).size).toBe(range.items.length);
    expect(range.items.every(item => item.date >= range.start && item.date < range.end)).toBe(true);
  });

  it('supports multiple years of weekly readings and empty group selection', () => {
    const today = new Date(2026, 0, 1);
    const readings = getCollectionRange(today, 5, false, 'en', [], true);
    expect(readings.items.length).toBeGreaterThan(230);
    expect(readings.items.every(item => !item.holidayKey)).toBe(true);
    expect(getCollectionRange(today, 1, true, 'en', [], false).items).toEqual([]);
  });

  it('combines special Shabbatot with weekly readings', () => {
    const today = new Date(2026, 0, 1);
    const combined = getCollectionRange(today, 1, true, 'he-x-NoNikud', ['specialShabbat'], true);
    const readings = getCollectionRange(today, 1, true, 'he-x-NoNikud', [], true);
    const special = combined.items.filter(item => item.holidayKey);
    expect(special.length).toBeGreaterThan(0);
    expect(combined.items.length).toBe(readings.items.length + special.length);
    expect(new Set(special.map(item => item.holidayKey)).size).toBe(special.length);
  });
});
