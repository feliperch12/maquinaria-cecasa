import { AlertCircle, Loader2 } from 'lucide-react';
import { toIsoDateString } from '../../utils/calculations';

export function getTodayIsoDate(): string {
  return toIsoDateString(new Date());
}

export function parseNonNegativeNumber(raw: string): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function parsePositiveNumber(raw: string): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export interface ModalFormErrorProps {
  message: string | null;
}

export function ModalFormError({ message }: ModalFormErrorProps): React.JSX.Element | null {
  if (!message) {
    return null;
  }

  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-2.5 rounded-lg border border-[#C62828]/30 bg-[#C62828]/10 px-3.5 py-2.5 text-xs font-medium text-[#C62828] dark:bg-[#2D1216] dark:text-[#FCA5A5]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export interface ModalFormFooterProps {
  onClose: () => void;
  submitting: boolean;
  isEditing: boolean;
  formId: string;
  submitLabel?: string;
}

export function ModalFormFooter({
  onClose,
  submitting,
  isEditing,
  formId,
  submitLabel,
}: ModalFormFooterProps): React.JSX.Element {
  const resolvedLabel = submitLabel ?? (isEditing ? 'Guardar cambios' : 'Registrar');

  return (
    <>
      <button
        type="button"
        onClick={onClose}
        disabled={submitting}
        className="inline-flex h-10 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#26292B] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826] dark:focus-visible:ring-[#1E7A9E]"
      >
        Cancelar
      </button>
      <button
        type="submit"
        form={formId}
        disabled={submitting}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-[4px] bg-[#003557] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#176180] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#1E7A9E] dark:hover:bg-[#176180] dark:focus-visible:ring-[#1E7A9E]"
      >
        {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
        <span>{resolvedLabel}</span>
      </button>
    </>
  );
}

export interface ModalToggleFieldProps {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function ModalToggleField({
  id,
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: ModalToggleFieldProps): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-3.5 py-2.5 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="block cursor-pointer text-xs font-semibold text-[#26292B] dark:text-[#F1F5F9]"
        >
          {label}
        </label>
        {description ? (
          <p className="mt-0.5 text-[11px] text-[#58595B] dark:text-[#94A3B8]">{description}</p>
        ) : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-[#1E7A9E] ${
          checked
            ? 'border-[#003557] bg-[#003557] dark:border-[#1E7A9E] dark:bg-[#1E7A9E]'
            : 'border-[rgba(0,53,87,0.2)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.16)] dark:bg-[#121826]'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
            checked
              ? 'translate-x-5 bg-white'
              : 'translate-x-1 bg-[#58595B] dark:bg-[#94A3B8]'
          }`}
        />
      </button>
    </div>
  );
}
