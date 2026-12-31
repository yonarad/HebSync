export const EVENT_COLORS = [
  { id: '1', hex: '#7986cb', name: 'lavender' },
  { id: '2', hex: '#33b679', name: 'sage' },
  { id: '3', hex: '#8e24aa', name: 'grape' },
  { id: '4', hex: '#e67c73', name: 'flamingo' },
  { id: '5', hex: '#f6bf26', name: 'banana' },
  { id: '6', hex: '#f4511e', name: 'tangerine' },
  { id: '7', hex: '#039be5', name: 'peacock' },
  { id: '8', hex: '#616161', name: 'graphite' },
  { id: '9', hex: '#3f51b5', name: 'blueberry' },
  { id: '10', hex: '#0b8043', name: 'basil' },
  { id: '11', hex: '#d50000', name: 'tomato' },
] as const;

interface Props {
  value: string;
  onChange: (value: string) => void;
  t: (key: string) => string;
}

export default function EventColorPicker({ value, onChange, t }: Props) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-bold text-slate-700 dark:text-slate-200">{t('eventColor')}</legend>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={!value} onClick={() => onChange('')}
          className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${!value ? 'border-blue-600 text-blue-700 dark:text-blue-300' : 'border-slate-300 text-slate-600 dark:text-slate-300'}`}>
          {t('calendarDefaultColor')}
        </button>
        {EVENT_COLORS.map(({ id, hex, name }) => (
          <button key={id} type="button" aria-label={t('eventColor_' + name)} title={t('eventColor_' + name)}
            aria-pressed={value === id} onClick={() => onChange(id)}
            className={`h-7 w-7 rounded-full border-2 border-white shadow-sm dark:border-slate-800 ${value === id ? 'ring-2 ring-blue-600 ring-offset-1' : 'hover:ring-2 hover:ring-slate-400'}`}
            style={{ backgroundColor: hex }} />
        ))}
      </div>
    </fieldset>
  );
}
