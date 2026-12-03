import React, { useMemo, useState } from 'react';
import { Bell, Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from 'lucide-react';
import { CalendarEvent, ReminderItem, TaskItem } from '../types/planner';
import { formatTime12h, getMonthGrid, toISODate } from '../utils/dateUtils';
import { ConfirmDialog } from './ConfirmDialog';
import { SectionEntrance } from './MotionPrimitives';

interface CalendarViewProps {
  tasks: TaskItem[];
  events: CalendarEvent[];
  reminders: ReminderItem[];
  onAddEvent: (data: {
    title: string;
    eventDate: string;
    eventTime?: string;
    description?: string;
  }) => Promise<CalendarEvent>;
  onUpdateEvent: (
    id: number,
    data: Partial<{
      title: string;
      eventDate: string;
      eventTime: string;
      description: string;
    }>
  ) => Promise<CalendarEvent>;
  onDeleteEvent: (id: number) => Promise<void>;
  onToggleTask: (task: TaskItem) => Promise<TaskItem>;
  onToggleReminder: (reminder: ReminderItem) => Promise<ReminderItem>;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  tasks,
  events,
  reminders,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
  onToggleTask,
  onToggleReminder,
}) => {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(toISODate(now));

  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [title, setTitle] = useState('');
  const [eventTime, setEventTime] = useState('10:00');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CalendarEvent | null>(null);
  const [deleting, setDeleting] = useState(false);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const cells = useMemo(() => getMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const countsByDate = useMemo(() => {
    const map: Record<string, { tasks: number; events: number; reminders: number }> = {};
    tasks.forEach((t) => {
      map[t.dueDate] ??= { tasks: 0, events: 0, reminders: 0 };
      map[t.dueDate].tasks += 1;
    });
    events.forEach((ev) => {
      map[ev.eventDate] ??= { tasks: 0, events: 0, reminders: 0 };
      map[ev.eventDate].events += 1;
    });
    reminders.forEach((rem) => {
      map[rem.remindDate] ??= { tasks: 0, events: 0, reminders: 0 };
      map[rem.remindDate].reminders += 1;
    });
    return map;
  }, [tasks, events, reminders]);

  const selectedEvents = events.filter((e) => e.eventDate === selectedDate);
  const selectedTasks = tasks.filter((t) => t.dueDate === selectedDate);
  const selectedReminders = reminders.filter((r) => r.remindDate === selectedDate);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const startEditEvent = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setTitle(ev.title);
    setEventTime(ev.eventTime || '');
    setDescription(ev.description || '');
    setFormError(null);
  };

  const cancelEditEvent = () => {
    setEditingEvent(null);
    setTitle('');
    setEventTime('10:00');
    setDescription('');
    setFormError(null);
  };

  const handleSubmitEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setFormError('Please enter an event title.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editingEvent) {
        await onUpdateEvent(editingEvent.id, {
          title: trimmed,
          eventDate: selectedDate,
          eventTime: eventTime || '',
          description: description.trim(),
        });
        setEditingEvent(null);
        setEventTime('10:00');
      } else {
        await onAddEvent({
          title: trimmed,
          eventDate: selectedDate,
          eventTime: eventTime || '',
          description: description.trim(),
        });
      }
      setTitle('');
      setDescription('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save event.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteEvent(deleteTarget.id);
      if (editingEvent?.id === deleteTarget.id) {
        cancelEditEvent();
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Monthly Calendar */}
      <SectionEntrance className="xl:col-span-7">
        <section className="paper-sheet paper-card-hover rounded-lg p-6">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#D8CCB7]">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#243653]">
                {monthLabel}
              </h2>
              <p className="text-xs text-[#77736B] mt-0.5">
                Select a date to view tasks or add important events.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="btn-outline p-2 rounded-md"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const t = new Date();
                  setViewYear(t.getFullYear());
                  setViewMonth(t.getMonth());
                  setSelectedDate(toISODate(t));
                }}
                className="btn-outline px-3 py-1.5 text-xs font-semibold rounded-md"
              >
                Today
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="btn-outline p-2 rounded-md"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 mt-4 text-center">
            {WEEKDAYS.map((day) => (
              <div key={day} className="text-xs font-medium text-[#77736B] py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 mt-1">
            {cells.map((cell) => {
              const info = countsByDate[cell.iso];
              const isSelected = cell.iso === selectedDate;
              const hasImportant = (info?.events ?? 0) > 0 || (info?.reminders ?? 0) > 0;
              const hasTasks = (info?.tasks ?? 0) > 0;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso)}
                  className={`h-12 sm:h-14 rounded-md flex flex-col items-center justify-center tabular-nums text-sm ${
                    isSelected
                      ? 'bg-[#243653] text-[#FFFDF8] font-semibold shadow-xs'
                      : cell.isToday
                      ? 'bg-[#FFB020]/25 text-[#243653] font-semibold border border-[#FFB020] hover:bg-[#F5D58F]/55'
                      : cell.inCurrentMonth
                      ? 'text-[#252525] hover:bg-[#F5D58F]/40 hover:text-[#243653]'
                      : 'text-[#77736B]/45 hover:bg-[#F5D58F]/20'
                  }`}
                >
                  <span>{cell.date.getDate()}</span>
                  {(hasImportant || hasTasks) && (
                    <span className="flex items-center gap-1 mt-1" aria-hidden="true">
                      {hasImportant && <span className="w-1.5 h-1.5 rounded-full bg-[#FFB020]" />}
                      {hasTasks && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-[#FFFDF8]/85' : 'bg-[#243653]/65'
                          }`}
                        />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </SectionEntrance>

      {/* Selected Date Details + Add Event */}
      <SectionEntrance delay={0.06} className="xl:col-span-5">
        <section className="paper-sheet paper-card-hover rounded-lg p-6 space-y-5">
          <div className="pb-3 border-b border-[#D8CCB7]">
            <p className="text-xs text-[#77736B] tabular-nums">{selectedDate}</p>
            <h2 className="font-editorial text-xl font-semibold text-[#243653] mt-0.5">
              Schedule for Selected Date
            </h2>
          </div>

          <form onSubmit={handleSubmitEvent} className="space-y-3 pb-4 border-b border-[#D8CCB7]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#243653]">
                {editingEvent ? 'Edit Event' : 'Add Important Event'}
              </h3>
              {editingEvent && (
                <button
                  type="button"
                  onClick={cancelEditEvent}
                  className="text-xs text-[#77736B] hover:text-[#243653] inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
              )}
            </div>
            {formError && (
              <p className="text-xs font-medium text-[#991B1B] bg-[#FEE2E2] border border-[#FECACA] px-3 py-2 rounded">
                {formError}
              </p>
            )}
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Event title (e.g., Doctor appointment)"
              className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525]"
            />
            <div className="flex gap-2">
              <input
                type="time"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525] tabular-nums"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short note (optional)"
                className="flex-1 min-w-0 px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525]"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="btn-amber w-full px-4 py-2 rounded-md text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 min-h-[40px]"
            >
              {editingEvent ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>
                {saving
                  ? 'Saving...'
                  : editingEvent
                  ? 'Save Changes'
                  : 'Add Event'}
              </span>
            </button>
          </form>

          <div>
            <h3 className="text-xs font-semibold text-[#77736B] mb-2">
              Events ({selectedEvents.length})
            </h3>
            {selectedEvents.length === 0 ? (
              <p className="text-xs text-[#77736B] italic">No events on this date.</p>
            ) : (
              <ul className="divide-y divide-[#D8CCB7]/60">
                {selectedEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="interactive-row rounded-md px-2 -mx-2 py-2.5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#252525]">{ev.title}</p>
                      <p className="text-xs text-[#77736B] tabular-nums">
                        {ev.eventTime ? formatTime12h(ev.eventTime) : 'All day'}
                        {ev.description ? ` · ${ev.description}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditEvent(ev)}
                        aria-label={`Edit event ${ev.title}`}
                        className="btn-icon-soft p-1.5"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ev)}
                        aria-label={`Delete event ${ev.title}`}
                        className="btn-icon-soft p-1.5"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#77736B] mb-2">
              Tasks Due ({selectedTasks.length})
            </h3>
            {selectedTasks.length === 0 ? (
              <p className="text-xs text-[#77736B] italic">No tasks due on this date.</p>
            ) : (
              <ul className="divide-y divide-[#D8CCB7]/60">
                {selectedTasks.map((t) => (
                  <li key={t.id} className="interactive-row rounded-md px-2 -mx-2">
                    <button
                      type="button"
                      onClick={() => void onToggleTask(t)}
                      className="w-full py-2.5 text-left flex items-start gap-2.5 group"
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          t.completed
                            ? 'bg-[#243653] border-[#243653] text-[#FFFDF8]'
                            : 'border-[#77736B] group-hover:border-[#243653] group-hover:bg-[#F5D58F]/35'
                        }`}
                      >
                        {t.completed && <Check className="w-3 h-3" />}
                      </span>
                      <span className="min-w-0">
                        <span
                          className={`block text-sm font-medium ${
                            t.completed ? 'line-through text-[#77736B]' : 'text-[#252525]'
                          }`}
                        >
                          {t.title}
                        </span>
                        <span className="block text-xs text-[#77736B]">
                          {t.priority} Priority
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#77736B] mb-2 flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-[#FFB020]" />
              <span>Reminders ({selectedReminders.length})</span>
            </h3>
            {selectedReminders.length === 0 ? (
              <p className="text-xs text-[#77736B] italic">No reminders on this date.</p>
            ) : (
              <ul className="divide-y divide-[#D8CCB7]/60">
                {selectedReminders.map((rem) => (
                  <li key={rem.id} className="interactive-row rounded-md px-2 -mx-2">
                    <button
                      type="button"
                      onClick={() => void onToggleReminder(rem)}
                      className="w-full py-2.5 text-left flex items-start gap-2.5 group"
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          rem.completed
                            ? 'bg-[#243653] border-[#243653] text-[#FFFDF8]'
                            : 'border-[#77736B] group-hover:border-[#243653] group-hover:bg-[#F5D58F]/35'
                        }`}
                      >
                        {rem.completed && <Check className="w-3 h-3" />}
                      </span>
                      <span className="min-w-0">
                        <span
                          className={`block text-sm font-medium ${
                            rem.completed ? 'line-through text-[#77736B]' : 'text-[#252525]'
                          }`}
                        >
                          {rem.title}
                        </span>
                        <span className="block text-xs text-[#77736B] tabular-nums">
                          {formatTime12h(rem.remindTime)} · {rem.completed ? 'Completed' : 'Upcoming'}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </SectionEntrance>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Event?"
        message={`Remove "${deleteTarget?.title ?? ''}" from your calendar?`}
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
