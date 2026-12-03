import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, plannerApi } from '../api/client';
import {
  CalendarEvent,
  NoteItem,
  ReminderItem,
  TaskItem,
  TaskPriority,
} from '../types/planner';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

export type ResourceKey = 'notes' | 'tasks' | 'events' | 'reminders';
export type SectionErrors = Partial<Record<ResourceKey, string>>;

function toErrorMsg(err: unknown, fallback: string): string {
  if (err instanceof ApiError || err instanceof Error) {
    return err.message || fallback;
  }
  return fallback;
}

export function usePlannerData() {
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sectionErrors, setSectionErrors] = useState<SectionErrors>({});
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now();
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id, type, text });
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast((current) => (current?.id === id ? null : current));
    }, 3400);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const [notesRes, tasksRes, eventsRes, remindersRes] = await Promise.allSettled([
      plannerApi.getNotes(),
      plannerApi.getTasks(),
      plannerApi.getEvents(),
      plannerApi.getReminders(),
    ]);

    const nextErrors: SectionErrors = {};
    let succeededCount = 0;

    if (notesRes.status === 'fulfilled' && Array.isArray(notesRes.value)) {
      setNotes(notesRes.value);
      succeededCount++;
    } else {
      setNotes([]);
      nextErrors.notes =
        notesRes.status === 'rejected'
          ? toErrorMsg(notesRes.reason, 'Could not load notes.')
          : 'Invalid notes data received from server.';
    }

    if (tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value)) {
      setTasks(tasksRes.value);
      succeededCount++;
    } else {
      setTasks([]);
      nextErrors.tasks =
        tasksRes.status === 'rejected'
          ? toErrorMsg(tasksRes.reason, 'Could not load tasks.')
          : 'Invalid tasks data received from server.';
    }

    if (eventsRes.status === 'fulfilled' && Array.isArray(eventsRes.value)) {
      setEvents(eventsRes.value);
      succeededCount++;
    } else {
      setEvents([]);
      nextErrors.events =
        eventsRes.status === 'rejected'
          ? toErrorMsg(eventsRes.reason, 'Could not load calendar events.')
          : 'Invalid calendar events data received from server.';
    }

    if (remindersRes.status === 'fulfilled' && Array.isArray(remindersRes.value)) {
      setReminders(remindersRes.value);
      succeededCount++;
    } else {
      setReminders([]);
      nextErrors.reminders =
        remindersRes.status === 'rejected'
          ? toErrorMsg(remindersRes.reason, 'Could not load reminders.')
          : 'Invalid reminders data received from server.';
    }

    setSectionErrors(nextErrors);

    if (succeededCount === 0) {
      setLoadError(
        nextErrors.notes ||
          nextErrors.tasks ||
          'Unable to connect to the Quick Note server. Please try again.'
      );
    }

    setLoading(false);
  }, []);

  const retryResource = useCallback(async (key: ResourceKey) => {
    try {
      if (key === 'notes') {
        const data = await plannerApi.getNotes();
        setNotes(Array.isArray(data) ? data : []);
      } else if (key === 'tasks') {
        const data = await plannerApi.getTasks();
        setTasks(Array.isArray(data) ? data : []);
      } else if (key === 'events') {
        const data = await plannerApi.getEvents();
        setEvents(Array.isArray(data) ? data : []);
      } else {
        const data = await plannerApi.getReminders();
        setReminders(Array.isArray(data) ? data : []);
      }
      setSectionErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setLoadError(null);
    } catch (err) {
      const msg = toErrorMsg(err, `Failed to reload ${key}.`);
      setSectionErrors((prev) => ({ ...prev, [key]: msg }));
      showToast('error', msg);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleActionError = useCallback(
    (err: unknown, fallback: string): never => {
      const msg = toErrorMsg(err, fallback);
      showToast('error', msg);
      throw err;
    },
    [showToast]
  );

  // Notes
  const addNote = async (data: { title: string; description: string; pinned?: boolean }) => {
    try {
      const created = await plannerApi.createNote(data);
      setNotes((prev) => [created, ...(Array.isArray(prev) ? prev : [])]);
      showToast('success', 'Note saved.');
      return created;
    } catch (err) {
      return handleActionError(err, 'Failed to save note.');
    }
  };

  const updateNote = async (
    id: number,
    data: Partial<{ title: string; description: string; pinned: boolean }>,
    successMsg = 'Note updated.'
  ) => {
    try {
      const updated = await plannerApi.updateNote(id, data);
      setNotes((prev) => (Array.isArray(prev) ? prev : []).map((n) => (n.id === id ? updated : n)));
      showToast('success', successMsg);
      return updated;
    } catch (err) {
      return handleActionError(err, 'Failed to update note.');
    }
  };

  const deleteNote = async (id: number) => {
    try {
      await plannerApi.deleteNote(id);
      setNotes((prev) => (Array.isArray(prev) ? prev : []).filter((n) => n.id !== id));
      showToast('success', 'Note deleted.');
    } catch (err) {
      handleActionError(err, 'Failed to delete note.');
    }
  };

  // Tasks
  const addTask = async (data: {
    title: string;
    dueDate: string;
    priority: TaskPriority;
  }) => {
    try {
      const created = await plannerApi.createTask(data);
      setTasks((prev) => [created, ...(Array.isArray(prev) ? prev : [])]);
      showToast('success', 'Task added.');
      return created;
    } catch (err) {
      return handleActionError(err, 'Failed to add task.');
    }
  };

  const updateTask = async (
    id: number,
    data: Partial<{
      title: string;
      dueDate: string;
      priority: TaskPriority;
      completed: boolean;
    }>,
    successMsg = 'Task updated.'
  ) => {
    try {
      const updated = await plannerApi.updateTask(id, data);
      setTasks((prev) => (Array.isArray(prev) ? prev : []).map((t) => (t.id === id ? updated : t)));
      showToast('success', successMsg);
      return updated;
    } catch (err) {
      return handleActionError(err, 'Failed to update task.');
    }
  };

  const toggleTask = async (task: TaskItem) => {
    const nextCompleted = !task.completed;
    return updateTask(
      task.id,
      { completed: nextCompleted },
      nextCompleted ? 'Task marked as completed.' : 'Task marked as pending.'
    );
  };

  const deleteTask = async (id: number) => {
    try {
      await plannerApi.deleteTask(id);
      setTasks((prev) => (Array.isArray(prev) ? prev : []).filter((t) => t.id !== id));
      showToast('success', 'Task deleted.');
    } catch (err) {
      handleActionError(err, 'Failed to delete task.');
    }
  };

  // Calendar Events
  const addEvent = async (data: {
    title: string;
    eventDate: string;
    eventTime?: string;
    description?: string;
  }) => {
    try {
      const created = await plannerApi.createEvent(data);
      setEvents((prev) => [...(Array.isArray(prev) ? prev : []), created]);
      showToast('success', 'Event added to calendar.');
      return created;
    } catch (err) {
      return handleActionError(err, 'Failed to add event.');
    }
  };

  const updateEvent = async (
    id: number,
    data: Partial<{
      title: string;
      eventDate: string;
      eventTime: string;
      description: string;
    }>
  ) => {
    try {
      const updated = await plannerApi.updateEvent(id, data);
      setEvents((prev) =>
        (Array.isArray(prev) ? prev : []).map((ev) => (ev.id === id ? updated : ev))
      );
      showToast('success', 'Event updated.');
      return updated;
    } catch (err) {
      return handleActionError(err, 'Failed to update event.');
    }
  };

  const deleteEvent = async (id: number) => {
    try {
      await plannerApi.deleteEvent(id);
      setEvents((prev) => (Array.isArray(prev) ? prev : []).filter((e) => e.id !== id));
      showToast('success', 'Event removed.');
    } catch (err) {
      handleActionError(err, 'Failed to delete event.');
    }
  };

  // Reminders
  const addReminder = async (data: {
    title: string;
    remindDate: string;
    remindTime: string;
  }) => {
    try {
      const created = await plannerApi.createReminder(data);
      setReminders((prev) => [...(Array.isArray(prev) ? prev : []), created]);
      showToast('success', 'Reminder saved.');
      return created;
    } catch (err) {
      return handleActionError(err, 'Failed to add reminder.');
    }
  };

  const updateReminder = async (
    id: number,
    data: Partial<{
      title: string;
      remindDate: string;
      remindTime: string;
      completed: boolean;
    }>,
    successMsg = 'Reminder updated.'
  ) => {
    try {
      const updated = await plannerApi.updateReminder(id, data);
      setReminders((prev) =>
        (Array.isArray(prev) ? prev : []).map((r) => (r.id === id ? updated : r))
      );
      showToast('success', successMsg);
      return updated;
    } catch (err) {
      return handleActionError(err, 'Failed to update reminder.');
    }
  };

  const toggleReminder = async (reminder: ReminderItem) => {
    const nextCompleted = !reminder.completed;
    return updateReminder(
      reminder.id,
      { completed: nextCompleted },
      nextCompleted ? 'Reminder marked as completed.' : 'Reminder reopened.'
    );
  };

  const deleteReminder = async (id: number) => {
    try {
      await plannerApi.deleteReminder(id);
      setReminders((prev) => (Array.isArray(prev) ? prev : []).filter((r) => r.id !== id));
      showToast('success', 'Reminder deleted.');
    } catch (err) {
      handleActionError(err, 'Failed to delete reminder.');
    }
  };

  return {
    notes,
    tasks,
    events,
    reminders,
    loading,
    loadError,
    sectionErrors,
    toast,
    dismissToast,
    reload: loadAll,
    retryResource,
    addNote,
    updateNote,
    deleteNote,
    addTask,
    updateTask,
    toggleTask,
    deleteTask,
    addEvent,
    updateEvent,
    deleteEvent,
    addReminder,
    updateReminder,
    toggleReminder,
    deleteReminder,
  };
}
