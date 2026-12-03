import React from 'react';
import { X } from 'lucide-react';
import { ModalContainer } from './MotionPrimitives';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  busy = false,
  onConfirm,
  onCancel,
}) => {
  return (
    <ModalContainer
      open={open}
      onBackdropClick={busy ? undefined : onCancel}
      ariaLabelledBy="confirm-dialog-title"
    >
      <div className="paper-sheet rounded-lg w-full max-w-md p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h3
            id="confirm-dialog-title"
            className="font-editorial text-xl font-semibold text-[#243653]"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation dialog"
            className="btn-icon-soft p-1.5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#252525] leading-relaxed">{message}</p>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="btn-outline px-4 py-2 rounded-md text-sm font-medium min-h-[40px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="btn-navy px-4 py-2 rounded-md text-sm font-semibold disabled:opacity-60 min-h-[40px]"
          >
            {busy ? 'Deleting...' : confirmLabel}
          </button>
        </div>
      </div>
    </ModalContainer>
  );
};
