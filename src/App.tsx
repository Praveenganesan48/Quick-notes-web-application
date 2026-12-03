import { useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, X } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { CalendarView } from './components/CalendarView';
import { DashboardHeader } from './components/DashboardHeader';
import { EditorialBackdrop } from './components/EditorialBackdrop';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FullScreenGlassIntro } from './components/FullScreenGlassIntro';
import { HomeDashboard } from './components/HomeDashboard';
import { NotesView } from './components/NotesView';
import { QuickAddModal } from './components/QuickAddModal';
import { RemindersView } from './components/RemindersView';
import { Sidebar } from './components/Sidebar';
import { TasksView } from './components/TasksView';
import { ResourceKey, usePlannerData } from './hooks/usePlannerData';
import { NavSection } from './types/planner';
import { isTaskToday } from './utils/dateUtils';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [quickModal, setQuickModal] = useState<'task' | 'note' | null>(null);
  const [glassBroken, setGlassBroken] = useState(false);

  const {
    notes,
    tasks,
    events,
    reminders,
    loading,
    loadError,
    sectionErrors,
    toast,
    dismissToast,
    reload,
    retryResource,
    addNote,
    updateNote,
    deleteNote,
    addTask,
    updateTask,
    toggleTask,
    deleteTask,
    addEvent,
    updateEvent,
    deleteEvent,
    addReminder,
    updateReminder,
    toggleReminder,
    deleteReminder,
  } = usePlannerData();

  const sectionResourceMap: Record<NavSection, ResourceKey[]> = {
    home: ['tasks', 'reminders'],
    notes: ['notes'],
    tasks: ['tasks'],
    calendar: ['events', 'tasks', 'reminders'],
    reminders: ['reminders'],
  };

  const activeSectionErrors = sectionResourceMap[activeSection]
    .map((key) => ({ key, message: sectionErrors[key] }))
    .filter((item): item is { key: ResourceKey; message: string } => Boolean(item.message));

  const safeNotes = Array.isArray(notes) ? notes : [];
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const safeEvents = Array.isArray(events) ? events : [];
  const safeReminders = Array.isArray(reminders) ? reminders : [];

  const counts = {
    todayTasks: safeTasks.filter((t) => isTaskToday(t.dueDate) && !t.completed).length,
    notes: safeNotes.length,
    pendingTasks: safeTasks.filter((t) => !t.completed).length,
    reminders: safeReminders.filter((r) => !r.completed).length,
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex linen-canvas text-[#252525]">
        <Sidebar
          activeSection={activeSection}
          onSelect={setActiveSection}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          counts={counts}
        />

        <div className="flex-1 min-w-0 flex flex-col relative">
          <EditorialBackdrop />
          <DashboardHeader
            onOpenMobileNav={() => setMobileNavOpen(true)}
            onQuickAddTask={() => setQuickModal('task')}
            onQuickAddNote={() => setQuickModal('note')}
          />

          <main className="flex-1 px-4 sm:px-8 py-7 relative z-10">
            <div className="max-w-[1320px] mx-auto">
              {loading ? (
                <div className="paper-sheet rounded-lg p-10 text-center space-y-3">
                  <div className="w-7 h-7 border-2 border-[#243653] border-t-[#FFB020] rounded-full animate-spin mx-auto" />
                  <p className="text-sm text-[#77736B]">Loading your organizer...</p>
                </div>
              ) : loadError ? (
                <div className="paper-sheet rounded-lg p-8 text-center space-y-4">
                  <AlertCircle className="w-8 h-8 text-[#991B1B] mx-auto" />
                  <div>
                    <h2 className="font-editorial text-xl font-semibold text-[#243653]">
                      Could not load your data
                    </h2>
                    <p className="text-sm text-[#77736B] mt-1">{loadError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void reload()}
                    className="btn-amber px-4 py-2 rounded-md text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Try Again</span>
                  </button>
                </div>
              ) : (
                <ErrorBoundary key={activeSection} scope={activeSection} onReset={() => void reload()}>
                  {activeSectionErrors.length > 0 && (
                    <div
                      role="alert"
                      className="mb-5 paper-sheet rounded-lg border border-[#FECACA] bg-[#FEF2F2]/95 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <AlertCircle className="w-4 h-4 text-[#991B1B] mt-0.5 shrink-0" />
                        <div className="text-xs text-[#991B1B] space-y-0.5">
                          <p className="font-semibold">Some data could not be loaded</p>
                          {activeSectionErrors.map(({ key, message }) => (
                            <p key={key}>
                              <span className="capitalize font-medium">{key}:</span> {message}
                            </p>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {activeSectionErrors.map(({ key }) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => void retryResource(key)}
                            className="btn-outline px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 bg-[#FFFDF8]"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Retry {key}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeSection}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                    >
                      {activeSection === 'home' && (
                        <HomeDashboard
                          tasks={safeTasks}
                          reminders={safeReminders}
                          onToggleTask={(task) => void toggleTask(task)}
                          onToggleReminder={(rem) => void toggleReminder(rem)}
                          onNavigate={setActiveSection}
                        />
                      )}

                      {activeSection === 'notes' && (
                        <NotesView
                          notes={safeNotes}
                          onAddNote={addNote}
                          onUpdateNote={updateNote}
                          onDeleteNote={deleteNote}
                        />
                      )}

                      {activeSection === 'tasks' && (
                        <TasksView
                          tasks={safeTasks}
                          onAddTask={addTask}
                          onUpdateTask={updateTask}
                          onToggleTask={toggleTask}
                          onDeleteTask={deleteTask}
                        />
                      )}

                      {activeSection === 'calendar' && (
                        <CalendarView
                          tasks={safeTasks}
                          events={safeEvents}
                          reminders={safeReminders}
                          onAddEvent={addEvent}
                          onUpdateEvent={updateEvent}
                          onDeleteEvent={deleteEvent}
                          onToggleTask={toggleTask}
                          onToggleReminder={toggleReminder}
                        />
                      )}

                      {activeSection === 'reminders' && (
                        <RemindersView
                          reminders={safeReminders}
                          onAddReminder={addReminder}
                          onUpdateReminder={updateReminder}
                          onDeleteReminder={deleteReminder}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </ErrorBoundary>
              )}
            </div>
          </main>
        </div>

        <QuickAddModal
          mode={quickModal}
          onClose={() => setQuickModal(null)}
          onAddTask={addTask}
          onAddNote={addNote}
        />

        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
              role="status"
              aria-live="polite"
              className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-md border text-sm font-medium ${
                toast.type === 'success'
                  ? 'bg-[#243653] text-[#FFFDF8] border-[#243653]'
                  : 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[#FFB020] shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={dismissToast}
                aria-label="Dismiss notification"
                className="ml-1 opacity-75 hover:opacity-100 p-0.5 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {!glassBroken && (
        <FullScreenGlassIntro onComplete={() => setGlassBroken(true)} />
      )}
    </MotionConfig>
  );
}
