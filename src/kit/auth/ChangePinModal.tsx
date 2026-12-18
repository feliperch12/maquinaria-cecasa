import {
  useEffect,
  useId,
  useState,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  X,
} from 'lucide-react';
import {
  validatePinChange,
  type AuthSessionUser,
} from './authSession';

export interface ChangePinUser extends Pick<AuthSessionUser, 'ID_USUARIO' | 'PIN_ACCESO'> {
  NOMBRE_COMPLETO?: string;
}

export type ChangePinSubmitResult =
  | void
  | boolean
  | {
      ok: boolean;
      error?: string;
    };

export interface ChangePinModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: ChangePinUser | null;
  onSubmit: (
    newPin: string,
  ) => ChangePinSubmitResult | Promise<ChangePinSubmitResult>;
  fallbackPin?: string;
  isReadOnly?: boolean;
  readOnlyMessage?: string;
  title?: string;
  submitLabel?: string;
  onSuccess?: (payload: { userId: string; newPin: string }) => void;
}

/**
 * Modal homologado para cambio de PIN en el Ecosistema CECASA.
 * Valida reglas de formato y no reutilización mediante `validatePinChange`.
 */
export function ChangePinModal({
  open,
  onClose,
  currentUser,
  onSubmit,
  fallbackPin = '',
  isReadOnly = false,
  readOnlyMessage = 'Modo consulta activo: los cambios de PIN están temporalmente deshabilitados.',
  title = 'Cambiar mi PIN',
  submitLabel = 'Guardar PIN',
  onSuccess,
}: ChangePinModalProps): React.JSX.Element | null {
  const fieldPrefix = useId();
  const titleId = `${fieldPrefix}-title`;

  const [currentPin, setCurrentPin] = useState<string>('');
  const [newPin, setNewPin] = useState<string>('');
  const [confirmPin, setConfirmPin] = useState<string>('');
  const [showDigits, setShowDigits] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setShowDigits(false);
    setError('');
    setSubmitting(false);
  }, [open, currentUser?.ID_USUARIO]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, submitting, onClose]);

  if (!open || !currentUser) {
    return null;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    if (isReadOnly || submitting) {
      return;
    }

    const validation = validatePinChange(
      currentUser,
      currentPin,
      newPin,
      confirmPin,
      fallbackPin,
    );

    if (!validation.ok) {
      setError(validation.message);
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const result = await onSubmit(validation.newPin);

      if (result === false) {
        setError('No se pudo actualizar el PIN. Intenta nuevamente.');
        return;
      }

      if (typeof result === 'object' && result !== null && !result.ok) {
        setError(result.error ?? 'No se pudo actualizar el PIN.');
        return;
      }

      onSuccess?.({
        userId: currentUser.ID_USUARIO,
        newPin: validation.newPin,
      });
      onClose();
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim().length > 0
          ? err.message
          : 'Ocurrió un error al actualizar el PIN.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const inputType = showDigits ? 'text' : 'password';
  const inputClassName =
    'h-10 w-full rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-white px-3 text-sm tabular-nums text-[#26292B] transition-colors placeholder:text-[#58595B]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8]/60 dark:focus-visible:ring-[#1E7A9E]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F19]/60 p-4"
      onClick={() => {
        if (!submitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[rgba(0,53,87,0.12)] px-6 py-4 dark:border-[rgba(255,255,255,0.08)]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[4px] bg-[#EDF4F8] text-[#003557] dark:bg-[#192234] dark:text-[#1E7A9E]">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id={titleId}
                className="text-base font-bold text-[#26292B] dark:text-[#F1F5F9]"
              >
                {title}
              </h2>
              {currentUser.NOMBRE_COMPLETO ? (
                <p className="text-xs text-[#58595B] dark:text-[#94A3B8]">
                  {currentUser.NOMBRE_COMPLETO}
                </p>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-[4px] text-[#58595B] transition-colors hover:bg-[#EDF4F8] hover:text-[#26292B] disabled:opacity-60 sm:h-8 sm:w-8 dark:text-[#94A3B8] dark:hover:bg-[#192234] dark:hover:text-[#F1F5F9]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="space-y-4 px-6 py-5">
            {isReadOnly ? (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-[#D97706]/30 bg-[#D97706]/10 px-3 py-2.5 text-xs font-medium text-[#D97706]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{readOnlyMessage}</span>
              </div>
            ) : null}

            <div>
              <label
                htmlFor={`${fieldPrefix}-current`}
                className="mb-1.5 block text-xs font-semibold text-[#26292B] dark:text-[#F1F5F9]"
              >
                PIN actual
              </label>
              <input
                id={`${fieldPrefix}-current`}
                type={inputType}
                inputMode="numeric"
                autoComplete="current-password"
                maxLength={6}
                value={currentPin}
                onChange={(event) => {
                  setCurrentPin(event.target.value);
                  if (error) {
                    setError('');
                  }
                }}
                disabled={isReadOnly || submitting}
                placeholder="Ingresa tu PIN actual"
                className={inputClassName}
              />
            </div>

            <div>
              <label
                htmlFor={`${fieldPrefix}-new`}
                className="mb-1.5 block text-xs font-semibold text-[#26292B] dark:text-[#F1F5F9]"
              >
                Nuevo PIN
              </label>
              <input
                id={`${fieldPrefix}-new`}
                type={inputType}
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                value={newPin}
                onChange={(event) => {
                  setNewPin(event.target.value);
                  if (error) {
                    setError('');
                  }
                }}
                disabled={isReadOnly || submitting}
                placeholder="4 a 6 dígitos numéricos"
                className={inputClassName}
              />
            </div>

            <div>
              <label
                htmlFor={`${fieldPrefix}-confirm`}
                className="mb-1.5 block text-xs font-semibold text-[#26292B] dark:text-[#F1F5F9]"
              >
                Confirmar nuevo PIN
              </label>
              <input
                id={`${fieldPrefix}-confirm`}
                type={inputType}
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                value={confirmPin}
                onChange={(event) => {
                  setConfirmPin(event.target.value);
                  if (error) {
                    setError('');
                  }
                }}
                disabled={isReadOnly || submitting}
                placeholder="Repite el nuevo PIN"
                className={inputClassName}
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#58595B] dark:text-[#94A3B8]">
                Debe tener de 4 a 6 dígitos y ser distinto al actual.
              </span>
              <button
                type="button"
                onClick={() => setShowDigits((prev) => !prev)}
                disabled={submitting}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-white px-2.5 text-xs font-medium text-[#26292B] transition-colors hover:bg-[#EDF4F8] disabled:opacity-60 sm:h-8 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
              >
                {showDigits ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ocultar dígitos</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mostrar dígitos</span>
                  </>
                )}
              </button>
            </div>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#C62828]/30 bg-[#C62828]/10 px-3 py-2.5 text-xs font-medium text-[#C62828]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[rgba(0,53,87,0.12)] px-6 py-4 dark:border-[rgba(255,255,255,0.08)]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-10 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-white px-4 text-xs font-semibold text-[#26292B] transition-colors hover:bg-[#EDF4F8] disabled:opacity-60 sm:h-9 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isReadOnly || submitting}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-[4px] bg-[#003557] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#176180] disabled:cursor-not-allowed disabled:opacity-60 sm:h-9 dark:bg-[#1E7A9E] dark:hover:bg-[#176180]"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Guardando...</span>
                </>
              ) : (
                <span>{submitLabel}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
