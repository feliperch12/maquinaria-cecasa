import { useEffect, useId, useState, type FormEvent } from 'react';
import { TIPOS_MANTENIMIENTO } from '../../constants/catalogs';
import { useAppContext } from '../../context/AppContext';
import type { RegistroMantenimiento, TipoMantenimiento, Unidad } from '../../types';
import { FileUploadField } from '../ui/FileUploadField';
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
} from './modalShared';

export interface MantenimientoModalProps {
  open: boolean;
  onClose: () => void;
  initialData?: RegistroMantenimiento | null;
  defaultUnitId?: string;
}

interface MantenimientoFormState {
  Fecha: string;
  ID_Unidad: string;
  Folio: string;
  Km_Actual: string;
  Tipo_Mantenimiento: TipoMantenimiento;
  Taller: string;
  Descripcion: string;
  Factura: string;
}

function createInitialState(
  unidades: readonly Unidad[],
  initialData?: RegistroMantenimiento | null,
  defaultUnitId?: string,
): MantenimientoFormState {
  if (initialData) {
    return {
      Fecha: initialData.Fecha || getTodayIsoDate(),
      ID_Unidad: initialData.ID_Unidad,
      Folio: initialData.Folio,
      Km_Actual: String(initialData.Km_Actual),
      Tipo_Mantenimiento: initialData.Tipo_Mantenimiento,
      Taller: initialData.Taller,
      Descripcion: initialData.Descripcion,
      Factura: initialData.Factura,
    };
  }

  const resolvedUnitId = defaultUnitId || unidades[0]?.ID_Unidad || '';
  const unit = unidades.find((u) => u.ID_Unidad === resolvedUnitId);

  return {
    Fecha: getTodayIsoDate(),
    ID_Unidad: resolvedUnitId,
    Folio: '',
    Km_Actual: unit ? String(unit.Km_Actual) : '0',
    Tipo_Mantenimiento: TIPOS_MANTENIMIENTO[0],
    Taller: '',
    Descripcion: '',
    Factura: '',
  };
}

export function MantenimientoModal({
  open,
  onClose,
  initialData,
  defaultUnitId,
}: MantenimientoModalProps): React.JSX.Element | null {
  const { data, createRegistroMantenimiento, updateRegistroMantenimiento } = useAppContext();
  const formId = useId();
  const isEditing = Boolean(initialData);

  const [form, setForm] = useState<MantenimientoFormState>(() =>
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

  const handleUnitChange = (nextUnitId: string): void => {
    const unit = data.unidades.find((u) => u.ID_Unidad === nextUnitId);
    setForm((prev) => {
      if (isEditing) {
        return { ...prev, ID_Unidad: nextUnitId };
      }
      return {
        ...prev,
        ID_Unidad: nextUnitId,
        Km_Actual: unit ? String(unit.Km_Actual) : '0',
      };
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);

    if (!form.Fecha) {
      setError('La fecha de mantenimiento es obligatoria.');
      return;
    }
    if (!form.ID_Unidad) {
      setError('Selecciona una unidad.');
      return;
    }
    if (!form.Folio.trim()) {
      setError('El folio de servicio es obligatorio.');
      return;
    }
    if (!form.Taller.trim()) {
      setError('El nombre del taller es obligatorio.');
      return;
    }
    if (!form.Descripcion.trim()) {
      setError('La descripción del servicio es obligatoria.');
      return;
    }

    const payload = {
      Fecha: form.Fecha,
      ID_Unidad: form.ID_Unidad,
      Folio: form.Folio.trim(),
      Km_Actual: parseNonNegativeNumber(form.Km_Actual),
      Tipo_Mantenimiento: form.Tipo_Mantenimiento,
      Taller: form.Taller.trim(),
      Descripcion: form.Descripcion.trim(),
      Factura: form.Factura.trim(),
    };

    setSubmitting(true);
    try {
      if (initialData) {
        await updateRegistroMantenimiento({
          ...payload,
          ID_Registro: initialData.ID_Registro,
        });
      } else {
        await createRegistroMantenimiento(payload);
      }
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar el mantenimiento.',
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
          ? `Editar mantenimiento ${initialData?.Folio ?? ''}`
          : 'Nuevo registro de mantenimiento'
      }
      subtitle="Bitácora de servicios preventivos y correctivos por unidad."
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
            <label htmlFor={`${formId}-folio`} className={MODAL_LABEL_CLASS}>
              Folio de servicio *
            </label>
            <input
              id={`${formId}-folio`}
              type="text"
              required
              value={form.Folio}
              onChange={(e) => setForm((prev) => ({ ...prev, Folio: e.target.value }))}
              placeholder="Ej. MNT-302"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-km`} className={MODAL_LABEL_CLASS}>
              Kilometraje actual
            </label>
            <input
              id={`${formId}-km`}
              type="number"
              min="0"
              step="1"
              value={form.Km_Actual}
              onChange={(e) => setForm((prev) => ({ ...prev, Km_Actual: e.target.value }))}
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-tipo`} className={MODAL_LABEL_CLASS}>
              Tipo de mantenimiento
            </label>
            <select
              id={`${formId}-tipo`}
              value={form.Tipo_Mantenimiento}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  Tipo_Mantenimiento: e.target.value as TipoMantenimiento,
                }))
              }
              className={MODAL_INPUT_CLASS}
            >
              {TIPOS_MANTENIMIENTO.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-taller`} className={MODAL_LABEL_CLASS}>
              Taller *
            </label>
            <input
              id={`${formId}-taller`}
              type="text"
              required
              value={form.Taller}
              onChange={(e) => setForm((prev) => ({ ...prev, Taller: e.target.value }))}
              placeholder="Ej. Taller Interno CECASA / Agencia"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-descripcion`} className={MODAL_LABEL_CLASS}>
              Descripción del servicio *
            </label>
            <textarea
              id={`${formId}-descripcion`}
              required
              rows={3}
              value={form.Descripcion}
              onChange={(e) => setForm((prev) => ({ ...prev, Descripcion: e.target.value }))}
              placeholder="Trabajos realizados, cambio de aceite, filtros, inspección, etc."
              className="w-full rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-3 py-2 text-sm text-[#26292B] transition-colors placeholder:text-[#58595B]/65 focus-visible:bg-[#FFFFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8]/65 dark:focus-visible:ring-[#1E7A9E]"
            />
          </div>

          <div className="sm:col-span-2">
            <FileUploadField
              id={`${formId}-factura`}
              label="Factura / Orden de trabajo"
              value={form.Factura}
              onChange={(nextValue) => setForm((prev) => ({ ...prev, Factura: nextValue }))}
              category="Facturas_Mantenimiento"
              placeholder="Folio de factura, ruta AppSheet o enlace de Drive"
              disabled={submitting}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
