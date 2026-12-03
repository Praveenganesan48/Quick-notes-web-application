import React from 'react';
import {
  ArrowRight,
  Bell,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { NavSection, ReminderItem, TaskItem } from '../types/planner';
import {
  formatShortDate,
  formatTime12h,
  formatTimestamp,
  isTaskOverdue,
  isTaskToday,
} from '../utils/dateUtils';
import { SectionEntrance } from './MotionPrimitives';

interface HomeDashboardProps {
  tasks: TaskItem[];
  reminders: ReminderItem[];
  onToggleTask: (task: TaskItem) => void;
  onToggleReminder: (reminder: ReminderItem) => void;
  onNavigate: (section: NavSection) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  tasks,
  reminders,
  onToggleTask,
  onToggleReminder,
  onNavigate,
}) => {
  const todayTasks = tasks.filter((t) => isTaskToday(t.dueDate));
  const todayCompletedCount = todayTasks.filter((t) => t.completed).length;

  const pendingTasks = [...tasks]
    .filter((t) => !t.completed)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const completedTasks = [...tasks]
    .filter((t) => t.completed)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const highPriorityPending = pendingTasks.filter((t) => t.priority === 'High').length;

  const progressPct =
    tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0;

  // Circular SVG progress ring geometry
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  const upcomingReminders = [...reminders]
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return `${a.remindDate} ${a.remindTime}`.localeCompare(
        `${b.remindDate} ${b.remindTime}`
      );
    })
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* SECTION A – TODAY'S OVERVIEW */}
      <SectionEntrance delay={0}>
        <section aria-label="Today's Overview" className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="paper-sheet paper-card-hover rounded-lg p-5 text-left flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-xs font-medium text-[#77736B]">Today’s Tasks</p>
              <p className="font-editorial text-3xl font-semibold text-[#243653] tabular-nums mt-1">
                {todayTasks.length}
              </p>
              <span className="block w-7 h-0.5 bg-[#FFB020] mt-2 rounded-full" aria-hidden="true" />
              <p className="text-xs text-[#77736B] tabular-nums mt-1.5">
                {todayCompletedCount} completed today
              </p>
            </div>
            <span className="w-11 h-11 rounded-md bg-[#E7D9C4]/65 border border-[#D8CCB7] flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-5 h-5 text-[#243653]" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="paper-sheet paper-card-hover rounded-lg p-5 text-left flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-xs font-medium text-[#77736B]">Pending Tasks</p>
              <p className="font-editorial text-3xl font-semibold text-[#243653] tabular-nums mt-1">
                {pendingTasks.length}
              </p>
              <span className="block w-7 h-0.5 bg-[#243653]/30 mt-2 rounded-full" aria-hidden="true" />
              <p className="text-xs text-[#77736B] tabular-nums mt-1.5">
                {highPriorityPending} high priority
              </p>
            </div>
            <span className="w-11 h-11 rounded-md bg-[#FFB020]/20 border border-[#FFB020]/45 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-[#243653]" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="paper-sheet paper-card-hover rounded-lg p-5 text-left flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-xs font-medium text-[#77736B]">Completed Tasks</p>
              <p className="font-editorial text-3xl font-semibold text-[#243653] tabular-nums mt-1">
                {completedTasks.length}
              </p>
              <span className="block w-7 h-0.5 bg-[#243653] mt-2 rounded-full" aria-hidden="true" />
              <p className="text-xs text-[#77736B] tabular-nums mt-1.5">
                Of {tasks.length} total tasks
              </p>
            </div>
            <span className="w-11 h-11 rounded-md bg-[#243653] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-[#FFB020]" />
            </span>
          </button>
        </section>
      </SectionEntrance>

      {/* Main Responsive 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: SECTION B (Pending Tasks) + SECTION C (Completed Tasks) */}
        <div className="lg:col-span-7 space-y-6">
          {/* SECTION B – PENDING TASKS */}
          <SectionEntrance delay={0.05}>
            <section className="paper-sheet paper-card-hover rounded-lg p-6">
              <div className="flex items-center justify-between pb-3 border-b border-[#D8CCB7]">
                <div>
                  <h2 className="font-editorial text-xl font-semibold text-[#243653]">
                    Pending Tasks
                  </h2>
                  <p className="text-xs text-[#77736B] tabular-nums mt-0.5">
                    {pendingTasks.length} {pendingTasks.length === 1 ? 'task' : 'tasks'} awaiting completion
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('tasks')}
                  className="btn-icon-soft px-2.5 py-1.5 text-xs font-semibold text-[#243653] inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Open Tasks</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {pendingTasks.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-[#77736B]">
                    All tasks are completed. Enjoy the rest of your day.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="btn-amber mt-3 px-4 py-2 rounded-md text-xs font-semibold"
                  >
                    Add a Task
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#D8CCB7]/60 mt-1">
                  {pendingTasks.slice(0, 6).map((task) => {
                    const overdue = isTaskOverdue(task.dueDate, task.completed);
                    return (
                      <li key={task.id} className="interactive-row rounded-md px-2 -mx-2">
                        <button
                          type="button"
                          onClick={() => onToggleTask(task)}
                          className="w-full py-3 text-left flex items-start gap-3 min-w-0 group"
                        >
                          <span className="mt-0.5 w-4 h-4 rounded border border-[#77736B] group-hover:border-[#243653] group-hover:bg-[#F5D58F]/35 transition-colors duration-150 shrink-0" />
                          <span className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                            <span className="text-sm font-medium text-[#252525] leading-snug truncate">
                              {task.title}
                            </span>
                            <span className="text-xs text-[#77736B] tabular-nums shrink-0">
                              <span className={overdue ? 'text-[#991B1B] font-medium' : ''}>
                                {overdue
                                  ? `Overdue (${formatShortDate(task.dueDate)})`
                                  : formatShortDate(task.dueDate)}
                              </span>
                              {' · '}
                              <span
                                className={
                                  task.priority === 'High'
                                    ? 'font-semibold text-[#243653]'
                                    : ''
                                }
                              >
                                {task.priority} Priority
                              </span>
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </SectionEntrance>

          {/* SECTION C – COMPLETED TASKS */}
          <SectionEntrance delay={0.1}>
            <section className="paper-sheet paper-card-hover rounded-lg p-6">
              <div className="flex items-center justify-between pb-3 border-b border-[#D8CCB7]">
                <div>
                  <h2 className="font-editorial text-xl font-semibold text-[#243653]">
                    Completed Tasks
                  </h2>
                  <p className="text-xs text-[#77736B] tabular-nums mt-0.5">
                    {completedTasks.length} recently finished
                  </p>
                </div>
                <span className="text-xs font-medium text-[#77736B] tabular-nums">
                  {completedTasks.length} done
                </span>
              </div>

              {completedTasks.length === 0 ? (
                <p className="text-sm text-[#77736B] py-6 text-center">
                  No completed tasks yet. Check off a pending task to track progress.
                </p>
              ) : (
                <ul className="divide-y divide-[#D8CCB7]/60 mt-1">
                  {completedTasks.slice(0, 5).map((task) => (
                    <li key={task.id} className="interactive-row rounded-md px-2 -mx-2">
                      <button
                        type="button"
                        onClick={() => onToggleTask(task)}
                        className="w-full py-3 text-left flex items-start gap-3 min-w-0"
                      >
                        <span className="mt-0.5 w-4 h-4 rounded bg-[#243653] border border-[#243653] text-[#FFFDF8] flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3" />
                        </span>
                        <span className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                          <span className="text-sm text-[#77736B] line-through truncate">
                            {task.title}
                          </span>
                          <span className="text-xs text-[#77736B] tabular-nums shrink-0">
                            Completed · {formatTimestamp(task.updatedAt)}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </SectionEntrance>
        </div>

        {/* Right Column: SECTION D (Today's Progress) + SECTION E (Upcoming Reminders) */}
        <div className="lg:col-span-5 space-y-6">
          {/* SECTION D – TODAY'S PROGRESS */}
          <SectionEntrance delay={0.07}>
            <section className="paper-sheet paper-card-hover rounded-lg p-6">
              <div className="flex items-center justify-between pb-3 border-b border-[#D8CCB7]">
                <h2 className="font-editorial text-xl font-semibold text-[#243653]">
                  Today’s Progress
                </h2>
                <span className="text-xs font-medium text-[#77736B] tabular-nums">
                  {completedTasks.length}/{tasks.length} tasks
                </span>
              </div>

              <div className="mt-5 flex items-center gap-5">
                {/* Circular Progress Ring */}
                <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                  <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                    <circle
                      cx="50"
                      cy="50"
                      r={ringRadius}
                      fill="none"
                      stroke="#E7D9C4"
                      strokeWidth="8"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r={ringRadius}
                      fill="none"
                      stroke="#243653"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-[stroke-dashoffset] duration-300"
                    />
                    {progressPct > 0 && (
                      <circle
                        cx="50"
                        cy="50"
                        r={ringRadius}
                        fill="none"
                        stroke="#FFB020"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={`10 ${ringCircumference}`}
                        strokeDashoffset={ringOffset}
                        className="transition-[stroke-dashoffset] duration-300"
                      />
                    )}
                  </svg>
                  <span className="absolute font-editorial text-xl font-semibold text-[#243653] tabular-nums">
                    {progressPct}%
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-2.5">
                  <p className="text-sm text-[#252525] leading-snug">
                    {tasks.length === 0
                      ? 'Add tasks to start tracking your daily momentum.'
                      : progressPct === 100
                      ? 'Every scheduled task is completed!'
                      : `${completedTasks.length} of ${tasks.length} tasks completed across your organizer.`}
                  </p>
                  <div className="h-2 w-full bg-[#E7D9C4] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#FFB020] rounded-full transition-[width] duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <p className="text-xs text-[#77736B] tabular-nums">
                    Today: {todayCompletedCount} of {todayTasks.length} done
                  </p>
                </div>
              </div>
            </section>
          </SectionEntrance>

          {/* SECTION E – UPCOMING REMINDERS */}
          <SectionEntrance delay={0.12}>
            <section className="paper-sheet paper-card-hover rounded-lg p-6">
              <div className="flex items-center justify-between pb-3 border-b border-[#D8CCB7]">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#FFB020]" />
                  <h2 className="font-editorial text-xl font-semibold text-[#243653]">
                    Upcoming Reminders
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('reminders')}
                  className="btn-icon-soft px-2.5 py-1.5 text-xs font-semibold text-[#243653] inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Manage</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {upcomingReminders.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-[#77736B]">
                    You have no upcoming reminders.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('reminders')}
                    className="btn-outline mt-3 px-4 py-2 rounded-md text-xs font-semibold"
                  >
                    Set a Reminder
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#D8CCB7]/60 mt-1">
                  {upcomingReminders.map((rem) => (
                    <li key={rem.id} className="interactive-row rounded-md px-2 -mx-2">
                      <button
                        type="button"
                        onClick={() => onToggleReminder(rem)}
                        className="w-full py-3 text-left flex items-start gap-3 min-w-0 group"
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
                        <span className="min-w-0 flex-1">
                          <span
                            className={`block text-sm font-medium leading-snug ${
                              rem.completed ? 'line-through text-[#77736B]' : 'text-[#252525]'
                            }`}
                          >
                            {rem.title}
                          </span>
                          <span className="block text-xs text-[#77736B] tabular-nums mt-0.5">
                            {formatShortDate(rem.remindDate)} · {formatTime12h(rem.remindTime)} ·{' '}
                            <span
                              className={
                                rem.completed ? 'text-[#77736B]' : 'text-[#243653] font-medium'
                              }
                            >
                              {rem.completed ? 'Completed' : 'Upcoming'}
                            </span>
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </SectionEntrance>
        </div>
      </div>
    </div>
  );
};
