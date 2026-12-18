import { useEffect, useId, useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import {
  AREAS_CATALOGO,
  ROLES_SISTEMA,
  TIPOS_BIDON,
  TIPOS_LICENCIA,
  TIPOS_SANGRE,
} from '../../constants/catalogs';
import { useAppContext } from '../../context/AppContext';
import { PIN_REGEX } from '../../kit';
import type {
  AreaCatalogo,
  Bidon,
  Chofer,
  RolSistema,
  TipoBidon,
  TipoLicencia,
  TipoSangre,
  UsuarioSistema,
} from '../../types';
import { getTodayIsoDate, ModalToggleField } from '../modals/modalShared';
import { FileUploadField } from '../ui/FileUploadField';
import {
  PANEL_GRID_2_CLASS,
  PANEL_INPUT_CLASS,
  PANEL_LABEL_CLASS,
  PanelEditSection,
} from './panelShared';

/* ============================================================================
 * 1. ChoferInlineEditPanel
 * ========================================================================== */

interface ChoferInlineState {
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

function toChoferState(c: Chofer): ChoferInlineState {
  return {
    Nombre_Completo: c.Nombre_Completo,
    Fecha_Nacimiento: c.Fecha_Nacimiento,
    Domicilio: c.Domicilio,
    Fecha_Licencia: c.Fecha_Licencia || getTodayIsoDate(),
    Tipo_Licencia: c.Tipo_Licencia,
    Tipo_Sangre: c.Tipo_Sangre,
    Telefono: c.Telefono,
    Area: c.Area,
    Licencia: c.Licencia,
  };
}

export interface ChoferInlineEditPanelProps {
  chofer: Chofer;
  onDelete: () => void;
}

export function ChoferInlineEditPanel({
  chofer,
  onDelete,
}: ChoferInlineEditPanelProps): React.JSX.Element {
  const { updateChofer } = useAppContext();
  const formId = useId();
  const [form, setForm] = useState<ChoferInlineState>(() => toChoferState(chofer));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    setForm(toChoferState(chofer));
    setError(null);
    setSubmitting(false);
  }, [chofer]);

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

    setSubmitting(true);
    try {
      await updateChofer({
        ID_Chofer: chofer.ID_Chofer,
        Nombre_Completo: form.Nombre_Completo.trim(),
        Fecha_Nacimiento: form.Fecha_Nacimiento,
        Domicilio: form.Domicilio.trim(),
        Fecha_Licencia: form.Fecha_Licencia,
        Tipo_Licencia: form.Tipo_Licencia,
        Tipo_Sangre: form.Tipo_Sangre,
        Telefono: form.Telefono.trim(),
        Area: form.Area,
        Licencia: form.Licencia.trim(),
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el chofer.');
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
        <div className="sm:col-span-2">
          <label htmlFor={`${formId}-nombre`} className={PANEL_LABEL_CLASS}>
            Nombre completo *
          </label>
          <input
            id={`${formId}-nombre`}
            type="text"
            required
            value={form.Nombre_Completo}
            onChange={(e) => setForm((p) => ({ ...p, Nombre_Completo: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-nac`} className={PANEL_LABEL_CLASS}>
            Fecha de nacimiento
          </label>
          <input
            id={`${formId}-nac`}
            type="date"
            value={form.Fecha_Nacimiento}
            onChange={(e) => setForm((p) => ({ ...p, Fecha_Nacimiento: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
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
          <label htmlFor={`${formId}-dom`} className={PANEL_LABEL_CLASS}>
            Domicilio
          </label>
          <input
            id={`${formId}-dom`}
            type="text"
            value={form.Domicilio}
            onChange={(e) => setForm((p) => ({ ...p, Domicilio: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <FileUploadField
            id={`${formId}-lic`}
            label="Licencia (folio o archivo)"
            value={form.Licencia}
            onChange={(nextValue) => setForm((p) => ({ ...p, Licencia: nextValue }))}
            category="Licencias"
            placeholder="Folio o enlace de licencia"
            required
            disabled={submitting}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-flic`} className={PANEL_LABEL_CLASS}>
            Vencimiento *
          </label>
          <input
            id={`${formId}-flic`}
            type="date"
            required
            value={form.Fecha_Licencia}
            onChange={(e) => setForm((p) => ({ ...p, Fecha_Licencia: e.target.value }))}
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-tlic`} className={PANEL_LABEL_CLASS}>
            Tipo de licencia
          </label>
          <select
            id={`${formId}-tlic`}
            value={form.Tipo_Licencia}
            onChange={(e) =>
              setForm((p) => ({ ...p, Tipo_Licencia: e.target.value as TipoLicencia }))
            }
            className={PANEL_INPUT_CLASS}
          >
            {TIPOS_LICENCIA.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${formId}-sangre`} className={PANEL_LABEL_CLASS}>
            Tipo de sangre
          </label>
          <select
            id={`${formId}-sangre`}
            value={form.Tipo_Sangre}
            onChange={(e) =>
              setForm((p) => ({ ...p, Tipo_Sangre: e.target.value as TipoSangre }))
            }
            className={PANEL_INPUT_CLASS}
          >
            {TIPOS_SANGRE.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${formId}-area`} className={PANEL_LABEL_CLASS}>
            Área asignada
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
      </div>
    </PanelEditSection>
  );
}

/* ============================================================================
 * 2. BidonCatalogoInlineEditPanel
 * ========================================================================== */

interface BidonInlineState {
  Codigo: string;
  Nombre: string;
  Tipo_Bidon: TipoBidon;
  ID_Encargado: string;
}

function toBidonState(b: Bidon): BidonInlineState {
  return {
    Codigo: b.Codigo,
    Nombre: b.Nombre,
    Tipo_Bidon: b.Tipo_Bidon,
    ID_Encargado: b.ID_Encargado,
  };
}

export interface BidonCatalogoInlineEditPanelProps {
  bidon: Bidon;
  onDelete: () => void;
}

export function BidonCatalogoInlineEditPanel({
  bidon,
  onDelete,
}: BidonCatalogoInlineEditPanelProps): React.JSX.Element {
  const { data, updateBidon } = useAppContext();
  const formId = useId();
  const [form, setForm] = useState<BidonInlineState>(() => toBidonState(bidon));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    setForm(toBidonState(bidon));
    setError(null);
    setSubmitting(false);
  }, [bidon]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);

    if (!form.Codigo.trim()) {
      setError('El código del bidón es obligatorio.');
      return;
    }
    if (!form.Nombre.trim()) {
      setError('El nombre del bidón es obligatorio.');
      return;
    }

    setSubmitting(true);
    try {
      await updateBidon({
        ID_Bidon: bidon.ID_Bidon,
        Codigo: form.Codigo.trim(),
        Nombre: form.Nombre.trim(),
        Tipo_Bidon: form.Tipo_Bidon,
        ID_Encargado: form.ID_Encargado,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el bidón.');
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
            className={`${PANEL_INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-tipo`} className={PANEL_LABEL_CLASS}>
            Combustible
          </label>
          <select
            id={`${formId}-tipo`}
            value={form.Tipo_Bidon}
            onChange={(e) => setForm((p) => ({ ...p, Tipo_Bidon: e.target.value as TipoBidon }))}
            className={PANEL_INPUT_CLASS}
          >
            {TIPOS_BIDON.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`${formId}-nombre`} className={PANEL_LABEL_CLASS}>
            Nombre o ubicación *
          </label>
          <input
            id={`${formId}-nombre`}
            type="text"
            required
            value={form.Nombre}
            onChange={(e) => setForm((p) => ({ ...p, Nombre: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`${formId}-enc`} className={PANEL_LABEL_CLASS}>
            Encargado responsable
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
                {c.Nombre_Completo} ({c.Area})
              </option>
            ))}
          </select>
        </div>
      </div>
    </PanelEditSection>
  );
}

/* ============================================================================
 * 3. UsuarioInlineEditPanel
 * ========================================================================== */

interface UsuarioInlineState {
  NOMBRE_COMPLETO: string;
  EMAIL: string;
  ROL: RolSistema;
  AREA: AreaCatalogo | string;
  PIN_ACCESO: string;
  ACTIVO: boolean;
  ES_JEFE_AREA: boolean;
}

function toUsuarioState(u: UsuarioSistema): UsuarioInlineState {
  return {
    NOMBRE_COMPLETO: u.NOMBRE_COMPLETO,
    EMAIL: u.EMAIL,
    ROL: u.ROL,
    AREA: u.AREA,
    PIN_ACCESO: u.PIN_ACCESO,
    ACTIVO: u.ACTIVO,
    ES_JEFE_AREA: u.ES_JEFE_AREA,
  };
}

export interface UsuarioInlineEditPanelProps {
  usuario: UsuarioSistema;
  isCurrentAuthUser: boolean;
  onDelete: () => void;
}

export function UsuarioInlineEditPanel({
  usuario,
  isCurrentAuthUser,
  onDelete,
}: UsuarioInlineEditPanelProps): React.JSX.Element {
  const { updateUsuario } = useAppContext();
  const formId = useId();
  const [form, setForm] = useState<UsuarioInlineState>(() => toUsuarioState(usuario));
  const [showPin, setShowPin] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    setForm(toUsuarioState(usuario));
    setShowPin(false);
    setError(null);
    setSubmitting(false);
  }, [usuario]);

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

    setSubmitting(true);
    try {
      await updateUsuario({
        ID_USUARIO: usuario.ID_USUARIO,
        NOMBRE_COMPLETO: nombre,
        EMAIL: email,
        ROL: form.ROL,
        AREA: form.AREA,
        PIN_ACCESO: pin,
        ACTIVO: form.ACTIVO,
        ES_JEFE_AREA: form.ES_JEFE_AREA,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el usuario.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PanelEditSection
      error={error}
      submitting={submitting}
      onDelete={onDelete}
      deleteDisabled={isCurrentAuthUser}
      deleteTitle={
        isCurrentAuthUser
          ? 'No puedes eliminar al usuario autenticado actualmente'
          : `Eliminar a ${usuario.NOMBRE_COMPLETO}`
      }
      onSubmit={(e) => void handleSubmit(e)}
    >
      <div className={PANEL_GRID_2_CLASS}>
        <div className="sm:col-span-2">
          <label htmlFor={`${formId}-nombre`} className={PANEL_LABEL_CLASS}>
            Nombre completo *
          </label>
          <input
            id={`${formId}-nombre`}
            type="text"
            required
            value={form.NOMBRE_COMPLETO}
            onChange={(e) => setForm((p) => ({ ...p, NOMBRE_COMPLETO: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={`${formId}-email`} className={PANEL_LABEL_CLASS}>
            Correo electrónico *
          </label>
          <input
            id={`${formId}-email`}
            type="email"
            required
            value={form.EMAIL}
            onChange={(e) => setForm((p) => ({ ...p, EMAIL: e.target.value }))}
            className={PANEL_INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-rol`} className={PANEL_LABEL_CLASS}>
            Rol del sistema
          </label>
          <select
            id={`${formId}-rol`}
            value={form.ROL}
            onChange={(e) => setForm((p) => ({ ...p, ROL: e.target.value as RolSistema }))}
            className={PANEL_INPUT_CLASS}
          >
            {ROLES_SISTEMA.map((rol) => (
              <option key={rol} value={rol}>
                {rol}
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
            value={form.AREA}
            onChange={(e) => setForm((p) => ({ ...p, AREA: e.target.value }))}
            className={PANEL_INPUT_CLASS}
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

        <div className="sm:col-span-2">
          <label htmlFor={`${formId}-pin`} className={PANEL_LABEL_CLASS}>
            PIN de acceso (4 a 6 dígitos) *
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
                setForm((p) => ({
                  ...p,
                  PIN_ACCESO: e.target.value.replace(/\D/g, '').slice(0, 6),
                }))
              }
              placeholder="4 a 6 dígitos"
              className={`${PANEL_INPUT_CLASS} pr-9 tabular-nums`}
            />
            <button
              type="button"
              onClick={() => setShowPin((prev) => !prev)}
              aria-label={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
              className="absolute right-1.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-[4px] text-[#58595B] transition-colors hover:bg-[#EDF4F8] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:bg-[#192234] dark:hover:text-[#F1F5F9]"
            >
              {showPin ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div className="sm:col-span-2 grid grid-cols-1 gap-2">
          <ModalToggleField
            id={`${formId}-activo`}
            label="Usuario activo"
            description="Permite iniciar sesión en el sistema."
            checked={form.ACTIVO}
            onChange={(checked) => setForm((p) => ({ ...p, ACTIVO: checked }))}
          />
          <ModalToggleField
            id={`${formId}-jefe`}
            label="Jefe de área"
            description="Identifica al responsable del área asignada."
            checked={form.ES_JEFE_AREA}
            onChange={(checked) => setForm((p) => ({ ...p, ES_JEFE_AREA: checked }))}
          />
        </div>
      </div>
    </PanelEditSection>
  );
}
