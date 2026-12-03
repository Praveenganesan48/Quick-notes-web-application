import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { NoteItem, TaskItem, TaskPriority } from '../types/planner';
import { toISODate } from '../utils/dateUtils';
import { ModalContainer } from './MotionPrimitives';

interface QuickAddModalProps {
  mode: 'task' | 'note' | null;
  onClose: () => void;
  onAddTask: (data: {
    title: string;
    dueDate: string;
    priority: TaskPriority;
  }) => Promise<TaskItem>;
  onAddNote: (data: {
    title: string;
    description: string;
    pinned?: boolean;
  }) => Promise<NoteItem>;
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  mode,
  onClose,
  onAddTask,
  onAddNote,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(toISODate(new Date()));
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [pinned, setPinned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (mode) {
      setTitle('');
      setDescription('');
      setDueDate(toISODate(new Date()));
      setPriority('Medium');
      setPinned(false);
      setError(null);
      setSaving(false);
    }
  }, [mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError(mode === 'task' ? 'Please enter a task title.' : 'Please enter a note title.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (mode === 'task') {
        await onAddTask({
          title: trimmedTitle,
          dueDate,
          priority,
        });
      } else {
        await onAddNote({
          title: trimmedTitle,
          description: description.trim(),
          pinned,
        });
      }
      setTitle('');
      setDescription('');
      setPinned(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalContainer open={Boolean(mode)} onBackdropClick={saving ? undefined : onClose}>
      <div className="paper-sheet rounded-lg w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#D8CCB7]">
          <h2 className="font-editorial text-xl font-semibold text-[#243653]">
            {mode === 'task' ? 'Add Task' : 'Add Note'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="btn-icon-soft p-1.5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <p className="text-xs font-medium text-[#991B1B] bg-[#FEE2E2] border border-[#FECACA] px-3 py-2 rounded">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#243653] mb-1">
              {mode === 'task' ? 'Task Title' : 'Note Title'}
            </label>
            <input
              type="text"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                mode === 'task'
                  ? 'e.g., Buy groceries, Call parents'
                  : 'e.g., Shopping requirements'
              }
              className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525]"
            />
          </div>

          {mode === 'task' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#243653] mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#243653] mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525]"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-[#243653] mb-1">
                  Description
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Write note details..."
                  className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525]"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-sm text-[#243653] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                  className="w-4 h-4 accent-[#243653]"
                />
                <span>Pin this note</span>
              </label>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-outline px-4 py-2 rounded-md text-sm font-medium min-h-[40px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-amber px-5 py-2 rounded-md text-sm font-semibold disabled:opacity-60 min-h-[40px]"
            >
              {saving ? 'Saving...' : mode === 'task' ? 'Save Task' : 'Save Note'}
            </button>
          </div>
        </form>
      </div>
    </ModalContainer>
  );
};
