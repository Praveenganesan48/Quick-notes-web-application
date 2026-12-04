import { CalendarEvent, NoteItem, ReminderItem, TaskItem, TaskPriority } from '../types/planner';

function normalizeApiBase(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const withScheme =
    /^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')
      ? trimmed
      : `https://${trimmed}`;
  return withScheme.replace(/\/+$/, '').replace(/\/api$/, '');
}

export const API_BASE = normalizeApiBase(import.meta.env.VITE_API_URL);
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

  const text = await response.text();
  let body: unknown = undefined;
  let parsedOk = false;

  if (text.trim().length > 0) {
    try {
      body = JSON.parse(text);
      parsedOk = true;
    } catch {
      parsedOk = false;
    }
  }

  if (!response.ok) {
    const serverMessage =
      parsedOk &&
      body &&
      typeof body === 'object' &&
      'error' in body &&
      typeof (body as { error: unknown }).error === 'string'
        ? (body as { error: string }).error
        : response.status === 404 && !parsedOk
        ? API_BASE
          ? `API endpoint not found (404) at ${API_BASE}${path}. Verify your backend server is running and updated.`
          : 'Backend API not found (404) on this domain. Deploy the backend server (server.ts), set VITE_API_URL in Vercel, and redeploy.'
        : response.status >= 500
        ? `Server temporarily unavailable (${response.status}). Please try again.`
        : `Request failed with status ${response.status}.`;
    throw new ApiError(serverMessage, response.status);
  }

  if (!parsedOk || body === null || body === undefined) {
    throw new ApiError(
      'The backend API returned an invalid response. Please verify the API server is running and VITE_API_URL is configured.',
      502
    );
  }

  return body as T;
}

async function requestArray<T>(path: string, resourceLabel: string): Promise<T[]> {
  const data = await request<unknown>(path);
  if (!Array.isArray(data)) {
    throw new ApiError(
      `Unexpected ${resourceLabel} format received from server (expected a list).`,
      502
    );
  }
  return data.filter((item): item is T => Boolean(item && typeof item === 'object'));
}

async function requestItem<T extends { id: number }>(
  path: string,
  resourceLabel: string,
  init: RequestInit
): Promise<T> {
  const data = await request<unknown>(path, init);
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    typeof (data as { id?: unknown }).id !== 'number'
  ) {
    throw new ApiError(
      `Unexpected ${resourceLabel} response received from server.`,
      502
    );
  }
  return data as T;
}

export const plannerApi = {
  checkHealth: () =>
    request<{ status: string; database: string; uptimeSeconds?: number }>('/api/health'),

  // Notes
  getNotes: () => requestArray<NoteItem>('/api/notes', 'notes'),
  createNote: (data: { title: string; description: string; pinned?: boolean }) =>
    requestItem<NoteItem>('/api/notes', 'note', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateNote: (
    id: number,
    data: Partial<{ title: string; description: string; pinned: boolean }>
  ) =>
    requestItem<NoteItem>(`/api/notes/${id}`, 'note', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteNote: (id: number) =>
    request<{ deletedId: number }>(`/api/notes/${id}`, {
      method: 'DELETE',
    }),

  // Tasks
  getTasks: () => requestArray<TaskItem>('/api/tasks', 'tasks'),
  createTask: (data: {
    title: string;
    dueDate: string;
    priority: TaskPriority;
    completed?: boolean;
  }) =>
    requestItem<TaskItem>('/api/tasks', 'task', {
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
    requestItem<TaskItem>(`/api/tasks/${id}`, 'task', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteTask: (id: number) =>
    request<{ deletedId: number }>(`/api/tasks/${id}`, {
      method: 'DELETE',
    }),

  // Calendar Events
  getEvents: () => requestArray<CalendarEvent>('/api/events', 'calendar events'),
  createEvent: (data: {
    title: string;
    eventDate: string;
    eventTime?: string;
    description?: string;
  }) =>
    requestItem<CalendarEvent>('/api/events', 'event', {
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
    requestItem<CalendarEvent>(`/api/events/${id}`, 'event', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteEvent: (id: number) =>
    request<{ deletedId: number }>(`/api/events/${id}`, {
      method: 'DELETE',
    }),

  // Reminders
  getReminders: () => requestArray<ReminderItem>('/api/reminders', 'reminders'),
  createReminder: (data: {
    title: string;
    remindDate: string;
    remindTime: string;
    completed?: boolean;
  }) =>
    requestItem<ReminderItem>('/api/reminders', 'reminder', {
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
    requestItem<ReminderItem>(`/api/reminders/${id}`, 'reminder', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteReminder: (id: number) =>
    request<{ deletedId: number }>(`/api/reminders/${id}`, {
      method: 'DELETE',
    }),
};
