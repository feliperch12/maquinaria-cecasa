import { Loader2, Save, Trash2 } from 'lucide-react';
import { ModalFormError } from '../modals/modalShared';

export const PANEL_LABEL_CLASS =
  'mb-1 block text-[11px] font-semibold text-[#26292B] dark:text-[#F1F5F9]';

export const PANEL_INPUT_CLASS =
  'h-9 w-full rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-2.5 text-xs text-[#26292B] transition-colors placeholder:text-[#58595B]/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8]/65 dark:focus-visible:ring-[#1E7A9E]';

export const PANEL_TEXTAREA_CLASS =
  'w-full rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-2.5 py-2 text-xs text-[#26292B] transition-colors placeholder:text-[#58595B]/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8]/65 dark:focus-visible:ring-[#1E7A9E]';

export const PANEL_GRID_2_CLASS = 'grid grid-cols-1 gap-2.5 sm:grid-cols-2';

export interface PanelEditSectionProps {
  title?: string;
  error: string | null;
  submitting: boolean;
  onDelete?: () => void;
  deleteDisabled?: boolean;
  deleteTitle?: string;
  deleteLabel?: string;
  submitLabel?: string;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  children: React.ReactNode;
}

export function PanelEditSection({
  title = 'EDICIÓN DIRECTA EN PANEL',
  error,
  submitting,
  onDelete,
  deleteDisabled = false,
  deleteTitle,
  deleteLabel = 'Eliminar',
  submitLabel = 'Guardar cambios',
  onSubmit,
  children,
}: PanelEditSectionProps): React.JSX.Element {
  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-3 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-3.5 font-sans dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]/60"
    >
      <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#003557] dark:text-[#BAE6FD]">
        {title}
      </h3>

      <ModalFormError message={error} />

      {children}

      <div className="flex items-center gap-2 border-t border-[rgba(0,53,87,0.1)] pt-3 dark:border-[rgba(255,255,255,0.08)]">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[4px] bg-[#003557] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#176180] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:opacity-60 dark:bg-[#1E7A9E] dark:hover:bg-[#176180] dark:focus-visible:ring-[#1E7A9E]"
        >
          {submitting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Guardando…</span>
            </>
          ) : (
            <>
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{submitLabel}</span>
            </>
          )}
        </button>

        {onDelete ? (
          <button
            type="button"
            disabled={submitting || deleteDisabled}
            title={deleteTitle}
            onClick={onDelete}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[4px] border border-[#C62828]/30 bg-[#C62828]/10 px-3 text-xs font-semibold text-[#C62828] transition-colors hover:bg-[#C62828] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C62828] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#FCA5A5]/20 dark:bg-[#2D1216] dark:text-[#FCA5A5] dark:hover:bg-[#C62828] dark:hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{deleteLabel}</span>
          </button>
        ) : null}
      </div>
    </form>
  );
}
