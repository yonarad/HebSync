import { useEffect, useMemo, useRef, useState } from 'react';
import type { Calendar } from '../types/appTypes';
import { createNewCalendar } from '../utils/googleApiEvents';
import { getCollectionRange, HOLIDAY_GROUPS, type HolidayGroup } from '../utils/calendarCollections';
import { exportAnnualParsha } from '../utils/parshaExport';

interface Props {
  mode: 'parsha' | 'holidays';
  calendars: Calendar[];
  isRtl: boolean;
  t: (key: string) => string;
  onClose: () => void;
  onComplete: () => void;
}

const groupLabels: Record<HolidayGroup, string> = {
  holidays: 'collectionHolidays',
  national: 'collectionNational',
  roshChodesh: 'collectionRoshChodesh',
  specialShabbat: 'collectionSpecialShabbat',
  fasts: 'collectionFasts',
};

export default function CalendarCollectionsDialog({ mode, calendars, isRtl, t, onClose, onComplete }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [availableCalendars, setAvailableCalendars] = useState(calendars);
  const [calendarId, setCalendarId] = useState(calendars[0]?.id || '');
  const [years, setYears] = useState(5);
  const [il, setIl] = useState(true);
  const [groups, setGroups] = useState<HolidayGroup[]>(['holidays']);
  const [newCalendarName, setNewCalendarName] = useState('');
  const [creatingCalendar, setCreatingCalendar] = useState(false);
  const [showNewCalendar, setShowNewCalendar] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ completed: number; total: number } | null>(null);
  const [result, setResult] = useState<{ added: number; skipped: number; failed: number } | null>(null);
  const [error, setError] = useState('');
  const [today] = useState(() => new Date());
  const range = useMemo(() => getCollectionRange(today, years, il, isRtl ? 'he-x-NoNikud' : 'en',
    mode === 'holidays' ? groups : ['specialShabbat'], mode === 'parsha'), [today, years, il, isRtl, groups, mode]);
  const resetResult = () => { setResult(null); setError(''); };

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => { dialog?.close(); };
  }, []);

  const createCalendar = async () => {
    if (!newCalendarName.trim() || creatingCalendar) return;
    setCreatingCalendar(true);
    setError('');
    try {
      const calendar = await createNewCalendar(newCalendarName.trim());
      if (!calendar.id) throw new Error('Missing calendar');
      setAvailableCalendars(current => [...current, calendar]);
      setCalendarId(calendar.id);
      setShowNewCalendar(false);
      setNewCalendarName('');
      setResult(null);
      onComplete();
    } catch {
      setError('calendarCollectionCreateError');
    } finally {
      setCreatingCalendar(false);
    }
  };

  const submit = async () => {
    if (!calendarId || busy || !range.items.length) return;
    setBusy(true);
    resetResult();
    try {
      setProgress(null);
      setResult(await exportAnnualParsha(calendarId, range.items, range.start, range.end,
        (completed, total) => setProgress({ completed, total })));
      onComplete();
    } catch {
      setError('parshaExportError');
    } finally {
      setBusy(false);
    }
  };

  const locked = busy || creatingCalendar;
  return (
    <dialog ref={dialogRef} dir={isRtl ? 'rtl' : 'ltr'} aria-labelledby="collection-title"
      onCancel={event => { event.preventDefault(); if (!locked) onClose(); }}
      className="m-auto max-h-[90vh] w-[min(92vw,500px)] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 text-slate-800 shadow-2xl backdrop:bg-slate-950/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <div className="space-y-4">
        <h2 id="collection-title" className="text-xl font-bold">{t(mode === 'parsha' ? 'exportAnnualParsha' : 'addHolidayCollections')}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">{t('calendarCollectionHint')}</p>
        <label className="block text-sm font-semibold">
          {t('parshaExportCalendar')}
          <select value={calendarId} disabled={locked} onChange={event => { setCalendarId(event.target.value); resetResult(); }}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-800">
            {!availableCalendars.length && <option value="">{t('parshaExportNoCalendar')}</option>}
            {availableCalendars.map(calendar => <option key={calendar.id} value={calendar.id}>{calendar.summary}</option>)}
          </select>
        </label>
        {showNewCalendar ? (
          <div className="flex flex-wrap gap-2">
            <input value={newCalendarName} onChange={event => setNewCalendarName(event.target.value)}
              aria-label={t('calendarNameLabel')} placeholder={t('calendarNameLabel')} disabled={locked}
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-transparent p-2 dark:border-slate-700" />
            <button type="button" disabled={locked || !newCalendarName.trim()} onClick={() => void createCalendar()}
              className="rounded-xl bg-blue-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">{t('createCalendarToContinue')}</button>
            <button type="button" disabled={locked} onClick={() => setShowNewCalendar(false)}>{t('cancel')}</button>
          </div>
        ) : (
          <button type="button" disabled={locked} onClick={() => setShowNewCalendar(true)}
            className="text-sm font-semibold text-blue-700 dark:text-blue-300">{t('createCalendarToContinue')}</button>
        )}
        <label className="block text-sm font-semibold">
          {t('collectionPeriod')}
          <select value={years} disabled={locked} onChange={event => { setYears(Number(event.target.value)); resetResult(); }}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-800">
            {[1, 3, 5, 10].map(year => <option key={year} value={year}>{year} {t('collectionYears')}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          {t('parshaReadingRegion')}
          <select value={il ? 'il' : 'diaspora'} disabled={locked} onChange={event => { setIl(event.target.value === 'il'); resetResult(); }}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-800">
            <option value="il">{t('parshaIsrael')}</option>
            <option value="diaspora">{t('parshaDiaspora')}</option>
          </select>
        </label>
        {mode === 'holidays' && <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-semibold">{t('collectionGroups')}</legend>
          {HOLIDAY_GROUPS.filter(group => group !== 'specialShabbat').map(group => <label key={group} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={groups.includes(group)} disabled={locked}
              onChange={event => { setGroups(current => event.target.checked ? [...current, group] : current.filter(item => item !== group)); resetResult(); }} />
            {t(groupLabels[group])}
          </label>)}
        </fieldset>}
        <p className="text-sm">{t('collectionEventCount')} {range.items.length} · {range.start} – {range.end}</p>
        {range.items.length > 0 && <details className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <summary className="cursor-pointer text-sm font-semibold">{t('collectionPreview')}</summary>
          <ul className="mt-2 space-y-1 text-sm">
            {range.items.slice(0, 8).map(item => (
              <li key={item.holidayKey || item.date}>{item.date} · {item.title}</li>
            ))}
          </ul>
        </details>}
        {busy && <p role="status" className="text-sm">{t('parshaExportWorking')} {progress ? `${progress.completed} / ${progress.total}` : ''}</p>}
        {result && <p role="status" className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900 dark:bg-blue-950 dark:text-blue-100">
          {t('parshaAdded')} {result.added} · {t('parshaSkipped')} {result.skipped} · {t('parshaFailed')} {result.failed}
        </p>}
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{t(error)}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" disabled={locked} onClick={onClose} className="rounded-xl px-4 py-2 font-semibold">{t('close')}</button>
          <button type="button" disabled={locked || !calendarId || !range.items.length || Boolean(result && !result.failed)}
            onClick={() => void submit()} className="rounded-xl bg-[#0038A8] px-4 py-2 font-semibold text-white disabled:opacity-60">
            {busy ? t('parshaExportWorking') : t('parshaExportAction')}
          </button>
        </div>
      </div>
    </dialog>
  );
}
