import { useId, useMemo } from 'react';

export interface ImpersonatableUser {
  ID_USUARIO: string;
  NOMBRE_COMPLETO: string;
  ROL: string;
  ACTIVO: boolean;
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Administrador',
  Administrador: 'Administrador',
  DIRECTOR: 'Dirección General',
  'Dirección General': 'Dirección General',
  'Dirección de Proyectos': 'Dirección de Proyectos',
  'Control de Flotilla': 'Control de Flotilla',
  Consulta: 'Consulta',
  GERENTE: 'Gerente',
  JEFE_AREA: 'Jefe de Área',
  OPERATIVO: 'Operativo',
  LECTURA: 'Solo Lectura',
};

export function formatRoleLabel(rol: string): string {
  const trimmed = rol.trim();
  if (!trimmed) {
    return 'Usuario';
  }

  const mapped = ROLE_LABELS[trimmed];
  if (mapped) {
    return mapped;
  }

  return trimmed.replace(/_/g, ' ');
}

/**
 * Evalúa exclusivamente el rol del usuario autenticado real (nunca el usuario suplantado).
 */
export function isRealAdministrator(
  user: Pick<ImpersonatableUser, 'ROL'> | null | undefined,
): boolean {
  if (!user) {
    return false;
  }

  return (
    user.ROL === 'Dirección General' ||
    user.ROL === 'Dirección de Proyectos' ||
    user.ROL === 'Administrador' ||
    user.ROL === 'ADMIN'
  );
}

export function getImpersonationCandidates<T extends ImpersonatableUser>(
  users: readonly T[],
  authenticatedUserId: string,
): T[] {
  return users
    .filter((user) => user.ACTIVO && user.ID_USUARIO !== authenticatedUserId)
    .slice()
    .sort((a, b) =>
      a.NOMBRE_COMPLETO.localeCompare(b.NOMBRE_COMPLETO, 'es-MX', {
        sensitivity: 'base',
      }),
    );
}

export interface UserImpersonationSelectProps {
  authenticatedUser: ImpersonatableUser | null;
  users: readonly ImpersonatableUser[];
  impersonatedUserId: string | null;
  onSelectUser: (userId: string | null) => void;
  id?: string;
  label?: string;
  className?: string;
}

export function UserImpersonationSelect({
  authenticatedUser,
  users,
  impersonatedUserId,
  onSelectUser,
  id,
  label = 'Vista previa',
  className = '',
}: UserImpersonationSelectProps): React.JSX.Element | null {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  const candidates = useMemo(() => {
    if (!authenticatedUser || !isRealAdministrator(authenticatedUser)) {
      return [];
    }
    return getImpersonationCandidates(users, authenticatedUser.ID_USUARIO);
  }, [authenticatedUser, users]);

  if (!authenticatedUser || !isRealAdministrator(authenticatedUser)) {
    return null;
  }

  return (
    <div className={className}>
      <label
        htmlFor={selectId}
        className="mb-1 block text-[10px] whitespace-nowrap font-semibold uppercase tracking-[0.05em] text-[#58595B] dark:text-[#94A3B8]"
      >
        {label}
      </label>
      <select
        id={selectId}
        aria-label={label}
        value={impersonatedUserId ?? ''}
        onChange={(event) => {
          const nextValue = event.target.value.trim();
          onSelectUser(nextValue ? nextValue : null);
        }}
        className="h-9 w-full rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-2.5 text-xs text-[#26292B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:focus-visible:ring-[#1E7A9E]"
      >
        <option value="" className="bg-[#FFFFFF] text-[#26292B] dark:bg-[#192234] dark:text-[#F1F5F9]">
          Mi sesión ({authenticatedUser.NOMBRE_COMPLETO})
        </option>
        {candidates.map((candidate) => (
          <option
            key={candidate.ID_USUARIO}
            value={candidate.ID_USUARIO}
            className="bg-[#FFFFFF] text-[#26292B] dark:bg-[#192234] dark:text-[#F1F5F9]"
          >
            {candidate.NOMBRE_COMPLETO} · {formatRoleLabel(candidate.ROL)}
          </option>
        ))}
      </select>
    </div>
  );
}
