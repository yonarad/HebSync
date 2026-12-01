import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import useCalendarEventActions from '../hooks/useCalendarEventActions';
import {
  deleteEvent,
  deleteRecurringEventScope,
  updateEvent,
  updateRecurringEventScope,
} from '../utils/googleApi';

vi.mock('../utils/googleApi', () => ({
  deleteEvent: vi.fn(),
  deleteRecurringEventScope: vi.fn(),
  updateEvent: vi.fn(),
  updateRecurringEventScope: vi.fn(),
}));

describe('useCalendarEventActions', () => {
  const promptForEditingUpgrade = vi.fn();
  const loadCalendarData = vi.fn(async () => {});
  const loadEvents = vi.fn(async () => {});
  const onDeleteSuccess = vi.fn();
  const onUpdateSuccess = vi.fn();
  const t = (key: string) => key;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('prompts for an editing upgrade before deleting without write access', async () => {
    const { result } = renderHook(() =>
      useCalendarEventActions({
        hasWriteAccess: false,
        promptForEditingUpgrade,
        t,
        loadCalendarData,
        loadEvents,
        onDeleteSuccess,
        onUpdateSuccess,
      }),
    );

    await act(async () => {
      await result.current.handleDelete();
    });

    expect(promptForEditingUpgrade).toHaveBeenCalledTimes(1);
    expect(deleteEvent).not.toHaveBeenCalled();
  });

  it('deletes an event and refreshes data when confirmed', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.mocked(deleteEvent).mockResolvedValueOnce(undefined);

    const { result } = renderHook(() =>
      useCalendarEventActions({
        hasWriteAccess: true,
        promptForEditingUpgrade,
        t,
        loadCalendarData,
        loadEvents,
        onDeleteSuccess,
        onUpdateSuccess,
      }),
    );

    act(() => {
      result.current.handleEventClick({
        id: 'evt1',
        calendarId: 'cal1',
        summary: 'Original title',
        description: 'Original description',
      });
    });

    await act(async () => {
      await result.current.handleDelete();
    });

    expect(deleteEvent).toHaveBeenCalledWith('cal1', 'evt1');
    expect(onDeleteSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'evt1', calendarId: 'cal1' }),
    );
    expect(loadCalendarData).toHaveBeenCalledTimes(1);
    expect(loadEvents).toHaveBeenCalledTimes(1);
    expect(result.current.selectedEvent).toBeNull();
    expect(result.current.isDeleting).toBe(false);
  });

  it('updates the selected event with edited values', async () => {
    vi.mocked(updateEvent).mockResolvedValueOnce({
      id: 'evt1',
      calendarId: 'cal1',
      summary: 'Updated title',
      description: 'Updated description',
    } as never);

    const { result } = renderHook(() =>
      useCalendarEventActions({
        hasWriteAccess: true,
        promptForEditingUpgrade,
        t,
        loadCalendarData,
        loadEvents,
        onDeleteSuccess,
        onUpdateSuccess,
      }),
    );

    act(() => {
      result.current.handleEventClick({
        id: 'evt1',
        calendarId: 'cal1',
        summary: 'Original title',
        description: 'Original description',
      });
      result.current.setIsEditing(true);
      result.current.setEditTitle('Updated title');
      result.current.setEditDesc('Updated description');
    });

    await act(async () => {
      await result.current.handleUpdate();
    });

    expect(updateEvent).toHaveBeenCalledWith('cal1', 'evt1', {
      summary: 'Updated title',
      description: 'Updated description',
    });
    expect(onUpdateSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'evt1',
        calendarId: 'cal1',
        summary: 'Updated title',
        description: 'Updated description',
      }),
    );
    expect(loadCalendarData).toHaveBeenCalledTimes(1);
    expect(result.current.selectedEvent).toBeNull();
    expect(result.current.isEditing).toBe(false);
  });

  it('updates reminder settings when they are edited', async () => {
    vi.mocked(updateEvent).mockResolvedValueOnce({
      id: 'evt1',
      calendarId: 'cal1',
      summary: 'Updated title',
      reminders: {
        useDefault: false,
        overrides: [{ method: 'popup', minutes: 180 }],
      },
    } as never);

    const { result } = renderHook(() =>
      useCalendarEventActions({
        hasWriteAccess: true,
        promptForEditingUpgrade,
        t,
        loadCalendarData,
        loadEvents,
        onDeleteSuccess,
        onUpdateSuccess,
      }),
    );

    act(() => {
      result.current.handleEventClick({
        id: 'evt1',
        calendarId: 'cal1',
        summary: 'Original title',
      });
      result.current.setEditTitle('Updated title');
      result.current.setEditReminderSettings({
        mode: 'custom',
        method: 'popup',
        daysBefore: 1,
        hour: 21,
      });
    });

    await act(async () => {
      await result.current.handleUpdate();
    });

    expect(updateEvent).toHaveBeenCalledWith('cal1', 'evt1', {
      summary: 'Updated title',
      description: '',
      reminders: {
        useDefault: false,
        overrides: [{ method: 'popup', minutes: 180 }],
      },
    });
  });

  it('does not overwrite unsupported reminder settings unless reminders are edited', async () => {
    const existingReminders = {
      useDefault: false,
      overrides: [
        { method: 'popup' as const, minutes: 180 },
        { method: 'email' as const, minutes: 1440 },
      ],
    };
    vi.mocked(updateEvent).mockResolvedValueOnce({
      id: 'evt1',
      calendarId: 'cal1',
      summary: 'Updated title',
    } as never);

    const { result } = renderHook(() =>
      useCalendarEventActions({
        hasWriteAccess: true,
        promptForEditingUpgrade,
        t,
        loadCalendarData,
        loadEvents,
        onDeleteSuccess,
        onUpdateSuccess,
      }),
    );

    act(() => {
      result.current.handleEventClick({
        id: 'evt1',
        calendarId: 'cal1',
        summary: 'Original title',
        reminders: existingReminders,
      });
      result.current.setEditTitle('Updated title');
    });

    await act(async () => {
      await result.current.handleUpdate();
    });

    expect(updateEvent).toHaveBeenCalledWith('cal1', 'evt1', {
      summary: 'Updated title',
      description: '',
    });
    expect(onUpdateSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        reminders: existingReminders,
      }),
    );
  });

  it('applies recurring deletes to the selected scope', async () => {
    vi.mocked(deleteRecurringEventScope).mockResolvedValueOnce(true);

    const { result } = renderHook(() =>
      useCalendarEventActions({
        hasWriteAccess: true,
        promptForEditingUpgrade,
        t,
        loadCalendarData,
        loadEvents,
        onDeleteSuccess,
        onUpdateSuccess,
      }),
    );

    act(() => {
      result.current.handleEventClick({
        id: 'evt1',
        recurringEventId: 'series1',
        calendarId: 'cal1',
        summary: 'Recurring event',
      });
    });

    await act(async () => {
      await result.current.handleDelete('series', { skipConfirm: true });
    });

    expect(deleteRecurringEventScope).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'evt1',
        recurringEventId: 'series1',
      }),
      'series',
    );
  });

  it('applies recurring updates to the selected scope', async () => {
    vi.mocked(updateRecurringEventScope).mockResolvedValueOnce({
      id: 'future-series',
      summary: 'Updated title',
    } as never);

    const { result } = renderHook(() =>
      useCalendarEventActions({
        hasWriteAccess: true,
        promptForEditingUpgrade,
        t,
        loadCalendarData,
        loadEvents,
        onDeleteSuccess,
        onUpdateSuccess,
      }),
    );

    act(() => {
      result.current.handleEventClick({
        id: 'evt1',
        recurringEventId: 'series1',
        calendarId: 'cal1',
        summary: 'Original title',
        description: 'Original description',
      });
      result.current.setIsEditing(true);
      result.current.setEditTitle('Updated title');
      result.current.setEditDesc('Updated description');
    });

    await act(async () => {
      await result.current.handleUpdate('future');
    });

    expect(updateRecurringEventScope).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'evt1',
        recurringEventId: 'series1',
      }),
      {
        summary: 'Updated title',
        description: 'Updated description',
      },
      'future',
    );
  });

  it('passes Hebrew date edits to the entire series update', async () => {
    vi.mocked(updateRecurringEventScope).mockResolvedValueOnce({
      id: 'series1',
      summary: 'Birthday',
    } as never);

    const { result } = renderHook(() =>
      useCalendarEventActions({
        hasWriteAccess: true,
        promptForEditingUpgrade,
        t,
        loadCalendarData,
        loadEvents,
        onDeleteSuccess,
        onUpdateSuccess,
      }),
    );

    act(() => {
      result.current.handleEventClick({
        id: 'series1',
        calendarId: 'cal1',
        summary: 'Birthday',
        start: { date: '2026-04-02' },
        recurrence: ['RDATE;VALUE=DATE:20270422'],
        extendedProperties: {
          private: {
            appIdentifier: 'MyHebrewCalendar',
            originalHebrewYear: '5786',
            originalHebrewMonth: 'Nisan',
            originalHebrewDay: '15',
            occurrenceCount: '2',
          },
        },
      });
      result.current.setEditHebrewYear('5787');
      result.current.setEditHebrewMonth('Iyyar');
      result.current.setEditHebrewDay('10');
      result.current.setEditHebrewDateChanged(true);
    });

    await act(async () => {
      await result.current.handleUpdate('series');
    });

    expect(updateRecurringEventScope).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'series1' }),
      expect.objectContaining({ summary: 'Birthday' }),
      'series',
      { year: 5787, month: 'Iyyar', day: 10, fallback: 'skip', occurrenceCount: undefined },
    );
  });

  it('recovers legacy special dates and leaves a missing fallback for the user to choose', () => {
    const { result } = renderHook(() =>
      useCalendarEventActions({
        hasWriteAccess: true,
        promptForEditingUpgrade,
        t,
        loadCalendarData,
        loadEvents,
        onDeleteSuccess,
        onUpdateSuccess,
      }),
    );

    act(() => {
      result.current.handleEventClick({
        id: 'legacy-series',
        calendarId: 'cal1',
        start: { date: '2026-10-12' },
        recurrence: ['RDATE;VALUE=DATE:20271002'],
        extendedProperties: { private: { appIdentifier: 'MyHebrewCalendar', originalHebrewYear: '5787' } },
        description: '\u05ea\u05d0\u05e8\u05d9\u05da \u05de\u05d9\u05d5\u05d7\u05d3: \u05dc\u05f3 \u05d1\u05d7\u05e9\u05d5\u05d5\u05df.',
      });
    });

    expect(result.current.editHebrewMonth).toBe('Cheshvan');
    expect(result.current.editHebrewDay).toBe('\u05dc\u05f3');
    expect(result.current.editMissingDateFallback).toBe('');
  });

  it('shows an alert when update fails', async () => {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.mocked(updateEvent).mockRejectedValueOnce(new Error('boom'));

    const { result } = renderHook(() =>
      useCalendarEventActions({
        hasWriteAccess: true,
        promptForEditingUpgrade,
        t,
        loadCalendarData,
        loadEvents,
        onDeleteSuccess,
        onUpdateSuccess,
      }),
    );

    act(() => {
      result.current.handleEventClick({
        id: 'evt1',
        calendarId: 'cal1',
        summary: 'Title',
      });
    });

    await act(async () => {
      await result.current.handleUpdate();
    });

    expect(window.alert).toHaveBeenCalledWith('updateEventError');
  });
});
