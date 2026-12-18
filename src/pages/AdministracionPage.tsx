import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Download,
  Droplets,
  Fuel,
  IdCard,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  Truck,
  Users,
} from 'lucide-react';
import {
  BidonCatalogoModal,
  ChoferModal,
  UsuarioModal,
} from '../components/modals';
import {
  BidonCatalogoInlineEditPanel,
  ChoferInlineEditPanel,
  UsuarioInlineEditPanel,
} from '../components/panels/AdministracionEditPanels';
import { AttachmentBadge } from '../components/ui/AttachmentBadge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import {
  formatRoleLabel,
  MultiSelectFilter,
  type MultiSelectOption,
} from '../kit';
import {
  SPLIT_VIEW_ACTIVE_ROW_CLASS,
  SplitViewDrawer,
} from '../components/ui/SplitViewDrawer';
import { AREAS_CATALOGO, TIPOS_BIDON } from '../constants/catalogs';
import { REFERENCE_CUTOFF_DATE, useAppContext } from '../context/AppContext';
import type {
  AreaCatalogo,
  Bidon,
  Chofer,
  RegistroCombustible,
  TipoBidon,
  Unidad,
  UsuarioSistema,
} from '../types';
import {
  calcFuelMetrics,
  parseIsoDate,
  sortChronologicallyDesc,
} from '../utils/calculations';
import {
  formatCurrencyExactMXN,
  formatDisplayText,
  formatLiters,
  formatNumber,
  formatShortDate,
} from '../utils/formatters';

type AdminTab = 'choferes' | 'bidones' | 'usuarios';
type LicenseStatus = 'Vencida' | 'Próxima <60d' | 'Vigente';

interface AdminLocationState {
  tab?: AdminTab;
  focusId?: string;
  choferId?: string;
  entidadId?: string;
  selectedId?: string;
}

type DeleteTarget =
  | { kind: 'chofer'; item: Chofer }
  | { kind: 'bidon'; item: Bidon }
  | { kind: 'usuario'; item: UsuarioSistema };

const LICENSE_STATUS_OPTIONS: readonly MultiSelectOption<LicenseStatus>[] = [
  { value: 'Vencida', label: 'Vencida' },
  { value: 'Próxima <60d', label: 'Próxima <60d' },
  { value: 'Vigente', label: 'Vigente' },
];

const TIPO_BIDON_OPTIONS: readonly MultiSelectOption<TipoBidon>[] = TIPOS_BIDON.map((tipo) => ({
  value: tipo,
  label: tipo,
}));

const AREA_OPTIONS: readonly MultiSelectOption<AreaCatalogo>[] = AREAS_CATALOGO.map((area) => ({
  value: area,
  label: area,
}));

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(
  filename: string,
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean>>,
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

interface LicenseEvaluation {
  status: LicenseStatus;
  daysRemaining: number | null;
}

function evaluateLicenseStatus(fechaLicencia: string, referenceDate: Date): LicenseEvaluation {
  const parsed = parseIsoDate(fechaLicencia);
  if (!parsed) {
    return { status: 'Vencida', daysRemaining: null };
  }
  const refMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const diffMs = parsed.getTime() - refMidnight.getTime();
  const daysRemaining = Math.round(diffMs / 86_400_000);
  if (daysRemaining < 0) {
    return { status: 'Vencida', daysRemaining };
  }
  if (daysRemaining <= 60) {
    return { status: 'Próxima <60d', daysRemaining };
  }
  return { status: 'Vigente', daysRemaining };
}

function licenseStatusPillClass(status: LicenseStatus): string {
  switch (status) {
    case 'Vencida':
      return 'bg-[#C62828]/15 text-[#C62828] dark:bg-[#2D1216] dark:text-[#FCA5A5]';
    case 'Próxima <60d':
      return 'bg-[#D97706]/15 text-[#D97706] dark:bg-[#2B1E0A] dark:text-[#FCD34D]';
    case 'Vigente':
      return 'bg-[#499443]/15 text-[#499443] dark:bg-[#132A17] dark:text-[#86EFAC]';
  }
}

function formatLicenseDaysLabel(evalResult: LicenseEvaluation): string {
  if (evalResult.daysRemaining === null) {
    return evalResult.status;
  }
  if (evalResult.daysRemaining < 0) {
    return `Vencida (${Math.abs(evalResult.daysRemaining)} d)`;
  }
  if (evalResult.daysRemaining === 0) {
    return 'Vence hoy';
  }
  if (evalResult.daysRemaining <= 60) {
    return `Vence en ${evalResult.daysRemaining} d`;
  }
  return 'Vigente';
}

function parseLocationState(raw: unknown): AdminLocationState | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const tab =
    record.tab === 'choferes' || record.tab === 'bidones' || record.tab === 'usuarios'
      ? record.tab
      : undefined;
  const focusId = typeof record.focusId === 'string' ? record.focusId : undefined;
  const choferId = typeof record.choferId === 'string' ? record.choferId : undefined;
  const entidadId = typeof record.entidadId === 'string' ? record.entidadId : undefined;
  const selectedId = typeof record.selectedId === 'string' ? record.selectedId : undefined;
  if (!tab && !focusId && !choferId && !entidadId && !selectedId) {
    return null;
  }
  return { tab, focusId, choferId, entidadId, selectedId };
}

export function AdministracionPage(): React.JSX.Element {
  const {
    data,
    globalSearch,
    authenticatedUser,
    canManageUsers,
    readOnly,
    deleteChofer,
    deleteBidon,
    deleteUsuario,
    pushToast,
  } = useAppContext();

  const location = useLocation();

  const canViewUsuariosTab = canManageUsers;

  const [activeTab, setActiveTab] = useState<AdminTab>('choferes');

  // Filtros Choferes
  const [selectedAreas, setSelectedAreas] = useState<AreaCatalogo[]>([]);
  const [selectedLicenseStatuses, setSelectedLicenseStatuses] = useState<LicenseStatus[]>([]);
  const [selectedChoferId, setSelectedChoferId] = useState<string | null>(null);

  // Filtros Bidones y selecciones Split-View
  const [selectedBidonObras, setSelectedBidonObras] = useState<string[]>([]);
  const [selectedTiposBidon, setSelectedTiposBidon] = useState<TipoBidon[]>([]);
  const [selectedBidonId, setSelectedBidonId] = useState<string | null>(null);
  const [selectedUsuarioId, setSelectedUsuarioId] = useState<string | null>(null);

  // Modales CRUD (solo para altas nuevas)
  const [choferModalOpen, setChoferModalOpen] = useState<boolean>(false);
  const [bidonModalOpen, setBidonModalOpen] = useState<boolean>(false);
  const [usuarioModalOpen, setUsuarioModalOpen] = useState<boolean>(false);

  // Confirmación de borrado
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Si cambia effectiveUser y pierde acceso a Usuarios y RBAC, regresar a Choferes
  useEffect(() => {
    if (!canViewUsuariosTab && activeTab === 'usuarios') {
      setActiveTab('choferes');
    }
  }, [canViewUsuariosTab, activeTab]);

  // Navegación desde InicioPage (atender alerta de licencia)
  useEffect(() => {
    const state = parseLocationState(location.state);
    if (!state) {
      return;
    }
    const targetChoferId =
      state.focusId ?? state.choferId ?? state.entidadId ?? state.selectedId;
    if (targetChoferId && data.choferes.some((c) => c.ID_Chofer === targetChoferId)) {
      setActiveTab('choferes');
      setSelectedChoferId(targetChoferId);
      return;
    }
    if (state.tab === 'usuarios' && !canViewUsuariosTab) {
      setActiveTab('choferes');
      return;
    }
    if (state.tab) {
      setActiveTab(state.tab);
    }
  }, [location.state, data.choferes, canViewUsuariosTab]);

  const normalizedQuery = useMemo(() => normalizeSearch(globalSearch), [globalSearch]);

  // Mapas auxiliares
  const choferById = useMemo(() => {
    const map = new Map<string, Chofer>();
    for (const ch of data.choferes) {
      map.set(ch.ID_Chofer, ch);
    }
    return map;
  }, [data.choferes]);

  const usuarioById = useMemo(() => {
    const map = new Map<string, UsuarioSistema>();
    for (const usr of data.usuarios) {
      map.set(usr.ID_USUARIO, usr);
    }
    return map;
  }, [data.usuarios]);

  const unitById = useMemo(() => {
    const map = new Map<string, Unidad>();
    for (const u of data.unidades) {
      map.set(u.ID_Unidad, u);
    }
    return map;
  }, [data.unidades]);

  const unitsByChoferId = useMemo(() => {
    const map = new Map<string, Unidad[]>();
    for (const unidad of data.unidades) {
      if (!unidad.ID_Chofer) {
        continue;
      }
      const list = map.get(unidad.ID_Chofer) ?? [];
      list.push(unidad);
      map.set(unidad.ID_Chofer, list);
    }
    return map;
  }, [data.unidades]);

  const fuelByChoferId = useMemo(() => {
    const map = new Map<string, RegistroCombustible[]>();
    for (const reg of data.registrosCombustible) {
      if (!reg.ID_Chofer) {
        continue;
      }
      const list = map.get(reg.ID_Chofer) ?? [];
      list.push(reg);
      map.set(reg.ID_Chofer, list);
    }
    for (const [id, list] of map.entries()) {
      map.set(id, sortChronologicallyDesc(list));
    }
    return map;
  }, [data.registrosCombustible]);

  const bidonStatsById = useMemo(() => {
    const map = new Map<string, { recargas: number; litros: number }>();
    for (const reg of data.registrosBidones) {
      const prev = map.get(reg.ID_Bidon) ?? { recargas: 0, litros: 0 };
      prev.recargas += 1;
      prev.litros += reg.Litros;
      map.set(reg.ID_Bidon, prev);
    }
    return map;
  }, [data.registrosBidones]);

  // Datos procesados: Choferes
  const choferRows = useMemo(() => {
    return data.choferes
      .map((chofer) => ({
        chofer,
        license: evaluateLicenseStatus(chofer.Fecha_Licencia, REFERENCE_CUTOFF_DATE),
        assignedUnits: unitsByChoferId.get(chofer.ID_Chofer) ?? [],
      }))
      .filter(({ chofer, license }) => {
        if (selectedAreas.length > 0 && !selectedAreas.includes(chofer.Area)) {
          return false;
        }
        if (
          selectedLicenseStatuses.length > 0 &&
          !selectedLicenseStatuses.includes(license.status)
        ) {
          return false;
        }
        if (normalizedQuery) {
          const haystack = normalizeSearch(
            `${chofer.ID_Chofer} ${chofer.Nombre_Completo} ${chofer.Area} ${chofer.Licencia} ${chofer.Tipo_Licencia} ${chofer.Telefono}`,
          );
          if (!haystack.includes(normalizedQuery)) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) =>
        a.chofer.Nombre_Completo.localeCompare(b.chofer.Nombre_Completo, 'es-MX', {
          sensitivity: 'base',
        }),
      );
  }, [
    data.choferes,
    unitsByChoferId,
    selectedAreas,
    selectedLicenseStatuses,
    normalizedQuery,
  ]);

  const selectedChoferDetail = useMemo(() => {
    if (!selectedChoferId) {
      return null;
    }
    const chofer = choferById.get(selectedChoferId);
    if (!chofer) {
      return null;
    }
    return {
      chofer,
      license: evaluateLicenseStatus(chofer.Fecha_Licencia, REFERENCE_CUTOFF_DATE),
      units: unitsByChoferId.get(chofer.ID_Chofer) ?? [],
      recentFuel: (fuelByChoferId.get(chofer.ID_Chofer) ?? []).slice(0, 8),
    };
  }, [selectedChoferId, choferById, unitsByChoferId, fuelByChoferId]);

  // Datos procesados: Bidones
  const bidonObraOptions = useMemo<MultiSelectOption<string>[]>(() => {
    const unique = new Set<string>();
    for (const bidon of data.bidones) {
      const ch = choferById.get(bidon.ID_Encargado);
      const usr = usuarioById.get(bidon.ID_Encargado);
      const obraArea = ch?.Area ?? usr?.AREA ?? bidon.Nombre;
      if (obraArea) {
        unique.add(obraArea);
      }
    }
    return Array.from(unique)
      .sort((a, b) => a.localeCompare(b, 'es-MX', { sensitivity: 'base' }))
      .map((val) => ({ value: val, label: val }));
  }, [data.bidones, choferById, usuarioById]);

  const bidonRows = useMemo(() => {
    return data.bidones
      .map((bidon) => {
        const ch = choferById.get(bidon.ID_Encargado);
        const usr = usuarioById.get(bidon.ID_Encargado);
        const encargadoNombre =
          ch?.Nombre_Completo ?? usr?.NOMBRE_COMPLETO ?? bidon.ID_Encargado;
        const obraArea = ch?.Area ?? usr?.AREA ?? bidon.Nombre;
        const stats = bidonStatsById.get(bidon.ID_Bidon) ?? { recargas: 0, litros: 0 };
        return {
          bidon,
          encargadoNombre,
          obraArea,
          recargas: stats.recargas,
          litrosAcumulados: stats.litros,
        };
      })
      .filter(({ bidon, encargadoNombre, obraArea }) => {
        if (selectedBidonObras.length > 0 && !selectedBidonObras.includes(obraArea)) {
          return false;
        }
        if (selectedTiposBidon.length > 0 && !selectedTiposBidon.includes(bidon.Tipo_Bidon)) {
          return false;
        }
        if (normalizedQuery) {
          const haystack = normalizeSearch(
            `${bidon.ID_Bidon} ${bidon.Codigo} ${bidon.Nombre} ${bidon.Tipo_Bidon} ${encargadoNombre} ${obraArea}`,
          );
          if (!haystack.includes(normalizedQuery)) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) =>
        a.bidon.Codigo.localeCompare(b.bidon.Codigo, 'es-MX', { numeric: true }),
      );
  }, [
    data.bidones,
    choferById,
    usuarioById,
    bidonStatsById,
    selectedBidonObras,
    selectedTiposBidon,
    normalizedQuery,
  ]);

  // Datos procesados: Usuarios
  const usuarioRows = useMemo(() => {
    return data.usuarios
      .filter((usr) => {
        if (!normalizedQuery) {
          return true;
        }
        const haystack = normalizeSearch(
          `${usr.ID_USUARIO} ${usr.NOMBRE_COMPLETO} ${usr.EMAIL} ${usr.ROL} ${usr.AREA}`,
        );
        return haystack.includes(normalizedQuery);
      })
      .slice()
      .sort((a, b) =>
        a.NOMBRE_COMPLETO.localeCompare(b.NOMBRE_COMPLETO, 'es-MX', {
          sensitivity: 'base',
        }),
      );
  }, [data.usuarios, normalizedQuery]);

  const selectedBidonDetail = useMemo(() => {
    if (!selectedBidonId) {
      return null;
    }
    return bidonRows.find((row) => row.bidon.ID_Bidon === selectedBidonId) ?? null;
  }, [selectedBidonId, bidonRows]);

  const selectedUsuarioDetail = useMemo(() => {
    if (!selectedUsuarioId) {
      return null;
    }
    return usuarioRows.find((usr) => usr.ID_USUARIO === selectedUsuarioId) ?? null;
  }, [selectedUsuarioId, usuarioRows]);

  // Exportadores CSV
  const handleExportChoferesCsv = (): void => {
    downloadCsvFile(
      'cecasa_choferes_licencias.csv',
      [
        'ID_Chofer',
        'Nombre_Completo',
        'Área',
        'Tipo_Licencia',
        'Licencia',
        'Fecha_Licencia',
        'Estatus_Licencia',
        'Teléfono',
        'Tipo_Sangre',
        'Unidades_Asignadas',
      ],
      choferRows.map(({ chofer, license, assignedUnits }) => [
        chofer.ID_Chofer,
        chofer.Nombre_Completo,
        chofer.Area,
        chofer.Tipo_Licencia,
        chofer.Licencia,
        chofer.Fecha_Licencia,
        license.status,
        chofer.Telefono,
        chofer.Tipo_Sangre,
        assignedUnits.length,
      ]),
    );
    pushToast('success', 'CSV exportado', `${choferRows.length} choferes exportados.`);
  };

  const handleExportBidonesCsv = (): void => {
    downloadCsvFile(
      'cecasa_catalogo_bidones.csv',
      [
        'ID_Bidon',
        'Codigo',
        'Nombre_Obra',
        'Tipo_Bidon',
        'Encargado',
        'Obra_Area',
        'Recargas_Registradas',
        'Litros_Acumulados',
      ],
      bidonRows.map(({ bidon, encargadoNombre, obraArea, recargas, litrosAcumulados }) => [
        bidon.ID_Bidon,
        bidon.Codigo,
        bidon.Nombre,
        bidon.Tipo_Bidon,
        encargadoNombre,
        obraArea,
        recargas,
        litrosAcumulados.toFixed(1),
      ]),
    );
    pushToast('success', 'CSV exportado', `${bidonRows.length} bidones exportados.`);
  };

  // Borrado protegido con ConfirmDialog
  const handleConfirmDelete = async (): Promise<void> => {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    try {
      if (deleteTarget.kind === 'chofer') {
        await deleteChofer(deleteTarget.item.ID_Chofer);
        if (selectedChoferId === deleteTarget.item.ID_Chofer) {
          setSelectedChoferId(null);
        }
      } else if (deleteTarget.kind === 'bidon') {
        await deleteBidon(deleteTarget.item.ID_Bidon);
        if (selectedBidonId === deleteTarget.item.ID_Bidon) {
          setSelectedBidonId(null);
        }
      } else {
        if (authenticatedUser?.ID_USUARIO === deleteTarget.item.ID_USUARIO) {
          pushToast(
            'warning',
            'Acción no permitida',
            'No es posible eliminar al usuario autenticado actualmente.',
          );
          setDeleteTarget(null);
          return;
        }
        await deleteUsuario(deleteTarget.item.ID_USUARIO);
        if (selectedUsuarioId === deleteTarget.item.ID_USUARIO) {
          setSelectedUsuarioId(null);
        }
      }
      setDeleteTarget(null);
    } catch {
      // AppContext ya notifica el error del repositorio vía Toast.
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmDialogCopy = useMemo(() => {
    if (!deleteTarget) {
      return { title: '', description: '' };
    }
    if (deleteTarget.kind === 'chofer') {
      return {
        title: 'Eliminar chofer',
        description: `¿Confirmas eliminar a ${deleteTarget.item.Nombre_Completo} (${deleteTarget.item.ID_Chofer})? Si tiene unidades, bidones o cargas asociadas, el sistema bloqueará el borrado.`,
      };
    }
    if (deleteTarget.kind === 'bidon') {
      return {
        title: 'Eliminar bidón',
        description: `¿Confirmas eliminar el bidón ${deleteTarget.item.Codigo} — ${deleteTarget.item.Nombre}? Si tiene recargas registradas, el sistema bloqueará el borrado.`,
      };
    }
    return {
      title: 'Eliminar usuario',
      description: `¿Confirmas eliminar al usuario ${deleteTarget.item.NOMBRE_COMPLETO} (${deleteTarget.item.EMAIL}) del directorio?`,
    };
  }, [deleteTarget]);

  const expiredLicensesCount = useMemo(
    () =>
      data.choferes.filter(
        (c) => evaluateLicenseStatus(c.Fecha_Licencia, REFERENCE_CUTOFF_DATE).status === 'Vencida',
      ).length,
    [data.choferes],
  );

  return (
    <div className="flex min-w-0 flex-col gap-5 overflow-x-hidden font-sans">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#176180] dark:text-[#38BDF8]">
            CATÁLOGOS Y CONTROL
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-[#003557] sm:text-2xl dark:text-[#F1F5F9]">
            Administración y Catálogos
          </h1>
          <p className="mt-1 text-xs tabular-nums text-[#58595B] sm:text-sm dark:text-[#94A3B8]">
            {data.choferes.length} choferes ({expiredLicensesCount} licencias vencidas) ·{' '}
            {data.bidones.length} bidones en catálogo
            {canViewUsuariosTab ? ` · ${data.usuarios.length} usuarios registrados` : ''}
          </p>
        </div>
      </div>

      {/* Sub-tabs segmentados */}
      <div
        role="tablist"
        aria-label="Secciones de administración"
        className="inline-flex w-full flex-wrap items-center gap-1 rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] p-1 sm:w-fit dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'choferes'}
          onClick={() => setActiveTab('choferes')}
          className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
            activeTab === 'choferes'
              ? 'bg-[#003557] text-[#F1F5F9] dark:bg-[#1E7A9E] dark:text-white'
              : 'text-[#58595B] hover:bg-[#EDF4F8] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:bg-[#192234] dark:hover:text-[#F1F5F9]'
          }`}
        >
          <IdCard className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Choferes y Licencias</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
              activeTab === 'choferes'
                ? 'bg-white/20 text-white'
                : 'bg-[#EDF4F8] text-[#003557] dark:bg-[#192234] dark:text-[#BAE6FD]'
            }`}
          >
            {choferRows.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bidones'}
          onClick={() => setActiveTab('bidones')}
          className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
            activeTab === 'bidones'
              ? 'bg-[#003557] text-[#F1F5F9] dark:bg-[#1E7A9E] dark:text-white'
              : 'text-[#58595B] hover:bg-[#EDF4F8] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:bg-[#192234] dark:hover:text-[#F1F5F9]'
          }`}
        >
          <Fuel className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Catálogo de Bidones</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
              activeTab === 'bidones'
                ? 'bg-white/20 text-white'
                : 'bg-[#EDF4F8] text-[#003557] dark:bg-[#192234] dark:text-[#BAE6FD]'
            }`}
          >
            {bidonRows.length}
          </span>
        </button>

        {canViewUsuariosTab ? (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'usuarios'}
            onClick={() => setActiveTab('usuarios')}
            className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
              activeTab === 'usuarios'
                ? 'bg-[#003557] text-[#F1F5F9] dark:bg-[#1E7A9E] dark:text-white'
                : 'text-[#58595B] hover:bg-[#EDF4F8] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:bg-[#192234] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Usuarios y Permisos</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                activeTab === 'usuarios'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#EDF4F8] text-[#003557] dark:bg-[#192234] dark:text-[#BAE6FD]'
              }`}
            >
              {usuarioRows.length}
            </span>
          </button>
        ) : null}
      </div>

      {/* TAB 1: CHOFERES Y LICENCIAS */}
      {activeTab === 'choferes' ? (
        <section aria-label="Choferes y Licencias" className="flex flex-col gap-4">
          {/* Barra de filtros y acciones */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-3 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
            <div className="flex flex-wrap items-center gap-2">
              <MultiSelectFilter
                label="Área"
                options={AREA_OPTIONS}
                selected={selectedAreas}
                onChange={setSelectedAreas}
                searchPlaceholder="Buscar área…"
              />
              <MultiSelectFilter
                label="Estatus de Licencia"
                options={LICENSE_STATUS_OPTIONS}
                selected={selectedLicenseStatuses}
                onChange={setSelectedLicenseStatuses}
                searchPlaceholder="Filtrar estatus…"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportChoferesCsv}
                disabled={choferRows.length === 0}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#26292B] transition-colors hover:bg-[#EDF4F8] disabled:opacity-50 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Exportar CSV</span>
              </button>

              {!readOnly ? (
                <button
                  type="button"
                  onClick={() => setChoferModalOpen(true)}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-[4px] bg-[#003557] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#176180] dark:bg-[#1E7A9E] dark:hover:bg-[#176180]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Nuevo chofer</span>
                </button>
              ) : null}
            </div>
          </div>

          {/* Layout Split-View */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
              {choferRows.length === 0 ? (
                <EmptyState
                  title="Sin choferes para mostrar"
                  description="Ajusta los filtros de área, estatus de licencia o búsqueda global para ver resultados."
                  className="border-0"
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] lg:min-w-0 border-collapse text-left text-xs">
                    <thead className="bg-[#003557] text-white dark:bg-[#0F273B]">
                      <tr>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Chofer</th>
                        <th className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B] ${selectedChoferDetail ? 'hidden' : ''}`}>Área</th>
                        <th className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B] ${selectedChoferDetail ? 'hidden' : ''}`}>Licencia</th>
                        <th className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B] ${selectedChoferDetail ? 'hidden' : ''}`}>Vencimiento</th>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Estatus</th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Unidades</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(0,53,87,0.08)] dark:divide-[rgba(255,255,255,0.06)]">
                      {choferRows.map(({ chofer, license, assignedUnits }) => {
                        const isSelected = selectedChoferId === chofer.ID_Chofer;
                        return (
                          <tr
                            key={chofer.ID_Chofer}
                            onClick={() =>
                              setSelectedChoferId((prev) =>
                                prev === chofer.ID_Chofer ? null : chofer.ID_Chofer,
                              )
                            }
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? SPLIT_VIEW_ACTIVE_ROW_CLASS
                                : 'hover:bg-[#EDF4F8]/60 dark:hover:bg-[#192234]/70'
                            }`}
                          >
                            <td className="px-4 py-3">
                              <div className="truncate font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                                {chofer.Nombre_Completo}
                              </div>
                              <div className="text-[11px] tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                                {chofer.ID_Chofer} · {formatDisplayText(chofer.Telefono, 'Sin teléfono')}
                              </div>
                            </td>
                            <td className={`px-4 py-3 text-[#26292B] dark:text-[#F1F5F9] ${selectedChoferDetail ? 'hidden' : ''}`}>
                              {formatDisplayText(chofer.Area)}
                            </td>
                            <td className={`px-4 py-3 ${selectedChoferDetail ? 'hidden' : ''}`}>
                              <div className="font-medium tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                                <AttachmentBadge value={chofer.Licencia} urlLabel="Ver licencia" />
                              </div>
                              <div className="text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                                {chofer.Tipo_Licencia}
                              </div>
                            </td>
                            <td className={`px-4 py-3 tabular-nums text-[#58595B] dark:text-[#94A3B8] ${selectedChoferDetail ? 'hidden' : ''}`}>
                              {formatShortDate(chofer.Fecha_Licencia)}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${licenseStatusPillClass(
                                  license.status,
                                )}`}
                              >
                                {formatLicenseDaysLabel(license)}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                              {formatNumber(assignedUnits.length)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* SplitViewDrawer derecho */}
            <SplitViewDrawer
              open={Boolean(selectedChoferDetail)}
              title={selectedChoferDetail?.chofer.Nombre_Completo ?? ''}
              subtitle={
                selectedChoferDetail
                  ? `${selectedChoferDetail.chofer.ID_Chofer} · ${selectedChoferDetail.chofer.Area}`
                  : undefined
              }
              badges={
                selectedChoferDetail ? (
                  <>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${licenseStatusPillClass(
                        selectedChoferDetail.license.status,
                      )}`}
                    >
                      {formatLicenseDaysLabel(selectedChoferDetail.license)}
                    </span>
                    <span className="rounded-full bg-[#EDF4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#003557] dark:bg-[#192234] dark:text-[#BAE6FD]">
                      {selectedChoferDetail.chofer.Tipo_Licencia}
                    </span>
                    <span className="rounded-full bg-[#EDF4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#58595B] dark:bg-[#192234] dark:text-[#94A3B8]">
                      Sangre {selectedChoferDetail.chofer.Tipo_Sangre}
                    </span>
                  </>
                ) : null
              }
              onClose={() => setSelectedChoferId(null)}
            >
              {selectedChoferDetail ? (
                <>
                  {/* Datos personales */}
                  <div className="rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8]/50 p-3 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]/60">
                    <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#58595B] dark:text-[#94A3B8]">
                      Datos personales y licencia
                    </h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
                      <div>
                        <dt className="text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                          Fecha de nacimiento
                        </dt>
                        <dd className="font-medium tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatShortDate(selectedChoferDetail.chofer.Fecha_Nacimiento)}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                          Teléfono
                        </dt>
                        <dd className="inline-flex min-w-0 items-center gap-1 break-words font-medium tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          <Phone className="h-3 w-3 shrink-0 text-[#58595B]" aria-hidden="true" />
                          <span>{formatDisplayText(selectedChoferDetail.chofer.Telefono)}</span>
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                          Número / archivo licencia
                        </dt>
                        <dd className="min-w-0 break-words font-medium tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          <AttachmentBadge
                            value={selectedChoferDetail.chofer.Licencia}
                            urlLabel="Ver licencia"
                          />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                          Vencimiento
                        </dt>
                        <dd className="font-medium tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatShortDate(selectedChoferDetail.chofer.Fecha_Licencia)}
                        </dd>
                      </div>
                      <div className="col-span-2 min-w-0">
                        <dt className="text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                          Domicilio
                        </dt>
                        <dd className="inline-flex min-w-0 items-start gap-1 break-words font-medium text-[#26292B] dark:text-[#F1F5F9]">
                          <MapPin
                            className="mt-0.5 h-3 w-3 shrink-0 text-[#58595B]"
                            aria-hidden="true"
                          />
                          <span className="break-words">
                            {formatDisplayText(selectedChoferDetail.chofer.Domicilio)}
                          </span>
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Unidades asignadas */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                        <Truck className="h-3.5 w-3.5 text-[#003557] dark:text-[#38BDF8]" aria-hidden="true" />
                        <span>Unidades asignadas</span>
                      </h3>
                      <span className="rounded-full bg-[#EDF4F8] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#003557] dark:bg-[#192234] dark:text-[#BAE6FD]">
                        {selectedChoferDetail.units.length}
                      </span>
                    </div>
                    {selectedChoferDetail.units.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-[rgba(0,53,87,0.16)] px-3 py-2.5 text-xs text-[#58595B] dark:border-[rgba(255,255,255,0.1)] dark:text-[#94A3B8]">
                        Sin unidades asignadas actualmente.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[rgba(0,53,87,0.08)] rounded-lg border border-[rgba(0,53,87,0.12)] dark:divide-[rgba(255,255,255,0.06)] dark:border-[rgba(255,255,255,0.08)]">
                        {selectedChoferDetail.units.map((unit) => (
                          <li
                            key={unit.ID_Unidad}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                                {unit.Codigo} · {unit.Descripcion}
                              </p>
                              <p className="truncate text-[11px] tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                                {unit.Modelo} · Placas {unit.Placas || 'S/P'}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                unit.Activo
                                  ? 'bg-[#499443]/15 text-[#499443] dark:bg-[#132A17] dark:text-[#86EFAC]'
                                  : 'bg-[#58595B]/15 text-[#58595B] dark:bg-[#192234] dark:text-[#94A3B8]'
                              }`}
                            >
                              {unit.Activo ? 'Activa' : 'Inactiva'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Cargas recientes */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                        <Droplets className="h-3.5 w-3.5 text-[#003557] dark:text-[#38BDF8]" aria-hidden="true" />
                        <span>Cargas recientes de combustible</span>
                      </h3>
                      <span className="rounded-full bg-[#EDF4F8] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#003557] dark:bg-[#192234] dark:text-[#BAE6FD]">
                        {selectedChoferDetail.recentFuel.length}
                      </span>
                    </div>
                    {selectedChoferDetail.recentFuel.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-[rgba(0,53,87,0.16)] px-3 py-2.5 text-xs text-[#58595B] dark:border-[rgba(255,255,255,0.1)] dark:text-[#94A3B8]">
                        Sin cargas de combustible registradas para este chofer.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[rgba(0,53,87,0.08)] rounded-lg border border-[rgba(0,53,87,0.12)] dark:divide-[rgba(255,255,255,0.06)] dark:border-[rgba(255,255,255,0.08)]">
                        {selectedChoferDetail.recentFuel.map((reg) => {
                          const unit = unitById.get(reg.ID_Unidad);
                          const metrics = calcFuelMetrics(reg);
                          return (
                            <li
                              key={reg.ID_Registro}
                              className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                                  {formatShortDate(reg.Fecha)} · {unit?.Codigo ?? reg.ID_Unidad}
                                </p>
                                <p className="truncate text-[11px] tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                                  Nota {reg.Folio_Nota || '—'} · {formatLiters(reg.Litros)}
                                </p>
                              </div>
                              <span className="shrink-0 font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                                {formatCurrencyExactMXN(metrics.importe)}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {/* Edición directa en panel (RBAC) */}
                  {!readOnly ? (
                    <ChoferInlineEditPanel
                      chofer={selectedChoferDetail.chofer}
                      onDelete={() =>
                        setDeleteTarget({
                          kind: 'chofer',
                          item: selectedChoferDetail.chofer,
                        })
                      }
                    />
                  ) : null}
                </>
              ) : null}
            </SplitViewDrawer>
          </div>
        </section>
      ) : null}

      {/* TAB 2: CATÁLOGO DE BIDONES */}
      {activeTab === 'bidones' ? (
        <section aria-label="Catálogo de Bidones" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-3 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
            <div className="flex flex-wrap items-center gap-2">
              <MultiSelectFilter
                label="Obra / Área"
                options={bidonObraOptions}
                selected={selectedBidonObras}
                onChange={setSelectedBidonObras}
                searchPlaceholder="Buscar obra o área…"
              />
              <MultiSelectFilter
                label="Tipo de Combustible"
                options={TIPO_BIDON_OPTIONS}
                selected={selectedTiposBidon}
                onChange={setSelectedTiposBidon}
                searchPlaceholder="Filtrar combustible…"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportBidonesCsv}
                disabled={bidonRows.length === 0}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#26292B] transition-colors hover:bg-[#EDF4F8] disabled:opacity-50 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Exportar CSV</span>
              </button>

              {!readOnly ? (
                <button
                  type="button"
                  onClick={() => setBidonModalOpen(true)}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-[4px] bg-[#003557] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#176180] dark:bg-[#1E7A9E] dark:hover:bg-[#176180]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Nuevo bidón</span>
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
              {bidonRows.length === 0 ? (
                <EmptyState
                  title="Sin bidones para mostrar"
                  description="Ajusta los filtros de obra, tipo de combustible o búsqueda global."
                  className="border-0"
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] lg:min-w-0 border-collapse text-left text-xs">
                    <thead className="bg-[#003557] text-white dark:bg-[#0F273B]">
                      <tr>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">Código</th>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Nombre / Obra</th>
                        <th className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${selectedBidonDetail ? 'hidden' : ''}`}>Tipo de Combustible</th>
                        <th className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B] ${selectedBidonDetail ? 'hidden' : ''}`}>Encargado</th>
                        <th className={`bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${selectedBidonDetail ? 'hidden' : ''}`}>Recargas</th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">Litros acumulados</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(0,53,87,0.08)] dark:divide-[rgba(255,255,255,0.06)]">
                      {bidonRows.map(
                        ({ bidon, encargadoNombre, obraArea, recargas, litrosAcumulados }) => {
                          const isSelected = selectedBidonId === bidon.ID_Bidon;
                          return (
                            <tr
                              key={bidon.ID_Bidon}
                              onClick={() =>
                                setSelectedBidonId((prev) =>
                                  prev === bidon.ID_Bidon ? null : bidon.ID_Bidon,
                                )
                              }
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? SPLIT_VIEW_ACTIVE_ROW_CLASS
                                  : 'hover:bg-[#EDF4F8]/60 dark:hover:bg-[#192234]/70'
                              }`}
                            >
                              <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                                {bidon.Codigo}
                              </td>
                              <td className="max-w-[200px] px-4 py-3">
                                <div className="truncate font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                                  {bidon.Nombre}
                                </div>
                                <div className="truncate text-[11px] tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                                  {bidon.ID_Bidon}
                                </div>
                              </td>
                              <td className={`whitespace-nowrap px-4 py-3 ${selectedBidonDetail ? 'hidden' : ''}`}>
                                <span
                                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    bidon.Tipo_Bidon === 'Diésel'
                                      ? 'bg-[#003557]/12 text-[#003557] dark:bg-[#0F273B] dark:text-[#BAE6FD]'
                                      : 'bg-[#D97706]/15 text-[#D97706] dark:bg-[#2B1E0A] dark:text-[#FCD34D]'
                                  }`}
                                >
                                  {bidon.Tipo_Bidon}
                                </span>
                              </td>
                              <td className={`px-4 py-3 ${selectedBidonDetail ? 'hidden' : ''}`}>
                                <div className="truncate font-medium text-[#26292B] dark:text-[#F1F5F9]">
                                  {encargadoNombre}
                                </div>
                                <div className="truncate text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                                  {obraArea}
                                </div>
                              </td>
                              <td className={`whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9] ${selectedBidonDetail ? 'hidden' : ''}`}>
                                {formatNumber(recargas)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                                {formatLiters(litrosAcumulados)}
                              </td>
                            </tr>
                          );
                        },
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <SplitViewDrawer
              open={Boolean(selectedBidonDetail)}
              title={
                selectedBidonDetail
                  ? `${selectedBidonDetail.bidon.Codigo} · ${selectedBidonDetail.bidon.Nombre}`
                  : ''
              }
              subtitle={
                selectedBidonDetail
                  ? `${selectedBidonDetail.bidon.ID_Bidon} · ${selectedBidonDetail.obraArea}`
                  : undefined
              }
              badges={
                selectedBidonDetail ? (
                  <>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        selectedBidonDetail.bidon.Tipo_Bidon === 'Diésel'
                          ? 'bg-[#003557]/12 text-[#003557] dark:bg-[#0F273B] dark:text-[#BAE6FD]'
                          : 'bg-[#D97706]/15 text-[#D97706] dark:bg-[#2B1E0A] dark:text-[#FCD34D]'
                      }`}
                    >
                      {selectedBidonDetail.bidon.Tipo_Bidon}
                    </span>
                    <span className="rounded-full bg-[#EDF4F8] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[#003557] dark:bg-[#192234] dark:text-[#BAE6FD]">
                      {formatNumber(selectedBidonDetail.recargas)} recargas
                    </span>
                  </>
                ) : null
              }
              onClose={() => setSelectedBidonId(null)}
            >
              {selectedBidonDetail ? (
                <>
                  <dl className="grid grid-cols-2 gap-2 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8]/50 p-3 text-xs dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]/60">
                    <div>
                      <dt className="text-[11px] text-[#58595B] dark:text-[#94A3B8]">Encargado</dt>
                      <dd className="truncate font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                        {selectedBidonDetail.encargadoNombre}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-[#58595B] dark:text-[#94A3B8]">Litros acumulados</dt>
                      <dd className="font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                        {formatLiters(selectedBidonDetail.litrosAcumulados)}
                      </dd>
                    </div>
                  </dl>

                  {!readOnly ? (
                    <BidonCatalogoInlineEditPanel
                      bidon={selectedBidonDetail.bidon}
                      onDelete={() =>
                        setDeleteTarget({
                          kind: 'bidon',
                          item: selectedBidonDetail.bidon,
                        })
                      }
                    />
                  ) : null}
                </>
              ) : null}
            </SplitViewDrawer>
          </div>
        </section>
      ) : null}

      {/* TAB 3: USUARIOS Y PERMISOS */}
      {activeTab === 'usuarios' && canViewUsuariosTab ? (
        <section aria-label="Usuarios y Permisos" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-3 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
            <div className="inline-flex items-center gap-2 text-xs text-[#58595B] dark:text-[#94A3B8]">
              <ShieldCheck className="h-4 w-4 text-[#003557] dark:text-[#38BDF8]" aria-hidden="true" />
              <span>
                Directorio de usuarios y permisos · Control de acceso por rol y área
              </span>
            </div>

            {!readOnly ? (
              <button
                type="button"
                onClick={() => setUsuarioModalOpen(true)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[4px] bg-[#003557] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#176180] dark:bg-[#1E7A9E] dark:hover:bg-[#176180]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nuevo usuario</span>
              </button>
            ) : null}
          </div>

          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
              {usuarioRows.length === 0 ? (
                <EmptyState
                  title="Sin usuarios para mostrar"
                  description="No hay usuarios que coincidan con la búsqueda global."
                  className="border-0"
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] lg:min-w-0 table-fixed border-collapse text-left text-xs">
                    <thead className="bg-[#003557] text-white dark:bg-[#0F273B]">
                      <tr>
                        <th className={`${selectedUsuarioDetail ? 'w-[44%]' : 'w-[22%]'} bg-[#003557] px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]`}>Usuario</th>
                        <th className={`w-[23%] bg-[#003557] px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${selectedUsuarioDetail ? 'hidden' : ''}`}>Correo</th>
                        <th className={`${selectedUsuarioDetail ? 'w-[36%]' : 'w-[19%]'} bg-[#003557] px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]`}>Rol</th>
                        <th className={`w-[13%] bg-[#003557] px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${selectedUsuarioDetail ? 'hidden' : ''}`}>Área</th>
                        <th className={`w-[7%] bg-[#003557] px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${selectedUsuarioDetail ? 'hidden' : ''}`}>Jefe</th>
                        <th className={`${selectedUsuarioDetail ? 'w-[20%]' : 'w-[9%]'} bg-[#003557] px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]`}>Estatus</th>
                        <th className={`w-[7%] bg-[#003557] px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${selectedUsuarioDetail ? 'hidden' : ''}`}>PIN</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(0,53,87,0.08)] dark:divide-[rgba(255,255,255,0.06)]">
                      {usuarioRows.map((usr) => {
                        const isCurrentAuthUser = authenticatedUser?.ID_USUARIO === usr.ID_USUARIO;
                        const isSelected = selectedUsuarioId === usr.ID_USUARIO;
                        return (
                          <tr
                            key={usr.ID_USUARIO}
                            onClick={() =>
                              setSelectedUsuarioId((prev) =>
                                prev === usr.ID_USUARIO ? null : usr.ID_USUARIO,
                              )
                            }
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? SPLIT_VIEW_ACTIVE_ROW_CLASS
                                : 'hover:bg-[#EDF4F8]/60 dark:hover:bg-[#192234]/70'
                            }`}
                          >
                            <td className="px-3 py-2.5">
                              <div className="flex min-w-0 items-center gap-1.5 font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                                <span className="truncate">{usr.NOMBRE_COMPLETO}</span>
                                {isCurrentAuthUser ? (
                                  <span className="shrink-0 whitespace-nowrap rounded-full bg-[#EDF4F8] px-1.5 py-0.5 text-[10px] font-semibold text-[#003557] dark:bg-[#192234] dark:text-[#BAE6FD]">
                                    Actual
                                  </span>
                                ) : null}
                              </div>
                              <div className="truncate text-[11px] tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                                {usr.ID_USUARIO}
                              </div>
                            </td>
                            <td className={`truncate px-3 py-2.5 text-[#58595B] dark:text-[#94A3B8] ${selectedUsuarioDetail ? 'hidden' : ''}`}>
                              {usr.EMAIL}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span className="inline-flex max-w-full items-center truncate whitespace-nowrap rounded-full bg-[#003557]/10 px-2 py-0.5 text-[11px] font-semibold text-[#003557] dark:bg-[#0F273B] dark:text-[#BAE6FD]">
                                {formatRoleLabel(usr.ROL)}
                              </span>
                            </td>
                            <td className={`truncate px-3 py-2.5 text-[#26292B] dark:text-[#F1F5F9] ${selectedUsuarioDetail ? 'hidden' : ''}`}>
                              {usr.AREA}
                            </td>
                            <td className={`px-3 py-2.5 whitespace-nowrap ${selectedUsuarioDetail ? 'hidden' : ''}`}>
                              <span
                                className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  usr.ES_JEFE_AREA
                                    ? 'bg-[#176180]/15 text-[#176180] dark:bg-[#0F273B] dark:text-[#7DD3FC]'
                                    : 'bg-[#58595B]/12 text-[#58595B] dark:bg-[#192234] dark:text-[#94A3B8]'
                                }`}
                              >
                                {usr.ES_JEFE_AREA ? 'Sí' : 'No'}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  usr.ACTIVO
                                    ? 'bg-[#499443]/15 text-[#499443] dark:bg-[#132A17] dark:text-[#86EFAC]'
                                    : 'bg-[#C62828]/15 text-[#C62828] dark:bg-[#2D1216] dark:text-[#FCA5A5]'
                                }`}
                              >
                                {usr.ACTIVO ? 'Activo' : 'Inactivo'}
                              </span>
                            </td>
                            <td
                              className={`px-3 py-2.5 whitespace-nowrap font-semibold tracking-widest text-[#58595B] dark:text-[#94A3B8] ${selectedUsuarioDetail ? 'hidden' : ''}`}
                              aria-label="PIN oculto"
                            >
                              ••••
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <SplitViewDrawer
              open={Boolean(selectedUsuarioDetail)}
              title={selectedUsuarioDetail?.NOMBRE_COMPLETO ?? ''}
              subtitle={
                selectedUsuarioDetail
                  ? `${selectedUsuarioDetail.ID_USUARIO} · ${selectedUsuarioDetail.EMAIL}`
                  : undefined
              }
              badges={
                selectedUsuarioDetail ? (
                  <>
                    <span className="rounded-full bg-[#003557]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#003557] dark:bg-[#0F273B] dark:text-[#BAE6FD]">
                      {formatRoleLabel(selectedUsuarioDetail.ROL)}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        selectedUsuarioDetail.ACTIVO
                          ? 'bg-[#499443]/15 text-[#499443] dark:bg-[#132A17] dark:text-[#86EFAC]'
                          : 'bg-[#C62828]/15 text-[#C62828] dark:bg-[#2D1216] dark:text-[#FCA5A5]'
                      }`}
                    >
                      {selectedUsuarioDetail.ACTIVO ? 'Activo' : 'Inactivo'}
                    </span>
                  </>
                ) : null
              }
              onClose={() => setSelectedUsuarioId(null)}
            >
              {selectedUsuarioDetail ? (
                !readOnly ? (
                  <UsuarioInlineEditPanel
                    usuario={selectedUsuarioDetail}
                    isCurrentAuthUser={
                      authenticatedUser?.ID_USUARIO === selectedUsuarioDetail.ID_USUARIO
                    }
                    onDelete={() =>
                      setDeleteTarget({
                        kind: 'usuario',
                        item: selectedUsuarioDetail,
                      })
                    }
                  />
                ) : (
                  <dl className="divide-y divide-[rgba(0,53,87,0.08)] rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] text-xs dark:divide-[rgba(255,255,255,0.06)] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
                    <div className="flex justify-between gap-3 px-3 py-2.5">
                      <dt className="text-[#58595B] dark:text-[#94A3B8]">Área</dt>
                      <dd className="font-semibold">{selectedUsuarioDetail.AREA}</dd>
                    </div>
                    <div className="flex justify-between gap-3 px-3 py-2.5">
                      <dt className="text-[#58595B] dark:text-[#94A3B8]">Jefe de área</dt>
                      <dd className="font-semibold">
                        {selectedUsuarioDetail.ES_JEFE_AREA ? 'Sí' : 'No'}
                      </dd>
                    </div>
                  </dl>
                )
              ) : null}
            </SplitViewDrawer>
          </div>
        </section>
      ) : null}

      {/* Modales CRUD (solo altas nuevas) */}
      <ChoferModal
        open={choferModalOpen}
        onClose={() => setChoferModalOpen(false)}
      />

      <BidonCatalogoModal
        open={bidonModalOpen}
        onClose={() => setBidonModalOpen(false)}
      />

      <UsuarioModal
        open={usuarioModalOpen}
        onClose={() => setUsuarioModalOpen(false)}
      />

      {/* Diálogo de borrado protegido */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
          }
        }}
        onConfirm={handleConfirmDelete}
        title={confirmDialogCopy.title}
        description={confirmDialogCopy.description}
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        variant="danger"
        loading={isDeleting}
      />
    </div>
  );
}
