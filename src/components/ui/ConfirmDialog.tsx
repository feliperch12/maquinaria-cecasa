import { AlertTriangle, Loader2 } from 'lucide-react';
import { Modal } from './Modal';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  loading = false,
}: ConfirmDialogProps): React.JSX.Element | null {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      disableBackdropClose={loading}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="inline-flex h-10 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#26292B] transition-colors hover:bg-[#EDF4F8] disabled:opacity-60 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              void onConfirm();
            }}
            disabled={loading}
            className={`inline-flex h-10 items-center justify-center gap-2 rounded-[4px] px-4 text-xs font-semibold text-white transition-colors disabled:opacity-60 ${
              variant === 'danger'
                ? 'bg-[#C62828] hover:bg-[#A61B1B]'
                : 'bg-[#003557] hover:bg-[#176180] dark:bg-[#1E7A9E]'
            }`}
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : null}
            <span>{confirmLabel}</span>
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
            variant === 'danger'
              ? 'border-[#C62828]/30 bg-[#C62828]/10 text-[#C62828] dark:bg-[#2D1216] dark:text-[#FCA5A5]'
              : 'border-[#176180]/30 bg-[#EDF4F8] text-[#003557] dark:bg-[#0F273B] dark:text-[#BAE6FD]'
          }`}
        >
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </span>
        <p className="text-[13px] leading-5 text-[#58595B] dark:text-[#94A3B8]">
          {description}
        </p>
      </div>
    </Modal>
  );
}
