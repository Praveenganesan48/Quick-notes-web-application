import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  type EventRow,
  getDb,
  type NoteRow,
  type ReminderRow,
  type TaskRow,
} from './server/db.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const PRIORITIES = new Set(['Low', 'Medium', 'High']);

function parsePositiveId(raw: string): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

function serializeNote(row: NoteRow) {
  const createdAt = row.created_at ?? new Date().toISOString();
  return {
    id: row.id,
    title: row.title ?? '',
    description: row.description ?? '',
    pinned: Boolean(row.pinned),
    createdAt,
    updatedAt: row.updated_at ?? createdAt,
  };
}

function serializeTask(row: TaskRow) {
  const createdAt = row.created_at ?? new Date().toISOString();
  const priority = PRIORITIES.has(row.priority) ? row.priority : 'Medium';
  return {
    id: row.id,
    title: row.title ?? '',
    dueDate: row.due_date ?? '',
    priority,
    completed: Boolean(row.completed),
    createdAt,
    updatedAt: row.updated_at ?? createdAt,
  };
}

function serializeEvent(row: EventRow) {
  return {
    id: row.id,
    title: row.title ?? '',
    eventDate: row.event_date ?? '',
    eventTime: row.event_time ?? '',
    description: row.description ?? '',
    createdAt: row.created_at ?? new Date().toISOString(),
  };
}

function serializeReminder(row: ReminderRow) {
  const createdAt = row.created_at ?? new Date().toISOString();
  return {
    id: row.id,
    title: row.title ?? '',
    remindDate: row.remind_date ?? '',
    remindTime: row.remind_time ?? '',
    completed: Boolean(row.completed),
    createdAt,
    updatedAt: row.updated_at ?? createdAt,
  };
}

export function createApp() {
  const app = express();
  const db = getDb();

  app.use(express.json({ limit: '256kb' }));

  // Configure CORS cleanly via ALLOWED_ORIGINS / APP_URL (normalizing trailing slashes)
  const normalizeOrigin = (val: string) => val.trim().replace(/\/+$/, '');
  const appUrlOrigin = (() => {
    const raw = (process.env.APP_URL || '').trim();
    if (!raw || raw === 'MY_APP_URL') return null;
    try {
      return new URL(raw).origin;
    } catch {
      return null;
    }
  })();

  const configuredOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  const allowedOrigins = new Set([
    ...(configuredOrigins.length > 0
      ? configuredOrigins
      : ['https://quick-notes-web-application.vercel.app']),
    ...(appUrlOrigin ? [appUrlOrigin] : []),
  ]);

  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin ? normalizeOrigin(req.headers.origin) : '';
    const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
    const sameHostMatch =
      typeof hostHeader === 'string' &&
      origin &&
      (origin === `https://${hostHeader}` || origin === `http://${hostHeader}`);

    if (origin && (allowedOrigins.has(origin) || sameHostMatch || !IS_PROD)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Concise request logging for /api routes in production & development
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const started = Date.now();
    res.on('finish', () => {
      const durationMs = Date.now() - started;
      if (res.statusCode >= 500 || process.env.LOG_REQUESTS === 'true') {
        console.log(`[API] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs}ms)`);
      }
    });
    next();
  });

  // Health check verifying live SQLite read connectivity (available at both /api/health and /health)
  const handleHealth = (_req: Request, res: Response) => {
    try {
      const row = db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
      if (!row || row.ok !== 1) {
        res.status(500).json({ status: 'error', database: 'unavailable' });
        return;
      }
      res.json({
        status: 'ok',
        database: 'connected',
        uptimeSeconds: Math.floor(process.uptime()),
      });
    } catch (err) {
      console.error('[API] Health check failed:', err);
      res.status(500).json({ error: 'Database connection check failed.' });
    }
  };
  app.get('/api/health', handleHealth);
  app.get('/health', handleHealth);
  app.get('/api', (_req: Request, res: Response) => {
    res.json({
      service: 'Quick Note API',
      status: 'ok',
      endpoints: ['/api/health', '/api/notes', '/api/tasks', '/api/events', '/api/reminders'],
    });
  });

  // ---------------- NOTES CRUD ----------------
  app.get('/api/notes', (req: Request, res: Response) => {
    try {
      const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      let rows: NoteRow[];
      if (search) {
        const pattern = `%${search}%`;
        rows = db
          .prepare(
            'SELECT * FROM notes WHERE title LIKE ? OR description LIKE ? ORDER BY pinned DESC, updated_at DESC, id DESC'
          )
          .all(pattern, pattern) as unknown as NoteRow[];
      } else {
        rows = db
          .prepare('SELECT * FROM notes ORDER BY pinned DESC, updated_at DESC, id DESC')
          .all() as unknown as NoteRow[];
      }
      res.json(rows.map(serializeNote));
    } catch (err) {
      console.error('[API] Failed to load notes:', err);
      res.status(500).json({ error: 'Failed to load notes from database.' });
    }
  });

  app.post('/api/notes', (req: Request, res: Response) => {
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const description =
        typeof req.body?.description === 'string' ? req.body.description.trim() : '';
      const pinned = Boolean(req.body?.pinned);

      if (!title) {
        res.status(400).json({ error: 'Note title is required.' });
        return;
      }
      if (title.length > 200) {
        res.status(400).json({ error: 'Note title must be 200 characters or fewer.' });
        return;
      }
      if (description.length > 10000) {
        res.status(400).json({ error: 'Note description is too long.' });
        return;
      }

      const duplicate = db
        .prepare('SELECT id FROM notes WHERE LOWER(title) = LOWER(?) AND description = ?')
        .get(title, description);
      if (duplicate) {
        res.status(409).json({ error: 'A note with the exact same title and description already exists.' });
        return;
      }

      const now = new Date().toISOString();
      const info = db
        .prepare(
          'INSERT INTO notes (title, description, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
        )
        .run(title, description, pinned ? 1 : 0, now, now);

      const created = db
        .prepare('SELECT * FROM notes WHERE id = ?')
        .get(Number(info.lastInsertRowid)) as unknown as NoteRow;
      res.status(201).json(serializeNote(created));
    } catch (err) {
      console.error('[API] Failed to create note:', err);
      res.status(500).json({ error: 'Failed to create note.' });
    }
  });

  const updateNoteHandler = (req: Request, res: Response) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid note ID.' });
        return;
      }

      const existing = db
        .prepare('SELECT * FROM notes WHERE id = ?')
        .get(id) as unknown as NoteRow | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Note not found.' });
        return;
      }

      const title =
        req.body?.title !== undefined
          ? req.body.title === null
            ? ''
            : String(req.body.title).trim()
          : (existing.title ?? '');
      const description =
        req.body?.description !== undefined
          ? req.body.description === null
            ? ''
            : String(req.body.description).trim()
          : (existing.description ?? '');
      const pinned =
        req.body?.pinned !== undefined ? Boolean(req.body.pinned) : Boolean(existing.pinned);

      if (!title) {
        res.status(400).json({ error: 'Note title cannot be empty.' });
        return;
      }
      if (title.length > 200) {
        res.status(400).json({ error: 'Note title must be 200 characters or fewer.' });
        return;
      }
      if (description.length > 10000) {
        res.status(400).json({ error: 'Note description is too long.' });
        return;
      }

      const now = new Date().toISOString();
      db.prepare(
        'UPDATE notes SET title = ?, description = ?, pinned = ?, updated_at = ? WHERE id = ?'
      ).run(title, description, pinned ? 1 : 0, now, id);

      const updated = db
        .prepare('SELECT * FROM notes WHERE id = ?')
        .get(id) as unknown as NoteRow;
      res.json(serializeNote(updated));
    } catch (err) {
      console.error('[API] Failed to update note:', err);
      res.status(500).json({ error: 'Failed to update note.' });
    }
  };
  app.put('/api/notes/:id', updateNoteHandler);
  app.patch('/api/notes/:id', updateNoteHandler);

  app.delete('/api/notes/:id', (req: Request, res: Response) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid note ID.' });
        return;
      }
      const result = db.prepare('DELETE FROM notes WHERE id = ?').run(id);
      if (result.changes === 0) {
        res.status(404).json({ error: 'Note not found.' });
        return;
      }
      res.status(200).json({ deletedId: id });
    } catch (err) {
      console.error('[API] Failed to delete note:', err);
      res.status(500).json({ error: 'Failed to delete note.' });
    }
  });

  // ---------------- TASKS CRUD ----------------
  app.get('/api/tasks', (_req: Request, res: Response) => {
    try {
      const rows = db
        .prepare('SELECT * FROM tasks ORDER BY completed ASC, due_date ASC, id DESC')
        .all() as unknown as TaskRow[];
      res.json(rows.map(serializeTask));
    } catch (err) {
      console.error('[API] Failed to load tasks:', err);
      res.status(500).json({ error: 'Failed to load tasks from database.' });
    }
  });

  app.post('/api/tasks', (req: Request, res: Response) => {
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const dueDate = typeof req.body?.dueDate === 'string' ? req.body.dueDate.trim() : '';
      const priority = typeof req.body?.priority === 'string' ? req.body.priority.trim() : 'Medium';
      const completed = Boolean(req.body?.completed);

      if (!title) {
        res.status(400).json({ error: 'Task title is required.' });
        return;
      }
      if (title.length > 200) {
        res.status(400).json({ error: 'Task title must be 200 characters or fewer.' });
        return;
      }
      if (!ISO_DATE_RE.test(dueDate)) {
        res.status(400).json({ error: 'A valid due date (YYYY-MM-DD) is required.' });
        return;
      }
      if (!PRIORITIES.has(priority)) {
        res.status(400).json({ error: 'Priority must be Low, Medium, or High.' });
        return;
      }

      const duplicate = db
        .prepare('SELECT id FROM tasks WHERE LOWER(title) = LOWER(?) AND due_date = ?')
        .get(title, dueDate);
      if (duplicate) {
        res.status(409).json({ error: 'This task already exists for the selected date.' });
        return;
      }

      const now = new Date().toISOString();
      const info = db
        .prepare(
          'INSERT INTO tasks (title, due_date, priority, completed, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(title, dueDate, priority, completed ? 1 : 0, now, now);

      const created = db
        .prepare('SELECT * FROM tasks WHERE id = ?')
        .get(Number(info.lastInsertRowid)) as unknown as TaskRow;
      res.status(201).json(serializeTask(created));
    } catch (err) {
      console.error('[API] Failed to create task:', err);
      res.status(500).json({ error: 'Failed to create task.' });
    }
  });

  const updateTaskHandler = (req: Request, res: Response) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid task ID.' });
        return;
      }

      const existing = db
        .prepare('SELECT * FROM tasks WHERE id = ?')
        .get(id) as unknown as TaskRow | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }

      const title =
        req.body?.title !== undefined
          ? req.body.title === null
            ? ''
            : String(req.body.title).trim()
          : (existing.title ?? '');
      const dueDate =
        req.body?.dueDate !== undefined
          ? req.body.dueDate === null
            ? ''
            : String(req.body.dueDate).trim()
          : (existing.due_date ?? '');
      const priority =
        req.body?.priority !== undefined
          ? req.body.priority === null
            ? ''
            : String(req.body.priority).trim()
          : (existing.priority ?? 'Medium');
      const completed =
        req.body?.completed !== undefined
          ? Boolean(req.body.completed)
          : Boolean(existing.completed);

      if (!title) {
        res.status(400).json({ error: 'Task title cannot be empty.' });
        return;
      }
      if (title.length > 200) {
        res.status(400).json({ error: 'Task title must be 200 characters or fewer.' });
        return;
      }
      if (!ISO_DATE_RE.test(dueDate)) {
        res.status(400).json({ error: 'A valid due date (YYYY-MM-DD) is required.' });
        return;
      }
      if (!PRIORITIES.has(priority)) {
        res.status(400).json({ error: 'Priority must be Low, Medium, or High.' });
        return;
      }

      const now = new Date().toISOString();
      db.prepare(
        'UPDATE tasks SET title = ?, due_date = ?, priority = ?, completed = ?, updated_at = ? WHERE id = ?'
      ).run(title, dueDate, priority, completed ? 1 : 0, now, id);

      const updated = db
        .prepare('SELECT * FROM tasks WHERE id = ?')
        .get(id) as unknown as TaskRow;
      res.json(serializeTask(updated));
    } catch (err) {
      console.error('[API] Failed to update task:', err);
      res.status(500).json({ error: 'Failed to update task.' });
    }
  };
  app.put('/api/tasks/:id', updateTaskHandler);
  app.patch('/api/tasks/:id', updateTaskHandler);

  app.delete('/api/tasks/:id', (req: Request, res: Response) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid task ID.' });
        return;
      }
      const result = db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
      if (result.changes === 0) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }
      res.status(200).json({ deletedId: id });
    } catch (err) {
      console.error('[API] Failed to delete task:', err);
      res.status(500).json({ error: 'Failed to delete task.' });
    }
  });

  // ---------------- CALENDAR EVENTS CRUD ----------------
  app.get('/api/events', (_req: Request, res: Response) => {
    try {
      const rows = db
        .prepare('SELECT * FROM events ORDER BY event_date ASC, event_time ASC, id DESC')
        .all() as unknown as EventRow[];
      res.json(rows.map(serializeEvent));
    } catch (err) {
      console.error('[API] Failed to load calendar events:', err);
      res.status(500).json({ error: 'Failed to load calendar events.' });
    }
  });

  app.post('/api/events', (req: Request, res: Response) => {
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const eventDate =
        typeof req.body?.eventDate === 'string' ? req.body.eventDate.trim() : '';
      const eventTime =
        typeof req.body?.eventTime === 'string' ? req.body.eventTime.trim() : '';
      const description =
        typeof req.body?.description === 'string' ? req.body.description.trim() : '';

      if (!title) {
        res.status(400).json({ error: 'Event title is required.' });
        return;
      }
      if (title.length > 200) {
        res.status(400).json({ error: 'Event title must be 200 characters or fewer.' });
        return;
      }
      if (!ISO_DATE_RE.test(eventDate)) {
        res.status(400).json({ error: 'A valid event date (YYYY-MM-DD) is required.' });
        return;
      }
      if (eventTime && !TIME_RE.test(eventTime)) {
        res.status(400).json({ error: 'Event time must be in HH:MM format.' });
        return;
      }

      const duplicate = db
        .prepare('SELECT id FROM events WHERE LOWER(title) = LOWER(?) AND event_date = ?')
        .get(title, eventDate);
      if (duplicate) {
        res.status(409).json({ error: 'An event with this title is already scheduled on that date.' });
        return;
      }

      const now = new Date().toISOString();
      const info = db
        .prepare(
          'INSERT INTO events (title, event_date, event_time, description, created_at) VALUES (?, ?, ?, ?, ?)'
        )
        .run(title, eventDate, eventTime, description, now);

      const created = db
        .prepare('SELECT * FROM events WHERE id = ?')
        .get(Number(info.lastInsertRowid)) as unknown as EventRow;
      res.status(201).json(serializeEvent(created));
    } catch (err) {
      console.error('[API] Failed to create event:', err);
      res.status(500).json({ error: 'Failed to create event.' });
    }
  });

  const updateEventHandler = (req: Request, res: Response) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid event ID.' });
        return;
      }

      const existing = db
        .prepare('SELECT * FROM events WHERE id = ?')
        .get(id) as unknown as EventRow | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }

      const title =
        req.body?.title !== undefined
          ? req.body.title === null
            ? ''
            : String(req.body.title).trim()
          : (existing.title ?? '');
      const eventDate =
        req.body?.eventDate !== undefined
          ? req.body.eventDate === null
            ? ''
            : String(req.body.eventDate).trim()
          : (existing.event_date ?? '');
      const eventTime =
        req.body?.eventTime !== undefined
          ? req.body.eventTime === null
            ? ''
            : String(req.body.eventTime).trim()
          : (existing.event_time ?? '');
      const description =
        req.body?.description !== undefined
          ? req.body.description === null
            ? ''
            : String(req.body.description).trim()
          : (existing.description ?? '');

      if (!title) {
        res.status(400).json({ error: 'Event title cannot be empty.' });
        return;
      }
      if (title.length > 200) {
        res.status(400).json({ error: 'Event title must be 200 characters or fewer.' });
        return;
      }
      if (!ISO_DATE_RE.test(eventDate)) {
        res.status(400).json({ error: 'A valid event date (YYYY-MM-DD) is required.' });
        return;
      }
      if (eventTime && !TIME_RE.test(eventTime)) {
        res.status(400).json({ error: 'Event time must be in HH:MM format.' });
        return;
      }

      db.prepare(
        'UPDATE events SET title = ?, event_date = ?, event_time = ?, description = ? WHERE id = ?'
      ).run(title, eventDate, eventTime, description, id);

      const updated = db
        .prepare('SELECT * FROM events WHERE id = ?')
        .get(id) as unknown as EventRow;
      res.json(serializeEvent(updated));
    } catch (err) {
      console.error('[API] Failed to update event:', err);
      res.status(500).json({ error: 'Failed to update event.' });
    }
  };
  app.put('/api/events/:id', updateEventHandler);
  app.patch('/api/events/:id', updateEventHandler);

  app.delete('/api/events/:id', (req: Request, res: Response) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid event ID.' });
        return;
      }
      const result = db.prepare('DELETE FROM events WHERE id = ?').run(id);
      if (result.changes === 0) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      res.status(200).json({ deletedId: id });
    } catch (err) {
      console.error('[API] Failed to delete event:', err);
      res.status(500).json({ error: 'Failed to delete event.' });
    }
  });

  // ---------------- REMINDERS CRUD ----------------
  app.get('/api/reminders', (_req: Request, res: Response) => {
    try {
      const rows = db
        .prepare('SELECT * FROM reminders ORDER BY completed ASC, remind_date ASC, remind_time ASC, id DESC')
        .all() as unknown as ReminderRow[];
      res.json(rows.map(serializeReminder));
    } catch (err) {
      console.error('[API] Failed to load reminders:', err);
      res.status(500).json({ error: 'Failed to load reminders from database.' });
    }
  });

  app.post('/api/reminders', (req: Request, res: Response) => {
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const remindDate =
        typeof req.body?.remindDate === 'string' ? req.body.remindDate.trim() : '';
      const remindTime =
        typeof req.body?.remindTime === 'string' ? req.body.remindTime.trim() : '';
      const completed = Boolean(req.body?.completed);

      if (!title) {
        res.status(400).json({ error: 'Reminder title is required.' });
        return;
      }
      if (title.length > 200) {
        res.status(400).json({ error: 'Reminder title must be 200 characters or fewer.' });
        return;
      }
      if (!ISO_DATE_RE.test(remindDate)) {
        res.status(400).json({ error: 'A valid date (YYYY-MM-DD) is required.' });
        return;
      }
      if (!TIME_RE.test(remindTime)) {
        res.status(400).json({ error: 'A valid time (HH:MM) is required.' });
        return;
      }

      const duplicate = db
        .prepare(
          'SELECT id FROM reminders WHERE LOWER(title) = LOWER(?) AND remind_date = ? AND remind_time = ?'
        )
        .get(title, remindDate, remindTime);
      if (duplicate) {
        res.status(409).json({ error: 'This reminder is already set for the same date and time.' });
        return;
      }

      const now = new Date().toISOString();
      const info = db
        .prepare(
          'INSERT INTO reminders (title, remind_date, remind_time, completed, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(title, remindDate, remindTime, completed ? 1 : 0, now, now);

      const created = db
        .prepare('SELECT * FROM reminders WHERE id = ?')
        .get(Number(info.lastInsertRowid)) as unknown as ReminderRow;
      res.status(201).json(serializeReminder(created));
    } catch (err) {
      console.error('[API] Failed to create reminder:', err);
      res.status(500).json({ error: 'Failed to create reminder.' });
    }
  });

  const updateReminderHandler = (req: Request, res: Response) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid reminder ID.' });
        return;
      }

      const existing = db
        .prepare('SELECT * FROM reminders WHERE id = ?')
        .get(id) as unknown as ReminderRow | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Reminder not found.' });
        return;
      }

      const title =
        req.body?.title !== undefined
          ? req.body.title === null
            ? ''
            : String(req.body.title).trim()
          : (existing.title ?? '');
      const remindDate =
        req.body?.remindDate !== undefined
          ? req.body.remindDate === null
            ? ''
            : String(req.body.remindDate).trim()
          : (existing.remind_date ?? '');
      const remindTime =
        req.body?.remindTime !== undefined
          ? req.body.remindTime === null
            ? ''
            : String(req.body.remindTime).trim()
          : (existing.remind_time ?? '');
      const completed =
        req.body?.completed !== undefined
          ? Boolean(req.body.completed)
          : Boolean(existing.completed);

      if (!title) {
        res.status(400).json({ error: 'Reminder title cannot be empty.' });
        return;
      }
      if (title.length > 200) {
        res.status(400).json({ error: 'Reminder title must be 200 characters or fewer.' });
        return;
      }
      if (!ISO_DATE_RE.test(remindDate)) {
        res.status(400).json({ error: 'A valid date (YYYY-MM-DD) is required.' });
        return;
      }
      if (!TIME_RE.test(remindTime)) {
        res.status(400).json({ error: 'A valid time (HH:MM) is required.' });
        return;
      }

      const now = new Date().toISOString();
      db.prepare(
        'UPDATE reminders SET title = ?, remind_date = ?, remind_time = ?, completed = ?, updated_at = ? WHERE id = ?'
      ).run(title, remindDate, remindTime, completed ? 1 : 0, now, id);

      const updated = db
        .prepare('SELECT * FROM reminders WHERE id = ?')
        .get(id) as unknown as ReminderRow;
      res.json(serializeReminder(updated));
    } catch (err) {
      console.error('[API] Failed to update reminder:', err);
      res.status(500).json({ error: 'Failed to update reminder.' });
    }
  };
  app.put('/api/reminders/:id', updateReminderHandler);
  app.patch('/api/reminders/:id', updateReminderHandler);

  app.delete('/api/reminders/:id', (req: Request, res: Response) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid reminder ID.' });
        return;
      }
      const result = db.prepare('DELETE FROM reminders WHERE id = ?').run(id);
      if (result.changes === 0) {
        res.status(404).json({ error: 'Reminder not found.' });
        return;
      }
      res.status(200).json({ deletedId: id });
    } catch (err) {
      console.error('[API] Failed to delete reminder:', err);
      res.status(500).json({ error: 'Failed to delete reminder.' });
    }
  });

  // Unknown API route JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Structured JSON error handler (e.g. malformed JSON payloads)
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    if (req.path.startsWith('/api')) {
      console.error('[API] Unhandled server error:', err);
      res.status(500).json({ error: 'Unexpected server error.' });
      return;
    }
    next(err);
  });

  return app;
}

async function startServer() {
  const app = createApp();

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const fs = await import('node:fs');
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(indexPath)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(indexPath);
      });
    } else {
      app.get('/', (_req: Request, res: Response) => {
        res.json({
          service: 'Quick Note API',
          status: 'ok',
          health: '/api/health',
        });
      });
    }
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Quick Note server listening on http://0.0.0.0:${PORT} (mode=${IS_PROD ? 'production' : 'development'})`);
    if (IS_PROD && !(process.env.ALLOWED_ORIGINS || '').trim()) {
      console.warn(
        '[CORS] ALLOWED_ORIGINS is empty. If the frontend is hosted on Vercel (e.g. https://quick-notes-web-application.vercel.app), set ALLOWED_ORIGINS.'
      );
    }
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down Quick Note server cleanly...`);
    server.close(() => {
      try {
        getDb().close();
      } catch {
        // Ignore already-closed db
      }
      process.exit(0);
    });
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start Quick Note server:', err);
  process.exit(1);
});
