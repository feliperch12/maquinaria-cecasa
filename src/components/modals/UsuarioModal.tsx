import { useEffect, useId, useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { PIN_REGEX } from '../../kit';
import { AREAS_CATALOGO, ROLES_SISTEMA } from '../../constants/catalogs';
import { useAppContext } from '../../context/AppContext';
import type { AreaCatalogo, RolSistema, UsuarioSistema } from '../../types';
import {
  Modal,
  MODAL_GRID_2_CLASS,
  MODAL_INPUT_CLASS,
  MODAL_LABEL_CLASS,
} from '../ui/Modal';
import { ModalFormError, ModalFormFooter, ModalToggleField } from './modalShared';

export interface UsuarioModalProps {
  open: boolean;
  onClose: () => void;
  initialData?: UsuarioSistema | null;
}

interface UsuarioFormState {
  NOMBRE_COMPLETO: string;
  EMAIL: string;
  ROL: RolSistema;
  AREA: AreaCatalogo | string;
  PIN_ACCESO: string;
  ACTIVO: boolean;
  ES_JEFE_AREA: boolean;
}

function createInitialState(initialData?: UsuarioSistema | null): UsuarioFormState {
  if (initialData) {
    return {
      NOMBRE_COMPLETO: initialData.NOMBRE_COMPLETO,
      EMAIL: initialData.EMAIL,
      ROL: initialData.ROL,
      AREA: initialData.AREA,
      PIN_ACCESO: initialData.PIN_ACCESO,
      ACTIVO: initialData.ACTIVO,
      ES_JEFE_AREA: initialData.ES_JEFE_AREA,
    };
  }

  return {
    NOMBRE_COMPLETO: '',
    EMAIL: '',
    ROL: ROLES_SISTEMA[3], // Encargado de Flotilla
    AREA: 'Maquinaria',
    PIN_ACCESO: '',
    ACTIVO: true,
    ES_JEFE_AREA: false,
  };
}

export function UsuarioModal({
  open,
  onClose,
  initialData,
}: UsuarioModalProps): React.JSX.Element | null {
  const { createUsuario, updateUsuario } = useAppContext();
  const formId = useId();
  const isEditing = Boolean(initialData);

  const [form, setForm] = useState<UsuarioFormState>(() => createInitialState(initialData));
  const [showPin, setShowPin] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (open) {
      setForm(createInitialState(initialData));
      setShowPin(false);
      setError(null);
      setSubmitting(false);
    }
  }, [open, initialData]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);

    const nombre = form.NOMBRE_COMPLETO.trim();
    const email = form.EMAIL.trim();
    const pin = form.PIN_ACCESO.trim();

    if (!nombre) {
      setError('El nombre completo es obligatorio.');
      return;
    }
    if (!email || !email.includes('@')) {
      setError('Ingresa un correo electrónico válido.');
      return;
    }
    if (!PIN_REGEX.test(pin)) {
      setError('El PIN de acceso debe tener de 4 a 6 dígitos numéricos.');
      return;
    }

    const payload = {
      NOMBRE_COMPLETO: nombre,
      EMAIL: email,
      ROL: form.ROL,
      AREA: form.AREA,
      PIN_ACCESO: pin,
      ACTIVO: form.ACTIVO,
      ES_JEFE_AREA: form.ES_JEFE_AREA,
    };

    setSubmitting(true);
    try {
      if (initialData) {
        await updateUsuario({
          ...payload,
          ID_USUARIO: initialData.ID_USUARIO,
        });
      } else {
        await createUsuario(payload);
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el usuario.');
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
          ? `Editar usuario ${initialData?.NOMBRE_COMPLETO ?? ''}`
          : 'Nuevo usuario del sistema'
      }
      subtitle="Control de acceso, rol operativo y PIN de usuario."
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
              value={form.NOMBRE_COMPLETO}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, NOMBRE_COMPLETO: e.target.value }))
              }
              placeholder="Ej. Laura Patricia Gómez"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-email`} className={MODAL_LABEL_CLASS}>
              Correo electrónico *
            </label>
            <input
              id={`${formId}-email`}
              type="email"
              required
              value={form.EMAIL}
              onChange={(e) => setForm((prev) => ({ ...prev, EMAIL: e.target.value }))}
              placeholder="usuario@equipocecasa.com"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-pin`} className={MODAL_LABEL_CLASS}>
              PIN de acceso *
            </label>
            <div className="relative">
              <input
                id={`${formId}-pin`}
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                required
                value={form.PIN_ACCESO}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    PIN_ACCESO: e.target.value.replace(/\D/g, '').slice(0, 6),
                  }))
                }
                placeholder="4 a 6 dígitos"
                className={`${MODAL_INPUT_CLASS} pr-10 tabular-nums`}
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                aria-label={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
                className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[4px] text-[#58595B] transition-colors hover:bg-[#EDF4F8] hover:text-[#26292B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:text-[#94A3B8] dark:hover:bg-[#121826] dark:hover:text-[#F1F5F9] dark:focus-visible:ring-[#1E7A9E]"
              >
                {showPin ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor={`${formId}-rol`} className={MODAL_LABEL_CLASS}>
              Rol del sistema
            </label>
            <select
              id={`${formId}-rol`}
              value={form.ROL}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, ROL: e.target.value as RolSistema }))
              }
              className={MODAL_INPUT_CLASS}
            >
              {ROLES_SISTEMA.map((rol) => (
                <option key={rol} value={rol}>
                  {rol}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${formId}-area`} className={MODAL_LABEL_CLASS}>
              Área
            </label>
            <select
              id={`${formId}-area`}
              value={form.AREA}
              onChange={(e) => setForm((prev) => ({ ...prev, AREA: e.target.value }))}
              className={MODAL_INPUT_CLASS}
            >
              {AREAS_CATALOGO.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
              {!AREAS_CATALOGO.includes(form.AREA as AreaCatalogo) && form.AREA ? (
                <option value={form.AREA}>{form.AREA}</option>
              ) : null}
            </select>
          </div>

          <div className="sm:col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ModalToggleField
              id={`${formId}-activo`}
              label="Usuario activo"
              description="Permite iniciar sesión en el sistema."
              checked={form.ACTIVO}
              onChange={(checked) => setForm((prev) => ({ ...prev, ACTIVO: checked }))}
            />

            <ModalToggleField
              id={`${formId}-jefe`}
              label="Jefe de área"
              description="Identifica al responsable del área asignada."
              checked={form.ES_JEFE_AREA}
              onChange={(checked) =>
                setForm((prev) => ({ ...prev, ES_JEFE_AREA: checked }))
              }
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
