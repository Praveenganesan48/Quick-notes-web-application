import React, { useState } from 'react';
import { Menu, NotebookPen, Plus } from 'lucide-react';
import { formatEditorialDate } from '../utils/dateUtils';

interface DashboardHeaderProps {
  onOpenMobileNav: () => void;
  onQuickAddTask: () => void;
  onQuickAddNote: () => void;
}

const AVATAR_SRC = '/src/assets/images/avatar_planner_user_1796317868518.jpg';

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  onOpenMobileNav,
  onQuickAddTask,
  onQuickAddNote,
}) => {
  const [imgError, setImgError] = useState(false);
  const dateLabel = formatEditorialDate(new Date());

  return (
    <header className="relative z-10 border-b border-[#D8CCB7] bg-[#F2EBDD]/85 backdrop-blur-[2px] px-4 sm:px-8 py-5">
      <div className="max-w-[1320px] mx-auto flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="lg:hidden mt-1 p-2 rounded-md border border-[#D8CCB7] bg-[#FFFDF8] text-[#243653] hover:bg-[#E7D9C4]/50 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div>
            <p className="text-xs font-medium tracking-wide text-[#77736B] tabular-nums">
              {dateLabel}
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#243653] tracking-tight mt-0.5">
              Good Morning, Praveen!
            </h1>
            <p className="text-xs sm:text-sm text-[#77736B] mt-0.5">
              Make today meaningful, one task at a time.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onQuickAddNote}
              className="btn-outline px-3.5 py-2 rounded-md text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <NotebookPen className="w-4 h-4 text-[#243653]" />
              <span>Add Note</span>
            </button>
            <button
              type="button"
              onClick={onQuickAddTask}
              className="btn-amber px-4 py-2 rounded-md text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              <span>Add Task</span>
            </button>
          </div>

          <div className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-md border border-[#D8CCB7] bg-[#FFFDF8] min-h-[40px] shrink-0">
            {!imgError ? (
              <img
                src={AVATAR_SRC}
                alt="Praveen"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-7 h-7 rounded-full object-cover border border-[#D8CCB7]"
              />
            ) : (
              <span className="w-7 h-7 rounded-full bg-[#243653] text-[#FFFDF8] text-xs font-semibold flex items-center justify-center">
                P
              </span>
            )}
            <span className="hidden sm:inline text-xs font-semibold text-[#243653]">
              Praveen
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
