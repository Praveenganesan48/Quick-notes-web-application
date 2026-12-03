import React from 'react';
import {
  Bell,
  CalendarDays,
  CheckSquare,
  Home,
  NotebookPen,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { NavSection } from '../types/planner';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  counts: {
    todayTasks: number;
    notes: number;
    pendingTasks: number;
    reminders: number;
  };
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'notes', label: 'Notes', icon: NotebookPen },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'reminders', label: 'Reminders', icon: Bell },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  mobileOpen,
  onCloseMobile,
  counts,
}) => {
  const getCountForSection = (id: NavSection): number | null => {
    if (id === 'home' && counts.todayTasks > 0) return counts.todayTasks;
    if (id === 'notes' && counts.notes > 0) return counts.notes;
    if (id === 'tasks' && counts.pendingTasks > 0) return counts.pendingTasks;
    if (id === 'reminders' && counts.reminders > 0) return counts.reminders;
    return null;
  };

  const renderNavList = (layoutScope: string) => (
    <div className="flex h-full flex-col justify-between bg-[#000000] text-[#FFFFFF] border-r border-[#333333] px-4 py-6">
      <div>
        <div className="flex items-start justify-between px-3 pb-6 mb-5 border-b border-[#333333]">
          <button
            type="button"
            onClick={() => {
              onSelect('home');
              onCloseMobile();
            }}
            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB020] rounded px-1 -mx-1 hover:opacity-90"
          >
            <span className="font-editorial block text-2xl font-semibold tracking-tight text-[#FFFFFF]">
              Quick Note
            </span>
            <span className="block text-xs text-[#D6D6D6] mt-0.5 tracking-wide">
              Personal Organizer
            </span>
            <span
              className="block w-10 h-0.5 bg-[#FFB020] mt-2.5 rounded-full shadow-[0_0_8px_rgba(255,176,32,0.5)]"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden p-2 rounded-md text-[#FFFFFF] hover:bg-[#242424] transition-colors duration-150 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Main navigation" className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const count = getCountForSection(item.id);

            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.12 }}
                onClick={() => {
                  onSelect(item.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative w-full flex items-center justify-between px-3.5 py-2.5 rounded-md text-sm font-medium min-h-[44px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB020] ${
                  isActive
                    ? 'text-[#000000] font-semibold'
                    : 'text-[#FFFFFF] hover:bg-[#242424] hover:shadow-[0_0_14px_rgba(255,255,255,0.06)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={`sidebar-active-bg-${layoutScope}`}
                    transition={{ type: 'spring', stiffness: 420, damping: 35 }}
                    className="absolute inset-0 rounded-md bg-[#FFB020] shadow-[0_4px_16px_-2px_rgba(255,176,32,0.45)]"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`relative z-10 flex items-center gap-3 whitespace-nowrap shrink-0 transition-transform duration-150 ${
                    isActive ? '' : 'group-hover:translate-x-1'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                      isActive
                        ? 'text-[#000000] scale-105'
                        : 'text-[#FFFFFF] group-hover:scale-110 group-hover:translate-x-0.5'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {count !== null && (
                  <span
                    className={`relative z-10 text-xs font-semibold tabular-nums transition-colors duration-150 ${
                      isActive ? 'text-[#000000]' : 'text-[#D6D6D6]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </motion.button>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 mt-6 border-t border-[#333333] px-2 flex items-center justify-between gap-2">
        <span className="block text-xs italic font-editorial tracking-wide text-[#D6D6D6]">
          Plan &bull; Focus &bull; Achieve
        </span>
        <span
          className="w-4 h-0.5 bg-[#FFB020]/80 rounded-full shrink-0"
          aria-hidden="true"
        />
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 xl:w-64 shrink-0 h-screen sticky top-0 z-20">
        {renderNavList('desktop')}
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-[#000000]/65"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-72 max-w-[85vw] h-full z-10"
            >
              {renderNavList('mobile')}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
