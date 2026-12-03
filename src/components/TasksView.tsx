import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { TaskItem, TaskPriority } from '../types/planner';
import { formatShortDate, isTaskUpcoming, toISODate } from '../utils/dateUtils';
import { ConfirmDialog } from './ConfirmDialog';
import { CollapsiblePanel, SectionEntrance } from './MotionPrimitives';

interface TasksViewProps {
  tasks: TaskItem[];
  onAddTask: (data: {
    title: string;
    dueDate: string;
    priority: TaskPriority;
  }) => Promise<TaskItem>;
  onUpdateTask: (
    id: number,
    data: Partial<{
      title: string;
      dueDate: string;
      priority: TaskPriority;
      completed: boolean;
    }>,
    successMsg?: string
  ) => Promise<TaskItem>;
  onToggleTask: (task: TaskItem) => Promise<TaskItem>;
  onDeleteTask: (id: number) => Promise<void>;
}

type TaskTab = 'Today' | 'Upcoming' | 'Completed';

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  onAddTask,
  onUpdateTask,
  onToggleTask,
  onDeleteTask,
}) => {
  const [tab, setTab] = useState<TaskTab>('Today');
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(toISODate(new Date()));
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const counts = useMemo(() => {
    const todayIso = toISODate(new Date());
    return {
      Today: tasks.filter((t) => t.dueDate <= todayIso && !t.completed).length,
      Upcoming: tasks.filter((t) => isTaskUpcoming(t.dueDate) && !t.completed).length,
      Completed: tasks.filter((t) => t.completed).length,
    };
  }, [tasks]);

  const visibleTasks = useMemo(() => {
    const todayIso = toISODate(new Date());
    return tasks
      .filter((t) => {
        if (tab === 'Today') return t.dueDate <= todayIso && !t.completed;
        if (tab === 'Upcoming') return t.dueDate > todayIso && !t.completed;
        return t.completed;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [tasks, tab]);

  const openCreateForm = () => {
    setEditingTask(null);
    setTitle('');
    setDueDate(toISODate(new Date()));
    setPriority('Medium');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (task: TaskItem) => {
    setEditingTask(task);
    setTitle(task.title);
    setDueDate(task.dueDate);
    setPriority(task.priority);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setFormError('Please enter a task description.');
      return;
    }
    if (!dueDate) {
      setFormError('Please pick a due date.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editingTask) {
        await onUpdateTask(editingTask.id, {
          title: trimmed,
          dueDate,
          priority,
        });
      } else {
        await onAddTask({
          title: trimmed,
          dueDate,
          priority,
        });
      }
      setFormOpen(false);
      setEditingTask(null);
      setTitle('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteTask(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Tabs + Add Task Button */}
      <SectionEntrance>
        <div className="paper-sheet rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {(['Today', 'Upcoming', 'Completed'] as TaskTab[]).map((t) => {
              const active = tab === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`relative px-4 py-2 rounded-md text-xs font-semibold tabular-nums whitespace-nowrap min-h-[38px] ${
                    active
                      ? 'text-[#FFFDF8]'
                      : 'bg-[#F2EBDD]/60 text-[#77736B] border border-[#D8CCB7] hover:bg-[#F5D58F]/35 hover:text-[#243653]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="tasks-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 35 }}
                      className="absolute inset-0 rounded-md bg-[#243653]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">
                    {t} ({counts[t]})
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={openCreateForm}
            className="btn-amber px-4 py-2 rounded-md text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap min-h-[40px]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Task</span>
          </button>
        </div>
      </SectionEntrance>

      {/* Collapsible Task Form */}
      <CollapsiblePanel open={formOpen}>
        <form onSubmit={handleSubmit} className="paper-sheet rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#D8CCB7]">
            <h2 className="font-editorial text-xl font-semibold text-[#243653]">
              {editingTask ? 'Edit Task' : 'Add New Task'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="btn-icon-soft px-2.5 py-1 text-xs font-medium"
            >
              Cancel
            </button>
          </div>

          {formError && (
            <p className="text-xs font-medium text-[#991B1B] bg-[#FEE2E2] border border-[#FECACA] px-3 py-2 rounded">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-6">
              <label htmlFor="task-title" className="block text-xs font-medium text-[#243653] mb-1">
                Task Title
              </label>
              <input
                id="task-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Buy groceries, Call parents"
                className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525]"
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="task-date" className="block text-xs font-medium text-[#243653] mb-1">
                Due Date
              </label>
              <input
                id="task-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CCB7] bg-[#F2EBDD]/40 text-[#252525] tabular-nums"
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="task-priority" className="block text-xs font-medium text-[#243653] mb-1">
                Priority
              </label>
              <select
                id="task-priority"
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

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="btn-outline px-4 py-2 rounded-md text-sm font-medium min-h-[40px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-amber px-5 py-2 rounded-md text-sm font-semibold disabled:opacity-60 min-h-[40px]"
            >
              {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Save Task'}
            </button>
          </div>
        </form>
      </CollapsiblePanel>

      {/* Task Cards List */}
      <SectionEntrance delay={0.05}>
        <section className="paper-sheet rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#D8CCB7] flex items-center justify-between">
            <h2 className="font-editorial text-xl font-semibold text-[#243653]">
              {tab} Tasks
            </h2>
            <span className="text-xs text-[#77736B] tabular-nums">
              {visibleTasks.length} {visibleTasks.length === 1 ? 'task' : 'tasks'}
            </span>
          </div>

          {visibleTasks.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-editorial text-lg font-semibold text-[#243653]">
                No {tab.toLowerCase()} tasks
              </p>
              <p className="text-sm text-[#77736B] mt-1">
                {tab === 'Completed'
                  ? 'Tasks you mark as done will appear here.'
                  : 'Add a task to keep your day organized.'}
              </p>
              {tab !== 'Completed' && (
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="btn-amber mt-4 px-4 py-2 rounded-md text-xs font-semibold"
                >
                  Add Task
                </button>
              )}
            </div>
          ) : (
            <div className="p-4 space-y-2.5">
              {visibleTasks.map((task) => {
                const isOverdue = !task.completed && task.dueDate < toISODate(new Date());
                return (
                  <div
                    key={task.id}
                    className="paper-sheet paper-card-hover rounded-md px-4 py-3.5 flex items-start justify-between gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => void onToggleTask(task)}
                      className="flex items-start gap-3 text-left min-w-0 flex-1 group"
                    >
                      <span
                        className={`mt-0.5 w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 transition-colors duration-150 ${
                          task.completed
                            ? 'bg-[#243653] border-[#243653] text-[#FFFDF8]'
                            : 'border-[#77736B] group-hover:border-[#243653] group-hover:bg-[#F5D58F]/35'
                        }`}
                      >
                        {task.completed && <Check className="w-3 h-3" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-sm font-medium leading-snug transition-colors duration-150 ${
                            task.completed ? 'line-through text-[#77736B]' : 'text-[#252525]'
                          }`}
                        >
                          {task.title}
                        </span>
                        <span className="block text-xs text-[#77736B] mt-0.5 tabular-nums">
                          {isOverdue
                            ? `Overdue (${formatShortDate(task.dueDate)})`
                            : formatShortDate(task.dueDate)}{' '}
                          ·{' '}
                          <span
                            className={
                              task.priority === 'High' ? 'font-semibold text-[#243653]' : ''
                            }
                          >
                            {task.priority} Priority
                          </span>
                        </span>
                      </span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(task)}
                        aria-label="Edit task"
                        className="btn-icon-soft p-2"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(task)}
                        aria-label="Delete task"
                        className="btn-icon-soft p-2"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </SectionEntrance>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Task?"
        message={`Are you sure you want to delete "${deleteTarget?.title ?? ''}"?`}
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
