import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  COBERTURAS_SEGURO,
  TIPOS_SEGURO,
  TIPOS_VIGENCIA,
} from '../../constants/catalogs';
import { useAppContext } from '../../context/AppContext';
import type { CoberturaSeguro, Seguro, TipoSeguro, TipoVigencia } from '../../types';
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

export interface SeguroModalProps {
  open: boolean;
  onClose: () => void;
  initialData?: Seguro | null;
  defaultUnitId?: string;
}

interface SeguroFormState {
  ID_Unidad: string;
  Aseguradora: string;
  Tipo_Seguro: TipoSeguro;
  Poliza: string;
  Fecha_Pago: string;
  Vigencia: string;
  Tipo_Vigencia: TipoVigencia;
  Compañia: string;
  Encargado: string;
  Telefono: string;
  Costo: string;
  Telefono_Emergencia: string;
  coberturas: CoberturaSeguro[];
  Poliza_Archivo: string;
}

function parseCoberturas(raw: string): CoberturaSeguro[] {
  const validSet = new Set<string>(COBERTURAS_SEGURO);
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item): item is CoberturaSeguro => validSet.has(item));
}

function createInitialState(
  initialData?: Seguro | null,
  defaultUnitId?: string,
  fallbackUnitId = '',
): SeguroFormState {
  if (initialData) {
    return {
      ID_Unidad: initialData.ID_Unidad,
      Aseguradora: initialData.Aseguradora,
      Tipo_Seguro: initialData.Tipo_Seguro,
      Poliza: initialData.Poliza,
      Fecha_Pago: initialData.Fecha_Pago || getTodayIsoDate(),
      Vigencia: initialData.Vigencia || getTodayIsoDate(),
      Tipo_Vigencia: initialData.Tipo_Vigencia,
      Compañia: initialData.Compañia,
      Encargado: initialData.Encargado,
      Telefono: initialData.Telefono,
      Costo: String(initialData.Costo),
      Telefono_Emergencia: initialData.Telefono_Emergencia,
      coberturas: parseCoberturas(initialData.Tipo_Cobertura),
      Poliza_Archivo: initialData.Poliza_Archivo,
    };
  }

  return {
    ID_Unidad: defaultUnitId || fallbackUnitId,
    Aseguradora: '',
    Tipo_Seguro: TIPOS_SEGURO[0],
    Poliza: '',
    Fecha_Pago: getTodayIsoDate(),
    Vigencia: getTodayIsoDate(),
    Tipo_Vigencia: TIPOS_VIGENCIA[0],
    Compañia: '',
    Encargado: '',
    Telefono: '',
    Costo: '0',
    Telefono_Emergencia: '',
    coberturas: [],
    Poliza_Archivo: '',
  };
}

export function SeguroModal({
  open,
  onClose,
  initialData,
  defaultUnitId,
}: SeguroModalProps): React.JSX.Element | null {
  const { data, createSeguro, updateSeguro } = useAppContext();
  const formId = useId();
  const isEditing = Boolean(initialData);
  const firstUnitId = data.unidades[0]?.ID_Unidad ?? '';

  const [form, setForm] = useState<SeguroFormState>(() =>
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

  const toggleCobertura = (cobertura: CoberturaSeguro): void => {
    setForm((prev) => {
      const exists = prev.coberturas.includes(cobertura);
      return {
        ...prev,
        coberturas: exists
          ? prev.coberturas.filter((item) => item !== cobertura)
          : [...prev.coberturas, cobertura],
      };
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);

    if (!form.ID_Unidad) {
      setError('Selecciona una unidad para asociar la póliza.');
      return;
    }
    if (!form.Aseguradora.trim()) {
      setError('El nombre de la aseguradora es obligatorio.');
      return;
    }
    if (!form.Poliza.trim()) {
      setError('El número de póliza es obligatorio.');
      return;
    }
    if (!form.Fecha_Pago || !form.Vigencia) {
      setError('Las fechas de pago y vigencia son obligatorias.');
      return;
    }

    const costo = parseNonNegativeNumber(form.Costo);
    if (costo <= 0) {
      setError('El costo de la póliza debe ser mayor a cero.');
      return;
    }

    const payload = {
      ID_Unidad: form.ID_Unidad,
      Aseguradora: form.Aseguradora.trim(),
      Tipo_Seguro: form.Tipo_Seguro,
      Poliza: form.Poliza.trim(),
      Fecha_Pago: form.Fecha_Pago,
      Vigencia: form.Vigencia,
      Tipo_Vigencia: form.Tipo_Vigencia,
      Compañia: form.Compañia.trim(),
      Encargado: form.Encargado.trim(),
      Telefono: form.Telefono.trim(),
      Costo: costo,
      Telefono_Emergencia: form.Telefono_Emergencia.trim(),
      Tipo_Cobertura: form.coberturas.join(', '),
      Poliza_Archivo: form.Poliza_Archivo.trim(),
    };

    setSubmitting(true);
    try {
      if (initialData) {
        await updateSeguro({
          ...payload,
          ID_Seguro: initialData.ID_Seguro,
        });
      } else {
        await createSeguro(payload);
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la póliza.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Editar póliza ${initialData?.Poliza ?? ''}` : 'Nueva póliza de seguro'}
      subtitle="Control de vigencias, fechas de pago y coberturas contratadas."
      size="xl"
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
            <label htmlFor={`${formId}-aseguradora`} className={MODAL_LABEL_CLASS}>
              Aseguradora *
            </label>
            <input
              id={`${formId}-aseguradora`}
              type="text"
              required
              value={form.Aseguradora}
              onChange={(e) => setForm((prev) => ({ ...prev, Aseguradora: e.target.value }))}
              placeholder="Ej. Qualitas, GNP, AXA"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-tipo-seguro`} className={MODAL_LABEL_CLASS}>
              Tipo de seguro
            </label>
            <select
              id={`${formId}-tipo-seguro`}
              value={form.Tipo_Seguro}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Tipo_Seguro: e.target.value as TipoSeguro }))
              }
              className={MODAL_INPUT_CLASS}
            >
              {TIPOS_SEGURO.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-poliza`} className={MODAL_LABEL_CLASS}>
              Número de póliza *
            </label>
            <input
              id={`${formId}-poliza`}
              type="text"
              required
              value={form.Poliza}
              onChange={(e) => setForm((prev) => ({ ...prev, Poliza: e.target.value }))}
              placeholder="Ej. POL-2026-0091"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-fecha-pago`} className={MODAL_LABEL_CLASS}>
              Fecha de pago *
            </label>
            <input
              id={`${formId}-fecha-pago`}
              type="date"
              required
              value={form.Fecha_Pago}
              onChange={(e) => setForm((prev) => ({ ...prev, Fecha_Pago: e.target.value }))}
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-vigencia`} className={MODAL_LABEL_CLASS}>
              Fecha de vigencia *
            </label>
            <input
              id={`${formId}-vigencia`}
              type="date"
              required
              value={form.Vigencia}
              onChange={(e) => setForm((prev) => ({ ...prev, Vigencia: e.target.value }))}
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-tipo-vigencia`} className={MODAL_LABEL_CLASS}>
              Periodicidad de vigencia
            </label>
            <select
              id={`${formId}-tipo-vigencia`}
              value={form.Tipo_Vigencia}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Tipo_Vigencia: e.target.value as TipoVigencia }))
              }
              className={MODAL_INPUT_CLASS}
            >
              {TIPOS_VIGENCIA.map((vig) => (
                <option key={vig} value={vig}>
                  {vig}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-costo`} className={MODAL_LABEL_CLASS}>
              Costo de póliza (MXN) *
            </label>
            <input
              id={`${formId}-costo`}
              type="number"
              min="0"
              step="0.01"
              required
              value={form.Costo}
              onChange={(e) => setForm((prev) => ({ ...prev, Costo: e.target.value }))}
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-compania`} className={MODAL_LABEL_CLASS}>
              Compañía / Bróker
            </label>
            <input
              id={`${formId}-compania`}
              type="text"
              value={form.Compañia}
              onChange={(e) => setForm((prev) => ({ ...prev, Compañia: e.target.value }))}
              placeholder="Despacho o agente"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-encargado`} className={MODAL_LABEL_CLASS}>
              Ejecutivo encargado
            </label>
            <input
              id={`${formId}-encargado`}
              type="text"
              value={form.Encargado}
              onChange={(e) => setForm((prev) => ({ ...prev, Encargado: e.target.value }))}
              placeholder="Nombre del contacto"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-telefono`} className={MODAL_LABEL_CLASS}>
              Teléfono de contacto
            </label>
            <input
              id={`${formId}-telefono`}
              type="tel"
              value={form.Telefono}
              onChange={(e) => setForm((prev) => ({ ...prev, Telefono: e.target.value }))}
              placeholder="312 000 0000"
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-emergencia`} className={MODAL_LABEL_CLASS}>
              Teléfono de emergencia / siniestros
            </label>
            <input
              id={`${formId}-emergencia`}
              type="tel"
              value={form.Telefono_Emergencia}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Telefono_Emergencia: e.target.value }))
              }
              placeholder="800 000 0000"
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-archivo`} className={MODAL_LABEL_CLASS}>
              Referencia de archivo de póliza
            </label>
            <input
              id={`${formId}-archivo`}
              type="text"
              value={form.Poliza_Archivo}
              onChange={(e) => setForm((prev) => ({ ...prev, Poliza_Archivo: e.target.value }))}
              placeholder="Ej. poliza_pu001_2026.pdf o enlace de Drive"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <span className={MODAL_LABEL_CLASS}>Coberturas incluidas</span>
            <div className="grid grid-cols-1 gap-2 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-3 sm:grid-cols-3 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
              {COBERTURAS_SEGURO.map((cobertura) => {
                const checked = form.coberturas.includes(cobertura);
                return (
                  <label
                    key={cobertura}
                    className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2 py-1.5 text-xs text-[#26292B] transition-colors hover:bg-[#EDF4F8] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCobertura(cobertura)}
                      className="h-4 w-4 rounded-[4px] border-[rgba(0,53,87,0.25)] accent-[#003557] dark:accent-[#1E7A9E]"
                    />
                    <span>{cobertura}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}
