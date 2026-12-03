import { CalendarEvent, NoteItem, ReminderItem, TaskItem, TaskPriority } from '../types/planner';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const REQUEST_TIMEOUT_MS = 15000;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(
        'The Quick Note server took too long to respond. Please check your connection and retry.',
        408
      );
    }
    throw new ApiError(
      'Unable to reach the Quick Note server. Please check your connection and try again.',
      0
    );
  } finally {
    window.clearTimeout(timeoutId);
  }

  let body: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    const serverMessage =
      body &&
      typeof body === 'object' &&
      'error' in body &&
      typeof (body as { error: unknown }).error === 'string'
        ? (body as { error: string }).error
        : response.status >= 500
        ? `Server temporarily unavailable (${response.status}). Please try again.`
        : `Request failed with status ${response.status}.`;
    throw new ApiError(serverMessage, response.status);
  }

  return body as T;
}

export const plannerApi = {
  checkHealth: () =>
    request<{ status: string; database: string; uptimeSeconds?: number }>('/api/health'),

  // Notes
  getNotes: () => request<NoteItem[]>('/api/notes'),
  createNote: (data: { title: string; description: string; pinned?: boolean }) =>
    request<NoteItem>('/api/notes', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateNote: (
    id: number,
    data: Partial<{ title: string; description: string; pinned: boolean }>
  ) =>
    request<NoteItem>(`/api/notes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteNote: (id: number) =>
    request<{ deletedId: number }>(`/api/notes/${id}`, {
      method: 'DELETE',
    }),

  // Tasks
  getTasks: () => request<TaskItem[]>('/api/tasks'),
  createTask: (data: {
    title: string;
    dueDate: string;
    priority: TaskPriority;
    completed?: boolean;
  }) =>
    request<TaskItem>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateTask: (
    id: number,
    data: Partial<{
      title: string;
      dueDate: string;
      priority: TaskPriority;
      completed: boolean;
    }>
  ) =>
    request<TaskItem>(`/api/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteTask: (id: number) =>
    request<{ deletedId: number }>(`/api/tasks/${id}`, {
      method: 'DELETE',
    }),

  // Calendar Events
  getEvents: () => request<CalendarEvent[]>('/api/events'),
  createEvent: (data: {
    title: string;
    eventDate: string;
    eventTime?: string;
    description?: string;
  }) =>
    request<CalendarEvent>('/api/events', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateEvent: (
    id: number,
    data: Partial<{
      title: string;
      eventDate: string;
      eventTime: string;
      description: string;
    }>
  ) =>
    request<CalendarEvent>(`/api/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteEvent: (id: number) =>
    request<{ deletedId: number }>(`/api/events/${id}`, {
      method: 'DELETE',
    }),

  // Reminders
  getReminders: () => request<ReminderItem[]>('/api/reminders'),
  createReminder: (data: {
    title: string;
    remindDate: string;
    remindTime: string;
    completed?: boolean;
  }) =>
    request<ReminderItem>('/api/reminders', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateReminder: (
    id: number,
    data: Partial<{
      title: string;
      remindDate: string;
      remindTime: string;
      completed: boolean;
    }>
  ) =>
    request<ReminderItem>(`/api/reminders/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteReminder: (id: number) =>
    request<{ deletedId: number }>(`/api/reminders/${id}`, {
      method: 'DELETE',
    }),
};
