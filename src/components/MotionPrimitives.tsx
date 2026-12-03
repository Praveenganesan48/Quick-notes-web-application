import React from 'react';
import { AnimatePresence, motion } from 'motion/react';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface SectionEntranceProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}

export const SectionEntrance: React.FC<SectionEntranceProps> = ({
  children,
  delay = 0,
  className = '',
}) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.24, delay, ease: EASE_OUT_EXPO }}
    className={className}
  >
    {children}
  </motion.div>
);

interface CollapsiblePanelProps {
  open: boolean;
  children: React.ReactNode;
}

export const CollapsiblePanel: React.FC<CollapsiblePanelProps> = ({ open, children }) => (
  <AnimatePresence initial={false}>
    {open && (
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
      >
        {children}
      </motion.div>
    )}
  </AnimatePresence>
);

interface ModalContainerProps {
  open: boolean;
  onBackdropClick?: () => void;
  ariaLabelledBy?: string;
  children: React.ReactNode;
}

export const ModalContainer: React.FC<ModalContainerProps> = ({
  open,
  onBackdropClick,
  ariaLabelledBy,
  children,
}) => (
  <AnimatePresence>
    {open && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onBackdropClick?.();
          }
        }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#243653]/45"
        role="dialog"
        aria-modal="true"
        aria-labelledby={ariaLabelledBy}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 8 }}
          transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
          className="w-full flex justify-center"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onBackdropClick?.();
            }
          }}
        >
          {children}
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);
