import { useEffect, useId, useState, type FormEvent } from 'react';
import { TIPOS_GASTO } from '../../constants/catalogs';
import { useAppContext } from '../../context/AppContext';
import type { RegistroGasto, TipoGasto } from '../../types';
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
  parsePositiveNumber,
} from './modalShared';

export interface GastoModalProps {
  open: boolean;
  onClose: () => void;
  initialData?: RegistroGasto | null;
  defaultUnitId?: string;
}

interface GastoFormState {
  Fecha: string;
  ID_Unidad: string;
  Proveedor: string;
  Tipo: TipoGasto;
  Folio_Documento: string;
  Descripcion: string;
  Importe: string;
  Documento: string;
}

function createInitialState(
  initialData?: RegistroGasto | null,
  defaultUnitId?: string,
  fallbackUnitId = '',
): GastoFormState {
  if (initialData) {
    return {
      Fecha: initialData.Fecha || getTodayIsoDate(),
      ID_Unidad: initialData.ID_Unidad,
      Proveedor: initialData.Proveedor,
      Tipo: initialData.Tipo,
      Folio_Documento: initialData.Folio_Documento,
      Descripcion: initialData.Descripcion,
      Importe: String(initialData.Importe),
      Documento: initialData.Documento,
    };
  }

  return {
    Fecha: getTodayIsoDate(),
    ID_Unidad: defaultUnitId || fallbackUnitId,
    Proveedor: '',
    Tipo: TIPOS_GASTO[0],
    Folio_Documento: '',
    Descripcion: '',
    Importe: '',
    Documento: '',
  };
}

export function GastoModal({
  open,
  onClose,
  initialData,
  defaultUnitId,
}: GastoModalProps): React.JSX.Element | null {
  const { data, createRegistroGasto, updateRegistroGasto } = useAppContext();
  const formId = useId();
  const isEditing = Boolean(initialData);
  const firstUnitId = data.unidades[0]?.ID_Unidad ?? '';

  const [form, setForm] = useState<GastoFormState>(() =>
    createInitialState(initialData, defaultUnitId, firstUnitId),
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (open) {
      setForm(createInitialState(initialData, defaultUnitId, firstUnitId));
      setError(null);
      setSubmitting(false);
    }
  }, [open, initialData, defaultUnitId, firstUnitId]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);

    if (!form.Fecha) {
      setError('La fecha del gasto es obligatoria.');
      return;
    }
    if (!form.ID_Unidad) {
      setError('Selecciona una unidad.');
      return;
    }
    if (!form.Proveedor.trim()) {
      setError('El proveedor es obligatorio.');
      return;
    }
    if (!form.Descripcion.trim()) {
      setError('La descripción del gasto es obligatoria.');
      return;
    }

    const importe = parsePositiveNumber(form.Importe);
    if (importe <= 0) {
      setError('El importe debe ser mayor a cero.');
      return;
    }

    const payload = {
      Fecha: form.Fecha,
      ID_Unidad: form.ID_Unidad,
      Proveedor: form.Proveedor.trim(),
      Tipo: form.Tipo,
      Folio_Documento: form.Folio_Documento.trim(),
      Descripcion: form.Descripcion.trim(),
      Importe: importe,
      Documento: form.Documento.trim(),
    };

    setSubmitting(true);
    try {
      if (initialData) {
        await updateRegistroGasto({
          ...payload,
          ID_Registro: initialData.ID_Registro,
        });
      } else {
        await createRegistroGasto(payload);
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el gasto.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Editar gasto operativo' : 'Nuevo gasto operativo'}
      subtitle="Refacciones, reparaciones, llantas, servicios y documentación de flotilla."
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
              onChange={(e) => setForm((prev) => ({ ...prev, ID_Unidad: e.target.value }))}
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
            <label htmlFor={`${formId}-proveedor`} className={MODAL_LABEL_CLASS}>
              Proveedor *
            </label>
            <input
              id={`${formId}-proveedor`}
              type="text"
              required
              value={form.Proveedor}
              onChange={(e) => setForm((prev) => ({ ...prev, Proveedor: e.target.value }))}
              placeholder="Ej. Refaccionaria del Bajío"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-tipo`} className={MODAL_LABEL_CLASS}>
              Tipo de gasto
            </label>
            <select
              id={`${formId}-tipo`}
              value={form.Tipo}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Tipo: e.target.value as TipoGasto }))
              }
              className={MODAL_INPUT_CLASS}
            >
              {TIPOS_GASTO.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-folio`} className={MODAL_LABEL_CLASS}>
              Folio de documento
            </label>
            <input
              id={`${formId}-folio`}
              type="text"
              value={form.Folio_Documento}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Folio_Documento: e.target.value }))
              }
              placeholder="Ej. F-10294"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-importe`} className={MODAL_LABEL_CLASS}>
              Importe (MXN) *
            </label>
            <input
              id={`${formId}-importe`}
              type="number"
              min="0.01"
              step="any"
              required
              value={form.Importe}
              onChange={(e) => setForm((prev) => ({ ...prev, Importe: e.target.value }))}
              placeholder="0.00"
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-descripcion`} className={MODAL_LABEL_CLASS}>
              Descripción *
            </label>
            <textarea
              id={`${formId}-descripcion`}
              required
              rows={3}
              value={form.Descripcion}
              onChange={(e) => setForm((prev) => ({ ...prev, Descripcion: e.target.value }))}
              placeholder="Detalle del concepto, refacción o reparación realizada"
              className="w-full rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-3 py-2 text-sm text-[#26292B] transition-colors placeholder:text-[#58595B]/65 focus-visible:bg-[#FFFFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8]/65 dark:focus-visible:ring-[#1E7A9E]"
            />
          </div>

          <div className="sm:col-span-2">
            <FileUploadField
              id={`${formId}-documento`}
              label="Documento / Comprobante"
              value={form.Documento}
              onChange={(nextValue) =>
                setForm((prev) => ({ ...prev, Documento: nextValue }))
              }
              category="Comprobantes_Gastos"
              placeholder="Ej. Factura, Nota de remisión o enlace de Drive"
              disabled={submitting}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
