import React, { useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { ReminderItem } from '../types/planner';
import { formatShortDate, formatTime12h, toISODate } from '../utils/dateUtils';
import { ConfirmDialog } from './ConfirmDialog';
import { SectionEntrance } from './MotionPrimitives';

interface RemindersViewProps {
  reminders: ReminderItem[];
  onAddReminder: (data: {
    title: string;
    remindDate: string;
    remindTime: string;
  }) => Promise<ReminderItem>;
  onUpdateReminder: (
    id: number,
    data: Partial<{
      title: string;
      remindDate: string;
      remindTime: string;
      completed: boolean;
    }>,
    successMsg?: string
  ) => Promise<ReminderItem>;
  onDeleteReminder: (id: number) => Promise<void>;
}

export const RemindersView: React.FC<RemindersViewProps> = ({
  reminders,
  onAddReminder,
  onUpdateReminder,
  onDeleteReminder,
}) => {
  const [editingReminder, setEditingReminder] = useState<ReminderItem | null>(null);
  const [title, setTitle] = useState('');
  const [remindDate, setRemindDate] = useState(toISODate(new Date()));
  const [remindTime, setRemindTime] = useState('09:30');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ReminderItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const sorted = [...reminders].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return `${a.remindDate} ${a.remindTime}`.localeCompare(`${b.remindDate} ${b.remindTime}`);
  });

  const startEdit = (rem: ReminderItem) => {
    setEditingReminder(rem);
    setTitle(rem.title);
    setRemindDate(rem.remindDate);
    setRemindTime(rem.remindTime);
    setFormError(null);
  };

  const resetForm = () => {
    setEditingReminder(null);
    setTitle('');
    setRemindDate(toISODate(new Date()));
    setRemindTime('09:30');
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setFormError('Please enter a reminder title.');
      return;
    }
    if (!remindDate || !remindTime) {
      setFormError('Please set both date and time.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editingReminder) {
        await onUpdateReminder(editingReminder.id, {
          title: trimmed,
          remindDate,
          remindTime,
        });
      } else {
        await onAddReminder({
          title: trimmed,
          remindDate,
          remindTime,
        });
      }
      resetForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save reminder.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteReminder(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Add / Edit Form */}
      <SectionEntrance className="lg:col-span-5">
        <section className="paper-sheet paper-card-hover rounded-lg p-6">
          <h2 className="font-editorial text-xl font-semibold text-[#243653] pb-3 border-b border-[#D8CCB7]">
            {editingReminder ? 'Edit Reminder' : 'Add Reminder'}
          </h2>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {formError && (
              <p className="text-xs font-medium text-[#991B1B] bg-[#FEE2E2] border border-[#FECACA] px-3 py-2 rounded">
                {formError}
              </p>
            )}

            <div>
              <label htmlFor="rem-title" className="block text-xs font-medium text-[#243653] mb-1">
                Reminder Title
              </label>
              <input
                id="rem-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Pay electricity bill, Doctor appointment"
                className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rem-date" className="block text-xs font-medium text-[#243653] mb-1">
                  Date
                </label>
                <input
                  id="rem-date"
                  type="date"
                  value={remindDate}
                  onChange={(e) => setRemindDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525] tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="rem-time" className="block text-xs font-medium text-[#243653] mb-1">
                  Time
                </label>
                <input
                  id="rem-time"
                  type="time"
                  value={remindTime}
                  onChange={(e) => setRemindTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525] tabular-nums"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="btn-amber flex-1 px-4 py-2 rounded-md text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 min-h-[40px]"
              >
                <Plus className="w-4 h-4" />
                <span>{saving ? 'Saving...' : editingReminder ? 'Save Changes' : 'Save Reminder'}</span>
              </button>
              {editingReminder && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="btn-outline px-3.5 py-2 rounded-md text-sm font-medium min-h-[40px]"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      </SectionEntrance>

      {/* Reminders List */}
      <SectionEntrance delay={0.06} className="lg:col-span-7">
        <section className="paper-sheet paper-card-hover rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#D8CCB7] flex items-center justify-between">
            <h2 className="font-editorial text-xl font-semibold text-[#243653]">
              All Reminders
            </h2>
            <span className="text-xs text-[#77736B] tabular-nums">
              {reminders.filter((r) => !r.completed).length} upcoming
            </span>
          </div>

          {sorted.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-editorial text-lg font-semibold text-[#243653]">
                No reminders yet
              </p>
              <p className="text-sm text-[#77736B] mt-1">
                Add a reminder on the left to keep important dates and times in sight.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#D8CCB7]/70">
              {sorted.map((rem) => (
                <li
                  key={rem.id}
                  className="interactive-row px-6 py-4 flex items-start justify-between gap-4"
                >
                  <button
                    type="button"
                    onClick={() =>
                      void onUpdateReminder(
                        rem.id,
                        { completed: !rem.completed },
                        rem.completed ? 'Reminder reopened.' : 'Reminder marked as completed.'
                      )
                    }
                    className="flex items-start gap-3 text-left min-w-0 flex-1 group"
                  >
                    <span
                      className={`mt-0.5 w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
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
                      <span className="block text-xs text-[#77736B] tabular-nums mt-0.5">
                        {formatShortDate(rem.remindDate)} · {formatTime12h(rem.remindTime)}
                        {rem.completed ? ' · Completed' : ''}
                      </span>
                    </span>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(rem)}
                      aria-label="Edit reminder"
                      className="btn-icon-soft p-2"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rem)}
                      aria-label="Delete reminder"
                      className="btn-icon-soft p-2"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </SectionEntrance>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Reminder?"
        message={`Are you sure you want to delete "${deleteTarget?.title ?? ''}"?`}
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
