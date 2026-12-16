import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  AREAS_CATALOGO,
  TIPOS_LICENCIA,
  TIPOS_SANGRE,
} from '../../constants/catalogs';
import { useAppContext } from '../../context/AppContext';
import type { AreaCatalogo, Chofer, TipoLicencia, TipoSangre } from '../../types';
import { FileUploadField } from '../ui/FileUploadField';
import {
  Modal,
  MODAL_GRID_2_CLASS,
  MODAL_INPUT_CLASS,
  MODAL_LABEL_CLASS,
} from '../ui/Modal';
import { getTodayIsoDate, ModalFormError, ModalFormFooter } from './modalShared';

export interface ChoferModalProps {
  open: boolean;
  onClose: () => void;
  initialData?: Chofer | null;
}

interface ChoferFormState {
  Nombre_Completo: string;
  Fecha_Nacimiento: string;
  Domicilio: string;
  Fecha_Licencia: string;
  Tipo_Licencia: TipoLicencia;
  Tipo_Sangre: TipoSangre;
  Telefono: string;
  Area: AreaCatalogo;
  Licencia: string;
}

function createInitialState(initialData?: Chofer | null): ChoferFormState {
  if (initialData) {
    return {
      Nombre_Completo: initialData.Nombre_Completo,
      Fecha_Nacimiento: initialData.Fecha_Nacimiento,
      Domicilio: initialData.Domicilio,
      Fecha_Licencia: initialData.Fecha_Licencia || getTodayIsoDate(),
      Tipo_Licencia: initialData.Tipo_Licencia,
      Tipo_Sangre: initialData.Tipo_Sangre,
      Telefono: initialData.Telefono,
      Area: initialData.Area,
      Licencia: initialData.Licencia,
    };
  }

  return {
    Nombre_Completo: '',
    Fecha_Nacimiento: '',
    Domicilio: '',
    Fecha_Licencia: getTodayIsoDate(),
    Tipo_Licencia: TIPOS_LICENCIA[0],
    Tipo_Sangre: TIPOS_SANGRE[6], // O+
    Telefono: '',
    Area: 'Operaciones',
    Licencia: '',
  };
}

export function ChoferModal({
  open,
  onClose,
  initialData,
}: ChoferModalProps): React.JSX.Element | null {
  const { createChofer, updateChofer } = useAppContext();
  const formId = useId();
  const isEditing = Boolean(initialData);

  const [form, setForm] = useState<ChoferFormState>(() => createInitialState(initialData));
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

    if (!form.Nombre_Completo.trim()) {
      setError('El nombre completo del chofer es obligatorio.');
      return;
    }
    if (!form.Licencia.trim()) {
      setError('El número de licencia es obligatorio.');
      return;
    }
    if (!form.Fecha_Licencia) {
      setError('La fecha de vencimiento de licencia es obligatoria.');
      return;
    }

    const payload = {
      Nombre_Completo: form.Nombre_Completo.trim(),
      Fecha_Nacimiento: form.Fecha_Nacimiento,
      Domicilio: form.Domicilio.trim(),
      Fecha_Licencia: form.Fecha_Licencia,
      Tipo_Licencia: form.Tipo_Licencia,
      Tipo_Sangre: form.Tipo_Sangre,
      Telefono: form.Telefono.trim(),
      Area: form.Area,
      Licencia: form.Licencia.trim(),
    };

    setSubmitting(true);
    try {
      if (initialData) {
        await updateChofer({
          ...payload,
          ID_Chofer: initialData.ID_Chofer,
        });
      } else {
        await createChofer(payload);
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el chofer.');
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
          ? `Editar chofer ${initialData?.Nombre_Completo ?? ''}`
          : 'Nuevo chofer / operador'
      }
      subtitle="Registro de operadores, vigencia de licencias y datos de emergencia."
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
          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-nombre`} className={MODAL_LABEL_CLASS}>
              Nombre completo *
            </label>
            <input
              id={`${formId}-nombre`}
              type="text"
              required
              value={form.Nombre_Completo}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Nombre_Completo: e.target.value }))
              }
              placeholder="Ej. Carlos Mendoza Ríos"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-nacimiento`} className={MODAL_LABEL_CLASS}>
              Fecha de nacimiento
            </label>
            <input
              id={`${formId}-nacimiento`}
              type="date"
              value={form.Fecha_Nacimiento}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Fecha_Nacimiento: e.target.value }))
              }
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-telefono`} className={MODAL_LABEL_CLASS}>
              Teléfono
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

          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-domicilio`} className={MODAL_LABEL_CLASS}>
              Domicilio
            </label>
            <input
              id={`${formId}-domicilio`}
              type="text"
              value={form.Domicilio}
              onChange={(e) => setForm((prev) => ({ ...prev, Domicilio: e.target.value }))}
              placeholder="Calle, número, colonia y municipio"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <FileUploadField
              id={`${formId}-licencia`}
              label="Licencia (folio o archivo digital)"
              value={form.Licencia}
              onChange={(nextValue) => setForm((prev) => ({ ...prev, Licencia: nextValue }))}
              category="Licencias"
              placeholder="Ej. LIC-COL-98412 o sube el PDF/imagen de licencia"
              required
              disabled={submitting}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-fecha-licencia`} className={MODAL_LABEL_CLASS}>
              Vencimiento de licencia *
            </label>
            <input
              id={`${formId}-fecha-licencia`}
              type="date"
              required
              value={form.Fecha_Licencia}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Fecha_Licencia: e.target.value }))
              }
              className={`${MODAL_INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-tipo-licencia`} className={MODAL_LABEL_CLASS}>
              Tipo de licencia
            </label>
            <select
              id={`${formId}-tipo-licencia`}
              value={form.Tipo_Licencia}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  Tipo_Licencia: e.target.value as TipoLicencia,
                }))
              }
              className={MODAL_INPUT_CLASS}
            >
              {TIPOS_LICENCIA.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-tipo-sangre`} className={MODAL_LABEL_CLASS}>
              Tipo de sangre
            </label>
            <select
              id={`${formId}-tipo-sangre`}
              value={form.Tipo_Sangre}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Tipo_Sangre: e.target.value as TipoSangre }))
              }
              className={MODAL_INPUT_CLASS}
            >
              {TIPOS_SANGRE.map((sangre) => (
                <option key={sangre} value={sangre}>
                  {sangre}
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
        </div>
      </form>
    </Modal>
  );
}
