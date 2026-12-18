import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { TIPOS_GASTO, TIPOS_MANTENIMIENTO } from '../../constants/catalogs';
import { useAppContext } from '../../context/AppContext';
import type {
  RegistroBidon,
  RegistroCombustible,
  RegistroGasto,
  RegistroMantenimiento,
  TipoGasto,
  TipoMantenimiento,
} from '../../types';
import { calcFuelMetrics } from '../../utils/calculations';
import { formatCurrencyExactMXN, formatKm, formatNumber } from '../../utils/formatters';
import {
  getTodayIsoDate,
  parseNonNegativeNumber,
  parsePositiveNumber,
} from '../modals/modalShared';
import { FileUploadField } from '../ui/FileUploadField';
import {
  PANEL_GRID_2_CLASS,
  PANEL_INPUT_CLASS,
  PANEL_LABEL_CLASS,
  PANEL_TEXTAREA_CLASS,
  PanelEditSection,
} from './panelShared';

/* ============================================================================
 * 1. CombustibleInlineEditPanel
 * ========================================================================== */

interface CombustibleInlineState {
  Fecha: string;
  Folio_Nota: string;
  ID_Unidad: string;
  ID_Chofer: string;
  Litros: string;
  Precio: string;
  Km_Anterior: string;
  Km_Actual: string;
}

function toCombustibleState(reg: RegistroCombustible): CombustibleInlineState {
  return {
    Fecha: reg.Fecha || getTodayIsoDate(),
    Folio_Nota: reg.Folio_Nota,
    ID_Unidad: reg.ID_Unidad,
    ID_Chofer: reg.ID_Chofer,
    Litros: String(reg.Litros),
    Precio: String(reg.Precio),
    Km_Anterior: String(reg.Km_Anterior),
    Km_Actual: String(reg.Km_Actual),
  };
}

export interface CombustibleInlineEditPanelProps {
  registro: RegistroCombustible;
  onDelete: () => void;
}

export function CombustibleInlineEditPanel({
  registro,
  onDelete,
}: CombustibleInlineEditPanelProps): React.JSX.Element {
  const { data, updateRegistroCombustible } = useAppContext();
  const formId = useId();
  const [form, setForm] = useState<CombustibleInlineState>(() => toCombustibleState(registro));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    setForm(toCombustibleState(registro));
    setError(null);
    setSubmitting(false);
  }, [registro]);

  const liveMetrics = useMemo(() => {
    return calcFuelMetrics({
      Litros: parsePositiveNumber(form.Litros),
      Precio: parsePositiveNumber(form.Precio),
      Km_Anterior: parseNonNegativeNumber(form.Km_Anterior),
      Km_Actual: parseNonNegativeNumber(form.Km_Actual),
    });
  }, [form.Litros, form.Precio, form.Km_Anterior, form.Km_Actual]);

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

    setSubmitting(true);
    try {
      await updateRegistroCombustible({
        ID_Registro: registro.ID_Registro,
        Fecha: form.Fecha,
        Folio_Nota: form.Folio_Nota.trim(),
        ID_Unidad: form.ID_Unidad,
        ID_Chofer: form.ID_Chofer,
        Litros: litros,
        Precio: precio,
        Km_Anterior: kmAnterior,
        Km_Actual: kmActual,
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar la carga de combustible.',
      );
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
          <label htmlFor={`${formId}-fecha`} className={PANEL_LABEL_CLASS}>
            Fecha *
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
          <label htmlFor={`${formId}-folio`} className={PANEL_LABEL_CLASS}>
            Folio de nota *
          </label>
          <input
            id={`${formId}-folio`}
            type="text"
            required
            value={form.Folio_Nota}
            onChange={(e) => setForm((p) => ({ ...p, Folio_Nota: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-unidad`} className={PANEL_LABEL_CLASS}>
            Unidad *
          </label>
          <select
            id={`${formId}-unidad`}
            required
            value={form.ID_Unidad}
            onChange={(e) => setForm((p) => ({ ...p, ID_Unidad: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          >
            {data.unidades.map((u) => (
              <option key={u.ID_Unidad} value={u.ID_Unidad}>
                {u.Codigo} — {u.Modelo}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${formId}-chofer`} className={PANEL_LABEL_CLASS}>
            Chofer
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
          <label htmlFor={`${formId}-litros`} className={PANEL_LABEL_CLASS}>
            Litros *
          </label>
          <input
            id={`${formId}-litros`}
            type="number"
            min="0.01"
            step="any"
            required
            value={form.Litros}
            onChange={(e) => setForm((p) => ({ ...p, Litros: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-precio`} className={PANEL_LABEL_CLASS}>
            Precio/L (MXN) *
          </label>
          <input
            id={`${formId}-precio`}
            type="number"
            min="0.01"
            step="any"
            required
            value={form.Precio}
            onChange={(e) => setForm((p) => ({ ...p, Precio: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-kma`} className={PANEL_LABEL_CLASS}>
            Km anterior
          </label>
          <input
            id={`${formId}-kma`}
            type="number"
            min="0"
            step="1"
            value={form.Km_Anterior}
            onChange={(e) => setForm((p) => ({ ...p, Km_Anterior: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-kmact`} className={PANEL_LABEL_CLASS}>
            Km actual
          </label>
          <input
            id={`${formId}-kmact`}
            type="number"
            min="0"
            step="1"
            value={form.Km_Actual}
            onChange={(e) => setForm((p) => ({ ...p, Km_Actual: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] px-3 py-2 text-xs dark:border-[rgba(255,255,255,0.08)] dark:bg-[#0F273B]/60">
        <div>
          <span className="block text-[10px] text-[#58595B] dark:text-[#94A3B8]">Importe</span>
          <span className="font-bold tabular-nums text-[#003557] dark:text-[#F1F5F9]">
            {formatCurrencyExactMXN(liveMetrics.importe, true)}
          </span>
        </div>
        <div>
          <span className="block text-[10px] text-[#58595B] dark:text-[#94A3B8]">Rendimiento</span>
          <span className="font-bold tabular-nums text-[#176180] dark:text-[#BAE6FD]">
            {liveMetrics.rendimiento !== null
              ? `${formatNumber(liveMetrics.rendimiento, 2)} km/L (${formatKm(liveMetrics.recorrido)})`
              : '—'}
          </span>
        </div>
      </div>
    </PanelEditSection>
  );
}

/* ============================================================================
 * 2. GastoInlineEditPanel
 * ========================================================================== */

interface GastoInlineState {
  Fecha: string;
  ID_Unidad: string;
  Proveedor: string;
  Tipo: TipoGasto;
  Folio_Documento: string;
  Descripcion: string;
  Importe: string;
  Documento: string;
}

function toGastoState(reg: RegistroGasto): GastoInlineState {
  return {
    Fecha: reg.Fecha || getTodayIsoDate(),
    ID_Unidad: reg.ID_Unidad,
    Proveedor: reg.Proveedor,
    Tipo: reg.Tipo,
    Folio_Documento: reg.Folio_Documento,
    Descripcion: reg.Descripcion,
    Importe: String(reg.Importe),
    Documento: reg.Documento,
  };
}

export interface GastoInlineEditPanelProps {
  registro: RegistroGasto;
  onDelete: () => void;
}

export function GastoInlineEditPanel({
  registro,
  onDelete,
}: GastoInlineEditPanelProps): React.JSX.Element {
  const { data, updateRegistroGasto } = useAppContext();
  const formId = useId();
  const [form, setForm] = useState<GastoInlineState>(() => toGastoState(registro));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    setForm(toGastoState(registro));
    setError(null);
    setSubmitting(false);
  }, [registro]);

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

    setSubmitting(true);
    try {
      await updateRegistroGasto({
        ID_Registro: registro.ID_Registro,
        Fecha: form.Fecha,
        ID_Unidad: form.ID_Unidad,
        Proveedor: form.Proveedor.trim(),
        Tipo: form.Tipo,
        Folio_Documento: form.Folio_Documento.trim(),
        Descripcion: form.Descripcion.trim(),
        Importe: importe,
        Documento: form.Documento.trim(),
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el gasto.');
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
          <label htmlFor={`${formId}-fecha`} className={PANEL_LABEL_CLASS}>
            Fecha *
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
          <label htmlFor={`${formId}-unidad`} className={PANEL_LABEL_CLASS}>
            Unidad *
          </label>
          <select
            id={`${formId}-unidad`}
            required
            value={form.ID_Unidad}
            onChange={(e) => setForm((p) => ({ ...p, ID_Unidad: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          >
            {data.unidades.map((u) => (
              <option key={u.ID_Unidad} value={u.ID_Unidad}>
                {u.Codigo} — {u.Modelo}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${formId}-prov`} className={PANEL_LABEL_CLASS}>
            Proveedor *
          </label>
          <input
            id={`${formId}-prov`}
            type="text"
            required
            value={form.Proveedor}
            onChange={(e) => setForm((p) => ({ ...p, Proveedor: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-tipo`} className={PANEL_LABEL_CLASS}>
            Tipo de gasto
          </label>
          <select
            id={`${formId}-tipo`}
            value={form.Tipo}
            onChange={(e) => setForm((p) => ({ ...p, Tipo: e.target.value as TipoGasto }))}
            className={PANEL_INPUT_CLASS}
          >
            {TIPOS_GASTO.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${formId}-folio`} className={PANEL_LABEL_CLASS}>
            Folio documento
          </label>
          <input
            id={`${formId}-folio`}
            type="text"
            value={form.Folio_Documento}
            onChange={(e) => setForm((p) => ({ ...p, Folio_Documento: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-imp`} className={PANEL_LABEL_CLASS}>
            Importe (MXN) *
          </label>
          <input
            id={`${formId}-imp`}
            type="number"
            min="0.01"
            step="any"
            required
            value={form.Importe}
            onChange={(e) => setForm((p) => ({ ...p, Importe: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`${formId}-desc`} className={PANEL_LABEL_CLASS}>
            Descripción *
          </label>
          <textarea
            id={`${formId}-desc`}
            required
            rows={2}
            value={form.Descripcion}
            onChange={(e) => setForm((p) => ({ ...p, Descripcion: e.target.value }))}
            className={PANEL_TEXTAREA_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <FileUploadField
            id={`${formId}-doc`}
            label="Documento / Comprobante"
            value={form.Documento}
            onChange={(nextValue) => setForm((p) => ({ ...p, Documento: nextValue }))}
            category="Comprobantes_Gastos"
            placeholder="Folio o enlace de documento"
            disabled={submitting}
          />
        </div>
      </div>
    </PanelEditSection>
  );
}

/* ============================================================================
 * 3. BidonRegistroInlineEditPanel
 * ========================================================================== */

interface BidonRegistroInlineState {
  Fecha: string;
  Folio_Nota: string;
  ID_Bidon: string;
  ID_Encargado: string;
  Litros: string;
  Precio: string;
}

function toBidonRegistroState(reg: RegistroBidon): BidonRegistroInlineState {
  return {
    Fecha: reg.Fecha || getTodayIsoDate(),
    Folio_Nota: reg.Folio_Nota,
    ID_Bidon: reg.ID_Bidon,
    ID_Encargado: reg.ID_Encargado,
    Litros: String(reg.Litros),
    Precio: String(reg.Precio),
  };
}

export interface BidonRegistroInlineEditPanelProps {
  registro: RegistroBidon;
  onDelete: () => void;
}

export function BidonRegistroInlineEditPanel({
  registro,
  onDelete,
}: BidonRegistroInlineEditPanelProps): React.JSX.Element {
  const { data, updateRegistroBidon } = useAppContext();
  const formId = useId();
  const [form, setForm] = useState<BidonRegistroInlineState>(() =>
    toBidonRegistroState(registro),
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    setForm(toBidonRegistroState(registro));
    setError(null);
    setSubmitting(false);
  }, [registro]);

  const importeTotal = useMemo(() => {
    const litros = parsePositiveNumber(form.Litros);
    const precio = parsePositiveNumber(form.Precio);
    return Number((litros * precio).toFixed(2));
  }, [form.Litros, form.Precio]);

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

    setSubmitting(true);
    try {
      await updateRegistroBidon({
        ID_Registro: registro.ID_Registro,
        Fecha: form.Fecha,
        Folio_Nota: form.Folio_Nota.trim(),
        ID_Bidon: form.ID_Bidon,
        ID_Encargado: form.ID_Encargado,
        Litros: litros,
        Precio: precio,
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar la recarga de bidón.',
      );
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
          <label htmlFor={`${formId}-fecha`} className={PANEL_LABEL_CLASS}>
            Fecha *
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
          <label htmlFor={`${formId}-folio`} className={PANEL_LABEL_CLASS}>
            Folio de nota *
          </label>
          <input
            id={`${formId}-folio`}
            type="text"
            required
            value={form.Folio_Nota}
            onChange={(e) => setForm((p) => ({ ...p, Folio_Nota: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-bidon`} className={PANEL_LABEL_CLASS}>
            Bidón *
          </label>
          <select
            id={`${formId}-bidon`}
            required
            value={form.ID_Bidon}
            onChange={(e) => setForm((p) => ({ ...p, ID_Bidon: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          >
            {data.bidones.map((b) => (
              <option key={b.ID_Bidon} value={b.ID_Bidon}>
                {b.Codigo} — {b.Nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${formId}-enc`} className={PANEL_LABEL_CLASS}>
            Encargado
          </label>
          <select
            id={`${formId}-enc`}
            value={form.ID_Encargado}
            onChange={(e) => setForm((p) => ({ ...p, ID_Encargado: e.target.value }))}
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
          <label htmlFor={`${formId}-litros`} className={PANEL_LABEL_CLASS}>
            Litros *
          </label>
          <input
            id={`${formId}-litros`}
            type="number"
            min="0.01"
            step="any"
            required
            value={form.Litros}
            onChange={(e) => setForm((p) => ({ ...p, Litros: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-precio`} className={PANEL_LABEL_CLASS}>
            Precio/L (MXN) *
          </label>
          <input
            id={`${formId}-precio`}
            type="number"
            min="0.01"
            step="any"
            required
            value={form.Precio}
            onChange={(e) => setForm((p) => ({ ...p, Precio: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
      </div>

      <div className="rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] px-3 py-2 text-xs dark:border-[rgba(255,255,255,0.08)] dark:bg-[#0F273B]/60">
        <span className="block text-[10px] text-[#58595B] dark:text-[#94A3B8]">
          Importe total
        </span>
        <span className="font-bold tabular-nums text-[#003557] dark:text-[#F1F5F9]">
          {formatCurrencyExactMXN(importeTotal, true)}
        </span>
      </div>
    </PanelEditSection>
  );
}

/* ============================================================================
 * 4. MantenimientoInlineEditPanel
 * ========================================================================== */

interface MantenimientoInlineState {
  Fecha: string;
  ID_Unidad: string;
  Folio: string;
  Km_Actual: string;
  Tipo_Mantenimiento: TipoMantenimiento;
  Taller: string;
  Descripcion: string;
  Factura: string;
}

function toMantenimientoState(reg: RegistroMantenimiento): MantenimientoInlineState {
  return {
    Fecha: reg.Fecha || getTodayIsoDate(),
    ID_Unidad: reg.ID_Unidad,
    Folio: reg.Folio,
    Km_Actual: String(reg.Km_Actual),
    Tipo_Mantenimiento: reg.Tipo_Mantenimiento,
    Taller: reg.Taller,
    Descripcion: reg.Descripcion,
    Factura: reg.Factura,
  };
}

export interface MantenimientoInlineEditPanelProps {
  registro: RegistroMantenimiento;
  onDelete: () => void;
}

export function MantenimientoInlineEditPanel({
  registro,
  onDelete,
}: MantenimientoInlineEditPanelProps): React.JSX.Element {
  const { data, updateRegistroMantenimiento } = useAppContext();
  const formId = useId();
  const [form, setForm] = useState<MantenimientoInlineState>(() =>
    toMantenimientoState(registro),
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    setForm(toMantenimientoState(registro));
    setError(null);
    setSubmitting(false);
  }, [registro]);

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

    setSubmitting(true);
    try {
      await updateRegistroMantenimiento({
        ID_Registro: registro.ID_Registro,
        Fecha: form.Fecha,
        ID_Unidad: form.ID_Unidad,
        Folio: form.Folio.trim(),
        Km_Actual: parseNonNegativeNumber(form.Km_Actual),
        Tipo_Mantenimiento: form.Tipo_Mantenimiento,
        Taller: form.Taller.trim(),
        Descripcion: form.Descripcion.trim(),
        Factura: form.Factura.trim(),
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar el mantenimiento.',
      );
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
          <label htmlFor={`${formId}-fecha`} className={PANEL_LABEL_CLASS}>
            Fecha *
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
          <label htmlFor={`${formId}-unidad`} className={PANEL_LABEL_CLASS}>
            Unidad *
          </label>
          <select
            id={`${formId}-unidad`}
            required
            value={form.ID_Unidad}
            onChange={(e) => setForm((p) => ({ ...p, ID_Unidad: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          >
            {data.unidades.map((u) => (
              <option key={u.ID_Unidad} value={u.ID_Unidad}>
                {u.Codigo} — {u.Modelo}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${formId}-folio`} className={PANEL_LABEL_CLASS}>
            Folio de servicio *
          </label>
          <input
            id={`${formId}-folio`}
            type="text"
            required
            value={form.Folio}
            onChange={(e) => setForm((p) => ({ ...p, Folio: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-km`} className={PANEL_LABEL_CLASS}>
            Kilometraje actual
          </label>
          <input
            id={`${formId}-km`}
            type="number"
            min="0"
            step="1"
            value={form.Km_Actual}
            onChange={(e) => setForm((p) => ({ ...p, Km_Actual: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-tipo`} className={PANEL_LABEL_CLASS}>
            Tipo
          </label>
          <select
            id={`${formId}-tipo`}
            value={form.Tipo_Mantenimiento}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                Tipo_Mantenimiento: e.target.value as TipoMantenimiento,
              }))
            }
            className={PANEL_INPUT_CLASS}
          >
            {TIPOS_MANTENIMIENTO.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${formId}-taller`} className={PANEL_LABEL_CLASS}>
            Taller *
          </label>
          <input
            id={`${formId}-taller`}
            type="text"
            required
            value={form.Taller}
            onChange={(e) => setForm((p) => ({ ...p, Taller: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`${formId}-desc`} className={PANEL_LABEL_CLASS}>
            Descripción de trabajos *
          </label>
          <textarea
            id={`${formId}-desc`}
            required
            rows={2}
            value={form.Descripcion}
            onChange={(e) => setForm((p) => ({ ...p, Descripcion: e.target.value }))}
            className={PANEL_TEXTAREA_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <FileUploadField
            id={`${formId}-factura`}
            label="Factura / Orden de trabajo"
            value={form.Factura}
            onChange={(nextValue) => setForm((p) => ({ ...p, Factura: nextValue }))}
            category="Facturas_Mantenimiento"
            placeholder="Folio de factura o enlace de documento"
            disabled={submitting}
          />
        </div>
      </div>
    </PanelEditSection>
  );
}
