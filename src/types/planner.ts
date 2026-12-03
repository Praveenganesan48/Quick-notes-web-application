export type NavSection = 'home' | 'notes' | 'tasks' | 'calendar' | 'reminders';

export type TaskPriority = 'Low' | 'Medium' | 'High';

export interface NoteItem {
  id: number;
  title: string;
  description: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: number;
  title: string;
  dueDate: string; // YYYY-MM-DD
  priority: TaskPriority;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEvent {
  id: number;
  title: string;
  eventDate: string; // YYYY-MM-DD
  eventTime: string; // HH:MM or ''
  description: string;
  createdAt: string;
}

export interface ReminderItem {
  id: number;
  title: string;
  remindDate: string; // YYYY-MM-DD
  remindTime: string; // HH:MM
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}
