import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Edit3,
  Fuel,
  Plus,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  CombustibleModal,
  GastoModal,
  SeguroModal,
  UnidadModal,
} from '../components/modals';
import { AttachmentBadge } from '../components/ui/AttachmentBadge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import {
  MultiSelectFilter,
  type MultiSelectOption,
} from '../kit';
import {
  SPLIT_VIEW_ACTIVE_ROW_CLASS,
  SplitViewDrawer,
} from '../components/ui/SplitViewDrawer';
import {
  RAZON_SOCIAL_LABELS,
  RAZONES_SOCIALES,
} from '../constants/catalogs';
import {
  REFERENCE_CUTOFF_DATE,
  useAppContext,
} from '../context/AppContext';
import type { RazonSocial, Seguro, TipoVigencia, Unidad } from '../types';
import {
  calcFuelMetrics,
  getPolizaStatusInfo,
  isDateInRange,
  sortChronologicallyDesc,
  type PolizaStatus,
} from '../utils/calculations';
import {
  formatCurrencyMXN,
  formatDisplayText,
  formatKm,
  formatLiters,
  formatNumber,
  formatShortDate,
} from '../utils/formatters';

type UnidadStatusFilter = 'Activa' | 'Inactiva';
type DrawerTab = 'resumen' | 'combustible' | 'gastos' | 'seguro';

interface FlotillaLocationState {
  focusId?: string;
  tab?: DrawerTab;
}

const VIGENCIA_ANNUAL_FACTOR: Record<TipoVigencia, number> = {
  Anual: 1,
  Semestral: 2,
  Trimestral: 4,
  Bimestral: 6,
  Mensual: 12,
};

const RAZON_SOCIAL_OPTIONS: readonly MultiSelectOption<RazonSocial>[] =
  RAZONES_SOCIALES.map((code) => ({
    value: code,
    label: code,
    sublabel: RAZON_SOCIAL_LABELS[code],
  }));

const POLIZA_STATUS_OPTIONS: readonly MultiSelectOption<PolizaStatus>[] = [
  { value: 'Vigente', label: 'Vigente' },
  { value: 'Próxima <60d', label: 'Próxima <60d' },
  { value: 'Vencida', label: 'Vencida' },
  { value: 'Sin póliza', label: 'Sin póliza' },
];

const UNIDAD_STATUS_OPTIONS: readonly MultiSelectOption<UnidadStatusFilter>[] = [
  { value: 'Activa', label: 'Activa' },
  { value: 'Inactiva', label: 'Inactiva' },
];

function getPolizaBadgeClass(status: PolizaStatus): string {
  switch (status) {
    case 'Vigente':
      return 'bg-[#499443]/15 text-[#499443] dark:bg-[#132A19] dark:text-[#86EFAC]';
    case 'Próxima <60d':
      return 'bg-[#D97706]/15 text-[#D97706] dark:bg-[#2B1E0A] dark:text-[#FCD34D]';
    case 'Vencida':
      return 'bg-[#C62828]/15 text-[#C62828] dark:bg-[#2D1216] dark:text-[#FCA5A5]';
    case 'Sin póliza':
      return 'bg-[#58595B]/15 text-[#58595B] dark:bg-[#1E293B] dark:text-[#94A3B8]';
  }
}

function getUnitValuationBase(unidad: Unidad): number {
  if (Number.isFinite(unidad.Valor_Mercado) && unidad.Valor_Mercado > 10) {
    return unidad.Valor_Mercado;
  }
  if (Number.isFinite(unidad.Valor_Adquisicion) && unidad.Valor_Adquisicion > 10) {
    return unidad.Valor_Adquisicion;
  }
  return 0;
}

function escapeCsvField(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function FlotillaPage(): React.JSX.Element {
  const {
    filteredUnidades,
    periodRange,
    data,
    readOnly,
    deleteUnidad,
    deleteSeguro,
    pushToast,
  } = useAppContext();

  const location = useLocation();

  const [selectedRazones, setSelectedRazones] = useState<RazonSocial[]>([]);
  const [selectedPolizaStatuses, setSelectedPolizaStatuses] = useState<
    PolizaStatus[]
  >([]);
  const [selectedUnidadStatuses, setSelectedUnidadStatuses] = useState<
    UnidadStatusFilter[]
  >([]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DrawerTab>('resumen');
  const [techAccordionOpen, setTechAccordionOpen] = useState<boolean>(false);

  // Modal states
  const [unidadModalOpen, setUnidadModalOpen] = useState<boolean>(false);
  const [editingUnidad, setEditingUnidad] = useState<Unidad | null>(null);

  const [seguroModalOpen, setSeguroModalOpen] = useState<boolean>(false);
  const [editingSeguro, setEditingSeguro] = useState<Seguro | null>(null);
  const [seguroDefaultUnitId, setSeguroDefaultUnitId] = useState<
    string | undefined
  >(undefined);

  const [combustibleModalOpen, setCombustibleModalOpen] =
    useState<boolean>(false);
  const [combustibleDefaultUnitId, setCombustibleDefaultUnitId] = useState<
    string | undefined
  >(undefined);

  const [gastoModalOpen, setGastoModalOpen] = useState<boolean>(false);
  const [gastoDefaultUnitId, setGastoDefaultUnitId] = useState<
    string | undefined
  >(undefined);

  // Confirm delete states
  const [confirmDeleteUnit, setConfirmDeleteUnit] = useState<Unidad | null>(
    null,
  );
  const [confirmDeleteSeguro, setConfirmDeleteSeguro] = useState<Seguro | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Support optional navigation state from InicioPage (focusId of policy or unit)
  useEffect(() => {
    const state = location.state as FlotillaLocationState | null;
    const focusId = state?.focusId;
    if (!focusId) {
      return;
    }

    const matchedUnit = data.unidades.find((u) => u.ID_Unidad === focusId);
    if (matchedUnit) {
      setSelectedId(matchedUnit.ID_Unidad);
      if (state.tab) {
        setActiveTab(state.tab);
      }
      return;
    }

    const matchedSeguro = data.seguros.find((s) => s.ID_Seguro === focusId);
    if (matchedSeguro) {
      setSelectedId(matchedSeguro.ID_Unidad);
      setActiveTab('seguro');
    }
  }, [location.state, data.unidades, data.seguros]);

  const choferById = useMemo(() => {
    const map = new Map<string, (typeof data.choferes)[number]>();
    for (const c of data.choferes) {
      map.set(c.ID_Chofer, c);
    }
    return map;
  }, [data.choferes]);

  const seguroByUnitId = useMemo(() => {
    const map = new Map<string, Seguro>();
    for (const s of data.seguros) {
      if (!map.has(s.ID_Unidad)) {
        map.set(s.ID_Unidad, s);
      }
    }
    return map;
  }, [data.seguros]);

  const gastoPeriodoByUnitId = useMemo(() => {
    const map = new Map<string, number>();
    for (const reg of data.registrosCombustible) {
      if (!isDateInRange(reg.Fecha, periodRange)) {
        continue;
      }
      const { importe } = calcFuelMetrics(reg);
      map.set(reg.ID_Unidad, (map.get(reg.ID_Unidad) ?? 0) + importe);
    }
    for (const gasto of data.registrosGastos) {
      if (!isDateInRange(gasto.Fecha, periodRange)) {
        continue;
      }
      const importe = Number.isFinite(gasto.Importe) ? gasto.Importe : 0;
      map.set(gasto.ID_Unidad, (map.get(gasto.ID_Unidad) ?? 0) + importe);
    }
    return map;
  }, [data.registrosCombustible, data.registrosGastos, periodRange]);

  const visibleUnidades = useMemo(() => {
    return filteredUnidades.filter((unidad) => {
      if (
        selectedRazones.length > 0 &&
        !selectedRazones.includes(unidad.Razon_Social)
      ) {
        return false;
      }

      if (selectedUnidadStatuses.length > 0) {
        const unitStatus: UnidadStatusFilter = unidad.Activo
          ? 'Activa'
          : 'Inactiva';
        if (!selectedUnidadStatuses.includes(unitStatus)) {
          return false;
        }
      }

      if (selectedPolizaStatuses.length > 0) {
        const seguro = seguroByUnitId.get(unidad.ID_Unidad);
        const { status } = getPolizaStatusInfo(seguro, REFERENCE_CUTOFF_DATE);
        if (!selectedPolizaStatuses.includes(status)) {
          return false;
        }
      }

      return true;
    });
  }, [
    filteredUnidades,
    selectedRazones,
    selectedUnidadStatuses,
    selectedPolizaStatuses,
    seguroByUnitId,
    REFERENCE_CUTOFF_DATE,
  ]);

  const selectedUnit = useMemo(
    () =>
      selectedId
        ? visibleUnidades.find((u) => u.ID_Unidad === selectedId) ?? null
        : null,
    [visibleUnidades, selectedId],
  );
  const isSplitOpen = Boolean(selectedUnit);

  const selectedSeguro = selectedUnit
    ? seguroByUnitId.get(selectedUnit.ID_Unidad)
    : undefined;

  const selectedPolizaInfo = useMemo(
    () => getPolizaStatusInfo(selectedSeguro, REFERENCE_CUTOFF_DATE),
    [selectedSeguro, REFERENCE_CUTOFF_DATE],
  );

  const selectedChofer = selectedUnit
    ? choferById.get(selectedUnit.ID_Chofer)
    : undefined;

  const selectedUnitCombustible = useMemo(() => {
    if (!selectedUnit) {
      return [];
    }
    return sortChronologicallyDesc(
      data.registrosCombustible.filter(
        (r) => r.ID_Unidad === selectedUnit.ID_Unidad,
      ),
    );
  }, [data.registrosCombustible, selectedUnit]);

  const selectedUnitGastos = useMemo(() => {
    if (!selectedUnit) {
      return [];
    }
    return sortChronologicallyDesc(
      data.registrosGastos.filter(
        (g) => g.ID_Unidad === selectedUnit.ID_Unidad,
      ),
    );
  }, [data.registrosGastos, selectedUnit]);

  const selectedValuacion = selectedUnit
    ? getUnitValuationBase(selectedUnit)
    : 0;
  const selectedGastoPeriodo = selectedUnit
    ? (gastoPeriodoByUnitId.get(selectedUnit.ID_Unidad) ?? 0)
    : 0;
  const selectedSeguroAnual = selectedSeguro
    ? (Number.isFinite(selectedSeguro.Costo) ? selectedSeguro.Costo : 0) *
      (VIGENCIA_ANNUAL_FACTOR[selectedSeguro.Tipo_Vigencia] ?? 1)
    : 0;

  const hasLocalFilters =
    selectedRazones.length > 0 ||
    selectedPolizaStatuses.length > 0 ||
    selectedUnidadStatuses.length > 0;

  const handleClearFilters = (): void => {
    setSelectedRazones([]);
    setSelectedPolizaStatuses([]);
    setSelectedUnidadStatuses([]);
  };

  const handleExportCsv = (): void => {
    if (visibleUnidades.length === 0) {
      pushToast(
        'info',
        'Sin datos para exportar',
        'Ajusta los filtros para incluir al menos una unidad.',
      );
      return;
    }

    const headers = [
      'Código',
      'Modelo',
      'Placas',
      'No. Serie',
      'Tipo Unidad',
      'Razón Social',
      'Área',
      'Chofer',
      'Combustible',
      'Odómetro (km)',
      'Presupuesto Semanal (MXN)',
      'Estatus Unidad',
      'Póliza',
      'Aseguradora',
      'Estatus Póliza',
      'Vigencia Póliza',
      'Gasto Período (MXN)',
      'Valor Mercado (MXN)',
      'Valor Adquisición (MXN)',
    ];

    const rows = visibleUnidades.map((u) => {
      const chofer = choferById.get(u.ID_Chofer);
      const seguro = seguroByUnitId.get(u.ID_Unidad);
      const polizaInfo = getPolizaStatusInfo(seguro, REFERENCE_CUTOFF_DATE);
      const gastoPeriodo = gastoPeriodoByUnitId.get(u.ID_Unidad) ?? 0;

      return [
        u.Codigo,
        u.Modelo,
        u.Placas,
        u.No_Serie,
        u.Tipo_Unidad,
        u.Razon_Social,
        u.Area,
        chofer?.Nombre_Completo ?? 'Sin asignar',
        u.Tipo_Combustible,
        u.Km_Actual,
        u.Presupuesto,
        u.Activo ? 'Activa' : 'Inactiva',
        seguro?.Poliza ?? 'Sin póliza',
        seguro?.Aseguradora ?? '',
        polizaInfo.status,
        seguro?.Vigencia ?? '',
        gastoPeriodo.toFixed(2),
        u.Valor_Mercado,
        u.Valor_Adquisicion,
      ]
        .map(escapeCsvField)
        .join(',');
    });

    const csvContent = `\uFEFF${[headers.map(escapeCsvField).join(','), ...rows].join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `flotilla-cecasa-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    pushToast(
      'success',
      'CSV exportado',
      `Se exportaron ${visibleUnidades.length} unidades.`,
    );
  };

  const handleOpenCreateUnidad = (): void => {
    setEditingUnidad(null);
    setUnidadModalOpen(true);
  };

  const handleOpenEditUnidad = (unidad: Unidad): void => {
    setEditingUnidad(unidad);
    setUnidadModalOpen(true);
  };

  const handleOpenSeguroModal = (
    unitId: string,
    seguro?: Seguro,
  ): void => {
    setEditingSeguro(seguro ?? null);
    setSeguroDefaultUnitId(unitId);
    setSeguroModalOpen(true);
  };

  const handleOpenCombustibleModal = (unitId: string): void => {
    setCombustibleDefaultUnitId(unitId);
    setCombustibleModalOpen(true);
  };

  const handleOpenGastoModal = (unitId: string): void => {
    setGastoDefaultUnitId(unitId);
    setGastoModalOpen(true);
  };

  const handleConfirmDeleteUnidad = async (): Promise<void> => {
    if (!confirmDeleteUnit) {
      return;
    }
    setIsDeleting(true);
    try {
      await deleteUnidad(confirmDeleteUnit.ID_Unidad);
      setConfirmDeleteUnit(null);
    } catch {
      // AppContext already surfaces the repository error via Toast.
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmDeleteSeguro = async (): Promise<void> => {
    if (!confirmDeleteSeguro) {
      return;
    }
    setIsDeleting(true);
    try {
      await deleteSeguro(confirmDeleteSeguro.ID_Seguro);
      setConfirmDeleteSeguro(null);
    } catch {
      // AppContext already surfaces the repository error via Toast.
    } finally {
      setIsDeleting(false);
    }
  };

  const coberturasList = useMemo(() => {
    if (!selectedSeguro?.Tipo_Cobertura) {
      return [];
    }
    return selectedSeguro.Tipo_Cobertura.split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }, [selectedSeguro]);

  return (
    <div className="flex min-w-0 flex-col gap-5 overflow-x-hidden font-sans">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#26292B] dark:text-[#F1F5F9]">
            Flotilla y Seguros
          </h1>
          <p className="text-xs tabular-nums text-[#58595B] dark:text-[#94A3B8]">
            {visibleUnidades.length} de {filteredUnidades.length} unidades ·{' '}
            {data.seguros.length} pólizas registradas · {data.choferes.length}{' '}
            choferes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[rgba(0,53,87,0.16)] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#003557] transition-colors hover:bg-[#EDF4F8] dark:border-[rgba(255,255,255,0.12)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportar CSV</span>
          </button>

          {!readOnly ? (
            <button
              type="button"
              onClick={handleOpenCreateUnidad}
              className="inline-flex h-9 items-center gap-1.5 rounded-[4px] bg-[#003557] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#176180] dark:bg-[#1E7A9E] dark:hover:bg-[#176180]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Nueva unidad</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Compact Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-2.5 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
        <MultiSelectFilter
          id="filter-razon-social"
          label="Razón Social"
          options={RAZON_SOCIAL_OPTIONS}
          selected={selectedRazones}
          onChange={setSelectedRazones}
          searchPlaceholder="Buscar razón social…"
        />

        <MultiSelectFilter
          id="filter-poliza-status"
          label="Estatus de Póliza"
          options={POLIZA_STATUS_OPTIONS}
          selected={selectedPolizaStatuses}
          onChange={setSelectedPolizaStatuses}
          searchPlaceholder="Buscar estatus…"
        />

        <MultiSelectFilter
          id="filter-unidad-status"
          label="Estatus Unidad"
          options={UNIDAD_STATUS_OPTIONS}
          selected={selectedUnidadStatuses}
          onChange={setSelectedUnidadStatuses}
          searchPlaceholder="Buscar estatus…"
        />

        {hasLocalFilters ? (
          <button
            type="button"
            onClick={handleClearFilters}
            className="ml-auto inline-flex h-9 items-center rounded-[4px] px-2.5 text-xs font-semibold text-[#176180] transition-colors hover:bg-[#EDF4F8] dark:text-[#BAE6FD] dark:hover:bg-[#192234]"
          >
            Limpiar filtros
          </button>
        ) : null}
      </div>

      {/* Split-View Master / Detail */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {/* Left: Master Table */}
        <div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
          {visibleUnidades.length === 0 ? (
            <EmptyState
              className="border-0"
              title="No hay unidades que coincidan"
              description="Ajusta los filtros de Razón Social, Póliza o Estatus, o limpia la búsqueda global."
              action={
                hasLocalFilters ? (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="inline-flex h-9 items-center rounded-[4px] bg-[#003557] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#176180] dark:bg-[#1E7A9E]"
                  >
                    Limpiar filtros
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#003557] text-white dark:bg-[#0F273B]">
                  <tr>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">
                      Unidad
                    </th>
                    <th
                      className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B] ${
                        isSplitOpen ? 'hidden' : ''
                      }`}
                    >
                      Tipo / Razón
                    </th>
                    <th
                      className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B] ${
                        isSplitOpen ? 'hidden' : ''
                      }`}
                    >
                      Área / Chofer
                    </th>
                    <th
                      className={`bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${
                        isSplitOpen ? 'hidden' : ''
                      }`}
                    >
                      Odómetro
                    </th>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                      Póliza
                    </th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                      Gasto Período
                    </th>
                    <th
                      className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${
                        isSplitOpen ? 'hidden' : ''
                      }`}
                    >
                      Estatus
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(0,53,87,0.08)] dark:divide-[rgba(255,255,255,0.06)]">
                  {visibleUnidades.map((unidad) => {
                    const isActive =
                      selectedUnit?.ID_Unidad === unidad.ID_Unidad;
                    const chofer = choferById.get(unidad.ID_Chofer);
                    const seguro = seguroByUnitId.get(unidad.ID_Unidad);
                    const polizaInfo = getPolizaStatusInfo(
                      seguro,
                      REFERENCE_CUTOFF_DATE,
                    );
                    const gastoPeriodo =
                      gastoPeriodoByUnitId.get(unidad.ID_Unidad) ?? 0;

                    return (
                      <tr
                        key={unidad.ID_Unidad}
                        onClick={() => setSelectedId(unidad.ID_Unidad)}
                        className={`cursor-pointer transition-colors hover:bg-[#EDF4F8]/70 dark:hover:bg-[#192234]/70 ${
                          isActive ? SPLIT_VIEW_ACTIVE_ROW_CLASS : ''
                        }`}
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex max-w-[155px] flex-col">
                            <span className="truncate font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                              {unidad.Codigo}
                            </span>
                            <span className="truncate font-medium text-[#26292B] dark:text-[#F1F5F9]">
                              {unidad.Modelo}
                            </span>
                            <span className="truncate text-[11px] tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                              {formatDisplayText(unidad.Placas, 'Sin placas')}
                            </span>
                          </div>
                        </td>

                        <td
                          className={`px-4 py-2.5 whitespace-nowrap ${
                            isSplitOpen ? 'hidden' : ''
                          }`}
                        >
                          <div className="flex flex-col">
                            <span className="font-medium text-[#26292B] dark:text-[#F1F5F9]">
                              {unidad.Tipo_Unidad}
                            </span>
                            <span className="text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                              {unidad.Razon_Social}
                            </span>
                          </div>
                        </td>

                        <td className={`px-4 py-2.5 ${isSplitOpen ? 'hidden' : ''}`}>
                          <div className="flex max-w-[130px] flex-col">
                            <span className="truncate font-medium text-[#26292B] dark:text-[#F1F5F9]">
                              {formatDisplayText(unidad.Area)}
                            </span>
                            <span className="truncate text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                              {chofer?.Nombre_Completo ?? 'Sin chofer'}
                            </span>
                          </div>
                        </td>

                        <td
                          className={`px-4 py-2.5 text-right font-medium whitespace-nowrap tabular-nums text-[#26292B] dark:text-[#F1F5F9] ${
                            isSplitOpen ? 'hidden' : ''
                          }`}
                        >
                          {formatKm(unidad.Km_Actual)}
                        </td>

                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${getPolizaBadgeClass(polizaInfo.status)}`}
                            >
                              {polizaInfo.status}
                            </span>
                            {seguro ? (
                              <span className="max-w-[115px] truncate text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                                {formatDisplayText(seguro.Aseguradora)}
                              </span>
                            ) : null}
                          </div>
                        </td>

                        <td className="px-4 py-2.5 text-right font-semibold whitespace-nowrap tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatCurrencyMXN(gastoPeriodo, false)}
                        </td>

                        <td
                          className={`px-4 py-2.5 whitespace-nowrap ${
                            isSplitOpen ? 'hidden' : ''
                          }`}
                        >
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              unidad.Activo
                                ? 'bg-[#499443]/15 text-[#499443] dark:bg-[#132A19] dark:text-[#86EFAC]'
                                : 'bg-[#58595B]/15 text-[#58595B] dark:bg-[#1E293B] dark:text-[#94A3B8]'
                            }`}
                          >
                            {unidad.Activo ? 'Activa' : 'Inactiva'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: SplitViewDrawer */}
        <SplitViewDrawer
          open={Boolean(selectedUnit)}
          onClose={() => setSelectedId(null)}
          title={
            selectedUnit
              ? `${selectedUnit.Codigo} · ${selectedUnit.Modelo}`
              : ''
          }
          subtitle={
            selectedUnit
              ? `Placas: ${formatDisplayText(selectedUnit.Placas)} · Serie: ${formatDisplayText(selectedUnit.No_Serie)}`
              : ''
          }
          badges={
            selectedUnit ? (
              <>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    selectedUnit.Activo
                      ? 'bg-[#499443]/15 text-[#499443] dark:bg-[#132A19] dark:text-[#86EFAC]'
                      : 'bg-[#58595B]/15 text-[#58595B] dark:bg-[#1E293B] dark:text-[#94A3B8]'
                  }`}
                >
                  {selectedUnit.Activo ? 'Activa' : 'Inactiva'}
                </span>
                <span className="rounded-full bg-[#EDF4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#003557] dark:bg-[#0F273B] dark:text-[#BAE6FD]">
                  {selectedUnit.Tipo_Unidad}
                </span>
                <span className="rounded-full bg-[#EDF4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#176180] dark:bg-[#192234] dark:text-[#94A3B8]">
                  {selectedUnit.Razon_Social}
                </span>
              </>
            ) : null
          }
        >
          {selectedUnit ? (
            <>
              {/* Drawer Action Bar (hidden when readOnly) */}
              {!readOnly ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenEditUnidad(selectedUnit)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[rgba(0,53,87,0.16)] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#003557] transition-colors hover:bg-[#EDF4F8] dark:border-[rgba(255,255,255,0.12)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Editar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleOpenSeguroModal(
                        selectedUnit.ID_Unidad,
                        selectedSeguro,
                      )
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[rgba(0,53,87,0.16)] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#176180] transition-colors hover:bg-[#EDF4F8] dark:border-[rgba(255,255,255,0.12)] dark:bg-[#192234] dark:text-[#BAE6FD] dark:hover:bg-[#121826]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{selectedSeguro ? 'Editar Póliza' : '+ Póliza'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmDeleteUnit(selectedUnit)}
                    className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[#C62828]/25 bg-[#C62828]/10 px-2.5 text-xs font-semibold text-[#C62828] transition-colors hover:bg-[#C62828]/20 dark:border-[#C62828]/40 dark:bg-[#2D1216] dark:text-[#FCA5A5]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Eliminar</span>
                  </button>
                </div>
              ) : null}

              {/* 3 Mini-KPIs */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-2.5 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
                  <p className="text-[11px] font-medium text-[#58595B] dark:text-[#94A3B8]">
                    Valuación
                  </p>
                  <p className="mt-0.5 truncate text-sm font-bold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                    {selectedValuacion > 0
                      ? formatCurrencyMXN(selectedValuacion, false)
                      : 'Sin valuar'}
                  </p>
                </div>

                <div className="rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-2.5 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
                  <p className="text-[11px] font-medium text-[#58595B] dark:text-[#94A3B8]">
                    Gasto Período
                  </p>
                  <p className="mt-0.5 truncate text-sm font-bold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                    {formatCurrencyMXN(selectedGastoPeriodo, false)}
                  </p>
                </div>

                <div className="rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-2.5 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
                  <p className="text-[11px] font-medium text-[#58595B] dark:text-[#94A3B8]">
                    Seguro Anual
                  </p>
                  <p className="mt-0.5 truncate text-sm font-bold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                    {selectedSeguro
                      ? formatCurrencyMXN(selectedSeguroAnual, false)
                      : 'Sin póliza'}
                  </p>
                </div>
              </div>

              {/* 4 Sub-tabs */}
              <div
                role="tablist"
                aria-label="Detalle de unidad"
                className="grid grid-cols-4 gap-1 rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-1 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]"
              >
                {(
                  [
                    { id: 'resumen', label: 'Resumen' },
                    { id: 'combustible', label: 'Combustible' },
                    { id: 'gastos', label: 'Gastos' },
                    { id: 'seguro', label: 'Seguro' },
                  ] as const
                ).map((tab) => {
                  const isTabActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isTabActive}
                      onClick={() => setActiveTab(tab.id)}
                      className={`rounded-[4px] px-2 py-1.5 text-xs font-semibold transition-colors ${
                        isTabActive
                          ? 'bg-[#003557] text-white dark:bg-[#1E7A9E]'
                          : 'text-[#58595B] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Sub-tab 1: Resumen */}
              {activeTab === 'resumen' ? (
                <div className="flex flex-col gap-3">
                  <dl className="divide-y divide-[rgba(0,53,87,0.08)] rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] text-xs dark:divide-[rgba(255,255,255,0.06)] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
                    <div className="flex justify-between gap-3 px-3 py-2">
                      <dt className="text-[#58595B] dark:text-[#94A3B8]">
                        Chofer asignado
                      </dt>
                      <dd className="text-right font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                        {selectedChofer?.Nombre_Completo ?? 'Sin asignar'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 px-3 py-2">
                      <dt className="text-[#58595B] dark:text-[#94A3B8]">
                        Área
                      </dt>
                      <dd className="text-right font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                        {selectedUnit.Area}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 px-3 py-2">
                      <dt className="text-[#58595B] dark:text-[#94A3B8]">
                        Razón Social
                      </dt>
                      <dd className="text-right font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                        {RAZON_SOCIAL_LABELS[selectedUnit.Razon_Social]}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 px-3 py-2">
                      <dt className="text-[#58595B] dark:text-[#94A3B8]">
                        Combustible
                      </dt>
                      <dd className="text-right font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                        {selectedUnit.Tipo_Combustible}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 px-3 py-2">
                      <dt className="text-[#58595B] dark:text-[#94A3B8]">
                        Presupuesto semanal
                      </dt>
                      <dd className="text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                        {formatCurrencyMXN(selectedUnit.Presupuesto)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 px-3 py-2">
                      <dt className="text-[#58595B] dark:text-[#94A3B8]">
                        Km inicial / actual
                      </dt>
                      <dd className="text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                        {formatKm(selectedUnit.Km_Inicial)} /{' '}
                        {formatKm(selectedUnit.Km_Actual)}
                      </dd>
                    </div>
                  </dl>

                  {/* Collapsible Accordion: Datos técnicos y factura */}
                  <div className="overflow-hidden rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
                    <button
                      type="button"
                      onClick={() => setTechAccordionOpen((prev) => !prev)}
                      aria-expanded={techAccordionOpen}
                      className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-[#003557] transition-colors hover:bg-[#EDF4F8] dark:text-[#BAE6FD] dark:hover:bg-[#121826]"
                    >
                      <span>Datos técnicos y factura</span>
                      {techAccordionOpen ? (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>

                    {techAccordionOpen ? (
                      <dl className="divide-y divide-[rgba(0,53,87,0.08)] border-t border-[rgba(0,53,87,0.12)] text-xs dark:divide-[rgba(255,255,255,0.06)] dark:border-[rgba(255,255,255,0.08)]">
                        <div className="flex justify-between gap-3 px-3 py-2">
                          <dt className="text-[#58595B] dark:text-[#94A3B8]">
                            Fecha de alta
                          </dt>
                          <dd className="text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                            {formatShortDate(selectedUnit.Fecha)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3 px-3 py-2">
                          <dt className="shrink-0 text-[#58595B] dark:text-[#94A3B8]">
                            No. serie
                          </dt>
                          <dd className="min-w-0 break-words text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                            {formatDisplayText(selectedUnit.No_Serie)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3 px-3 py-2">
                          <dt className="text-[#58595B] dark:text-[#94A3B8]">
                            Valor adquisición
                          </dt>
                          <dd className="text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                            {formatCurrencyMXN(selectedUnit.Valor_Adquisicion)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3 px-3 py-2">
                          <dt className="text-[#58595B] dark:text-[#94A3B8]">
                            Valor mercado
                          </dt>
                          <dd className="text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                            {formatCurrencyMXN(selectedUnit.Valor_Mercado)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3 px-3 py-2">
                          <dt className="shrink-0 text-[#58595B] dark:text-[#94A3B8]">
                            Referencia factura
                          </dt>
                          <dd className="min-w-0 text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                            <AttachmentBadge
                              value={selectedUnit.Factura}
                              urlLabel="Ver factura"
                            />
                          </dd>
                        </div>
                      </dl>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* Sub-tab 2: Combustible */}
              {activeTab === 'combustible' ? (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                      {selectedUnitCombustible.length} cargas registradas
                    </span>
                    {!readOnly ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenCombustibleModal(selectedUnit.ID_Unidad)
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-[4px] bg-[#003557] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#176180] dark:bg-[#1E7A9E]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cargar</span>
                      </button>
                    ) : null}
                  </div>

                  {selectedUnitCombustible.length === 0 ? (
                    <EmptyState
                      icon={<Fuel className="h-4 w-4" aria-hidden="true" />}
                      title="Sin cargas de combustible"
                      description="Esta unidad aún no tiene registros de combustible."
                    />
                  ) : (
                    <div className="max-h-[340px] divide-y divide-[rgba(0,53,87,0.08)] overflow-y-auto rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] dark:divide-[rgba(255,255,255,0.06)] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
                      {selectedUnitCombustible.slice(0, 15).map((reg) => {
                        const metrics = calcFuelMetrics(reg);
                        return (
                          <div
                            key={reg.ID_Registro}
                            className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                                {formatShortDate(reg.Fecha)} · Folio{' '}
                                {reg.Folio_Nota || '—'}
                              </p>
                              <p className="tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                                {formatLiters(reg.Litros)} · Odóm.{' '}
                                {formatKm(reg.Km_Actual)}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                                {formatCurrencyMXN(metrics.importe, false)}
                              </p>
                              <p className="text-[11px] tabular-nums text-[#176180] dark:text-[#BAE6FD]">
                                {metrics.rendimiento !== null
                                  ? `${formatNumber(metrics.rendimiento, 2)} km/L`
                                  : '— km/L'}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}

              {/* Sub-tab 3: Gastos */}
              {activeTab === 'gastos' ? (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                      {selectedUnitGastos.length} gastos registrados
                    </span>
                    {!readOnly ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenGastoModal(selectedUnit.ID_Unidad)
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-[4px] bg-[#003557] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#176180] dark:bg-[#1E7A9E]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Gasto</span>
                      </button>
                    ) : null}
                  </div>

                  {selectedUnitGastos.length === 0 ? (
                    <EmptyState
                      icon={<Receipt className="h-4 w-4" aria-hidden="true" />}
                      title="Sin gastos registrados"
                      description="Esta unidad aún no tiene registros de gastos o reparaciones."
                    />
                  ) : (
                    <div className="max-h-[340px] divide-y divide-[rgba(0,53,87,0.08)] overflow-y-auto rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] dark:divide-[rgba(255,255,255,0.06)] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
                      {selectedUnitGastos.slice(0, 15).map((gasto) => (
                        <div
                          key={gasto.ID_Registro}
                          className="flex items-start justify-between gap-3 px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                              {gasto.Tipo} · {gasto.Proveedor}
                            </p>
                            <p className="tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                              {formatShortDate(gasto.Fecha)} · Folio{' '}
                              {gasto.Folio_Documento || gasto.Documento || '—'}
                            </p>
                          </div>
                          <span className="shrink-0 font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                            {formatCurrencyMXN(gasto.Importe, false)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              {/* Sub-tab 4: Seguro */}
              {activeTab === 'seguro' ? (
                selectedSeguro ? (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${getPolizaBadgeClass(selectedPolizaInfo.status)}`}
                      >
                        {selectedPolizaInfo.status}
                        {selectedPolizaInfo.diasRestantes !== null
                          ? selectedPolizaInfo.diasRestantes < 0
                            ? ` (${Math.abs(selectedPolizaInfo.diasRestantes)} d)`
                            : ` (${selectedPolizaInfo.diasRestantes} d)`
                          : ''}
                      </span>

                      {!readOnly ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenSeguroModal(
                                selectedUnit.ID_Unidad,
                                selectedSeguro,
                              )
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-[rgba(0,53,87,0.16)] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#003557] transition-colors hover:bg-[#EDF4F8] dark:border-[rgba(255,255,255,0.12)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
                          >
                            <Edit3 className="h-3 w-3" aria-hidden="true" />
                            <span>Editar póliza</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteSeguro(selectedSeguro)
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-[#C62828]/25 bg-[#C62828]/10 px-2.5 text-xs font-semibold text-[#C62828] transition-colors hover:bg-[#C62828]/20 dark:border-[#C62828]/40 dark:bg-[#2D1216] dark:text-[#FCA5A5]"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            <span>Eliminar póliza</span>
                          </button>
                        </div>
                      ) : null}
                    </div>

                    <dl className="divide-y divide-[rgba(0,53,87,0.08)] rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] text-xs dark:divide-[rgba(255,255,255,0.06)] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
                      <div className="flex justify-between gap-3 px-3 py-2">
                        <dt className="text-[#58595B] dark:text-[#94A3B8]">
                          Aseguradora
                        </dt>
                        <dd className="text-right font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                          {selectedSeguro.Aseguradora}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 px-3 py-2">
                        <dt className="text-[#58595B] dark:text-[#94A3B8]">
                          Tipo / Póliza
                        </dt>
                        <dd className="text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {selectedSeguro.Tipo_Seguro} · {selectedSeguro.Poliza}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 px-3 py-2">
                        <dt className="text-[#58595B] dark:text-[#94A3B8]">
                          Fecha de pago
                        </dt>
                        <dd className="text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatShortDate(selectedSeguro.Fecha_Pago)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 px-3 py-2">
                        <dt className="text-[#58595B] dark:text-[#94A3B8]">
                          Vigencia ({selectedSeguro.Tipo_Vigencia})
                        </dt>
                        <dd className="text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatShortDate(selectedSeguro.Vigencia)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 px-3 py-2">
                        <dt className="text-[#58595B] dark:text-[#94A3B8]">
                          Costo póliza
                        </dt>
                        <dd className="text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatCurrencyMXN(selectedSeguro.Costo)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 px-3 py-2">
                        <dt className="shrink-0 text-[#58595B] dark:text-[#94A3B8]">
                          Compañía / Agente
                        </dt>
                        <dd className="min-w-0 break-words text-right font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                          {formatDisplayText(selectedSeguro.Compañia)} ·{' '}
                          {formatDisplayText(selectedSeguro.Encargado)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 px-3 py-2">
                        <dt className="shrink-0 text-[#58595B] dark:text-[#94A3B8]">
                          Teléfonos
                        </dt>
                        <dd className="min-w-0 break-words text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatDisplayText(selectedSeguro.Telefono)} / Emerg:{' '}
                          {formatDisplayText(selectedSeguro.Telefono_Emergencia)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 px-3 py-2">
                        <dt className="shrink-0 text-[#58595B] dark:text-[#94A3B8]">
                          Archivo póliza
                        </dt>
                        <dd className="min-w-0 text-right font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                          <AttachmentBadge
                            value={selectedSeguro.Poliza_Archivo}
                            urlLabel="Ver póliza"
                          />
                        </dd>
                      </div>
                    </dl>

                    {coberturasList.length > 0 ? (
                      <div className="rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-3 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
                        <p className="mb-2 text-[11px] font-semibold text-[#58595B] dark:text-[#94A3B8]">
                          Coberturas incluidas ({coberturasList.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {coberturasList.map((cov) => (
                            <span
                              key={cov}
                              className="rounded-full border border-[#003557]/15 bg-[#EDF4F8] px-2.5 py-0.5 text-[11px] font-medium text-[#003557] dark:border-[#1E7A9E]/30 dark:bg-[#0F273B] dark:text-[#BAE6FD]"
                            >
                              {cov}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <EmptyState
                    icon={
                      <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                    }
                    title="Sin póliza registrada"
                    description="Esta unidad no cuenta con una póliza de seguro asociada."
                    action={
                      !readOnly ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenSeguroModal(selectedUnit.ID_Unidad)
                          }
                          className="inline-flex h-9 items-center gap-1.5 rounded-[4px] bg-[#003557] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#176180] dark:bg-[#1E7A9E]"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Registrar póliza</span>
                        </button>
                      ) : undefined
                    }
                  />
                )
              ) : null}
            </>
          ) : null}
        </SplitViewDrawer>
      </div>

      {/* Modals */}
      <UnidadModal
        open={unidadModalOpen}
        onClose={() => setUnidadModalOpen(false)}
        initialData={editingUnidad}
      />

      <SeguroModal
        open={seguroModalOpen}
        onClose={() => setSeguroModalOpen(false)}
        initialData={editingSeguro}
        defaultUnitId={seguroDefaultUnitId}
      />

      <CombustibleModal
        open={combustibleModalOpen}
        onClose={() => setCombustibleModalOpen(false)}
        defaultUnitId={combustibleDefaultUnitId}
      />

      <GastoModal
        open={gastoModalOpen}
        onClose={() => setGastoModalOpen(false)}
        defaultUnitId={gastoDefaultUnitId}
      />

      {/* Protected Delete Confirmations */}
      <ConfirmDialog
        open={Boolean(confirmDeleteUnit)}
        onClose={() => {
          if (!isDeleting) {
            setConfirmDeleteUnit(null);
          }
        }}
        onConfirm={handleConfirmDeleteUnidad}
        title="Eliminar unidad"
        description={
          confirmDeleteUnit
            ? `¿Deseas eliminar la unidad ${confirmDeleteUnit.Codigo} (${confirmDeleteUnit.Modelo})? Si tiene registros dependientes, la operación será bloqueada.`
            : ''
        }
        confirmLabel="Eliminar unidad"
        loading={isDeleting}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteSeguro)}
        onClose={() => {
          if (!isDeleting) {
            setConfirmDeleteSeguro(null);
          }
        }}
        onConfirm={handleConfirmDeleteSeguro}
        title="Eliminar póliza"
        description={
          confirmDeleteSeguro
            ? `¿Deseas eliminar la póliza ${confirmDeleteSeguro.Poliza} de ${confirmDeleteSeguro.Aseguradora}?`
            : ''
        }
        confirmLabel="Eliminar póliza"
        loading={isDeleting}
      />
    </div>
  );
}
