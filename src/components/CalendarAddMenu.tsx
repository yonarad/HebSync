import { useEffect, useRef, useState } from 'react';
import { BookOpen, CalendarDays, FileUp, Plus, Sparkles } from 'lucide-react';

export type CalendarAddAction = 'personal' | 'import' | 'parsha' | 'holidays';

interface Props {
  isRtl: boolean;
  t: (key: string) => string;
  onSelect: (action: CalendarAddAction) => void;
}

export default function CalendarAddMenu({ isRtl, t, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(false); trigger.current?.focus(); };
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const actions = [
    { id: 'personal', label: 'addPersonalAnnual', icon: CalendarDays },
    { id: 'import', label: 'addImportFile', icon: FileUp },
    { id: 'parsha', label: 'exportAnnualParsha', icon: BookOpen },
    { id: 'holidays', label: 'addHolidayCollections', icon: Sparkles },
  ] as const;
  return (
    <>
      {open && <>
        <button type="button" aria-label={t('close')} onClick={close} className="fixed inset-0 z-39 cursor-default" />
        <div id="calendar-add-options" role="group" aria-label={t('addMenuLabel')}
          className={`fixed bottom-20 z-40 w-64 space-y-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900 md:bottom-24 ${isRtl ? 'left-5 md:left-7' : 'right-5 md:right-7'}`}>
          {actions.map(({ id, label, icon: Icon }, index) => (
            <button key={id} type="button" data-testid={`calendar-add-${id}`} autoFocus={index === 0} onClick={() => { close(); onSelect(id); }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-sm font-semibold text-slate-700 hover:bg-blue-50 dark:text-slate-200 dark:hover:bg-blue-950">
              <Icon className="h-5 w-5 shrink-0 text-[#0038A8] dark:text-blue-300" />{t(label)}
            </button>
          ))}
        </div>
      </>}
      <button ref={trigger} data-testid="open-add-event-button" type="button" onClick={() => setOpen(!open)}
        aria-expanded={open} aria-controls={open ? 'calendar-add-options' : undefined} aria-label={t('addMenuLabel')}
        className={`fixed bottom-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#0038A8] px-4 py-3 text-sm font-bold text-white shadow-lg hover:bg-[#002d86] md:bottom-7 md:px-5 md:py-3.5 ${isRtl ? 'left-5 md:left-7' : 'right-5 md:right-7'}`}>
        <Plus className={`h-6 w-6 transition-transform ${open ? 'rotate-45' : ''}`} />
        <span className="hidden sm:inline">{t('addMenuLabel')}</span>
      </button>
    </>
  );
}
