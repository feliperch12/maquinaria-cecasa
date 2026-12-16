import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  AREAS_CATALOGO,
  RAZON_SOCIAL_LABELS,
  RAZONES_SOCIALES,
  TIPOS_COMBUSTIBLE,
  TIPOS_UNIDAD,
} from '../../constants/catalogs';
import { useAppContext } from '../../context/AppContext';
import type {
  AreaCatalogo,
  RazonSocial,
  TipoCombustible,
  TipoUnidad,
  Unidad,
} from '../../types';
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
  ModalToggleField,
  parseNonNegativeNumber,
} from './modalShared';

export interface UnidadModalProps {
  open: boolean;
  onClose: () => void;
  initialData?: Unidad | null;
}

interface UnidadFormState {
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

function createInitialState(initialData?: Unidad | null): UnidadFormState {
  if (initialData) {
    return {
      Codigo: initialData.Codigo,
      Modelo: initialData.Modelo,
      Descripcion: initialData.Descripcion,
      Fecha: initialData.Fecha || getTodayIsoDate(),
      Razon_Social: initialData.Razon_Social,
      Area: initialData.Area,
      Tipo_Unidad: initialData.Tipo_Unidad,
      Tipo_Combustible: initialData.Tipo_Combustible,
      ID_Chofer: initialData.ID_Chofer,
      Placas: initialData.Placas,
      No_Serie: initialData.No_Serie,
      Km_Inicial: String(initialData.Km_Inicial),
      Km_Actual: String(initialData.Km_Actual),
      Valor_Adquisicion: String(initialData.Valor_Adquisicion),
      Valor_Mercado: String(initialData.Valor_Mercado),
      Presupuesto: String(initialData.Presupuesto),
      Factura: initialData.Factura,
      Activo: initialData.Activo,
    };
  }

  return {
    Codigo: '',
    Modelo: '',
    Descripcion: '',
    Fecha: getTodayIsoDate(),
    Razon_Social: RAZONES_SOCIALES[0],
    Area: 'Maquinaria',
    Tipo_Unidad: TIPOS_UNIDAD[0],
    Tipo_Combustible: TIPOS_COMBUSTIBLE[0],
    ID_Chofer: '',
    Placas: '',
    No_Serie: '',
    Km_Inicial: '0',
    Km_Actual: '0',
    Valor_Adquisicion: '0',
    Valor_Mercado: '0',
    Presupuesto: '0',
    Factura: '',
    Activo: true,
  };
}

export function UnidadModal({
  open,
  onClose,
  initialData,
}: UnidadModalProps): React.JSX.Element | null {
  const { data, createUnidad, updateUnidad } = useAppContext();
  const formId = useId();
  const isEditing = Boolean(initialData);

  const [form, setForm] = useState<UnidadFormState>(() => createInitialState(initialData));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (open) {
      setForm(createInitialState(initialData));
      setError(null);
      setSubmitting(false);
    }
  }, [open, initialData]);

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

    const payload = {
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
    };

    setSubmitting(true);
    try {
      if (initialData) {
        await updateUnidad({
          ...payload,
          ID_Unidad: initialData.ID_Unidad,
        });
      } else {
        await createUnidad(payload);
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la unidad.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Editar unidad ${initialData?.Codigo ?? ''}` : 'Nueva unidad'}
      subtitle="Catálogo maestro de flotilla, valuación y presupuesto semanal."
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
            <label htmlFor={`${formId}-codigo`} className={MODAL_LABEL_CLASS}>
              Código *
            </label>
            <input
              id={`${formId}-codigo`}
              type="text"
              required
              value={form.Codigo}
              onChange={(e) => setForm((prev) => ({ ...prev, Codigo: e.target.value }))}
              placeholder="Ej. PU-015"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-modelo`} className={MODAL_LABEL_CLASS}>
              Modelo *
            </label>
            <input
              id={`${formId}-modelo`}
              type="text"
              required
              value={form.Modelo}
              onChange={(e) => setForm((prev) => ({ ...prev, Modelo: e.target.value }))}
              placeholder="Ej. Hilux 2024 / CAT 416F"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-descripcion`} className={MODAL_LABEL_CLASS}>
              Descripción
            </label>
            <input
              id={`${formId}-descripcion`}
              type="text"
              value={form.Descripcion}
              onChange={(e) => setForm((prev) => ({ ...prev, Descripcion: e.target.value }))}
              placeholder="Descripción breve o configuración del equipo"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-fecha`} className={MODAL_LABEL_CLASS}>
              Fecha de alta *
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
            <label htmlFor={`${formId}-razon`} className={MODAL_LABEL_CLASS}>
              Razón social
            </label>
            <select
              id={`${formId}-razon`}
              value={form.Razon_Social}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Razon_Social: e.target.value as RazonSocial }))
              }
              className={MODAL_INPUT_CLASS}
            >
              {RAZONES_SOCIALES.map((razon) => (
                <option key={razon} value={razon}>
                  {RAZON_SOCIAL_LABELS[razon]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-area`} className={MODAL_LABEL_CLASS}>
              Área asignada
            </label>
            <select
              id={`${formId}-area`}
              value={form.Area}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Area: e.target.value as AreaCatalogo }))
              }
              className={MODAL_INPUT_CLASS}
            >
              {AREAS_CATALOGO.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-tipo-unidad`} className={MODAL_LABEL_CLASS}>
              Tipo de unidad
            </label>
            <select
              id={`${formId}-tipo-unidad`}
              value={form.Tipo_Unidad}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Tipo_Unidad: e.target.value as TipoUnidad }))
              }
              className={MODAL_INPUT_CLASS}
            >
              {TIPOS_UNIDAD.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-combustible`} className={MODAL_LABEL_CLASS}>
              Tipo de combustible
            </label>
            <select
              id={`${formId}-combustible`}
              value={form.Tipo_Combustible}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  Tipo_Combustible: e.target.value as TipoCombustible,
                }))
              }
              className={MODAL_INPUT_CLASS}
            >
              {TIPOS_COMBUSTIBLE.map((comb) => (
                <option key={comb} value={comb}>
                  {comb}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-chofer`} className={MODAL_LABEL_CLASS}>
              Chofer asignado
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
                  {chofer.Nombre_Completo} ({chofer.Area})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-placas`} className={MODAL_LABEL_CLASS}>
              Placas
            </label>
            <input
              id={`${formId}-placas`}
              type="text"
              value={form.Placas}
              onChange={(e) => setForm((prev) => ({ ...prev, Placas: e.target.value }))}
              placeholder="Ej. FY-4821-B"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-serie`} className={MODAL_LABEL_CLASS}>
              Número de serie (VIN)
            </label>
            <input
              id={`${formId}-serie`}
              type="text"
              value={form.No_Serie}
              onChange={(e) => setForm((prev) => ({ ...prev, No_Serie: e.target.value }))}
              placeholder="Número de serie o chasis"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-km-inicial`} className={MODAL_LABEL_CLASS}>
              Kilometraje inicial
            </label>
            <input
              id={`${formId}-km-inicial`}
              type="number"
              min="0"
              step="1"
              value={form.Km_Inicial}
              onChange={(e) => setForm((prev) => ({ ...prev, Km_Inicial: e.target.value }))}
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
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

          <div>
            <label htmlFor={`${formId}-valor-adq`} className={MODAL_LABEL_CLASS}>
              Valor de adquisición (MXN)
            </label>
            <input
              id={`${formId}-valor-adq`}
              type="number"
              min="0"
              step="0.01"
              value={form.Valor_Adquisicion}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Valor_Adquisicion: e.target.value }))
              }
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-valor-mercado`} className={MODAL_LABEL_CLASS}>
              Valor de mercado (MXN)
            </label>
            <input
              id={`${formId}-valor-mercado`}
              type="number"
              min="0"
              step="0.01"
              value={form.Valor_Mercado}
              onChange={(e) => setForm((prev) => ({ ...prev, Valor_Mercado: e.target.value }))}
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-presupuesto`} className={MODAL_LABEL_CLASS}>
              Presupuesto Semanal (MXN)
            </label>
            <input
              id={`${formId}-presupuesto`}
              type="number"
              min="0"
              step="0.01"
              value={form.Presupuesto}
              onChange={(e) => setForm((prev) => ({ ...prev, Presupuesto: e.target.value }))}
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div className="sm:col-span-2">
            <FileUploadField
              id={`${formId}-factura`}
              label="Factura"
              value={form.Factura}
              onChange={(nextValue) => setForm((prev) => ({ ...prev, Factura: nextValue }))}
              category="Facturas_Unidades"
              placeholder="Folio, ruta AppSheet o enlace de Drive"
              disabled={submitting}
            />
          </div>

          <div className="sm:col-span-2">
            <ModalToggleField
              id={`${formId}-activo`}
              label="Unidad activa"
              description="Las unidades inactivas se conservan en historial pero se excluyen de alertas operativas."
              checked={form.Activo}
              onChange={(checked) => setForm((prev) => ({ ...prev, Activo: checked }))}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
