import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { useAppContext } from '../../context/AppContext';
import type { Bidon, RegistroBidon } from '../../types';
import { formatCurrencyExactMXN } from '../../utils/formatters';
import {
  Modal,
  MODAL_GRID_2_CLASS,
  MODAL_INPUT_CLASS,
  MODAL_LABEL_CLASS,
} from '../ui/Modal';
import {
  getTodayIsoDate,
  ModalFormError,
  ModalFormFooter,
  parsePositiveNumber,
} from './modalShared';

export interface BidonRegistroModalProps {
  open: boolean;
  onClose: () => void;
  initialData?: RegistroBidon | null;
  defaultBidonId?: string;
}

interface BidonRegistroFormState {
  Fecha: string;
  Folio_Nota: string;
  ID_Bidon: string;
  ID_Encargado: string;
  Litros: string;
  Precio: string;
}

function createInitialState(
  bidones: readonly Bidon[],
  initialData?: RegistroBidon | null,
  defaultBidonId?: string,
): BidonRegistroFormState {
  if (initialData) {
    return {
      Fecha: initialData.Fecha || getTodayIsoDate(),
      Folio_Nota: initialData.Folio_Nota,
      ID_Bidon: initialData.ID_Bidon,
      ID_Encargado: initialData.ID_Encargado,
      Litros: String(initialData.Litros),
      Precio: String(initialData.Precio),
    };
  }

  const resolvedBidonId = defaultBidonId || bidones[0]?.ID_Bidon || '';
  const bidon = bidones.find((b) => b.ID_Bidon === resolvedBidonId);

  return {
    Fecha: getTodayIsoDate(),
    Folio_Nota: '',
    ID_Bidon: resolvedBidonId,
    ID_Encargado: bidon?.ID_Encargado ?? '',
    Litros: '',
    Precio: '',
  };
}

export function BidonRegistroModal({
  open,
  onClose,
  initialData,
  defaultBidonId,
}: BidonRegistroModalProps): React.JSX.Element | null {
  const { data, createRegistroBidon, updateRegistroBidon } = useAppContext();
  const formId = useId();
  const isEditing = Boolean(initialData);

  const [form, setForm] = useState<BidonRegistroFormState>(() =>
    createInitialState(data.bidones, initialData, defaultBidonId),
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (open) {
      setForm(createInitialState(data.bidones, initialData, defaultBidonId));
      setError(null);
      setSubmitting(false);
    }
  }, [open, initialData, defaultBidonId, data.bidones]);

  const importeTotal = useMemo(() => {
    const litros = parsePositiveNumber(form.Litros);
    const precio = parsePositiveNumber(form.Precio);
    return Number((litros * precio).toFixed(2));
  }, [form.Litros, form.Precio]);

  const handleBidonChange = (nextBidonId: string): void => {
    const bidon = data.bidones.find((b) => b.ID_Bidon === nextBidonId);
    setForm((prev) => {
      if (isEditing) {
        return { ...prev, ID_Bidon: nextBidonId };
      }
      return {
        ...prev,
        ID_Bidon: nextBidonId,
        ID_Encargado: bidon?.ID_Encargado ?? prev.ID_Encargado,
      };
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);

    if (!form.Fecha) {
      setError('La fecha es obligatoria.');
      return;
    }
    if (!form.Folio_Nota.trim()) {
      setError('El folio de nota es obligatorio.');
      return;
    }
    if (!form.ID_Bidon) {
      setError('Selecciona un bidón.');
      return;
    }

    const litros = parsePositiveNumber(form.Litros);
    if (litros <= 0) {
      setError('Los litros deben ser mayores a cero.');
      return;
    }

    const precio = parsePositiveNumber(form.Precio);
    if (precio <= 0) {
      setError('El precio por litro debe ser mayor a cero.');
      return;
    }

    const payload = {
      Fecha: form.Fecha,
      Folio_Nota: form.Folio_Nota.trim(),
      ID_Bidon: form.ID_Bidon,
      ID_Encargado: form.ID_Encargado,
      Litros: litros,
      Precio: precio,
    };

    setSubmitting(true);
    try {
      if (initialData) {
        await updateRegistroBidon({
          ...payload,
          ID_Registro: initialData.ID_Registro,
        });
      } else {
        await createRegistroBidon(payload);
      }
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar la recarga de bidón.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        isEditing
          ? `Editar recarga ${initialData?.Folio_Nota ?? ''}`
          : 'Nueva recarga de bidón'
      }
      subtitle="Control de cargas de combustible en bidones portátiles."
      size="lg"
      disableBackdropClose={submitting}
      footer={
        <ModalFormFooter
          onClose={onClose}
          submitting={submitting}
          isEditing={isEditing}
          formId={formId}
        />
      }
    >
      <form id={formId} onSubmit={(e) => void handleSubmit(e)} className="font-sans">
        <ModalFormError message={error} />

        <div className={MODAL_GRID_2_CLASS}>
          <div>
            <label htmlFor={`${formId}-fecha`} className={MODAL_LABEL_CLASS}>
              Fecha *
            </label>
            <input
              id={`${formId}-fecha`}
              type="date"
              required
              value={form.Fecha}
              onChange={(e) => setForm((prev) => ({ ...prev, Fecha: e.target.value }))}
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-folio`} className={MODAL_LABEL_CLASS}>
              Folio de nota *
            </label>
            <input
              id={`${formId}-folio`}
              type="text"
              required
              value={form.Folio_Nota}
              onChange={(e) => setForm((prev) => ({ ...prev, Folio_Nota: e.target.value }))}
              placeholder="Ej. BD-2041"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-bidon`} className={MODAL_LABEL_CLASS}>
              Bidón *
            </label>
            <select
              id={`${formId}-bidon`}
              required
              value={form.ID_Bidon}
              onChange={(e) => handleBidonChange(e.target.value)}
              className={MODAL_INPUT_CLASS}
            >
              <option value="">Selecciona un bidón</option>
              {data.bidones.map((bidon) => (
                <option key={bidon.ID_Bidon} value={bidon.ID_Bidon}>
                  {bidon.Codigo} — {bidon.Nombre} ({bidon.Tipo_Bidon})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-encargado`} className={MODAL_LABEL_CLASS}>
              Encargado
            </label>
            <select
              id={`${formId}-encargado`}
              value={form.ID_Encargado}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, ID_Encargado: e.target.value }))
              }
              className={MODAL_INPUT_CLASS}
            >
              <option value="">Sin asignar</option>
              {data.choferes.map((chofer) => (
                <option key={chofer.ID_Chofer} value={chofer.ID_Chofer}>
                  {chofer.Nombre_Completo}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-litros`} className={MODAL_LABEL_CLASS}>
              Litros *
            </label>
            <input
              id={`${formId}-litros`}
              type="number"
              min="0.01"
              step="any"
              required
              value={form.Litros}
              onChange={(e) => setForm((prev) => ({ ...prev, Litros: e.target.value }))}
              placeholder="0.00"
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-precio`} className={MODAL_LABEL_CLASS}>
              Precio por litro (MXN) *
            </label>
            <input
              id={`${formId}-precio`}
              type="number"
              min="0.01"
              step="any"
              required
              value={form.Precio}
              onChange={(e) => setForm((prev) => ({ ...prev, Precio: e.target.value }))}
              placeholder="0.00"
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] p-4 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#0F273B]/60">
          <span className="block text-xs font-medium text-[#58595B] dark:text-[#94A3B8]">
            Importe Total (Litros × Precio)
          </span>
          <p className="mt-1 text-lg font-bold text-[#003557] tabular-nums dark:text-[#F1F5F9]">
            {formatCurrencyExactMXN(importeTotal, true)}
          </p>
        </div>
      </form>
    </Modal>
  );
}
