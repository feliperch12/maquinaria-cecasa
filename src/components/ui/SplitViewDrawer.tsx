import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

/**
 * Clase reutilizable para filas activas de tabla sincronizadas con SplitViewDrawer (barra izquierda 4px).
 */
export const SPLIT_VIEW_ACTIVE_ROW_CLASS =
  'border-l-4 border-l-[#003557] bg-[#EDF4F8] dark:border-l-[#1E7A9E] dark:bg-[#192234]';

export interface SplitViewDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  badges?: ReactNode;
  headerActions?: ReactNode;
  onClose?: () => void;
  children: ReactNode;
  className?: string;
}

export function SplitViewDrawer({
  open,
  title,
  subtitle,
  badges,
  headerActions,
  onClose,
  children,
  className = '',
}: SplitViewDrawerProps): React.JSX.Element | null {
  useEffect(() => {
    if (!open || !onClose) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex bg-[#0B0F19]/60 lg:static lg:z-auto lg:block lg:shrink-0 lg:bg-transparent"
      onClick={(event) => {
        if (event.target === event.currentTarget && onClose) {
          onClose();
        }
      }}
    >
      <aside
        aria-label={title}
        className={`ml-auto flex h-[100dvh] w-full min-w-0 max-w-[440px] shrink-0 flex-col gap-4 overflow-y-auto border-l border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-4 pb-safe lg:ml-0 lg:h-auto lg:w-[440px] lg:max-w-full lg:overflow-hidden lg:rounded-xl lg:border lg:border-[rgba(0,53,87,0.12)] lg:pb-4 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] lg:dark:border-[rgba(255,255,255,0.08)] ${className}`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[rgba(0,53,87,0.12)] pb-3 dark:border-[rgba(255,255,255,0.08)]">
          <div className="min-w-0 flex-1">
            {badges ? <div className="mb-1.5 flex flex-wrap items-center gap-1.5">{badges}</div> : null}
            <h2 className="truncate text-base font-semibold text-[#26292B] dark:text-[#F1F5F9]">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 break-words text-xs tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                {subtitle}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {headerActions}
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar panel de detalle"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] text-[#003557] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] lg:h-8 lg:w-8 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#94A3B8] dark:hover:bg-[#0B0F19] dark:hover:text-[#F1F5F9] dark:focus-visible:ring-[#1E7A9E]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4 break-words">{children}</div>
      </aside>
    </div>
  );
}
