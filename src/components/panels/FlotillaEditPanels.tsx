import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  AREAS_CATALOGO,
  COBERTURAS_SEGURO,
  RAZON_SOCIAL_LABELS,
  RAZONES_SOCIALES,
  TIPOS_COMBUSTIBLE,
  TIPOS_SEGURO,
  TIPOS_UNIDAD,
  TIPOS_VIGENCIA,
} from '../../constants/catalogs';
import { useAppContext } from '../../context/AppContext';
import type {
  AreaCatalogo,
  CoberturaSeguro,
  RazonSocial,
  Seguro,
  TipoCombustible,
  TipoSeguro,
  TipoUnidad,
  TipoVigencia,
  Unidad,
} from '../../types';
import {
  getTodayIsoDate,
  ModalToggleField,
  parseNonNegativeNumber,
} from '../modals/modalShared';
import { FileUploadField } from '../ui/FileUploadField';
import {
  PANEL_GRID_2_CLASS,
  PANEL_INPUT_CLASS,
  PANEL_LABEL_CLASS,
  PanelEditSection,
} from './panelShared';

interface UnidadInlineFormState {
  Codigo: string;
  Modelo: string;
  Descripcion: string;
  Fecha: string;
  Razon_Social: RazonSocial;
  Area: AreaCatalogo;
  Tipo_Unidad: TipoUnidad;
  Tipo_Combustible: TipoCombustible;
  ID_Chofer: string;
  Placas: string;
  No_Serie: string;
  Km_Inicial: string;
  Km_Actual: string;
  Valor_Adquisicion: string;
  Valor_Mercado: string;
  Presupuesto: string;
  Factura: string;
  Activo: boolean;
}

function toUnidadFormState(u: Unidad): UnidadInlineFormState {
  return {
    Codigo: u.Codigo,
    Modelo: u.Modelo,
    Descripcion: u.Descripcion,
    Fecha: u.Fecha || getTodayIsoDate(),
    Razon_Social: u.Razon_Social,
    Area: u.Area,
    Tipo_Unidad: u.Tipo_Unidad,
    Tipo_Combustible: u.Tipo_Combustible,
    ID_Chofer: u.ID_Chofer,
    Placas: u.Placas,
    No_Serie: u.No_Serie,
    Km_Inicial: String(u.Km_Inicial),
    Km_Actual: String(u.Km_Actual),
    Valor_Adquisicion: String(u.Valor_Adquisicion),
    Valor_Mercado: String(u.Valor_Mercado),
    Presupuesto: String(u.Presupuesto),
    Factura: u.Factura,
    Activo: u.Activo,
  };
}

export interface UnidadInlineEditPanelProps {
  unidad: Unidad;
  onDelete: () => void;
}

export function UnidadInlineEditPanel({
  unidad,
  onDelete,
}: UnidadInlineEditPanelProps): React.JSX.Element {
  const { data, updateUnidad } = useAppContext();
  const formId = useId();
  const [form, setForm] = useState<UnidadInlineFormState>(() => toUnidadFormState(unidad));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    setForm(toUnidadFormState(unidad));
    setError(null);
    setSubmitting(false);
  }, [unidad]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);

    const codigo = form.Codigo.trim();
    const modelo = form.Modelo.trim();
    if (!codigo) {
      setError('El código de la unidad es obligatorio.');
      return;
    }
    if (!modelo) {
      setError('El modelo de la unidad es obligatorio.');
      return;
    }
    if (!form.Fecha) {
      setError('La fecha de registro es obligatoria.');
      return;
    }

    const kmInicial = parseNonNegativeNumber(form.Km_Inicial);
    const kmActual = parseNonNegativeNumber(form.Km_Actual);
    if (kmActual < kmInicial) {
      setError('El kilometraje actual no puede ser menor al kilometraje inicial.');
      return;
    }

    setSubmitting(true);
    try {
      await updateUnidad({
        ID_Unidad: unidad.ID_Unidad,
        Codigo: codigo,
        Modelo: modelo,
        Descripcion: form.Descripcion.trim(),
        Fecha: form.Fecha,
        Razon_Social: form.Razon_Social,
        Area: form.Area,
        Tipo_Unidad: form.Tipo_Unidad,
        Tipo_Combustible: form.Tipo_Combustible,
        ID_Chofer: form.ID_Chofer,
        Placas: form.Placas.trim(),
        No_Serie: form.No_Serie.trim(),
        Km_Inicial: kmInicial,
        Km_Actual: kmActual,
        Valor_Adquisicion: parseNonNegativeNumber(form.Valor_Adquisicion),
        Valor_Mercado: parseNonNegativeNumber(form.Valor_Mercado),
        Presupuesto: parseNonNegativeNumber(form.Presupuesto),
        Factura: form.Factura.trim(),
        Activo: form.Activo,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la unidad.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PanelEditSection
      error={error}
      submitting={submitting}
      onDelete={onDelete}
      onSubmit={(e) => void handleSubmit(e)}
    >
      <div className={PANEL_GRID_2_CLASS}>
        <div>
          <label htmlFor={`${formId}-codigo`} className={PANEL_LABEL_CLASS}>
            Código *
          </label>
          <input
            id={`${formId}-codigo`}
            type="text"
            required
            value={form.Codigo}
            onChange={(e) => setForm((p) => ({ ...p, Codigo: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-modelo`} className={PANEL_LABEL_CLASS}>
            Modelo *
          </label>
          <input
            id={`${formId}-modelo`}
            type="text"
            required
            value={form.Modelo}
            onChange={(e) => setForm((p) => ({ ...p, Modelo: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`${formId}-descripcion`} className={PANEL_LABEL_CLASS}>
            Descripción
          </label>
          <input
            id={`${formId}-descripcion`}
            type="text"
            value={form.Descripcion}
            onChange={(e) => setForm((p) => ({ ...p, Descripcion: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-fecha`} className={PANEL_LABEL_CLASS}>
            Fecha de alta *
          </label>
          <input
            id={`${formId}-fecha`}
            type="date"
            required
            value={form.Fecha}
            onChange={(e) => setForm((p) => ({ ...p, Fecha: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-razon`} className={PANEL_LABEL_CLASS}>
            Razón social
          </label>
          <select
            id={`${formId}-razon`}
            value={form.Razon_Social}
            onChange={(e) =>
              setForm((p) => ({ ...p, Razon_Social: e.target.value as RazonSocial }))
            }
            className={PANEL_INPUT_CLASS}
          >
            {RAZONES_SOCIALES.map((r) => (
              <option key={r} value={r}>
                {RAZON_SOCIAL_LABELS[r]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${formId}-area`} className={PANEL_LABEL_CLASS}>
            Área
          </label>
          <select
            id={`${formId}-area`}
            value={form.Area}
            onChange={(e) => setForm((p) => ({ ...p, Area: e.target.value as AreaCatalogo }))}
            className={PANEL_INPUT_CLASS}
          >
            {AREAS_CATALOGO.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${formId}-tipo`} className={PANEL_LABEL_CLASS}>
            Tipo de unidad
          </label>
          <select
            id={`${formId}-tipo`}
            value={form.Tipo_Unidad}
            onChange={(e) =>
              setForm((p) => ({ ...p, Tipo_Unidad: e.target.value as TipoUnidad }))
            }
            className={PANEL_INPUT_CLASS}
          >
            {TIPOS_UNIDAD.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${formId}-comb`} className={PANEL_LABEL_CLASS}>
            Combustible
          </label>
          <select
            id={`${formId}-comb`}
            value={form.Tipo_Combustible}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                Tipo_Combustible: e.target.value as TipoCombustible,
              }))
            }
            className={PANEL_INPUT_CLASS}
          >
            {TIPOS_COMBUSTIBLE.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${formId}-chofer`} className={PANEL_LABEL_CLASS}>
            Chofer asignado
          </label>
          <select
            id={`${formId}-chofer`}
            value={form.ID_Chofer}
            onChange={(e) => setForm((p) => ({ ...p, ID_Chofer: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          >
            <option value="">Sin asignar</option>
            {data.choferes.map((c) => (
              <option key={c.ID_Chofer} value={c.ID_Chofer}>
                {c.Nombre_Completo}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${formId}-placas`} className={PANEL_LABEL_CLASS}>
            Placas
          </label>
          <input
            id={`${formId}-placas`}
            type="text"
            value={form.Placas}
            onChange={(e) => setForm((p) => ({ ...p, Placas: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-serie`} className={PANEL_LABEL_CLASS}>
            No. serie (VIN)
          </label>
          <input
            id={`${formId}-serie`}
            type="text"
            value={form.No_Serie}
            onChange={(e) => setForm((p) => ({ ...p, No_Serie: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-kmi`} className={PANEL_LABEL_CLASS}>
            Km inicial
          </label>
          <input
            id={`${formId}-kmi`}
            type="number"
            min="0"
            step="1"
            value={form.Km_Inicial}
            onChange={(e) => setForm((p) => ({ ...p, Km_Inicial: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-kma`} className={PANEL_LABEL_CLASS}>
            Km actual
          </label>
          <input
            id={`${formId}-kma`}
            type="number"
            min="0"
            step="1"
            value={form.Km_Actual}
            onChange={(e) => setForm((p) => ({ ...p, Km_Actual: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-vadq`} className={PANEL_LABEL_CLASS}>
            Valor adq. (MXN)
          </label>
          <input
            id={`${formId}-vadq`}
            type="number"
            min="0"
            step="0.01"
            value={form.Valor_Adquisicion}
            onChange={(e) => setForm((p) => ({ ...p, Valor_Adquisicion: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-vmer`} className={PANEL_LABEL_CLASS}>
            Valor mercado (MXN)
          </label>
          <input
            id={`${formId}-vmer`}
            type="number"
            min="0"
            step="0.01"
            value={form.Valor_Mercado}
            onChange={(e) => setForm((p) => ({ ...p, Valor_Mercado: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`${formId}-pres`} className={PANEL_LABEL_CLASS}>
            Presupuesto semanal (MXN)
          </label>
          <input
            id={`${formId}-pres`}
            type="number"
            min="0"
            step="0.01"
            value={form.Presupuesto}
            onChange={(e) => setForm((p) => ({ ...p, Presupuesto: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div className="sm:col-span-2">
          <FileUploadField
            id={`${formId}-factura`}
            label="Factura"
            value={form.Factura}
            onChange={(nextValue) => setForm((p) => ({ ...p, Factura: nextValue }))}
            category="Facturas_Unidades"
            placeholder="Folio o enlace de documento"
            disabled={submitting}
          />
        </div>

        <div className="sm:col-span-2">
          <ModalToggleField
            id={`${formId}-activo`}
            label="Unidad activa"
            description="Excluye de alertas operativas al desactivar."
            checked={form.Activo}
            onChange={(checked) => setForm((p) => ({ ...p, Activo: checked }))}
          />
        </div>
      </div>
    </PanelEditSection>
  );
}

interface SeguroInlineFormState {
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

function toSeguroFormState(s: Seguro): SeguroInlineFormState {
  return {
    Aseguradora: s.Aseguradora,
    Tipo_Seguro: s.Tipo_Seguro,
    Poliza: s.Poliza,
    Fecha_Pago: s.Fecha_Pago || getTodayIsoDate(),
    Vigencia: s.Vigencia || getTodayIsoDate(),
    Tipo_Vigencia: s.Tipo_Vigencia,
    Compañia: s.Compañia,
    Encargado: s.Encargado,
    Telefono: s.Telefono,
    Costo: String(s.Costo),
    Telefono_Emergencia: s.Telefono_Emergencia,
    coberturas: parseCoberturas(s.Tipo_Cobertura),
    Poliza_Archivo: s.Poliza_Archivo,
  };
}

export interface SeguroInlineEditPanelProps {
  seguro: Seguro;
  onDelete: () => void;
}

export function SeguroInlineEditPanel({
  seguro,
  onDelete,
}: SeguroInlineEditPanelProps): React.JSX.Element {
  const { updateSeguro } = useAppContext();
  const formId = useId();
  const [form, setForm] = useState<SeguroInlineFormState>(() => toSeguroFormState(seguro));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    setForm(toSeguroFormState(seguro));
    setError(null);
    setSubmitting(false);
  }, [seguro]);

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

    setSubmitting(true);
    try {
      await updateSeguro({
        ID_Seguro: seguro.ID_Seguro,
        ID_Unidad: seguro.ID_Unidad,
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
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la póliza.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PanelEditSection
      error={error}
      submitting={submitting}
      onDelete={onDelete}
      deleteLabel="Eliminar póliza"
      onSubmit={(e) => void handleSubmit(e)}
    >
      <div className={PANEL_GRID_2_CLASS}>
        <div>
          <label htmlFor={`${formId}-aseg`} className={PANEL_LABEL_CLASS}>
            Aseguradora *
          </label>
          <input
            id={`${formId}-aseg`}
            type="text"
            required
            value={form.Aseguradora}
            onChange={(e) => setForm((p) => ({ ...p, Aseguradora: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-pol`} className={PANEL_LABEL_CLASS}>
            Número de póliza *
          </label>
          <input
            id={`${formId}-pol`}
            type="text"
            required
            value={form.Poliza}
            onChange={(e) => setForm((p) => ({ ...p, Poliza: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-tseg`} className={PANEL_LABEL_CLASS}>
            Tipo de seguro
          </label>
          <select
            id={`${formId}-tseg`}
            value={form.Tipo_Seguro}
            onChange={(e) =>
              setForm((p) => ({ ...p, Tipo_Seguro: e.target.value as TipoSeguro }))
            }
            className={PANEL_INPUT_CLASS}
          >
            {TIPOS_SEGURO.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${formId}-tvig`} className={PANEL_LABEL_CLASS}>
            Periodicidad
          </label>
          <select
            id={`${formId}-tvig`}
            value={form.Tipo_Vigencia}
            onChange={(e) =>
              setForm((p) => ({ ...p, Tipo_Vigencia: e.target.value as TipoVigencia }))
            }
            className={PANEL_INPUT_CLASS}
          >
            {TIPOS_VIGENCIA.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${formId}-fpago`} className={PANEL_LABEL_CLASS}>
            Fecha de pago *
          </label>
          <input
            id={`${formId}-fpago`}
            type="date"
            required
            value={form.Fecha_Pago}
            onChange={(e) => setForm((p) => ({ ...p, Fecha_Pago: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-vig`} className={PANEL_LABEL_CLASS}>
            Vigencia *
          </label>
          <input
            id={`${formId}-vig`}
            type="date"
            required
            value={form.Vigencia}
            onChange={(e) => setForm((p) => ({ ...p, Vigencia: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-costo`} className={PANEL_LABEL_CLASS}>
            Costo (MXN) *
          </label>
          <input
            id={`${formId}-costo`}
            type="number"
            min="0"
            step="0.01"
            required
            value={form.Costo}
            onChange={(e) => setForm((p) => ({ ...p, Costo: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-comp`} className={PANEL_LABEL_CLASS}>
            Compañía / Bróker
          </label>
          <input
            id={`${formId}-comp`}
            type="text"
            value={form.Compañia}
            onChange={(e) => setForm((p) => ({ ...p, Compañia: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-enc`} className={PANEL_LABEL_CLASS}>
            Ejecutivo encargado
          </label>
          <input
            id={`${formId}-enc`}
            type="text"
            value={form.Encargado}
            onChange={(e) => setForm((p) => ({ ...p, Encargado: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-tel`} className={PANEL_LABEL_CLASS}>
            Teléfono
          </label>
          <input
            id={`${formId}-tel`}
            type="tel"
            value={form.Telefono}
            onChange={(e) => setForm((p) => ({ ...p, Telefono: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`${formId}-emerg`} className={PANEL_LABEL_CLASS}>
            Teléfono de emergencia / siniestros
          </label>
          <input
            id={`${formId}-emerg`}
            type="tel"
            value={form.Telefono_Emergencia}
            onChange={(e) => setForm((p) => ({ ...p, Telefono_Emergencia: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div className="sm:col-span-2">
          <FileUploadField
            id={`${formId}-archivo`}
            label="Archivo de póliza"
            value={form.Poliza_Archivo}
            onChange={(nextValue) => setForm((p) => ({ ...p, Poliza_Archivo: nextValue }))}
            category="Polizas"
            placeholder="Folio o enlace de documento"
            disabled={submitting}
          />
        </div>

        <div className="sm:col-span-2">
          <span className={PANEL_LABEL_CLASS}>Coberturas incluidas</span>
          <div className="grid grid-cols-1 gap-1.5 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-2.5 sm:grid-cols-2 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
            {COBERTURAS_SEGURO.map((cobertura) => (
              <label
                key={cobertura}
                className="flex cursor-pointer items-center gap-1.5 rounded-[4px] px-1.5 py-1 text-[11px] text-[#26292B] hover:bg-[#EDF4F8] dark:text-[#F1F5F9] dark:hover:bg-[#192234]"
              >
                <input
                  type="checkbox"
                  checked={form.coberturas.includes(cobertura)}
                  onChange={() => toggleCobertura(cobertura)}
                  className="h-3.5 w-3.5 rounded-[4px] accent-[#003557] dark:accent-[#1E7A9E]"
                />
                <span className="truncate">{cobertura}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </PanelEditSection>
  );
}
