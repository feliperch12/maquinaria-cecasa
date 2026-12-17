import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Container,
  Download,
  Fuel,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  BidonRegistroModal,
  CombustibleModal,
  GastoModal,
  MantenimientoModal,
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
import { useAppContext } from '../context/AppContext';
import type {
  Bidon,
  Chofer,
  RegistroBidon,
  RegistroCombustible,
  RegistroGasto,
  RegistroMantenimiento,
  TipoGasto,
  TipoMantenimiento,
  Unidad,
} from '../types';
import {
  calcFuelMetrics,
  isDateInRange,
  parseIsoDate,
  sortChronologicallyDesc,
  toMonthKey,
} from '../utils/calculations';
import {
  formatCurrencyExactMXN,
  formatCurrencyMXN,
  formatDisplayText,
  formatKm,
  formatLiters,
  formatMonthKey,
  formatNumber,
  formatShortDate,
} from '../utils/formatters';

type OperacionTab = 'combustible' | 'gastos' | 'bidones' | 'mantenimiento';

interface OperacionLocationState {
  tab?: OperacionTab;
  focusId?: string;
  unitId?: string;
  unidadId?: string;
  entidadId?: string;
}

interface DeleteTarget {
  tab: OperacionTab;
  id: string;
  label: string;
}

type ModalState =
  | { type: 'closed' }
  | { type: 'combustible'; initialData: RegistroCombustible | null; defaultUnitId?: string }
  | { type: 'gastos'; initialData: RegistroGasto | null; defaultUnitId?: string }
  | { type: 'bidones'; initialData: RegistroBidon | null; defaultBidonId?: string }
  | { type: 'mantenimiento'; initialData: RegistroMantenimiento | null; defaultUnitId?: string };

const TAB_CONFIG: ReadonlyArray<{
  id: OperacionTab;
  label: string;
  createLabel: string;
}> = [
  { id: 'combustible', label: 'Combustible', createLabel: 'Registrar carga' },
  { id: 'gastos', label: 'Gastos y Reparaciones', createLabel: 'Registrar gasto' },
  { id: 'bidones', label: 'Bidones (Recargas)', createLabel: 'Registrar recarga' },
  { id: 'mantenimiento', label: 'Mantenimientos', createLabel: 'Registrar mantenimiento' },
];

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function getRecordMonthKey(fecha: string): string | null {
  const parsed = parseIsoDate(fecha);
  return parsed ? toMonthKey(parsed) : null;
}

function buildMonthOptions(dates: readonly string[]): MultiSelectOption[] {
  const keys = new Set<string>();
  for (const fecha of dates) {
    const key = getRecordMonthKey(fecha);
    if (key) {
      keys.add(key);
    }
  }
  return Array.from(keys)
    .sort((a, b) => b.localeCompare(a))
    .map((key) => ({
      value: key,
      label: formatMonthKey(key),
    }));
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, headers: readonly string[], rows: ReadonlyArray<readonly (string | number)[]>): void {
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
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function getGastoTipoBadgeClass(tipo: TipoGasto): string {
  switch (tipo) {
    case 'Reparaciones':
    case 'Llantas':
      return 'bg-[#D97706]/15 text-[#B45309] dark:bg-[#2B1E0A] dark:text-[#FCD34D]';
    case 'Seguros':
    case 'Documentación':
      return 'bg-[#176180]/15 text-[#003557] dark:bg-[#0F273B] dark:text-[#BAE6FD]';
    case 'Servicios':
    case 'Lubricantes':
      return 'bg-[#499443]/15 text-[#2E6B29] dark:bg-[#132A16] dark:text-[#86EFAC]';
    default:
      return 'bg-[#EDF4F8] text-[#58595B] dark:bg-[#192234] dark:text-[#CBD5E1]';
  }
}

function getMantenimientoBadgeClass(tipo: TipoMantenimiento): string {
  return tipo === 'Preventivo'
    ? 'bg-[#499443]/15 text-[#2E6B29] dark:bg-[#132A16] dark:text-[#86EFAC]'
    : 'bg-[#C62828]/15 text-[#C62828] dark:bg-[#2D1216] dark:text-[#FCA5A5]';
}

function formatUnidadLabel(unidad: Unidad | undefined, fallbackId: string): string {
  return unidad ? `${unidad.Codigo} · ${unidad.Modelo}` : fallbackId;
}

export function OperacionPage(): React.JSX.Element {
  const {
    data,
    filteredUnidades,
    periodRange,
    globalSearch,
    readOnly,
    horizon,
    deleteRegistroCombustible,
    deleteRegistroGasto,
    deleteRegistroBidon,
    deleteRegistroMantenimiento,
    pushToast,
  } = useAppContext();

  const location = useLocation();
  const [activeTab, setActiveTab] = useState<OperacionTab>('combustible');
  const [selectedMeses, setSelectedMeses] = useState<string[]>([]);
  const [selectedUnidades, setSelectedUnidades] = useState<string[]>([]);
  const [selectedTipos, setSelectedTipos] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalState, setModalState] = useState<ModalState>({ type: 'closed' });
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const unitById = useMemo(() => {
    const map = new Map<string, Unidad>();
    for (const u of data.unidades) {
      map.set(u.ID_Unidad, u);
    }
    return map;
  }, [data.unidades]);

  const choferById = useMemo(() => {
    const map = new Map<string, Chofer>();
    for (const c of data.choferes) {
      map.set(c.ID_Chofer, c);
    }
    return map;
  }, [data.choferes]);

  const usuarioNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of data.usuarios) {
      map.set(u.ID_USUARIO, u.NOMBRE_COMPLETO);
    }
    return map;
  }, [data.usuarios]);

  const bidonById = useMemo(() => {
    const map = new Map<string, Bidon>();
    for (const b of data.bidones) {
      map.set(b.ID_Bidon, b);
    }
    return map;
  }, [data.bidones]);

  const resolvePersonName = useCallback(
    (personId: string): string => {
      return choferById.get(personId)?.Nombre_Completo ?? usuarioNameById.get(personId) ?? personId;
    },
    [choferById, usuarioNameById],
  );

  // Sincronización con navegación desde InicioPage (ej. atender alerta de mantenimiento)
  useEffect(() => {
    const state = location.state as OperacionLocationState | null;
    if (!state) {
      return;
    }

    const validTabs: readonly OperacionTab[] = [
      'combustible',
      'gastos',
      'bidones',
      'mantenimiento',
    ];
    if (state.tab && validTabs.includes(state.tab)) {
      setActiveTab(state.tab);
      setSelectedMeses([]);
      setSelectedTipos([]);
    }

    const targetUnitId = state.focusId ?? state.unitId ?? state.unidadId ?? state.entidadId;
    if (targetUnitId && unitById.has(targetUnitId)) {
      setSelectedUnidades([targetUnitId]);
      if ((state.tab ?? 'mantenimiento') === 'mantenimiento') {
        const firstMaint = sortChronologicallyDesc(
          data.registrosMantenimiento.filter(
            (m) => m.ID_Unidad === targetUnitId && isDateInRange(m.Fecha, periodRange),
          ),
        )[0];
        if (firstMaint) {
          setSelectedId(firstMaint.ID_Registro);
        }
      }
    }
  }, [location.state, unitById, data.registrosMantenimiento, periodRange]);

  const visibleUnitIds = useMemo(
    () => new Set(filteredUnidades.map((u) => u.ID_Unidad)),
    [filteredUnidades],
  );

  // Colecciones base acotadas al periodRange global y unidades visibles (o búsqueda global en Bidones)
  const combustibleBase = useMemo(
    () =>
      sortChronologicallyDesc(
        data.registrosCombustible.filter(
          (r) => visibleUnitIds.has(r.ID_Unidad) && isDateInRange(r.Fecha, periodRange),
        ),
      ),
    [data.registrosCombustible, visibleUnitIds, periodRange],
  );

  const gastosBase = useMemo(
    () =>
      sortChronologicallyDesc(
        data.registrosGastos.filter(
          (g) => visibleUnitIds.has(g.ID_Unidad) && isDateInRange(g.Fecha, periodRange),
        ),
      ),
    [data.registrosGastos, visibleUnitIds, periodRange],
  );

  const bidonesBase = useMemo(() => {
    const query = normalizeSearch(globalSearch);
    return sortChronologicallyDesc(
      data.registrosBidones.filter((reg) => {
        if (!isDateInRange(reg.Fecha, periodRange)) {
          return false;
        }
        if (!query) {
          return true;
        }
        const bidon = bidonById.get(reg.ID_Bidon);
        const encargado = resolvePersonName(reg.ID_Encargado);
        const haystack = [
          reg.Folio_Nota,
          bidon?.Codigo ?? '',
          bidon?.Nombre ?? '',
          bidon?.Tipo_Bidon ?? '',
          encargado,
        ]
          .map(normalizeSearch)
          .join(' ');
        return haystack.includes(query);
      }),
    );
  }, [data.registrosBidones, periodRange, globalSearch, bidonById, resolvePersonName]);

  const mantenimientoBase = useMemo(
    () =>
      sortChronologicallyDesc(
        data.registrosMantenimiento.filter(
          (m) => visibleUnitIds.has(m.ID_Unidad) && isDateInRange(m.Fecha, periodRange),
        ),
      ),
    [data.registrosMantenimiento, visibleUnitIds, periodRange],
  );

  // Opciones dinámicas de filtros locales para la tab activa
  const monthOptions = useMemo<MultiSelectOption[]>(() => {
    switch (activeTab) {
      case 'combustible':
        return buildMonthOptions(combustibleBase.map((r) => r.Fecha));
      case 'gastos':
        return buildMonthOptions(gastosBase.map((r) => r.Fecha));
      case 'bidones':
        return buildMonthOptions(bidonesBase.map((r) => r.Fecha));
      case 'mantenimiento':
        return buildMonthOptions(mantenimientoBase.map((r) => r.Fecha));
    }
  }, [activeTab, combustibleBase, gastosBase, bidonesBase, mantenimientoBase]);

  const unitOrBidonOptions = useMemo<MultiSelectOption[]>(() => {
    if (activeTab === 'bidones') {
      return data.bidones
        .slice()
        .sort((a, b) => a.Codigo.localeCompare(b.Codigo, 'es-MX'))
        .map((b) => ({
          value: b.ID_Bidon,
          label: `${b.Codigo} · ${b.Nombre}`,
          sublabel: b.Tipo_Bidon,
        }));
    }

    return filteredUnidades
      .slice()
      .sort((a, b) => a.Codigo.localeCompare(b.Codigo, 'es-MX'))
      .map((u) => ({
        value: u.ID_Unidad,
        label: `${u.Codigo} · ${u.Modelo}`,
        sublabel: `${u.Tipo_Unidad} · ${u.Area}`,
      }));
  }, [activeTab, data.bidones, filteredUnidades]);

  const tipoOrProveedorOptions = useMemo<MultiSelectOption[]>(() => {
    if (activeTab === 'combustible') {
      const tipos = new Set<string>();
      for (const r of combustibleBase) {
        const fuelType = unitById.get(r.ID_Unidad)?.Tipo_Combustible;
        if (fuelType) {
          tipos.add(fuelType);
        }
      }
      return Array.from(tipos)
        .sort((a, b) => a.localeCompare(b, 'es-MX'))
        .map((t) => ({ value: t, label: t }));
    }

    if (activeTab === 'gastos') {
      const tipos = new Set<string>();
      const proveedores = new Set<string>();
      for (const g of gastosBase) {
        if (g.Tipo) {
          tipos.add(g.Tipo);
        }
        if (g.Proveedor.trim()) {
          proveedores.add(g.Proveedor.trim());
        }
      }
      const tipoOpts: MultiSelectOption[] = Array.from(tipos)
        .sort((a, b) => a.localeCompare(b, 'es-MX'))
        .map((t) => ({
          value: `tipo:${t}`,
          label: t,
          sublabel: 'Tipo de gasto',
        }));
      const provOpts: MultiSelectOption[] = Array.from(proveedores)
        .sort((a, b) => a.localeCompare(b, 'es-MX'))
        .map((p) => ({
          value: `prov:${p}`,
          label: p,
          sublabel: 'Proveedor',
        }));
      return [...tipoOpts, ...provOpts];
    }

    if (activeTab === 'bidones') {
      const tipos = new Set<string>();
      for (const r of bidonesBase) {
        const t = bidonById.get(r.ID_Bidon)?.Tipo_Bidon;
        if (t) {
          tipos.add(t);
        }
      }
      return Array.from(tipos)
        .sort((a, b) => a.localeCompare(b, 'es-MX'))
        .map((t) => ({ value: t, label: t }));
    }

    return [
      { value: 'Preventivo', label: 'Preventivo' },
      { value: 'Correctivo', label: 'Correctivo' },
    ];
  }, [activeTab, combustibleBase, gastosBase, bidonesBase, unitById, bidonById]);

  // Aplicación de filtros locales
  const mesSet = useMemo(() => new Set(selectedMeses), [selectedMeses]);
  const unidadSet = useMemo(() => new Set(selectedUnidades), [selectedUnidades]);
  const tipoSet = useMemo(() => new Set(selectedTipos), [selectedTipos]);

  const filteredCombustible = useMemo(
    () =>
      combustibleBase.filter((reg) => {
        if (mesSet.size > 0) {
          const mk = getRecordMonthKey(reg.Fecha);
          if (!mk || !mesSet.has(mk)) {
            return false;
          }
        }
        if (unidadSet.size > 0 && !unidadSet.has(reg.ID_Unidad)) {
          return false;
        }
        if (tipoSet.size > 0) {
          const fuelType = unitById.get(reg.ID_Unidad)?.Tipo_Combustible ?? '';
          if (!tipoSet.has(fuelType)) {
            return false;
          }
        }
        return true;
      }),
    [combustibleBase, mesSet, unidadSet, tipoSet, unitById],
  );

  const filteredGastos = useMemo(() => {
    const selectedGastoTipos = new Set(
      selectedTipos.filter((v) => v.startsWith('tipo:')).map((v) => v.slice(5)),
    );
    const selectedProveedores = new Set(
      selectedTipos.filter((v) => v.startsWith('prov:')).map((v) => v.slice(5)),
    );

    return gastosBase.filter((reg) => {
      if (mesSet.size > 0) {
        const mk = getRecordMonthKey(reg.Fecha);
        if (!mk || !mesSet.has(mk)) {
          return false;
        }
      }
      if (unidadSet.size > 0 && !unidadSet.has(reg.ID_Unidad)) {
        return false;
      }
      if (selectedGastoTipos.size > 0 && !selectedGastoTipos.has(reg.Tipo)) {
        return false;
      }
      if (selectedProveedores.size > 0 && !selectedProveedores.has(reg.Proveedor.trim())) {
        return false;
      }
      return true;
    });
  }, [gastosBase, mesSet, unidadSet, selectedTipos]);

  const filteredBidones = useMemo(
    () =>
      bidonesBase.filter((reg) => {
        if (mesSet.size > 0) {
          const mk = getRecordMonthKey(reg.Fecha);
          if (!mk || !mesSet.has(mk)) {
            return false;
          }
        }
        if (unidadSet.size > 0 && !unidadSet.has(reg.ID_Bidon)) {
          return false;
        }
        if (tipoSet.size > 0) {
          const tipoBidon = bidonById.get(reg.ID_Bidon)?.Tipo_Bidon ?? '';
          if (!tipoSet.has(tipoBidon)) {
            return false;
          }
        }
        return true;
      }),
    [bidonesBase, mesSet, unidadSet, tipoSet, bidonById],
  );

  const filteredMantenimientos = useMemo(
    () =>
      mantenimientoBase.filter((reg) => {
        if (mesSet.size > 0) {
          const mk = getRecordMonthKey(reg.Fecha);
          if (!mk || !mesSet.has(mk)) {
            return false;
          }
        }
        if (unidadSet.size > 0 && !unidadSet.has(reg.ID_Unidad)) {
          return false;
        }
        if (tipoSet.size > 0 && !tipoSet.has(reg.Tipo_Mantenimiento)) {
          return false;
        }
        return true;
      }),
    [mantenimientoBase, mesSet, unidadSet, tipoSet],
  );

  // Registro activo en SplitViewDrawer
  const activeCombustible = useMemo(
    () =>
      activeTab === 'combustible' && selectedId
        ? filteredCombustible.find((r) => r.ID_Registro === selectedId) ?? null
        : null,
    [activeTab, filteredCombustible, selectedId],
  );

  const activeGasto = useMemo(
    () =>
      activeTab === 'gastos' && selectedId
        ? filteredGastos.find((r) => r.ID_Registro === selectedId) ?? null
        : null,
    [activeTab, filteredGastos, selectedId],
  );

  const activeBidon = useMemo(
    () =>
      activeTab === 'bidones' && selectedId
        ? filteredBidones.find((r) => r.ID_Registro === selectedId) ?? null
        : null,
    [activeTab, filteredBidones, selectedId],
  );

  const activeMantenimiento = useMemo(
    () =>
      activeTab === 'mantenimiento' && selectedId
        ? filteredMantenimientos.find((r) => r.ID_Registro === selectedId) ?? null
        : null,
    [activeTab, filteredMantenimientos, selectedId],
  );

  const handleTabChange = (nextTab: OperacionTab): void => {
    if (nextTab === activeTab) {
      return;
    }
    setActiveTab(nextTab);
    setSelectedMeses([]);
    setSelectedUnidades([]);
    setSelectedTipos([]);
    setSelectedId(null);
  };

  const handleClearFilters = (): void => {
    setSelectedMeses([]);
    setSelectedUnidades([]);
    setSelectedTipos([]);
  };

  const hasActiveLocalFilters =
    selectedMeses.length > 0 || selectedUnidades.length > 0 || selectedTipos.length > 0;

  const handleOpenCreateModal = (): void => {
    const singleUnitId = selectedUnidades.length === 1 ? selectedUnidades[0] : undefined;
    switch (activeTab) {
      case 'combustible':
        setModalState({
          type: 'combustible',
          initialData: null,
          defaultUnitId: singleUnitId ?? activeCombustible?.ID_Unidad,
        });
        break;
      case 'gastos':
        setModalState({
          type: 'gastos',
          initialData: null,
          defaultUnitId: singleUnitId ?? activeGasto?.ID_Unidad,
        });
        break;
      case 'bidones':
        setModalState({
          type: 'bidones',
          initialData: null,
          defaultBidonId: singleUnitId ?? activeBidon?.ID_Bidon,
        });
        break;
      case 'mantenimiento':
        setModalState({
          type: 'mantenimiento',
          initialData: null,
          defaultUnitId: singleUnitId ?? activeMantenimiento?.ID_Unidad,
        });
        break;
    }
  };

  const handleExportCsv = (): void => {
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (activeTab === 'combustible') {
      if (filteredCombustible.length === 0) {
        pushToast('warning', 'Sin registros para exportar', 'Ajusta los filtros de combustible.');
        return;
      }
      const headers = [
        'Fecha',
        'Folio',
        'Unidad',
        'Tipo Combustible',
        'Chofer',
        'Litros',
        'Precio Unitario',
        'Importe',
        'Km Anterior',
        'Km Actual',
        'Recorrido (km)',
        'Rendimiento (km/L)',
      ];
      const rows = filteredCombustible.map((reg) => {
        const unidad = unitById.get(reg.ID_Unidad);
        const metrics = calcFuelMetrics(reg);
        return [
          reg.Fecha,
          reg.Folio_Nota,
          formatUnidadLabel(unidad, reg.ID_Unidad),
          unidad?.Tipo_Combustible ?? '',
          resolvePersonName(reg.ID_Chofer),
          reg.Litros,
          reg.Precio,
          metrics.importe,
          reg.Km_Anterior,
          reg.Km_Actual,
          metrics.recorrido,
          metrics.rendimiento !== null ? metrics.rendimiento : '',
        ];
      });
      downloadCsvFile(`operacion-combustible-${dateStamp}.csv`, headers, rows);
      pushToast('success', 'CSV exportado', `${rows.length} cargas de combustible exportadas.`);
      return;
    }

    if (activeTab === 'gastos') {
      if (filteredGastos.length === 0) {
        pushToast('warning', 'Sin registros para exportar', 'Ajusta los filtros de gastos.');
        return;
      }
      const headers = [
        'Fecha',
        'Unidad',
        'Tipo',
        'Proveedor',
        'Documento',
        'Folio Documento',
        'Descripción',
        'Importe',
      ];
      const rows = filteredGastos.map((reg) => [
        reg.Fecha,
        formatUnidadLabel(unitById.get(reg.ID_Unidad), reg.ID_Unidad),
        reg.Tipo,
        reg.Proveedor,
        reg.Documento,
        reg.Folio_Documento,
        reg.Descripcion,
        reg.Importe,
      ]);
      downloadCsvFile(`operacion-gastos-${dateStamp}.csv`, headers, rows);
      pushToast('success', 'CSV exportado', `${rows.length} registros de gastos exportados.`);
      return;
    }

    if (activeTab === 'bidones') {
      if (filteredBidones.length === 0) {
        pushToast('warning', 'Sin registros para exportar', 'Ajusta los filtros de bidones.');
        return;
      }
      const headers = [
        'Fecha',
        'Folio',
        'Bidón',
        'Tipo',
        'Encargado',
        'Litros',
        'Precio Unitario',
        'Importe',
      ];
      const rows = filteredBidones.map((reg) => {
        const bidon = bidonById.get(reg.ID_Bidon);
        const importe = Number((reg.Litros * reg.Precio).toFixed(2));
        return [
          reg.Fecha,
          reg.Folio_Nota,
          bidon ? `${bidon.Codigo} · ${bidon.Nombre}` : reg.ID_Bidon,
          bidon?.Tipo_Bidon ?? '',
          resolvePersonName(reg.ID_Encargado),
          reg.Litros,
          reg.Precio,
          importe,
        ];
      });
      downloadCsvFile(`operacion-bidones-${dateStamp}.csv`, headers, rows);
      pushToast('success', 'CSV exportado', `${rows.length} recargas de bidones exportadas.`);
      return;
    }

    if (filteredMantenimientos.length === 0) {
      pushToast('warning', 'Sin registros para exportar', 'Ajusta los filtros de mantenimientos.');
      return;
    }
    const headers = [
      'Fecha',
      'Folio',
      'Unidad',
      'Tipo Mantenimiento',
      'Odómetro (km)',
      'Taller',
      'Factura',
      'Descripción',
    ];
    const rows = filteredMantenimientos.map((reg) => [
      reg.Fecha,
      reg.Folio,
      formatUnidadLabel(unitById.get(reg.ID_Unidad), reg.ID_Unidad),
      reg.Tipo_Mantenimiento,
      reg.Km_Actual,
      reg.Taller,
      reg.Factura,
      reg.Descripcion,
    ]);
    downloadCsvFile(`operacion-mantenimientos-${dateStamp}.csv`, headers, rows);
    pushToast('success', 'CSV exportado', `${rows.length} mantenimientos exportados.`);
  };

  const handleConfirmDelete = async (): Promise<void> => {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    try {
      switch (deleteTarget.tab) {
        case 'combustible':
          await deleteRegistroCombustible(deleteTarget.id);
          break;
        case 'gastos':
          await deleteRegistroGasto(deleteTarget.id);
          break;
        case 'bidones':
          await deleteRegistroBidon(deleteTarget.id);
          break;
        case 'mantenimiento':
          await deleteRegistroMantenimiento(deleteTarget.id);
          break;
      }
      if (selectedId === deleteTarget.id) {
        setSelectedId(null);
      }
      pushToast('success', 'Registro eliminado', `Se eliminó ${deleteTarget.label}.`);
      setDeleteTarget(null);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'No se pudo eliminar el registro.';
      pushToast('error', 'Error al eliminar', message);
    } finally {
      setIsDeleting(false);
    }
  };

  const activeTabMeta = TAB_CONFIG.find((t) => t.id === activeTab) ?? TAB_CONFIG[0];

  const tabCounts: Record<OperacionTab, number> = {
    combustible: combustibleBase.length,
    gastos: gastosBase.length,
    bidones: bidonesBase.length,
    mantenimiento: mantenimientoBase.length,
  };

  const currentRowCount =
    activeTab === 'combustible'
      ? filteredCombustible.length
      : activeTab === 'gastos'
        ? filteredGastos.length
        : activeTab === 'bidones'
          ? filteredBidones.length
          : filteredMantenimientos.length;

  const drawerOpen = Boolean(
    activeCombustible || activeGasto || activeBidon || activeMantenimiento,
  );

  return (
    <div className="flex min-w-0 flex-col gap-5 overflow-x-hidden font-sans">
      {/* Cabecera */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#26292B] dark:text-[#F1F5F9]">
            Operación Diaria
          </h1>
          <p className="mt-0.5 text-xs tabular-nums text-[#58595B] dark:text-[#94A3B8]">
            Horizonte {horizon} · {currentRowCount}{' '}
            {currentRowCount === 1 ? 'registro visible' : 'registros visibles'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-10 items-center gap-2 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#26292B] transition-colors hover:bg-[#EDF4F8] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportar CSV</span>
          </button>

          {!readOnly ? (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="inline-flex h-10 items-center gap-2 rounded-[4px] bg-[#003557] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#176180] dark:bg-[#1E7A9E] dark:hover:bg-[#176180]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{activeTabMeta.createLabel}</span>
            </button>
          ) : null}
        </div>
      </header>

      {/* Sub-tabs segmentados */}
      <nav
        aria-label="Módulos de operación diaria"
        className="flex flex-wrap gap-1.5 rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-1.5 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]"
      >
        {TAB_CONFIG.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon =
            tab.id === 'combustible'
              ? Fuel
              : tab.id === 'gastos'
                ? Receipt
                : tab.id === 'bidones'
                  ? Container
                  : Wrench;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`inline-flex flex-1 min-w-[160px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
                isActive
                  ? 'bg-[#003557] text-white dark:bg-[#1E7A9E]'
                  : 'text-[#58595B] hover:bg-[#EDF4F8] hover:text-[#003557] dark:text-[#94A3B8] dark:hover:bg-[#192234] dark:hover:text-[#F1F5F9]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{tab.label}</span>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums leading-none ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-[#EDF4F8] text-[#58595B] dark:bg-[#192234] dark:text-[#94A3B8]'
                }`}
              >
                {tabCounts[tab.id]}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Barra de filtros locales */}
      <section
        aria-label="Filtros locales de operación"
        className="flex flex-wrap items-center gap-2.5 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-3 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]"
      >
        <MultiSelectFilter
          label="Mes"
          options={monthOptions}
          selected={selectedMeses}
          onChange={setSelectedMeses}
          searchPlaceholder="Buscar mes…"
          className="w-full sm:w-auto sm:min-w-[190px]"
        />

        <MultiSelectFilter
          label={activeTab === 'bidones' ? 'Bidón' : 'Unidad'}
          options={unitOrBidonOptions}
          selected={selectedUnidades}
          onChange={setSelectedUnidades}
          searchPlaceholder={activeTab === 'bidones' ? 'Buscar bidón…' : 'Buscar unidad…'}
          className="w-full sm:w-auto sm:min-w-[210px]"
        />

        <MultiSelectFilter
          label={activeTab === 'gastos' ? 'Tipo / Proveedor' : 'Tipo'}
          options={tipoOrProveedorOptions}
          selected={selectedTipos}
          onChange={setSelectedTipos}
          searchPlaceholder="Buscar tipo o proveedor…"
          className="w-full sm:w-auto sm:min-w-[210px]"
        />

        {hasActiveLocalFilters ? (
          <button
            type="button"
            onClick={handleClearFilters}
            className="inline-flex h-10 items-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-3 text-xs font-semibold text-[#58595B] transition-colors hover:bg-[#EDF4F8] hover:text-[#003557] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
          >
            Limpiar filtros
          </button>
        ) : null}
      </section>

      {/* Layout Split-View */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {/* Izquierda: Tabla cronológica descendente */}
        <div className="min-w-0 flex-1">
          {currentRowCount === 0 ? (
            <EmptyState
              title="Sin registros para los filtros actuales"
              description="Ajusta el horizonte de tiempo, la búsqueda global o los filtros locales para consultar movimientos."
              action={
                hasActiveLocalFilters ? (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="inline-flex h-10 items-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#003557] transition-colors hover:bg-[#EDF4F8] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9]"
                  >
                    Limpiar filtros locales
                  </button>
                ) : !readOnly ? (
                  <button
                    type="button"
                    onClick={handleOpenCreateModal}
                    className="inline-flex h-10 items-center gap-2 rounded-[4px] bg-[#003557] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#176180] dark:bg-[#1E7A9E]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{activeTabMeta.createLabel}</span>
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="min-w-0 flex-1 overflow-x-auto rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
              <div>
                {activeTab === 'combustible' ? (
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-[#003557] text-white dark:bg-[#0F273B]">
                      <tr>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                          Fecha
                        </th>
                        <th
                          className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${
                            drawerOpen ? 'hidden' : ''
                          }`}
                        >
                          Folio
                        </th>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">
                          Unidad
                        </th>
                        <th
                          className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B] ${
                            drawerOpen ? 'hidden' : ''
                          }`}
                        >
                          Chofer
                        </th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                          Litros
                        </th>
                        <th
                          className={`bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${
                            drawerOpen ? 'hidden' : ''
                          }`}
                        >
                          Precio
                        </th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                          Importe
                        </th>
                        <th
                          className={`bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${
                            drawerOpen ? 'hidden' : ''
                          }`}
                        >
                          Rend.
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(0,53,87,0.08)] dark:divide-[rgba(255,255,255,0.06)]">
                      {filteredCombustible.map((reg) => {
                        const metrics = calcFuelMetrics(reg);
                        const unidad = unitById.get(reg.ID_Unidad);
                        const isActive = activeCombustible?.ID_Registro === reg.ID_Registro;
                        return (
                          <tr
                            key={reg.ID_Registro}
                            onClick={() => setSelectedId(reg.ID_Registro)}
                            className={`cursor-pointer transition-colors hover:bg-[#EDF4F8]/70 dark:hover:bg-[#192234]/70 ${
                              isActive ? SPLIT_VIEW_ACTIVE_ROW_CLASS : ''
                            }`}
                          >
                            <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                              {formatShortDate(reg.Fecha)}
                            </td>
                            <td
                              className={`whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD] ${
                                drawerOpen ? 'hidden' : ''
                              }`}
                            >
                              {formatDisplayText(reg.Folio_Nota)}
                            </td>
                            <td className="max-w-[140px] truncate px-4 py-2.5 font-medium text-[#26292B] dark:text-[#F1F5F9]">
                              {formatUnidadLabel(unidad, reg.ID_Unidad)}
                            </td>
                            <td
                              className={`max-w-[130px] truncate px-4 py-2.5 text-[#58595B] dark:text-[#94A3B8] ${
                                drawerOpen ? 'hidden' : ''
                              }`}
                            >
                              {formatDisplayText(resolvePersonName(reg.ID_Chofer))}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">
                              {formatLiters(reg.Litros)}
                            </td>
                            <td
                              className={`whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-[#58595B] dark:text-[#94A3B8] ${
                                drawerOpen ? 'hidden' : ''
                              }`}
                            >
                              {formatCurrencyExactMXN(reg.Precio)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums">
                              {formatCurrencyMXN(metrics.importe, false)}
                            </td>
                            <td
                              className={`whitespace-nowrap px-4 py-2.5 text-right ${
                                drawerOpen ? 'hidden' : ''
                              }`}
                            >
                              {metrics.rendimiento !== null ? (
                                <span className="inline-flex items-center rounded-full bg-[#EDF4F8] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#003557] dark:bg-[#0F273B] dark:text-[#BAE6FD]">
                                  {formatNumber(metrics.rendimiento, 2)} km/L
                                </span>
                              ) : (
                                <span className="tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                                  —
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : null}

                {activeTab === 'gastos' ? (
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-[#003557] text-white dark:bg-[#0F273B]">
                      <tr>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                          Fecha
                        </th>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">
                          Unidad
                        </th>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                          Tipo
                        </th>
                        <th
                          className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B] ${
                            drawerOpen ? 'hidden' : ''
                          }`}
                        >
                          Proveedor
                        </th>
                        <th
                          className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${
                            drawerOpen ? 'hidden' : ''
                          }`}
                        >
                          Folio
                        </th>
                        <th
                          className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B] ${
                            drawerOpen ? 'hidden' : ''
                          }`}
                        >
                          Descripción
                        </th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                          Importe
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(0,53,87,0.08)] dark:divide-[rgba(255,255,255,0.06)]">
                      {filteredGastos.map((reg) => {
                        const unidad = unitById.get(reg.ID_Unidad);
                        const isActive = activeGasto?.ID_Registro === reg.ID_Registro;
                        return (
                          <tr
                            key={reg.ID_Registro}
                            onClick={() => setSelectedId(reg.ID_Registro)}
                            className={`cursor-pointer transition-colors hover:bg-[#EDF4F8]/70 dark:hover:bg-[#192234]/70 ${
                              isActive ? SPLIT_VIEW_ACTIVE_ROW_CLASS : ''
                            }`}
                          >
                            <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                              {formatShortDate(reg.Fecha)}
                            </td>
                            <td className="max-w-[130px] truncate px-4 py-2.5 font-medium text-[#26292B] dark:text-[#F1F5F9]">
                              {formatUnidadLabel(unidad, reg.ID_Unidad)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${getGastoTipoBadgeClass(
                                  reg.Tipo,
                                )}`}
                              >
                                {reg.Tipo}
                              </span>
                            </td>
                            <td
                              className={`max-w-[135px] truncate px-4 py-2.5 font-medium text-[#26292B] dark:text-[#F1F5F9] ${
                                drawerOpen ? 'hidden' : ''
                              }`}
                            >
                              {formatDisplayText(reg.Proveedor)}
                            </td>
                            <td
                              className={`whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD] ${
                                drawerOpen ? 'hidden' : ''
                              }`}
                            >
                              {formatDisplayText(reg.Folio_Documento)}
                            </td>
                            <td
                              className={`max-w-[130px] truncate px-4 py-2.5 text-[#58595B] dark:text-[#94A3B8] ${
                                drawerOpen ? 'hidden' : ''
                              }`}
                            >
                              {formatDisplayText(reg.Descripcion)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums">
                              {formatCurrencyMXN(reg.Importe, false)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : null}

                {activeTab === 'bidones' ? (
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-[#003557] text-white dark:bg-[#0F273B]">
                      <tr>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                          Fecha
                        </th>
                        <th
                          className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${
                            drawerOpen ? 'hidden' : ''
                          }`}
                        >
                          Folio
                        </th>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">
                          Bidón
                        </th>
                        <th
                          className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B] ${
                            drawerOpen ? 'hidden' : ''
                          }`}
                        >
                          Encargado
                        </th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                          Litros
                        </th>
                        <th
                          className={`bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${
                            drawerOpen ? 'hidden' : ''
                          }`}
                        >
                          Precio
                        </th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                          Importe
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(0,53,87,0.08)] dark:divide-[rgba(255,255,255,0.06)]">
                      {filteredBidones.map((reg) => {
                        const bidon = bidonById.get(reg.ID_Bidon);
                        const importe = Number((reg.Litros * reg.Precio).toFixed(2));
                        const isActive = activeBidon?.ID_Registro === reg.ID_Registro;
                        return (
                          <tr
                            key={reg.ID_Registro}
                            onClick={() => setSelectedId(reg.ID_Registro)}
                            className={`cursor-pointer transition-colors hover:bg-[#EDF4F8]/70 dark:hover:bg-[#192234]/70 ${
                              isActive ? SPLIT_VIEW_ACTIVE_ROW_CLASS : ''
                            }`}
                          >
                            <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                              {formatShortDate(reg.Fecha)}
                            </td>
                            <td
                              className={`whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD] ${
                                drawerOpen ? 'hidden' : ''
                              }`}
                            >
                              {formatDisplayText(reg.Folio_Nota)}
                            </td>
                            <td className="max-w-[165px] px-4 py-2.5">
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="truncate font-medium text-[#26292B] dark:text-[#F1F5F9]">
                                  {bidon ? `${bidon.Codigo} · ${bidon.Nombre}` : reg.ID_Bidon}
                                </span>
                                {bidon ? (
                                  <span className="inline-flex shrink-0 items-center rounded-full bg-[#EDF4F8] px-2 py-0.5 text-[10px] font-semibold text-[#003557] dark:bg-[#0F273B] dark:text-[#BAE6FD]">
                                    {bidon.Tipo_Bidon}
                                  </span>
                                ) : null}
                              </div>
                            </td>
                            <td
                              className={`max-w-[125px] truncate px-4 py-2.5 text-[#58595B] dark:text-[#94A3B8] ${
                                drawerOpen ? 'hidden' : ''
                              }`}
                            >
                              {formatDisplayText(resolvePersonName(reg.ID_Encargado))}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">
                              {formatLiters(reg.Litros)}
                            </td>
                            <td
                              className={`whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-[#58595B] dark:text-[#94A3B8] ${
                                drawerOpen ? 'hidden' : ''
                              }`}
                            >
                              {formatCurrencyExactMXN(reg.Precio)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums">
                              {formatCurrencyMXN(importe, false)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : null}

                {activeTab === 'mantenimiento' ? (
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-[#003557] text-white dark:bg-[#0F273B]">
                      <tr>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                          Fecha
                        </th>
                        <th
                          className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B] ${
                            drawerOpen ? 'hidden' : ''
                          }`}
                        >
                          Folio
                        </th>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">
                          Unidad
                        </th>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                          Tipo
                        </th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                          Odómetro
                        </th>
                        <th
                          className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B] ${
                            drawerOpen ? 'hidden' : ''
                          }`}
                        >
                          Taller
                        </th>
                        <th
                          className={`bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B] ${
                            drawerOpen ? 'hidden' : ''
                          }`}
                        >
                          Descripción
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(0,53,87,0.08)] dark:divide-[rgba(255,255,255,0.06)]">
                      {filteredMantenimientos.map((reg) => {
                        const unidad = unitById.get(reg.ID_Unidad);
                        const isActive = activeMantenimiento?.ID_Registro === reg.ID_Registro;
                        return (
                          <tr
                            key={reg.ID_Registro}
                            onClick={() => setSelectedId(reg.ID_Registro)}
                            className={`cursor-pointer transition-colors hover:bg-[#EDF4F8]/70 dark:hover:bg-[#192234]/70 ${
                              isActive ? SPLIT_VIEW_ACTIVE_ROW_CLASS : ''
                            }`}
                          >
                            <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                              {formatShortDate(reg.Fecha)}
                            </td>
                            <td
                              className={`whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD] ${
                                drawerOpen ? 'hidden' : ''
                              }`}
                            >
                              {formatDisplayText(reg.Folio)}
                            </td>
                            <td className="max-w-[140px] truncate px-4 py-2.5 font-medium text-[#26292B] dark:text-[#F1F5F9]">
                              {formatUnidadLabel(unidad, reg.ID_Unidad)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${getMantenimientoBadgeClass(
                                  reg.Tipo_Mantenimiento,
                                )}`}
                              >
                                {reg.Tipo_Mantenimiento}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">
                              {formatKm(reg.Km_Actual)}
                            </td>
                            <td
                              className={`max-w-[125px] truncate px-4 py-2.5 text-[#26292B] dark:text-[#F1F5F9] ${
                                drawerOpen ? 'hidden' : ''
                              }`}
                            >
                              {formatDisplayText(reg.Taller)}
                            </td>
                            <td
                              className={`max-w-[140px] truncate px-4 py-2.5 text-[#58595B] dark:text-[#94A3B8] ${
                                drawerOpen ? 'hidden' : ''
                              }`}
                            >
                              {formatDisplayText(reg.Descripcion)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : null}
              </div>
            </div>
          )}
        </div>

        {/* Derecha: SplitViewDrawer con ficha detallada */}
        {activeTab === 'combustible' && activeCombustible ? (
          <SplitViewDrawer
            open={drawerOpen}
            onClose={() => setSelectedId(null)}
            title={`Carga ${activeCombustible.Folio_Nota}`}
            subtitle={`${formatShortDate(activeCombustible.Fecha)} · ${formatUnidadLabel(
              unitById.get(activeCombustible.ID_Unidad),
              activeCombustible.ID_Unidad,
            )}`}
            badges={
              <>
                <span className="inline-flex items-center rounded-full bg-[#EDF4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#003557] dark:bg-[#0F273B] dark:text-[#BAE6FD]">
                  {unitById.get(activeCombustible.ID_Unidad)?.Tipo_Combustible ?? 'Combustible'}
                </span>
                {calcFuelMetrics(activeCombustible).rendimiento !== null ? (
                  <span className="inline-flex items-center rounded-full bg-[#499443]/15 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[#2E6B29] dark:bg-[#132A16] dark:text-[#86EFAC]">
                    {formatNumber(calcFuelMetrics(activeCombustible).rendimiento ?? 0, 2)} km/L
                  </span>
                ) : null}
              </>
            }
          >
            <dl className="divide-y divide-[rgba(0,53,87,0.08)] rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] text-xs dark:divide-[rgba(255,255,255,0.06)] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Fecha de carga</dt>
                <dd className="font-semibold tabular-nums">
                  {formatShortDate(activeCombustible.Fecha)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Folio de nota</dt>
                <dd className="font-semibold tabular-nums">{activeCombustible.Folio_Nota}</dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Unidad</dt>
                <dd className="text-right font-semibold">
                  {formatUnidadLabel(
                    unitById.get(activeCombustible.ID_Unidad),
                    activeCombustible.ID_Unidad,
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Chofer</dt>
                <dd className="text-right font-semibold">
                  {resolvePersonName(activeCombustible.ID_Chofer)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Litros cargados</dt>
                <dd className="font-semibold tabular-nums">
                  {formatLiters(activeCombustible.Litros)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Precio por litro</dt>
                <dd className="font-semibold tabular-nums">
                  {formatCurrencyExactMXN(activeCombustible.Precio)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Importe total</dt>
                <dd className="font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                  {formatCurrencyExactMXN(calcFuelMetrics(activeCombustible).importe, true)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Odómetro anterior</dt>
                <dd className="font-semibold tabular-nums">
                  {formatKm(activeCombustible.Km_Anterior)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Odómetro actual</dt>
                <dd className="font-semibold tabular-nums">
                  {formatKm(activeCombustible.Km_Actual)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Recorrido del período</dt>
                <dd className="font-semibold tabular-nums">
                  {formatKm(calcFuelMetrics(activeCombustible).recorrido)}
                </dd>
              </div>
            </dl>

            {!readOnly ? (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setModalState({
                      type: 'combustible',
                      initialData: activeCombustible,
                    })
                  }
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#003557] transition-colors hover:bg-[#EDF4F8] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      tab: 'combustible',
                      id: activeCombustible.ID_Registro,
                      label: `la carga ${activeCombustible.Folio_Nota}`,
                    })
                  }
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[4px] border border-[#C62828]/30 bg-[#C62828]/10 px-3 text-xs font-semibold text-[#C62828] transition-colors hover:bg-[#C62828] hover:text-white dark:border-[#FCA5A5]/20 dark:bg-[#2D1216] dark:text-[#FCA5A5] dark:hover:bg-[#C62828] dark:hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Eliminar</span>
                </button>
              </div>
            ) : null}
          </SplitViewDrawer>
        ) : null}

        {activeTab === 'gastos' && activeGasto ? (
          <SplitViewDrawer
            open={drawerOpen}
            onClose={() => setSelectedId(null)}
            title={`${activeGasto.Tipo} · ${activeGasto.Proveedor}`}
            subtitle={`${formatShortDate(activeGasto.Fecha)} · ${formatUnidadLabel(
              unitById.get(activeGasto.ID_Unidad),
              activeGasto.ID_Unidad,
            )}`}
            badges={
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getGastoTipoBadgeClass(
                  activeGasto.Tipo,
                )}`}
              >
                {activeGasto.Tipo}
              </span>
            }
          >
            <dl className="divide-y divide-[rgba(0,53,87,0.08)] rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] text-xs dark:divide-[rgba(255,255,255,0.06)] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Fecha</dt>
                <dd className="font-semibold tabular-nums">
                  {formatShortDate(activeGasto.Fecha)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Unidad</dt>
                <dd className="text-right font-semibold">
                  {formatUnidadLabel(
                    unitById.get(activeGasto.ID_Unidad),
                    activeGasto.ID_Unidad,
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="shrink-0 text-[#58595B] dark:text-[#94A3B8]">Proveedor</dt>
                <dd className="min-w-0 break-words text-right font-semibold">
                  {formatDisplayText(activeGasto.Proveedor)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="shrink-0 text-[#58595B] dark:text-[#94A3B8]">Folio de documento</dt>
                <dd className="min-w-0 break-words font-semibold tabular-nums">
                  {formatDisplayText(activeGasto.Folio_Documento)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="shrink-0 text-[#58595B] dark:text-[#94A3B8]">Comprobante</dt>
                <dd className="min-w-0 text-right font-semibold">
                  <AttachmentBadge
                    value={activeGasto.Documento}
                    urlLabel="Ver comprobante"
                    emptyLabel="Sin comprobante"
                  />
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Importe</dt>
                <dd className="font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                  {formatCurrencyExactMXN(activeGasto.Importe, true)}
                </dd>
              </div>
              <div className="flex flex-col gap-1 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Descripción</dt>
                <dd className="leading-5 text-[#26292B] dark:text-[#F1F5F9]">
                  {activeGasto.Descripcion || '—'}
                </dd>
              </div>
            </dl>

            {!readOnly ? (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setModalState({
                      type: 'gastos',
                      initialData: activeGasto,
                    })
                  }
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#003557] transition-colors hover:bg-[#EDF4F8] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      tab: 'gastos',
                      id: activeGasto.ID_Registro,
                      label: `el gasto ${activeGasto.Folio_Documento || activeGasto.Proveedor}`,
                    })
                  }
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[4px] border border-[#C62828]/30 bg-[#C62828]/10 px-3 text-xs font-semibold text-[#C62828] transition-colors hover:bg-[#C62828] hover:text-white dark:border-[#FCA5A5]/20 dark:bg-[#2D1216] dark:text-[#FCA5A5] dark:hover:bg-[#C62828] dark:hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Eliminar</span>
                </button>
              </div>
            ) : null}
          </SplitViewDrawer>
        ) : null}

        {activeTab === 'bidones' && activeBidon ? (
          <SplitViewDrawer
            open={drawerOpen}
            onClose={() => setSelectedId(null)}
            title={`Recarga ${activeBidon.Folio_Nota}`}
            subtitle={`${formatShortDate(activeBidon.Fecha)} · ${
              bidonById.get(activeBidon.ID_Bidon)?.Nombre ?? activeBidon.ID_Bidon
            }`}
            badges={
              bidonById.get(activeBidon.ID_Bidon) ? (
                <span className="inline-flex items-center rounded-full bg-[#EDF4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#003557] dark:bg-[#0F273B] dark:text-[#BAE6FD]">
                  {bidonById.get(activeBidon.ID_Bidon)?.Tipo_Bidon}
                </span>
              ) : null
            }
          >
            <dl className="divide-y divide-[rgba(0,53,87,0.08)] rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] text-xs dark:divide-[rgba(255,255,255,0.06)] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Fecha de recarga</dt>
                <dd className="font-semibold tabular-nums">
                  {formatShortDate(activeBidon.Fecha)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Folio de nota</dt>
                <dd className="font-semibold tabular-nums">{activeBidon.Folio_Nota}</dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Bidón</dt>
                <dd className="text-right font-semibold">
                  {(() => {
                    const b = bidonById.get(activeBidon.ID_Bidon);
                    return b ? `${b.Codigo} · ${b.Nombre}` : activeBidon.ID_Bidon;
                  })()}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Encargado</dt>
                <dd className="text-right font-semibold">
                  {resolvePersonName(activeBidon.ID_Encargado)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Litros</dt>
                <dd className="font-semibold tabular-nums">
                  {formatLiters(activeBidon.Litros)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Precio por litro</dt>
                <dd className="font-semibold tabular-nums">
                  {formatCurrencyExactMXN(activeBidon.Precio)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Importe total</dt>
                <dd className="font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                  {formatCurrencyExactMXN(activeBidon.Litros * activeBidon.Precio, true)}
                </dd>
              </div>
            </dl>

            {!readOnly ? (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setModalState({
                      type: 'bidones',
                      initialData: activeBidon,
                    })
                  }
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#003557] transition-colors hover:bg-[#EDF4F8] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      tab: 'bidones',
                      id: activeBidon.ID_Registro,
                      label: `la recarga ${activeBidon.Folio_Nota}`,
                    })
                  }
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[4px] border border-[#C62828]/30 bg-[#C62828]/10 px-3 text-xs font-semibold text-[#C62828] transition-colors hover:bg-[#C62828] hover:text-white dark:border-[#FCA5A5]/20 dark:bg-[#2D1216] dark:text-[#FCA5A5] dark:hover:bg-[#C62828] dark:hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Eliminar</span>
                </button>
              </div>
            ) : null}
          </SplitViewDrawer>
        ) : null}

        {activeTab === 'mantenimiento' && activeMantenimiento ? (
          <SplitViewDrawer
            open={drawerOpen}
            onClose={() => setSelectedId(null)}
            title={`Servicio ${activeMantenimiento.Folio}`}
            subtitle={`${formatShortDate(activeMantenimiento.Fecha)} · ${formatUnidadLabel(
              unitById.get(activeMantenimiento.ID_Unidad),
              activeMantenimiento.ID_Unidad,
            )}`}
            badges={
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getMantenimientoBadgeClass(
                  activeMantenimiento.Tipo_Mantenimiento,
                )}`}
              >
                {activeMantenimiento.Tipo_Mantenimiento}
              </span>
            }
          >
            <dl className="divide-y divide-[rgba(0,53,87,0.08)] rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] text-xs dark:divide-[rgba(255,255,255,0.06)] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Fecha de servicio</dt>
                <dd className="font-semibold tabular-nums">
                  {formatShortDate(activeMantenimiento.Fecha)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Folio</dt>
                <dd className="font-semibold tabular-nums">{activeMantenimiento.Folio}</dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Unidad</dt>
                <dd className="text-right font-semibold">
                  {formatUnidadLabel(
                    unitById.get(activeMantenimiento.ID_Unidad),
                    activeMantenimiento.ID_Unidad,
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Odómetro al servicio</dt>
                <dd className="font-semibold tabular-nums">
                  {formatKm(activeMantenimiento.Km_Actual)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="shrink-0 text-[#58595B] dark:text-[#94A3B8]">Taller</dt>
                <dd className="min-w-0 break-words text-right font-semibold">
                  {formatDisplayText(activeMantenimiento.Taller)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3 py-2.5">
                <dt className="shrink-0 text-[#58595B] dark:text-[#94A3B8]">Factura / Comprobante</dt>
                <dd className="min-w-0 text-right font-semibold tabular-nums">
                  <AttachmentBadge
                    value={activeMantenimiento.Factura}
                    urlLabel="Ver factura"
                    emptyLabel="Sin factura"
                  />
                </dd>
              </div>
              <div className="flex flex-col gap-1 px-3 py-2.5">
                <dt className="text-[#58595B] dark:text-[#94A3B8]">Descripción de trabajos</dt>
                <dd className="leading-5 text-[#26292B] dark:text-[#F1F5F9]">
                  {activeMantenimiento.Descripcion || '—'}
                </dd>
              </div>
            </dl>

            {!readOnly ? (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setModalState({
                      type: 'mantenimiento',
                      initialData: activeMantenimiento,
                    })
                  }
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#003557] transition-colors hover:bg-[#EDF4F8] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      tab: 'mantenimiento',
                      id: activeMantenimiento.ID_Registro,
                      label: `el mantenimiento ${activeMantenimiento.Folio}`,
                    })
                  }
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[4px] border border-[#C62828]/30 bg-[#C62828]/10 px-3 text-xs font-semibold text-[#C62828] transition-colors hover:bg-[#C62828] hover:text-white dark:border-[#FCA5A5]/20 dark:bg-[#2D1216] dark:text-[#FCA5A5] dark:hover:bg-[#C62828] dark:hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Eliminar</span>
                </button>
              </div>
            ) : null}
          </SplitViewDrawer>
        ) : null}
      </div>

      {/* Modales CRUD reales */}
      <CombustibleModal
        open={modalState.type === 'combustible'}
        onClose={() => setModalState({ type: 'closed' })}
        initialData={modalState.type === 'combustible' ? modalState.initialData : null}
        defaultUnitId={modalState.type === 'combustible' ? modalState.defaultUnitId : undefined}
      />

      <GastoModal
        open={modalState.type === 'gastos'}
        onClose={() => setModalState({ type: 'closed' })}
        initialData={modalState.type === 'gastos' ? modalState.initialData : null}
        defaultUnitId={modalState.type === 'gastos' ? modalState.defaultUnitId : undefined}
      />

      <BidonRegistroModal
        open={modalState.type === 'bidones'}
        onClose={() => setModalState({ type: 'closed' })}
        initialData={modalState.type === 'bidones' ? modalState.initialData : null}
        defaultBidonId={modalState.type === 'bidones' ? modalState.defaultBidonId : undefined}
      />

      <MantenimientoModal
        open={modalState.type === 'mantenimiento'}
        onClose={() => setModalState({ type: 'closed' })}
        initialData={modalState.type === 'mantenimiento' ? modalState.initialData : null}
        defaultUnitId={
          modalState.type === 'mantenimiento' ? modalState.defaultUnitId : undefined
        }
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
        title="Confirmar eliminación"
        description={
          deleteTarget
            ? `¿Seguro que deseas eliminar ${deleteTarget.label}? Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Eliminar"
        variant="danger"
        loading={isDeleting}
      />
    </div>
  );
}
