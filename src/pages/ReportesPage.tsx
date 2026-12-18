import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import {
  MultiSelectFilter,
  type MultiSelectOption,
} from '../kit';
import { RAZONES_SOCIALES, TIPOS_UNIDAD } from '../constants/catalogs';
import { REFERENCE_CUTOFF_DATE, useAppContext } from '../context/AppContext';
import type { RazonSocial, TipoUnidad } from '../types';
import {
  buildMonthsEndingAt,
  calcComparativePivotReport,
  calcExpensesDetailedReport,
  calcExpensesSummaryReport,
  calcFuelDetailedReport,
  calcFuelSummaryReport,
  toIsoDateString,
  toMonthKey,
  type ComparativeGroupBy,
  type ReportCategory,
  type ReportModality,
} from '../utils/calculations';
import {
  formatCurrencyExactMXN,
  formatLiters,
  formatMonthKey,
  formatNumber,
  formatPercent,
  formatShortDate,
} from '../utils/formatters';

const MODALITY_LABELS: Record<ReportModality, string> = {
  resumen: 'Resumen',
  detallado: 'Detallado',
  trimestral: 'Comparativo Trimestral (3M)',
  semestral: 'Comparativo Semestral (6M)',
};

const TIPO_UNIDAD_OPTIONS: readonly MultiSelectOption<TipoUnidad>[] = TIPOS_UNIDAD.map(
  (tipo) => ({ value: tipo, label: tipo }),
);

const RAZON_SOCIAL_OPTIONS: readonly MultiSelectOption<RazonSocial>[] = RAZONES_SOCIALES.map(
  (razon) => ({ value: razon, label: razon }),
);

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

export function ReportesPage(): React.JSX.Element {
  const { data, effectiveUser, pushToast } = useAppContext();

  const defaultEndIso = toIsoDateString(REFERENCE_CUTOFF_DATE);
  const defaultStartIso = toIsoDateString(
    new Date(REFERENCE_CUTOFF_DATE.getFullYear(), REFERENCE_CUTOFF_DATE.getMonth() - 2, 1),
  );
  const defaultClosingMonth = toMonthKey(REFERENCE_CUTOFF_DATE);

  const [category, setCategory] = useState<ReportCategory>('combustible');
  const [modality, setModality] = useState<ReportModality>('resumen');
  const [startIso, setStartIso] = useState<string>(defaultStartIso);
  const [endIso, setEndIso] = useState<string>(defaultEndIso);
  const [closingMonth, setClosingMonth] = useState<string>(defaultClosingMonth);
  const [scope, setScope] = useState<'all' | 'unit'>('all');
  const [selectedUnitId, setSelectedUnitId] = useState<string>(
    () => data.unidades[0]?.ID_Unidad ?? '',
  );
  const [unitSearch, setUnitSearch] = useState<string>('');
  const [filterTipos, setFilterTipos] = useState<TipoUnidad[]>([]);
  const [filterRazones, setFilterRazones] = useState<RazonSocial[]>([]);
  const [comparativeGroupBy, setComparativeGroupBy] =
    useState<ComparativeGroupBy>('unidad');

  const isComparative = modality === 'trimestral' || modality === 'semestral';

  const matchingUnitsForSelector = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    return data.unidades
      .filter((u) => {
        if (filterTipos.length > 0 && !filterTipos.includes(u.Tipo_Unidad)) {
          return false;
        }
        if (filterRazones.length > 0 && !filterRazones.includes(u.Razon_Social)) {
          return false;
        }
        if (!q) {
          return true;
        }
        return (
          u.Codigo.toLowerCase().includes(q) ||
          u.Modelo.toLowerCase().includes(q) ||
          u.Placas.toLowerCase().includes(q)
        );
      })
      .slice()
      .sort((a, b) => a.Codigo.localeCompare(b.Codigo, 'es-MX', { numeric: true }));
  }, [data.unidades, filterTipos, filterRazones, unitSearch]);

  const effectiveUnitId = useMemo(() => {
    if (matchingUnitsForSelector.some((u) => u.ID_Unidad === selectedUnitId)) {
      return selectedUnitId;
    }
    return matchingUnitsForSelector[0]?.ID_Unidad ?? '';
  }, [matchingUnitsForSelector, selectedUnitId]);

  const scopedUnits = useMemo(() => {
    const base = data.unidades.filter((u) => {
      if (filterTipos.length > 0 && !filterTipos.includes(u.Tipo_Unidad)) {
        return false;
      }
      if (filterRazones.length > 0 && !filterRazones.includes(u.Razon_Social)) {
        return false;
      }
      return true;
    });

    if (scope === 'unit') {
      return base.filter((u) => u.ID_Unidad === effectiveUnitId);
    }
    return base;
  }, [data.unidades, filterTipos, filterRazones, scope, effectiveUnitId]);

  const selectedUnit = useMemo(
    () => data.unidades.find((u) => u.ID_Unidad === effectiveUnitId) ?? null,
    [data.unidades, effectiveUnitId],
  );

  const fuelSummary = useMemo(
    () =>
      category === 'combustible' && modality === 'resumen'
        ? calcFuelSummaryReport(scopedUnits, data.registrosCombustible, startIso, endIso)
        : null,
    [category, modality, scopedUnits, data.registrosCombustible, startIso, endIso],
  );

  const fuelDetailed = useMemo(
    () =>
      category === 'combustible' && modality === 'detallado'
        ? calcFuelDetailedReport(
            scopedUnits,
            data.choferes,
            data.registrosCombustible,
            startIso,
            endIso,
          )
        : null,
    [
      category,
      modality,
      scopedUnits,
      data.choferes,
      data.registrosCombustible,
      startIso,
      endIso,
    ],
  );

  const expensesSummary = useMemo(
    () =>
      category === 'gastos' && modality === 'resumen'
        ? calcExpensesSummaryReport(scopedUnits, data.registrosGastos, startIso, endIso)
        : null,
    [category, modality, scopedUnits, data.registrosGastos, startIso, endIso],
  );

  const expensesDetailed = useMemo(
    () =>
      category === 'gastos' && modality === 'detallado'
        ? calcExpensesDetailedReport(scopedUnits, data.registrosGastos, startIso, endIso)
        : null,
    [category, modality, scopedUnits, data.registrosGastos, startIso, endIso],
  );

  const comparativePivot = useMemo(
    () =>
      isComparative
        ? calcComparativePivotReport(
            scopedUnits,
            data.registrosCombustible,
            data.registrosGastos,
            category,
            closingMonth,
            modality === 'trimestral' ? 3 : 6,
            comparativeGroupBy,
          )
        : null,
    [
      isComparative,
      scopedUnits,
      data.registrosCombustible,
      data.registrosGastos,
      category,
      closingMonth,
      modality,
      comparativeGroupBy,
    ],
  );

  const comparativeRangeMeta = useMemo(() => {
    if (!isComparative) {
      return null;
    }
    return buildMonthsEndingAt(closingMonth, modality === 'trimestral' ? 3 : 6);
  }, [isComparative, closingMonth, modality]);

  const reportTitle = `${
    category === 'combustible' ? 'Reporte de Combustible' : 'Reporte de Gastos'
  } — ${MODALITY_LABELS[modality]}`;

  const scopeLabel =
    scope === 'unit' && selectedUnit
      ? `${selectedUnit.Codigo} — ${selectedUnit.Modelo}`
      : `Toda la flotilla (${scopedUnits.length} unidades)`;

  const dateRangeLabel = comparativeRangeMeta
    ? `${formatMonthKey(comparativeRangeMeta.months[0])} a ${formatMonthKey(
        comparativeRangeMeta.months[comparativeRangeMeta.months.length - 1],
      )}`
    : `${formatShortDate(startIso)} al ${formatShortDate(endIso)}`;

  const handlePrintPdf = (): void => {
    window.print();
  };

  const handleExportCsv = (): void => {
    const slugCat = category === 'combustible' ? 'combustible' : 'gastos';
    const slugMod = modality;
    const filename = `cecasa_reporte_${slugCat}_${slugMod}.csv`;

    if (fuelSummary) {
      downloadCsvFile(
        filename,
        [
          'Código',
          'Modelo',
          'Tipo_Unidad',
          'Razón_Social',
          'Cargas',
          'Litros',
          'Importe_MXN',
          'Recorrido_km',
          'Rendimiento_km_L',
          'Presupuesto_MXN',
          'Desviación_MXN',
          'Participación_%',
        ],
        fuelSummary.rows.map((r) => [
          r.unidad.Codigo,
          r.unidad.Modelo,
          r.unidad.Tipo_Unidad,
          r.unidad.Razon_Social,
          r.cargas,
          r.litros.toFixed(2),
          r.importe.toFixed(2),
          r.recorrido,
          r.rendimientoPromedio !== null ? r.rendimientoPromedio.toFixed(2) : '',
          r.presupuestoPeriodo.toFixed(2),
          r.desviacionMXN.toFixed(2),
          r.participacionPct.toFixed(1),
        ]),
      );
      pushToast('success', 'CSV exportado', `${fuelSummary.rows.length} unidades exportadas.`);
      return;
    }

    if (fuelDetailed) {
      downloadCsvFile(
        filename,
        [
          'Fecha',
          'Folio_Nota',
          'Código',
          'Modelo',
          'Chofer',
          'Litros',
          'Precio_MXN',
          'Importe_MXN',
          'Km_Anterior',
          'Km_Actual',
          'Recorrido_km',
          'Rendimiento_km_L',
        ],
        fuelDetailed.rows.map((r) => [
          r.registro.Fecha,
          r.registro.Folio_Nota,
          r.unidad?.Codigo ?? r.registro.ID_Unidad,
          r.unidad?.Modelo ?? '',
          r.choferNombre,
          r.registro.Litros.toFixed(2),
          r.registro.Precio.toFixed(2),
          r.importe.toFixed(2),
          r.registro.Km_Anterior,
          r.registro.Km_Actual,
          r.recorrido,
          r.rendimiento !== null ? r.rendimiento.toFixed(2) : '',
        ]),
      );
      pushToast('success', 'CSV exportado', `${fuelDetailed.rows.length} cargas exportadas.`);
      return;
    }

    if (expensesSummary) {
      downloadCsvFile(
        filename,
        ['Agrupación', 'Concepto', 'Registros', 'Importe_MXN', 'Participación_%'],
        [
          ...expensesSummary.byUnit.map((r) => [
            'Por Unidad',
            `${r.unidad.Codigo} — ${r.unidad.Modelo}`,
            r.registros,
            r.importe.toFixed(2),
            r.participacionPct.toFixed(1),
          ]),
          ...expensesSummary.byTipo.map((r) => [
            'Por Tipo de Gasto',
            r.tipo,
            r.registros,
            r.importe.toFixed(2),
            r.participacionPct.toFixed(1),
          ]),
        ],
      );
      pushToast('success', 'CSV exportado', 'Resumen de gastos exportado.');
      return;
    }

    if (expensesDetailed) {
      downloadCsvFile(
        filename,
        [
          'Fecha',
          'Folio_Documento',
          'Código',
          'Modelo',
          'Tipo_Gasto',
          'Proveedor',
          'Descripción',
          'Importe_MXN',
        ],
        expensesDetailed.rows.map((r) => [
          r.gasto.Fecha,
          r.gasto.Folio_Documento,
          r.unidad?.Codigo ?? r.gasto.ID_Unidad,
          r.unidad?.Modelo ?? '',
          r.gasto.Tipo,
          r.gasto.Proveedor,
          r.gasto.Descripcion,
          r.importe.toFixed(2),
        ]),
      );
      pushToast(
        'success',
        'CSV exportado',
        `${expensesDetailed.rows.length} gastos exportados.`,
      );
      return;
    }

    if (comparativePivot) {
      downloadCsvFile(
        filename,
        [
          comparativePivot.groupBy === 'tipo' ? 'Tipo de Gasto' : 'Unidad',
          'Detalle',
          ...comparativePivot.months.map((m) => formatMonthKey(m)),
          'Total_MXN',
          'Promedio_Mensual_MXN',
          'Participación_%',
        ],
        comparativePivot.rows.map((r) => [
          r.label,
          r.secondaryLabel,
          ...comparativePivot.months.map((m) => (r.monthlyTotals[m] ?? 0).toFixed(2)),
          r.total.toFixed(2),
          r.promedioMensual.toFixed(2),
          r.participacionPct.toFixed(1),
        ]),
      );
      pushToast(
        'success',
        'CSV exportado',
        `Comparativo ${comparativePivot.periodMonths}M exportado.`,
      );
    }
  };

  const hasData = Boolean(
    (fuelSummary && fuelSummary.rows.length > 0) ||
      (fuelDetailed && fuelDetailed.rows.length > 0) ||
      (expensesSummary &&
        (expensesSummary.byUnit.length > 0 || expensesSummary.byTipo.length > 0)) ||
      (expensesDetailed && expensesDetailed.rows.length > 0) ||
      (comparativePivot && comparativePivot.rows.length > 0),
  );

  return (
    <div className="flex min-w-0 flex-col gap-5 overflow-x-hidden font-sans">
      <style>{`
        @media print {
          @page {
            size: landscape;
            margin: 10mm;
          }
          html,
          body {
            background: #FFFFFF !important;
            color: #26292B !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .no-print,
          aside,
          header {
            display: none !important;
          }
          main {
            padding: 0 !important;
            overflow: visible !important;
          }
          .report-sheet {
            border: 0 !important;
            background: #FFFFFF !important;
            color: #26292B !important;
            padding: 0 !important;
          }
          .report-sheet * {
            color-adjust: exact;
          }
          .report-sheet table {
            font-size: 10px !important;
          }
          .report-sheet thead th {
            background-color: #003557 !important;
            color: #FFFFFF !important;
          }
          .report-sheet th,
          .report-sheet td {
            color: #26292B !important;
            border-color: rgba(0, 53, 87, 0.16) !important;
          }
          .report-sheet .report-scroll {
            overflow: visible !important;
          }
        }
      `}</style>

      {/* Cabecera de pantalla */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#176180] dark:text-[#38BDF8]">
            DOCUMENTACIÓN Y AUDITORÍA
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-[#003557] sm:text-2xl dark:text-[#F1F5F9]">
            Centro de Reportes PDF y CSV
          </h1>
          <p className="mt-1 text-xs text-[#58595B] sm:text-sm dark:text-[#94A3B8]">
            Emisión directa de reportes de Combustible y Gastos (Resumen, Detallado, Trimestral 3M y Semestral 6M).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!hasData}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#26292B] transition-colors hover:bg-[#EDF4F8] disabled:opacity-50 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            disabled={!hasData}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-[4px] bg-[#003557] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#176180] disabled:opacity-50 dark:bg-[#1E7A9E] dark:hover:bg-[#176180]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Imprimir / Guardar PDF</span>
          </button>
        </div>
      </div>

      {/* Barra de controles */}
      <section
        aria-label="Configuración del reporte"
        className="no-print flex flex-col gap-3 rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-4 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]"
      >
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* 1. Categoría */}
          <div className="lg:col-span-3">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-[#58595B] dark:text-[#94A3B8]">
              1. Categoría
            </span>
            <div
              role="group"
              aria-label="Categoría de reporte"
              className="grid grid-cols-2 gap-1 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-1 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#0B0F19]"
            >
              {(['combustible', 'gastos'] as const).map((item) => {
                const active = category === item;
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(item)}
                    className={`h-8 rounded-[4px] px-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#003557] text-white dark:bg-[#1E7A9E]'
                        : 'text-[#58595B] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                    }`}
                  >
                    {item === 'combustible' ? 'Combustible' : 'Gastos'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Modalidad */}
          <div className="lg:col-span-5">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-[#58595B] dark:text-[#94A3B8]">
              2. Modalidad
            </span>
            <div
              role="group"
              aria-label="Modalidad del reporte"
              className="grid grid-cols-2 gap-1 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-1 sm:grid-cols-4 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#0B0F19]"
            >
              {(
                [
                  { id: 'resumen', label: 'Resumen' },
                  { id: 'detallado', label: 'Detallado' },
                  { id: 'trimestral', label: 'Trimestral (3M)' },
                  { id: 'semestral', label: 'Semestral (6M)' },
                ] as const
              ).map((item) => {
                const active = modality === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setModality(item.id)}
                    className={`h-8 whitespace-nowrap rounded-[4px] px-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#003557] text-white dark:bg-[#1E7A9E]'
                        : 'text-[#58595B] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Rango / Mes de cierre */}
          <div className="lg:col-span-4">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-[#58595B] dark:text-[#94A3B8]">
              {isComparative ? '3. Mes de cierre' : '3. Rango de fechas'}
            </span>
            {isComparative ? (
              <input
                type="month"
                aria-label="Mes de cierre"
                value={closingMonth}
                onChange={(e) => setClosingMonth(e.target.value || defaultClosingMonth)}
                className="h-10 w-full rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-3 text-xs font-medium tabular-nums text-[#26292B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9]"
              />
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="date"
                  aria-label="Fecha Inicio"
                  value={startIso}
                  onChange={(e) => setStartIso(e.target.value)}
                  className="h-10 w-full min-w-[140px] rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-2.5 text-xs tabular-nums text-[#26292B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9]"
                />
                <input
                  type="date"
                  aria-label="Fecha Fin"
                  value={endIso}
                  onChange={(e) => setEndIso(e.target.value)}
                  className="h-10 w-full min-w-[140px] rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-2.5 text-xs tabular-nums text-[#26292B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9]"
                />
              </div>
            )}
          </div>
        </div>

        {/* Segunda fila: Alcance y filtros opcionales */}
        <div className="flex flex-wrap items-end gap-3 border-t border-[rgba(0,53,87,0.08)] pt-3 dark:border-[rgba(255,255,255,0.06)]">
          <div>
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#58595B] dark:text-[#94A3B8]">
              4. Alcance
            </span>
            <div className="inline-flex h-10 items-center rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-1 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#0B0F19]">
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`h-8 rounded-[4px] px-3 text-xs font-semibold transition-colors ${
                  scope === 'all'
                    ? 'bg-[#003557] text-white dark:bg-[#1E7A9E]'
                    : 'text-[#58595B] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                Toda la flotilla
              </button>
              <button
                type="button"
                onClick={() => setScope('unit')}
                className={`h-8 rounded-[4px] px-3 text-xs font-semibold transition-colors ${
                  scope === 'unit'
                    ? 'bg-[#003557] text-white dark:bg-[#1E7A9E]'
                    : 'text-[#58595B] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                Unidad específica
              </button>
            </div>
          </div>

          {scope === 'unit' ? (
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label
                  htmlFor="report-unit-search"
                  className="mb-1 block text-[11px] font-medium text-[#58595B] dark:text-[#94A3B8]"
                >
                  Buscar código / modelo
                </label>
                <input
                  id="report-unit-search"
                  type="text"
                  value={unitSearch}
                  onChange={(e) => setUnitSearch(e.target.value)}
                  placeholder="Ej. C-04, Hilux…"
                  className="h-10 w-44 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-2.5 text-xs text-[#26292B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9]"
                />
              </div>
              <div>
                <label
                  htmlFor="report-unit-select"
                  className="mb-1 block text-[11px] font-medium text-[#58595B] dark:text-[#94A3B8]"
                >
                  Unidad
                </label>
                <select
                  id="report-unit-select"
                  value={effectiveUnitId}
                  onChange={(e) => setSelectedUnitId(e.target.value)}
                  className="h-10 min-w-[220px] rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-2.5 text-xs text-[#26292B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9]"
                >
                  {matchingUnitsForSelector.length === 0 ? (
                    <option value="">Sin unidades coincidentes</option>
                  ) : (
                    matchingUnitsForSelector.map((u) => (
                      <option key={u.ID_Unidad} value={u.ID_Unidad}>
                        {u.Codigo} — {u.Modelo}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
          ) : null}

          <MultiSelectFilter
            label="Tipo de Unidad"
            options={TIPO_UNIDAD_OPTIONS}
            selected={filterTipos}
            onChange={setFilterTipos}
            searchPlaceholder="Filtrar tipo…"
          />

          <MultiSelectFilter
            label="Razón Social"
            options={RAZON_SOCIAL_OPTIONS}
            selected={filterRazones}
            onChange={setFilterRazones}
            searchPlaceholder="Filtrar razón…"
          />

          {isComparative && category === 'gastos' ? (
            <div>
              <span className="mb-1 block text-[11px] font-medium text-[#58595B] dark:text-[#94A3B8]">
                Agrupar comparativo por
              </span>
              <div className="inline-flex h-10 items-center rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-1 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#0B0F19]">
                <button
                  type="button"
                  onClick={() => setComparativeGroupBy('unidad')}
                  className={`h-8 rounded-[4px] px-2.5 text-xs font-semibold transition-colors ${
                    comparativeGroupBy === 'unidad'
                      ? 'bg-[#003557] text-white dark:bg-[#1E7A9E]'
                      : 'text-[#58595B] dark:text-[#94A3B8]'
                  }`}
                >
                  Por Unidad
                </button>
                <button
                  type="button"
                  onClick={() => setComparativeGroupBy('tipo')}
                  className={`h-8 rounded-[4px] px-2.5 text-xs font-semibold transition-colors ${
                    comparativeGroupBy === 'tipo'
                      ? 'bg-[#003557] text-white dark:bg-[#1E7A9E]'
                      : 'text-[#58595B] dark:text-[#94A3B8]'
                  }`}
                >
                  Por Tipo de Gasto
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Vista previa institucional del reporte (Modo Claro forzado en hoja) */}
      <article className="report-sheet rounded-xl border border-[rgba(0,53,87,0.15)] bg-[#FFFFFF] p-6 text-[#26292B]">
        {/* Encabezado institucional del reporte */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#003557] pb-4">
          <div className="flex items-center gap-3">
            <img
              src={`${import.meta.env.BASE_URL}logo-cecasa.png`}
              alt="CECASA"
              className="h-11 w-auto object-contain"
            />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#176180]">
                Maquinaria CECASA · Control de Flotilla
              </p>
              <h2 className="text-lg font-bold text-[#003557]">{reportTitle}</h2>
              <p className="text-xs text-[#58595B]">Alcance: {scopeLabel}</p>
            </div>
          </div>

          <div className="text-right text-xs tabular-nums text-[#58595B]">
            <p className="font-semibold text-[#26292B]">Período: {dateRangeLabel}</p>
            <p>Emitido por: {effectiveUser?.NOMBRE_COMPLETO ?? 'Sistema CECASA'}</p>
            <p>Fecha de corte: {formatShortDate(toIsoDateString(REFERENCE_CUTOFF_DATE))}</p>
          </div>
        </header>

        {!hasData ? (
          <div className="py-10">
            <EmptyState
              title="Sin movimientos para el reporte seleccionado"
              description="Ajusta el rango de fechas, mes de cierre, alcance o filtros de unidad para generar la vista previa."
            />
          </div>
        ) : null}

        {/* VARIANTE 1: Combustible Resumen */}
        {fuelSummary && fuelSummary.rows.length > 0 ? (
          <div className="mt-5 flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-3">
                <p className="text-[11px] font-medium text-[#58595B]">Total Litros</p>
                <p className="mt-0.5 text-base font-bold tabular-nums text-[#003557]">
                  {formatLiters(fuelSummary.totalLitros)}
                </p>
              </div>
              <div className="rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-3">
                <p className="text-[11px] font-medium text-[#58595B]">Importe Total</p>
                <p className="mt-0.5 text-base font-bold tabular-nums text-[#003557]">
                  {formatCurrencyExactMXN(fuelSummary.totalImporte)}
                </p>
              </div>
              <div className="rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-3">
                <p className="text-[11px] font-medium text-[#58595B]">
                  Presupuesto Período ({formatNumber(fuelSummary.weeks, 1)} sem)
                </p>
                <p className="mt-0.5 text-base font-bold tabular-nums text-[#26292B]">
                  {formatCurrencyExactMXN(fuelSummary.totalPresupuesto)}
                </p>
              </div>
              <div className="rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-3">
                <p className="text-[11px] font-medium text-[#58595B]">Desviación Neta</p>
                <p
                  className={`mt-0.5 text-base font-bold tabular-nums ${
                    fuelSummary.totalDesviacion > 0 ? 'text-[#C62828]' : 'text-[#499443]'
                  }`}
                >
                  {fuelSummary.totalDesviacion > 0 ? '+' : ''}
                  {formatCurrencyExactMXN(fuelSummary.totalDesviacion)}
                </p>
              </div>
            </div>

            <div className="report-scroll overflow-x-auto rounded-lg border border-[rgba(0,53,87,0.12)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#003557] text-white">
                  <tr>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Unidad</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Cargas</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Litros</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Importe</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Recorrido</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Rend. Prom.</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Presupuesto</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Desviación</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">% Part.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(0,53,87,0.08)]">
                  {fuelSummary.rows.map((row) => (
                    <tr key={row.unidad.ID_Unidad}>
                      <td className="px-3 py-2">
                        <span className="font-semibold text-[#003557]">{row.unidad.Codigo}</span>{' '}
                        <span className="text-[#58595B]">— {row.unidad.Modelo}</span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{row.cargas}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                        {formatLiters(row.litros)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {formatCurrencyExactMXN(row.importe)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatNumber(row.recorrido)} km
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {row.rendimientoPromedio !== null
                          ? `${formatNumber(row.rendimientoPromedio, 2)} km/L`
                          : '—'}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatCurrencyExactMXN(row.presupuestoPeriodo)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-semibold tabular-nums ${
                          row.desviacionMXN > 0 ? 'text-[#C62828]' : 'text-[#499443]'
                        }`}
                      >
                        {row.desviacionMXN > 0 ? '+' : ''}
                        {formatCurrencyExactMXN(row.desviacionMXN)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatPercent(row.participacionPct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-[#003557] bg-[#EDF4F8] font-bold text-[#003557]">
                  <tr>
                    <td className="px-3 py-2.5">Gran Total ({fuelSummary.rows.length} uds.)</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {fuelSummary.totalCargas}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">
                      {formatLiters(fuelSummary.totalLitros)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {formatCurrencyExactMXN(fuelSummary.totalImporte)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {formatNumber(fuelSummary.totalRecorrido)} km
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">—</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {formatCurrencyExactMXN(fuelSummary.totalPresupuesto)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {fuelSummary.totalDesviacion > 0 ? '+' : ''}
                      {formatCurrencyExactMXN(fuelSummary.totalDesviacion)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">100.0%</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        ) : null}

        {/* VARIANTE 2: Combustible Detallado */}
        {fuelDetailed && fuelDetailed.rows.length > 0 ? (
          <div className="mt-5 flex flex-col gap-5">
            <div className="report-scroll overflow-x-auto rounded-lg border border-[rgba(0,53,87,0.12)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#003557] text-white">
                  <tr>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Fecha</th>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Folio</th>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Unidad</th>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Chofer</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Litros</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Precio/L</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Importe</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Km Ant.</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Km Act.</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Rend.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(0,53,87,0.08)]">
                  {fuelDetailed.rows.map((row) => (
                    <tr key={row.registro.ID_Registro}>
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                        {formatShortDate(row.registro.Fecha)}
                      </td>
                      <td className="px-3 py-2 font-medium tabular-nums">
                        {row.registro.Folio_Nota || '—'}
                      </td>
                      <td className="px-3 py-2">
                        <span className="font-semibold text-[#003557]">
                          {row.unidad?.Codigo ?? row.registro.ID_Unidad}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-[#58595B]">{row.choferNombre}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                        {formatLiters(row.registro.Litros)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatCurrencyExactMXN(row.registro.Precio)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {formatCurrencyExactMXN(row.importe)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatNumber(row.registro.Km_Anterior)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatNumber(row.registro.Km_Actual)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {row.rendimiento !== null
                          ? `${formatNumber(row.rendimiento, 2)} km/L`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-[#003557] bg-[#EDF4F8] font-bold text-[#003557]">
                  <tr>
                    <td colSpan={4} className="px-3 py-2.5">
                      Gran Total ({fuelDetailed.grandTotalCargas} cargas)
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">
                      {formatLiters(fuelDetailed.grandTotalLitros)}
                    </td>
                    <td className="px-3 py-2.5 text-right">—</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {formatCurrencyExactMXN(fuelDetailed.grandTotalImporte)}
                    </td>
                    <td colSpan={2} className="px-3 py-2.5 text-right tabular-nums">
                      Recorrido: {formatNumber(fuelDetailed.grandTotalRecorrido)} km
                    </td>
                    <td className="px-3 py-2.5 text-right">—</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {fuelDetailed.unitSubtotals.length > 1 ? (
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#003557]">
                  Subtotales por Unidad
                </h3>
                <div className="report-scroll overflow-x-auto rounded-lg border border-[rgba(0,53,87,0.12)]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-[#003557] text-white">
                      <tr>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Unidad</th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Cargas</th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Litros</th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Recorrido</th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Subtotal MXN</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(0,53,87,0.08)]">
                      {fuelDetailed.unitSubtotals.map((sub) => (
                        <tr key={sub.unidadId}>
                          <td className="px-3 py-1.5 font-medium">
                            {sub.codigo} — {sub.modelo}
                          </td>
                          <td className="px-3 py-1.5 text-right tabular-nums">{sub.cargas}</td>
                          <td className="px-3 py-1.5 text-right whitespace-nowrap tabular-nums">
                            {formatLiters(sub.litros)}
                          </td>
                          <td className="px-3 py-1.5 text-right tabular-nums">
                            {formatNumber(sub.recorrido)} km
                          </td>
                          <td className="px-3 py-1.5 text-right font-semibold tabular-nums">
                            {formatCurrencyExactMXN(sub.importe)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* VARIANTE 3: Gastos Resumen */}
        {expensesSummary &&
        (expensesSummary.byUnit.length > 0 || expensesSummary.byTipo.length > 0) ? (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#003557]">
                Resumen por Unidad
              </h3>
              <div className="report-scroll overflow-x-auto rounded-lg border border-[rgba(0,53,87,0.12)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-[#003557] text-white">
                    <tr>
                      <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Unidad</th>
                      <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Reg.</th>
                      <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Importe</th>
                      <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">% Part.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(0,53,87,0.08)]">
                    {expensesSummary.byUnit.map((row) => (
                      <tr key={row.unidad.ID_Unidad}>
                        <td className="px-3 py-2">
                          <span className="font-semibold text-[#003557]">
                            {row.unidad.Codigo}
                          </span>{' '}
                          <span className="text-[#58595B]">— {row.unidad.Modelo}</span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{row.registros}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          {formatCurrencyExactMXN(row.importe)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatPercent(row.participacionPct)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t-2 border-[#003557] bg-[#EDF4F8] font-bold text-[#003557]">
                    <tr>
                      <td className="px-3 py-2">Total General</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {expensesSummary.totalRegistros}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatCurrencyExactMXN(expensesSummary.totalImporte)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">100.0%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#003557]">
                Resumen por Tipo de Gasto
              </h3>
              <div className="report-scroll overflow-x-auto rounded-lg border border-[rgba(0,53,87,0.12)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-[#003557] text-white">
                    <tr>
                      <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Tipo de Gasto</th>
                      <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Reg.</th>
                      <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Importe</th>
                      <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">% Part.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(0,53,87,0.08)]">
                    {expensesSummary.byTipo.map((row) => (
                      <tr key={row.tipo}>
                        <td className="px-3 py-2 font-semibold text-[#26292B]">{row.tipo}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{row.registros}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          {formatCurrencyExactMXN(row.importe)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatPercent(row.participacionPct)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t-2 border-[#003557] bg-[#EDF4F8] font-bold text-[#003557]">
                    <tr>
                      <td className="px-3 py-2">Total General</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {expensesSummary.totalRegistros}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatCurrencyExactMXN(expensesSummary.totalImporte)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">100.0%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        ) : null}

        {/* VARIANTE 4: Gastos Detallado */}
        {expensesDetailed && expensesDetailed.rows.length > 0 ? (
          <div className="mt-5 flex flex-col gap-5">
            <div className="report-scroll overflow-x-auto rounded-lg border border-[rgba(0,53,87,0.12)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#003557] text-white">
                  <tr>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Fecha</th>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Folio</th>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Unidad</th>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Tipo</th>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Proveedor</th>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Descripción</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Importe</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(0,53,87,0.08)]">
                  {expensesDetailed.rows.map((row) => (
                    <tr key={row.gasto.ID_Registro}>
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                        {formatShortDate(row.gasto.Fecha)}
                      </td>
                      <td className="px-3 py-2 font-medium tabular-nums">
                        {row.gasto.Folio_Documento || '—'}
                      </td>
                      <td className="px-3 py-2 font-semibold text-[#003557]">
                        {row.unidad?.Codigo ?? row.gasto.ID_Unidad}
                      </td>
                      <td className="px-3 py-2">{row.gasto.Tipo}</td>
                      <td className="px-3 py-2 text-[#58595B]">{row.gasto.Proveedor}</td>
                      <td className="px-3 py-2">{row.gasto.Descripcion}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {formatCurrencyExactMXN(row.importe)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-[#003557] bg-[#EDF4F8] font-bold text-[#003557]">
                  <tr>
                    <td colSpan={6} className="px-3 py-2.5">
                      Gran Total ({expensesDetailed.grandTotalRegistros} registros)
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {formatCurrencyExactMXN(expensesDetailed.grandTotalImporte)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {expensesDetailed.unitSubtotals.length > 1 ? (
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#003557]">
                  Subtotales por Unidad
                </h3>
                <div className="report-scroll overflow-x-auto rounded-lg border border-[rgba(0,53,87,0.12)]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-[#003557] text-white">
                      <tr>
                        <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">Unidad</th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Registros</th>
                        <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Subtotal MXN</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(0,53,87,0.08)]">
                      {expensesDetailed.unitSubtotals.map((sub) => (
                        <tr key={sub.unidadId}>
                          <td className="px-3 py-1.5 font-medium">
                            {sub.codigo} — {sub.modelo}
                          </td>
                          <td className="px-3 py-1.5 text-right tabular-nums">
                            {sub.registros}
                          </td>
                          <td className="px-3 py-1.5 text-right font-semibold tabular-nums">
                            {formatCurrencyExactMXN(sub.importe)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* VARIANTES 5-8: Comparativo Trimestral (3M) y Semestral (6M) */}
        {comparativePivot && comparativePivot.rows.length > 0 ? (
          <div className="mt-5 report-scroll overflow-x-auto rounded-lg border border-[rgba(0,53,87,0.12)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-[#003557] text-white">
                <tr>
                  <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white">
                    {comparativePivot.groupBy === 'tipo' ? 'Tipo de Gasto' : 'Unidad'}
                  </th>
                  {comparativePivot.months.map((m) => (
                    <th key={m} className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] tabular-nums text-white">
                      {formatMonthKey(m)}
                    </th>
                  ))}
                  <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Total</th>
                  {comparativePivot.periodMonths === 6 ? (
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">Prom. Mensual</th>
                  ) : (
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white">% Part.</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(0,53,87,0.08)]">
                {comparativePivot.rows.map((row) => (
                  <tr key={row.key}>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-[#003557]">{row.label}</div>
                      <div className="text-[11px] text-[#58595B]">{row.secondaryLabel}</div>
                    </td>
                    {comparativePivot.months.map((m) => (
                      <td key={m} className="px-3 py-2 text-right tabular-nums">
                        {formatCurrencyExactMXN(row.monthlyTotals[m] ?? 0)}
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right font-bold tabular-nums text-[#003557]">
                      {formatCurrencyExactMXN(row.total)}
                    </td>
                    {comparativePivot.periodMonths === 6 ? (
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatCurrencyExactMXN(row.promedioMensual)}
                      </td>
                    ) : (
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatPercent(row.participacionPct)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-[#003557] bg-[#EDF4F8] font-bold text-[#003557]">
                <tr>
                  <td className="px-3 py-2.5">Gran Total ({comparativePivot.rows.length})</td>
                  {comparativePivot.months.map((m) => (
                    <td key={m} className="px-3 py-2.5 text-right tabular-nums">
                      {formatCurrencyExactMXN(comparativePivot.totalsByMonth[m] ?? 0)}
                    </td>
                  ))}
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {formatCurrencyExactMXN(comparativePivot.grandTotal)}
                  </td>
                  {comparativePivot.periodMonths === 6 ? (
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {formatCurrencyExactMXN(comparativePivot.grandPromedioMensual)}
                    </td>
                  ) : (
                    <td className="px-3 py-2.5 text-right tabular-nums">100.0%</td>
                  )}
                </tr>
              </tfoot>
            </table>
          </div>
        ) : null}
      </article>
    </div>
  );
}
