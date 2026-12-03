import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface NoteRow {
  id: number;
  title: string;
  description: string;
  pinned: number;
  created_at: string;
  updated_at: string;
}

export interface TaskRow {
  id: number;
  title: string;
  due_date: string;
  priority: string;
  completed: number;
  created_at: string;
  updated_at: string;
}

export interface EventRow {
  id: number;
  title: string;
  event_date: string;
  event_time: string;
  description: string;
  created_at: string;
}

export interface ReminderRow {
  id: number;
  title: string;
  remind_date: string;
  remind_time: string;
  completed: number;
  created_at: string;
  updated_at: string;
}

function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

const DEFAULT_DB_PATH = path.resolve(process.cwd(), 'data', 'quicknote.db');

export function resolveDbPath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (!configured) return DEFAULT_DB_PATH;
  return path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured);
}

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dbPath = resolveDbPath();
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      due_date TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High')),
      completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      event_date TEXT NOT NULL,
      event_time TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      remind_date TEXT NOT NULL,
      remind_time TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  seedInitialDataIfEmpty(db);
  dbInstance = db;
  return db;
}

function seedInitialDataIfEmpty(db: DatabaseSync): void {
  const initialized = db
    .prepare("SELECT value FROM app_meta WHERE key = 'initialized'")
    .get() as { value: string } | undefined;
  if (initialized) return;

  const noteCount = (db.prepare('SELECT COUNT(*) AS count FROM notes').get() as { count: number }).count;
  const taskCount = (db.prepare('SELECT COUNT(*) AS count FROM tasks').get() as { count: number }).count;
  const eventCount = (db.prepare('SELECT COUNT(*) AS count FROM events').get() as { count: number }).count;
  const reminderCount = (db.prepare('SELECT COUNT(*) AS count FROM reminders').get() as { count: number }).count;

  const now = new Date();
  const nowIso = now.toISOString();
  const today = toISODate(now);
  const tomorrow = toISODate(addDays(now, 1));
  const inTwoDays = toISODate(addDays(now, 2));
  const inFourDays = toISODate(addDays(now, 4));

  if (noteCount === 0) {
    const insertNote = db.prepare(
      'INSERT INTO notes (title, description, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
    );
    const initialNotes = [
      {
        title: 'College assignment submission on Friday.',
        description:
          'Finalize diagrams, proofread summary section, and upload the PDF to the portal before 5:00 PM.',
        pinned: 1,
      },
      {
        title: 'Monthly expense details.',
        description:
          'Rent & utilities: $620\nGroceries & kitchen items: $240\nMobile & internet: $55\nBooks & transport: $85',
        pinned: 1,
      },
      {
        title: 'Shopping requirements.',
        description:
          'Fresh vegetables, milk, whole wheat bread, rice, cooking oil, laundry detergent, and a new notebook.',
        pinned: 0,
      },
      {
        title: 'Important personal information.',
        description:
          'Family doctor: Dr. R. Sharma (ext. 204)\nBank branch customer desk: 9:30 AM – 4:00 PM\nBuilding maintenance office: Ground floor reception.',
        pinned: 1,
      },
      {
        title: 'Project meeting notes.',
        description:
          '1. Confirm weekly deliverables\n2. Review layout spacing and mobile views\n3. Share updated timeline by Thursday afternoon.',
        pinned: 0,
      },
    ];
    for (const n of initialNotes) {
      insertNote.run(n.title, n.description, n.pinned, nowIso, nowIso);
    }
  }

  if (taskCount === 0) {
    const insertTask = db.prepare(
      'INSERT INTO tasks (title, due_date, priority, completed, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const initialTasks = [
      { title: 'Buy groceries.', dueDate: today, priority: 'Medium', completed: 0 },
      { title: 'Pay electricity bill.', dueDate: today, priority: 'High', completed: 1 },
      { title: 'Complete college assignment.', dueDate: today, priority: 'High', completed: 0 },
      { title: 'Clean the room.', dueDate: today, priority: 'Low', completed: 1 },
      { title: 'Call parents.', dueDate: today, priority: 'Medium', completed: 0 },
      { title: 'Attend a meeting.', dueDate: tomorrow, priority: 'High', completed: 0 },
      { title: "Study for tomorrow's exam.", dueDate: tomorrow, priority: 'High', completed: 0 },
      { title: 'Collect a parcel.', dueDate: inTwoDays, priority: 'Low', completed: 0 },
    ];
    for (const t of initialTasks) {
      insertTask.run(t.title, t.dueDate, t.priority, t.completed, nowIso, nowIso);
    }
  }

  if (eventCount === 0) {
    const insertEvent = db.prepare(
      'INSERT INTO events (title, event_date, event_time, description, created_at) VALUES (?, ?, ?, ?, ?)'
    );
    const initialEvents = [
      {
        title: 'Project sync meeting',
        date: today,
        time: '15:00',
        description: 'Weekly review with team.',
      },
      {
        title: 'Doctor appointment',
        date: inTwoDays,
        time: '10:30',
        description: 'Routine checkup at clinic.',
      },
      {
        title: 'Assignment submission deadline',
        date: inFourDays,
        time: '17:00',
        description: 'Upload final file before 5 PM.',
      },
    ];
    for (const ev of initialEvents) {
      insertEvent.run(ev.title, ev.date, ev.time, ev.description, nowIso);
    }
  }

  if (reminderCount === 0) {
    const insertReminder = db.prepare(
      'INSERT INTO reminders (title, remind_date, remind_time, completed, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const initialReminders = [
      { title: 'Pay electricity bill.', date: today, time: '18:00', completed: 0 },
      { title: 'Important phone call.', date: today, time: '19:30', completed: 0 },
      { title: 'Doctor appointment.', date: inTwoDays, time: '09:30', completed: 0 },
      { title: 'Assignment submission.', date: inFourDays, time: '16:00', completed: 0 },
    ];
    for (const r of initialReminders) {
      insertReminder.run(r.title, r.date, r.time, r.completed, nowIso, nowIso);
    }
  }

  db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('initialized', ?)").run(nowIso);
}
