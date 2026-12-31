import { getHolidayDetails } from './hebcalHolidayUtils';
import { getParshaExportRange, type ParshaExportItem } from './parshaExport';

export const HOLIDAY_GROUPS = ['holidays', 'national', 'roshChodesh', 'specialShabbat', 'fasts'] as const;
export type HolidayGroup = typeof HOLIDAY_GROUPS[number];

export function getCollectionRange(today: Date, years: number, il: boolean, locale: string,
  groups: HolidayGroup[], includeParsha: boolean) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  const end = new Date(start.getFullYear() + years, start.getMonth(), start.getDate(), 12);
  const key = (date: Date) => [
    date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0'),
  ].join('-');
  const items: ParshaExportItem[] = includeParsha
    ? getParshaExportRange(start, il, locale, years).items
    : [];
  if (groups.length) {
    for (const day = new Date(start); day < end; day.setDate(day.getDate() + 1)) {
      const details = getHolidayDetails(day, {
        il, locale,
        includeHolidayEvents: groups.includes('holidays'),
        includeNationalHolidays: groups.includes('national'),
        includeRoshChodesh: groups.includes('roshChodesh'),
        includeSpecialShabbat: groups.includes('specialShabbat'),
        includeFasts: groups.includes('fasts'),
      });
      const next = new Date(day);
      next.setDate(next.getDate() + 1);
      for (const detail of details) {
        items.push({
          date: key(day), endDate: key(next), title: detail.title, url: detail.url,
          holidayKey: key(day) + '|' + detail.key,
        });
      }
    }
  }
  items.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  return { start: key(start), end: key(end), items };
}
