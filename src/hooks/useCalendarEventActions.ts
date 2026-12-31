import { useState } from 'react';
import {
  deleteEvent,
  deleteRecurringEventScope,
  type RecurringEventActionScope,
  type HebrewSeriesDateChange,
  updateEvent,
  updateRecurringEventScope,
} from '../utils/googleApi';
import type { EventReminderSettings, FallbackChoice, GoogleCalendarEvent } from '../types/appTypes';
import {
  buildGoogleEventReminders,
  DEFAULT_REMINDER_SETTINGS,
  getReminderSettingsFromGoogleEvent,
} from '../utils/googleCalendarReminders';
import {
  formatHebrewYear,
  gematriya,
  gregorianToHebrew,
  requires30thFallbackDecision,
} from '../utils/hebcal';
import { parseHebrewNumeral } from '../utils/hebrewNumerals';

interface UseCalendarEventActionsParams {
  hasWriteAccess: boolean;
  promptForEditingUpgrade: () => void;
  t: (key: string) => string;
  loadCalendarData: () => Promise<void> | void;
  loadEvents: () => Promise<void> | void;
  onDeleteSuccess?: (deletedEvent: GoogleCalendarEvent) => void;
  onUpdateSuccess?: (updatedEvent: GoogleCalendarEvent) => void;
}

export default function useCalendarEventActions({
  hasWriteAccess,
  promptForEditingUpgrade,
  t,
  loadCalendarData,
  loadEvents,
  onDeleteSuccess,
  onUpdateSuccess,
}: UseCalendarEventActionsParams) {
  const [selectedEvent, setSelectedEvent] = useState<GoogleCalendarEvent | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editColorId, setEditColorId] = useState('');
  const [hasColorChanged, setHasColorChanged] = useState(false);
  const [editDesc, setEditDesc] = useState('');
  const [editHebrewYear, setEditHebrewYear] = useState('');
  const [editHebrewMonth, setEditHebrewMonth] = useState('');
  const [editHebrewDay, setEditHebrewDay] = useState('');
  const [editOccurrenceCount, setEditOccurrenceCount] = useState('');
  const [editMissingDateFallback, setEditMissingDateFallback] = useState<FallbackChoice | ''>('');
  const [editHebrewDateChanged, setEditHebrewDateChanged] = useState(false);
  const [editReminderSettings, setEditReminderSettingsState] = useState<EventReminderSettings>(DEFAULT_REMINDER_SETTINGS);
  const [isReminderUnsupported, setIsReminderUnsupported] = useState(false);
  const [hasReminderChanged, setHasReminderChanged] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const handleEventClick = (event: GoogleCalendarEvent): void => {
    const parsedReminders = getReminderSettingsFromGoogleEvent(event.reminders);
    setSelectedEvent(event);
    setEditTitle(event.summary || '');
    setEditColorId(event.colorId || '');
    setHasColorChanged(false);
    setEditDesc(event.description || '');
    const privateProps = event.extendedProperties?.private || {};
    const eventDate = event.start?.date || event.originalStartTime?.date || event.start?.dateTime;
    const inferredDate = eventDate
      ? gregorianToHebrew(new Date(eventDate.length === 10 ? `${eventDate}T12:00:00` : eventDate))
      : null;
    const legacySpecialDate = inferLegacySpecialDate(event.description || '');
    const originalYear = Number(privateProps.originalHebrewYear || inferredDate?.getFullYear());
    setEditHebrewYear(Number.isFinite(originalYear) && originalYear > 0 ? formatHebrewYear(originalYear) : '');
    setEditHebrewMonth(privateProps.originalHebrewMonth || legacySpecialDate.month || inferredDate?.getMonthName() || '');
    const originalDay = Number(privateProps.originalHebrewDay || (legacySpecialDate.month ? '30' : inferredDate?.getDate()));
    setEditHebrewDay(Number.isInteger(originalDay) && originalDay > 0 ? gematriya(originalDay) : '');
    setEditOccurrenceCount('');
    setEditMissingDateFallback(privateProps.missingDateFallback || legacySpecialDate.fallback || '');
    setEditHebrewDateChanged(false);
    setEditReminderSettingsState(parsedReminders.settings);
    setIsReminderUnsupported(parsedReminders.isUnsupported);
    setHasReminderChanged(false);
    setIsEditing(false);
  };

  const changeEditColor = (colorId: string): void => {
    setEditColorId(colorId);
    setHasColorChanged(true);
  };

  const setEditReminderSettings = (settings: EventReminderSettings): void => {
    setEditReminderSettingsState(settings);
    setIsReminderUnsupported(false);
    setHasReminderChanged(true);
  };

  const handleDelete = async (
    scope: RecurringEventActionScope = 'single',
    options: { skipConfirm?: boolean } = {},
  ): Promise<void> => {
    if (!hasWriteAccess) {
      promptForEditingUpgrade();
      return;
    }
    if (!selectedEvent?.calendarId || !selectedEvent?.id) return;
    if (!options.skipConfirm && !window.confirm(t('deleteEventConfirm'))) return;
    setIsDeleting(true);
    try {
      const deletedEvent = selectedEvent;
      if (scope === 'single') {
        await deleteEvent(selectedEvent.calendarId, selectedEvent.id);
      } else {
        await deleteRecurringEventScope(selectedEvent, scope);
      }
      setSelectedEvent(null);
      onDeleteSuccess?.(deletedEvent);
      await loadCalendarData();
      await loadEvents();
    } catch {
      alert(t('deleteEventError'));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleUpdate = async (
    scope: RecurringEventActionScope = 'single',
  ): Promise<void> => {
    if (!hasWriteAccess || !selectedEvent) {
      if (!hasWriteAccess) {
        promptForEditingUpgrade();
      }
      return;
    }
    if (!selectedEvent.calendarId || !selectedEvent.id) return;

    setIsUpdating(true);
    try {
      const eventBeforeUpdate = selectedEvent;
      const updates: Partial<GoogleCalendarEvent> = {
        summary: editTitle,
        description: editDesc,
      };
      if (hasColorChanged) updates.colorId = editColorId || null;
      if (hasReminderChanged) {
        updates.reminders = buildGoogleEventReminders(editReminderSettings);
      }
      let hebrewDateChange: HebrewSeriesDateChange | undefined;
      const isHebrewSeries = Boolean(
        eventBeforeUpdate.extendedProperties?.private?.appIdentifier === 'MyHebrewCalendar' &&
        (eventBeforeUpdate.recurringEventId || eventBeforeUpdate.recurrence?.length),
      );
      const year = parseHebrewNumeral(editHebrewYear, true);
      const day = parseHebrewNumeral(editHebrewDay);
      const dateWasEdited = isHebrewSeries && (editHebrewDateChanged || Boolean(editOccurrenceCount));
      if (dateWasEdited) {
        if (year === null || !Number.isInteger(year) || year < 1 || day === null || !Number.isInteger(day) || day < 1 || day > 30 || !editHebrewMonth) {
          throw new Error('Invalid Hebrew date');
        }
        const needsFallback = requires30thFallbackDecision(editHebrewMonth, day);
        if (needsFallback && !editMissingDateFallback) {
          throw new Error('Choose how to handle missing Hebrew dates');
        }
        const requestedCount = editOccurrenceCount ? Number(editOccurrenceCount) : undefined;
        if (requestedCount !== undefined && (!Number.isInteger(requestedCount) || requestedCount < 1)) {
          throw new Error('Occurrence count must be a positive whole number');
        }
        hebrewDateChange = {
          year,
          month: editHebrewMonth,
          day,
          fallback: (editMissingDateFallback || 'skip') as FallbackChoice,
          occurrenceCount: requestedCount,
        };
      }
      let updatedEvent: GoogleCalendarEvent;
      if (scope === 'single') {
        updatedEvent = await updateEvent(selectedEvent.calendarId, selectedEvent.id, updates);
      } else {
        updatedEvent = hebrewDateChange
          ? await updateRecurringEventScope(selectedEvent, updates, scope, hebrewDateChange)
          : await updateRecurringEventScope(selectedEvent, updates, scope);
      }
      setIsEditing(false);
      setSelectedEvent(null);
      onUpdateSuccess?.({
        ...eventBeforeUpdate,
        ...updatedEvent,
        summary: updatedEvent.summary ?? updates.summary ?? eventBeforeUpdate.summary,
        description:
          updatedEvent.description ?? updates.description ?? eventBeforeUpdate.description,
        reminders: updatedEvent.reminders ?? updates.reminders ?? eventBeforeUpdate.reminders,
      });
      await loadCalendarData();
    } catch {
      alert(t('updateEventError'));
    } finally {
      setIsUpdating(false);
    }
  };

  return {
    editDesc,
    editColorId,
    changeEditColor,
    editHebrewDay,
    editHebrewMonth,
    editHebrewYear,
    editHebrewDateChanged,
    editMissingDateFallback,
    editOccurrenceCount,
    editReminderSettings,
    editTitle,
    handleDelete,
    handleEventClick,
    handleUpdate,
    isDeleting,
    isEditing,
    isReminderUnsupported,
    isUpdating,
    selectedEvent,
    setEditDesc,
    setEditHebrewDay,
    setEditHebrewMonth,
    setEditHebrewYear,
    setEditHebrewDateChanged,
    setEditMissingDateFallback,
    setEditOccurrenceCount,
    setEditReminderSettings,
    setEditTitle,
    setIsEditing,
    setSelectedEvent,
  };
}

function inferLegacySpecialDate(description: string): {
  month: string;
  fallback: FallbackChoice | '';
} {
  const monthLabels: Record<string, string> = {
    Cheshvan: '\u05d7\u05e9\u05d5\u05d5\u05df',
    Kislev: '\u05db\u05e1\u05dc\u05d5',
    'Adar I': '\u05d0\u05d3\u05e8 \u05d0\u05f3',
  };
  const month = Object.entries(monthLabels).find(([, label]) =>
    description.includes(`\u05ea\u05d0\u05e8\u05d9\u05da \u05de\u05d9\u05d5\u05d7\u05d3: \u05dc\u05f3 \u05d1${label}`),
  )?.[0] || '';
  let fallback: FallbackChoice | '' = '';
  if (description.includes('\u05de\u05d5\u05e7\u05d3\u05dd \u05dc\u05db')) fallback = '29th';
  else if (description.includes('\u05e0\u05d3\u05d7\u05d4 \u05dc\u05d0')) fallback = '1st';
  else if (description.includes('\u05d0\u05d5\u05ea\u05d4 \u05e9\u05e0\u05d4 \u05de\u05d3\u05d5\u05dc\u05d2\u05ea')) fallback = 'skip';
  return { month, fallback };
}
