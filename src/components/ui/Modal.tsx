import { useEffect, useId, type ReactNode } from 'react';
import { X } from 'lucide-react';

export const MODAL_LABEL_CLASS =
  'mb-1.5 block text-xs font-semibold text-[#26292B] dark:text-[#F1F5F9]';

export const MODAL_INPUT_CLASS =
  'h-10 w-full rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-3 text-sm text-[#26292B] transition-colors placeholder:text-[#58595B]/65 focus-visible:bg-[#FFFFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8]/65 dark:focus-visible:ring-[#1E7A9E]';

export const MODAL_GRID_2_CLASS = 'grid grid-cols-1 gap-4 sm:grid-cols-2';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: ModalSize;
  footer?: ReactNode;
  children: ReactNode;
  disableBackdropClose?: boolean;
}

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = 'lg',
  footer,
  children,
  disableBackdropClose = false,
}: ModalProps): React.JSX.Element | null {
  const titleId = useId();

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !disableBackdropClose) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, disableBackdropClose, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F19]/65 p-4"
      onClick={() => {
        if (!disableBackdropClose) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] ${SIZE_CLASSES[size]}`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[rgba(0,53,87,0.12)] px-6 py-4 dark:border-[rgba(255,255,255,0.08)]">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-base font-semibold text-[#26292B] dark:text-[#F1F5F9]"
            >
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-[#58595B] dark:text-[#94A3B8]">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] text-[#58595B] transition-colors hover:bg-[#EDF4F8] hover:text-[#26292B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] sm:h-8 sm:w-8 dark:text-[#94A3B8] dark:hover:bg-[#192234] dark:hover:text-[#F1F5F9] dark:focus-visible:ring-[#1E7A9E]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer ? (
          <div className="flex items-center justify-end gap-2 border-t border-[rgba(0,53,87,0.12)] px-6 py-4 dark:border-[rgba(255,255,255,0.08)]">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
