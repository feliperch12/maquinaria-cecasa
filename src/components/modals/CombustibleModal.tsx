import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { useAppContext } from '../../context/AppContext';
import type { RegistroCombustible, Unidad } from '../../types';
import { calcFuelMetrics } from '../../utils/calculations';
import { formatCurrencyExactMXN, formatKm, formatNumber } from '../../utils/formatters';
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
  parseNonNegativeNumber,
  parsePositiveNumber,
} from './modalShared';

export interface CombustibleModalProps {
  open: boolean;
  onClose: () => void;
  initialData?: RegistroCombustible | null;
  defaultUnitId?: string;
}

interface CombustibleFormState {
  Fecha: string;
  Folio_Nota: string;
  ID_Unidad: string;
  ID_Chofer: string;
  Litros: string;
  Precio: string;
  Km_Anterior: string;
  Km_Actual: string;
}

function createInitialState(
  unidades: readonly Unidad[],
  initialData?: RegistroCombustible | null,
  defaultUnitId?: string,
): CombustibleFormState {
  if (initialData) {
    return {
      Fecha: initialData.Fecha || getTodayIsoDate(),
      Folio_Nota: initialData.Folio_Nota,
      ID_Unidad: initialData.ID_Unidad,
      ID_Chofer: initialData.ID_Chofer,
      Litros: String(initialData.Litros),
      Precio: String(initialData.Precio),
      Km_Anterior: String(initialData.Km_Anterior),
      Km_Actual: String(initialData.Km_Actual),
    };
  }

  const resolvedUnitId = defaultUnitId || unidades[0]?.ID_Unidad || '';
  const unit = unidades.find((u) => u.ID_Unidad === resolvedUnitId);

  return {
    Fecha: getTodayIsoDate(),
    Folio_Nota: '',
    ID_Unidad: resolvedUnitId,
    ID_Chofer: unit?.ID_Chofer ?? '',
    Litros: '',
    Precio: '',
    Km_Anterior: unit ? String(unit.Km_Actual) : '0',
    Km_Actual: unit ? String(unit.Km_Actual) : '0',
  };
}

export function CombustibleModal({
  open,
  onClose,
  initialData,
  defaultUnitId,
}: CombustibleModalProps): React.JSX.Element | null {
  const { data, createRegistroCombustible, updateRegistroCombustible } = useAppContext();
  const formId = useId();
  const isEditing = Boolean(initialData);

  const [form, setForm] = useState<CombustibleFormState>(() =>
    createInitialState(data.unidades, initialData, defaultUnitId),
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (open) {
      setForm(createInitialState(data.unidades, initialData, defaultUnitId));
      setError(null);
      setSubmitting(false);
    }
  }, [open, initialData, defaultUnitId, data.unidades]);

  const selectedUnit = useMemo(
    () => data.unidades.find((u) => u.ID_Unidad === form.ID_Unidad) ?? null,
    [data.unidades, form.ID_Unidad],
  );

  const liveMetrics = useMemo(() => {
    const litros = parsePositiveNumber(form.Litros);
    const precio = parsePositiveNumber(form.Precio);
    const kmAnterior = parseNonNegativeNumber(form.Km_Anterior);
    const kmActual = parseNonNegativeNumber(form.Km_Actual);
    return calcFuelMetrics({
      Litros: litros,
      Precio: precio,
      Km_Anterior: kmAnterior,
      Km_Actual: kmActual,
    });
  }, [form.Litros, form.Precio, form.Km_Anterior, form.Km_Actual]);

  const handleUnitChange = (nextUnitId: string): void => {
    const unit = data.unidades.find((u) => u.ID_Unidad === nextUnitId);
    setForm((prev) => {
      if (isEditing) {
        return { ...prev, ID_Unidad: nextUnitId };
      }
      return {
        ...prev,
        ID_Unidad: nextUnitId,
        ID_Chofer: unit?.ID_Chofer ?? prev.ID_Chofer,
        Km_Anterior: unit ? String(unit.Km_Actual) : '0',
        Km_Actual: unit ? String(unit.Km_Actual) : '0',
      };
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);

    if (!form.Fecha) {
      setError('La fecha de carga es obligatoria.');
      return;
    }
    if (!form.Folio_Nota.trim()) {
      setError('El folio de nota es obligatorio.');
      return;
    }
    if (!form.ID_Unidad) {
      setError('Selecciona una unidad.');
      return;
    }

    const litros = parsePositiveNumber(form.Litros);
    if (litros <= 0) {
      setError('Los litros cargados deben ser mayores a cero.');
      return;
    }

    const precio = parsePositiveNumber(form.Precio);
    if (precio <= 0) {
      setError('El precio por litro debe ser mayor a cero.');
      return;
    }

    const kmAnterior = parseNonNegativeNumber(form.Km_Anterior);
    const kmActual = parseNonNegativeNumber(form.Km_Actual);
    if (kmActual > 0 && kmAnterior > 0 && kmActual < kmAnterior) {
      setError('El kilometraje actual no puede ser menor al kilometraje anterior.');
      return;
    }

    const payload = {
      Fecha: form.Fecha,
      Folio_Nota: form.Folio_Nota.trim(),
      ID_Unidad: form.ID_Unidad,
      ID_Chofer: form.ID_Chofer,
      Litros: litros,
      Precio: precio,
      Km_Anterior: kmAnterior,
      Km_Actual: kmActual,
    };

    setSubmitting(true);
    try {
      if (initialData) {
        await updateRegistroCombustible({
          ...payload,
          ID_Registro: initialData.ID_Registro,
        });
      } else {
        await createRegistroCombustible(payload);
      }
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar la carga de combustible.',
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
          ? `Editar carga ${initialData?.Folio_Nota ?? ''}`
          : 'Nueva carga de combustible'
      }
      subtitle="Registro de consumo, odómetro y rendimiento por unidad."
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
              placeholder="Ej. C-8421"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-unidad`} className={MODAL_LABEL_CLASS}>
              Unidad *
            </label>
            <select
              id={`${formId}-unidad`}
              required
              value={form.ID_Unidad}
              onChange={(e) => handleUnitChange(e.target.value)}
              className={MODAL_INPUT_CLASS}
            >
              <option value="">Selecciona una unidad</option>
              {data.unidades.map((unidad) => (
                <option key={unidad.ID_Unidad} value={unidad.ID_Unidad}>
                  {unidad.Codigo} — {unidad.Modelo}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-chofer`} className={MODAL_LABEL_CLASS}>
              Chofer
            </label>
            <select
              id={`${formId}-chofer`}
              value={form.ID_Chofer}
              onChange={(e) => setForm((prev) => ({ ...prev, ID_Chofer: e.target.value }))}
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

          <div>
            <label htmlFor={`${formId}-km-anterior`} className={MODAL_LABEL_CLASS}>
              Kilometraje anterior
            </label>
            <input
              id={`${formId}-km-anterior`}
              type="number"
              min="0"
              step="1"
              value={form.Km_Anterior}
              onChange={(e) => setForm((prev) => ({ ...prev, Km_Anterior: e.target.value }))}
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
            {selectedUnit ? (
              <p className="mt-1 text-[11px] text-[#58595B] tabular-nums dark:text-[#94A3B8]">
                Último odómetro registrado: {formatKm(selectedUnit.Km_Actual)}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor={`${formId}-km-actual`} className={MODAL_LABEL_CLASS}>
              Kilometraje actual
            </label>
            <input
              id={`${formId}-km-actual`}
              type="number"
              min="0"
              step="1"
              value={form.Km_Actual}
              onChange={(e) => setForm((prev) => ({ ...prev, Km_Actual: e.target.value }))}
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] p-4 sm:grid-cols-2 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#0F273B]/60">
          <div>
            <span className="block text-xs font-medium text-[#58595B] dark:text-[#94A3B8]">
              Importe Total (Litros × Precio)
            </span>
            <p className="mt-1 text-lg font-bold text-[#003557] tabular-nums dark:text-[#F1F5F9]">
              {formatCurrencyExactMXN(liveMetrics.importe, true)}
            </p>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#58595B] dark:text-[#94A3B8]">
              Rendimiento estimado
            </span>
            <p className="mt-1 text-lg font-bold text-[#176180] tabular-nums dark:text-[#BAE6FD]">
              {liveMetrics.rendimiento !== null
                ? `${formatNumber(liveMetrics.rendimiento, 2)} km/L (${formatKm(liveMetrics.recorrido)})`
                : '—'}
            </p>
          </div>
        </div>
      </form>
    </Modal>
  );
}
