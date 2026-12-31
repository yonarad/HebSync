import { getShabbatParshaDetail } from './hebcalHolidayUtils';
import { createGoogleEvent, fetchEventsInRange } from './googleApiEvents';

export interface ParshaExportItem {
  date: string;
  endDate: string;
  title: string;
  url?: string;
  holidayKey?: string;
}

function localDateKey(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')].join('-');
}

export function getParshaExportRange(today = new Date(), il = true, locale = 'he-x-NoNikud', years = 1) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  const end = new Date(start.getFullYear() + years, start.getMonth(), start.getDate(), 12);
  const items: ParshaExportItem[] = [];
  for (const day = new Date(start); day < end; day.setDate(day.getDate() + 1)) {
    if (day.getDay() !== 6) continue;
    const detail = getShabbatParshaDetail(day, { il, locale });
    if (!detail) continue;
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    items.push({ date: localDateKey(day), endDate: localDateKey(next), title: detail.title, url: detail.url });
  }
  return { start: localDateKey(start), end: localDateKey(end), items };
}

export async function exportAnnualParsha(calendarId: string, items: ParshaExportItem[],
  start: string, end: string, onProgress?: (completed: number, total: number) => void): Promise<{ added: number; skipped: number; failed: number }> {
  const existing = await fetchEventsInRange(
    new Date(start + 'T00:00:00').toISOString(), new Date(end + 'T00:00:00').toISOString(), [calendarId],
  );
  const savedDates = new Set(existing.flatMap(event => {
    const props = event.extendedProperties?.private;
    if (props?.hebSyncType === 'weeklyParsha' && props.parshaDate) return [props.parshaDate];
    if (props?.hebSyncType === 'calendarHoliday' && props.holidayKey) return [props.holidayKey];
    return [];
  }));
  const pending = items.filter(item => !savedDates.has(item.holidayKey || item.date));
  let added = 0;
  let failed = 0;
  onProgress?.(0, pending.length);
  for (let i = 0; i < pending.length; i += 5) {
    const results = await Promise.allSettled(pending.slice(i, i + 5).map(item =>
      createGoogleEvent(calendarId, {
        summary: item.title,
        description: item.url || '',
        start: { date: item.date },
        end: { date: item.endDate },
        extendedProperties: { private: item.holidayKey
          ? { hebSyncType: 'calendarHoliday', holidayKey: item.holidayKey }
          : { hebSyncType: 'weeklyParsha', parshaDate: item.date } },
      }),
    ));
    added += results.filter(result => result.status === 'fulfilled').length;
    failed += results.filter(result => result.status === 'rejected').length;
    onProgress?.(Math.min(i + 5, pending.length), pending.length);
  }
  return { added, skipped: items.length - pending.length, failed };
}
