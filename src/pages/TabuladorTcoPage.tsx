import { Fragment, useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { useAppContext } from '../context/AppContext';
import type { TipoUnidad } from '../types';
import {
  calcMonthlyPivot,
  calcUnitTcoSummary,
  isDateInRange,
  toIsoDateString,
  type MonthlyPivotGroup,
  type TcoGroupSummary,
  type TcoSemaforo,
} from '../utils/calculations';
import {
  formatCurrencyMXN,
  formatLiters,
  formatMonthKey,
  formatPercent,
  formatShortDate,
} from '../utils/formatters';

type TabuladorTab = 'tco' | 'gastos' | 'combustible';

const TAB_LABELS: Record<TabuladorTab, string> = {
  tco: 'Matriz TCO y Renovación',
  gastos: 'Matriz Mensual de Gastos',
  combustible: 'Resumen de Combustible',
};

const GROUP_LABELS: Record<TipoUnidad, string> = {
  Ligera: 'Unidades Ligeras',
  Pesada: 'Maquinaria Pesada',
  Camiones: 'Camiones',
};

const TCO_SEMAFORO_CLASSES: Record<TcoSemaforo, string> = {
  Conservar:
    'bg-[#499443]/15 text-[#499443] border border-[#499443]/30 dark:bg-[#132A19] dark:text-[#86EFAC]',
  Revisar:
    'bg-[#D97706]/15 text-[#D97706] border border-[#D97706]/30 dark:bg-[#2B1E0A] dark:text-[#FCD34D]',
  'Evaluar Renovación':
    'bg-[#C62828]/15 text-[#C62828] border border-[#C62828]/30 dark:bg-[#2D1216] dark:text-[#FCA5A5]',
  'Sin valuar':
    'bg-[#64748B]/15 text-[#58595B] border border-[#64748B]/25 dark:bg-[#1E293B] dark:text-[#94A3B8]',
};

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, rows: Array<Array<string | number>>): void {
  const csvBody = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function TabuladorTcoPage(): React.JSX.Element {
  const { data, filteredUnidades, periodRange, horizon, pushToast } = useAppContext();

  const [activeTab, setActiveTab] = useState<TabuladorTab>('tco');
  const [showZeroMovement, setShowZeroMovement] = useState<boolean>(false);

  const rawTcoSummary = useMemo(
    () =>
      calcUnitTcoSummary(
        filteredUnidades,
        data.registrosCombustible,
        data.registrosGastos,
        data.seguros,
        periodRange,
      ),
    [
      filteredUnidades,
      data.registrosCombustible,
      data.registrosGastos,
      data.seguros,
      periodRange,
    ],
  );

  const visibleTco = useMemo(() => {
    const groups: TcoGroupSummary[] = [];
    for (const group of rawTcoSummary.groups) {
      const rows = showZeroMovement
        ? group.rows
        : group.rows.filter((r) => r.totalAcumulado > 0);
      if (rows.length === 0) {
        continue;
      }
      const subtotalValuacion = rows.reduce((acc, r) => acc + r.valuacionBase, 0);
      const subtotalCombustible = Number(
        rows.reduce((acc, r) => acc + r.gastoCombustible, 0).toFixed(2),
      );
      const subtotalReparaciones = Number(
        rows.reduce((acc, r) => acc + r.gastoReparaciones, 0).toFixed(2),
      );
      const subtotalSeguros = Number(
        rows.reduce((acc, r) => acc + r.costoSeguroPeriodo, 0).toFixed(2),
      );
      const subtotalAcumulado = Number(
        (subtotalCombustible + subtotalReparaciones + subtotalSeguros).toFixed(2),
      );
      const subtotalRatio =
        subtotalValuacion > 0
          ? Number(((subtotalAcumulado / subtotalValuacion) * 100).toFixed(1))
          : null;

      groups.push({
        tipoUnidad: group.tipoUnidad,
        rows,
        subtotalValuacion,
        subtotalCombustible,
        subtotalReparaciones,
        subtotalSeguros,
        subtotalAcumulado,
        subtotalRatio,
      });
    }

    const grandTotalValuacion = groups.reduce((acc, g) => acc + g.subtotalValuacion, 0);
    const grandTotalCombustible = Number(
      groups.reduce((acc, g) => acc + g.subtotalCombustible, 0).toFixed(2),
    );
    const grandTotalReparaciones = Number(
      groups.reduce((acc, g) => acc + g.subtotalReparaciones, 0).toFixed(2),
    );
    const grandTotalSeguros = Number(
      groups.reduce((acc, g) => acc + g.subtotalSeguros, 0).toFixed(2),
    );
    const grandTotalAcumulado = Number(
      (grandTotalCombustible + grandTotalReparaciones + grandTotalSeguros).toFixed(2),
    );
    const grandTotalRatio =
      grandTotalValuacion > 0
        ? Number(((grandTotalAcumulado / grandTotalValuacion) * 100).toFixed(1))
        : null;

    return {
      groups,
      grandTotalValuacion,
      grandTotalCombustible,
      grandTotalReparaciones,
      grandTotalSeguros,
      grandTotalAcumulado,
      grandTotalRatio,
    };
  }, [rawTcoSummary, showZeroMovement]);

  const rawGastosPivot = useMemo(
    () =>
      calcMonthlyPivot(
        filteredUnidades,
        data.registrosCombustible,
        data.registrosGastos,
        periodRange,
        'gastos',
      ),
    [filteredUnidades, data.registrosCombustible, data.registrosGastos, periodRange],
  );

  const rawFuelPivot = useMemo(
    () =>
      calcMonthlyPivot(
        filteredUnidades,
        data.registrosCombustible,
        data.registrosGastos,
        periodRange,
        'combustible',
      ),
    [filteredUnidades, data.registrosCombustible, data.registrosGastos, periodRange],
  );

  const litersByUnit = useMemo(() => {
    const map = new Map<string, number>();
    for (const reg of data.registrosCombustible) {
      if (!isDateInRange(reg.Fecha, periodRange)) {
        continue;
      }
      const litros = Number.isFinite(reg.Litros) && reg.Litros > 0 ? reg.Litros : 0;
      map.set(reg.ID_Unidad, (map.get(reg.ID_Unidad) ?? 0) + litros);
    }
    return map;
  }, [data.registrosCombustible, periodRange]);

  const filterPivotGroups = (groups: MonthlyPivotGroup[]): MonthlyPivotGroup[] => {
    if (showZeroMovement) {
      return groups;
    }
    return groups
      .map((group) => ({
        ...group,
        rows: group.rows.filter((r) => r.importeTotal > 0),
      }))
      .filter((group) => group.rows.length > 0);
  };

  const visibleGastosGroups = useMemo(
    () => filterPivotGroups(rawGastosPivot.groups),
    [rawGastosPivot.groups, showZeroMovement],
  );

  const visibleFuelGroups = useMemo(
    () => filterPivotGroups(rawFuelPivot.groups),
    [rawFuelPivot.groups, showZeroMovement],
  );

  const startIso = toIsoDateString(periodRange.start);
  const endIso = toIsoDateString(periodRange.end);

  const handleExportCsv = (): void => {
    const dateStamp = `${startIso}_${endIso}`;

    if (activeTab === 'tco') {
      const csvRows: Array<Array<string | number>> = [
        [
          'Grupo',
          'Código',
          'Modelo',
          'Valuación Base (MXN)',
          'Combustible (MXN)',
          'Gastos / Rep. (MXN)',
          `Seguro (período ${horizon}) (MXN)`,
          'Total TCO (MXN)',
          'Ratio (%)',
          'Semáforo',
        ],
      ];

      for (const group of visibleTco.groups) {
        const groupLabel = GROUP_LABELS[group.tipoUnidad];
        for (const row of group.rows) {
          csvRows.push([
            groupLabel,
            row.unidad.Codigo,
            row.unidad.Modelo,
            row.valuacionBase,
            row.gastoCombustible,
            row.gastoReparaciones,
            row.costoSeguroPeriodo,
            row.totalAcumulado,
            row.ratioGastoValor ?? '',
            row.semaforo,
          ]);
        }
        csvRows.push([
          `Subtotal ${groupLabel}`,
          '',
          '',
          group.subtotalValuacion,
          group.subtotalCombustible,
          group.subtotalReparaciones,
          group.subtotalSeguros,
          group.subtotalAcumulado,
          group.subtotalRatio ?? '',
          '',
        ]);
      }

      csvRows.push([
        'GRAN TOTAL',
        '',
        '',
        visibleTco.grandTotalValuacion,
        visibleTco.grandTotalCombustible,
        visibleTco.grandTotalReparaciones,
        visibleTco.grandTotalSeguros,
        visibleTco.grandTotalAcumulado,
        visibleTco.grandTotalRatio ?? '',
        '',
      ]);

      downloadCsvFile(`CECASA_Tabulador_TCO_${horizon}_${dateStamp}.csv`, csvRows);
      pushToast('success', 'CSV exportado', `${TAB_LABELS[activeTab]} descargada correctamente.`);
      return;
    }

    if (activeTab === 'gastos') {
      const months = rawGastosPivot.months;
      const csvRows: Array<Array<string | number>> = [
        [
          'Grupo',
          'Código',
          'Modelo',
          ...months.map((m) => formatMonthKey(m)),
          'Promedio Mensual (MXN)',
          'Total Período (MXN)',
        ],
      ];

      for (const group of visibleGastosGroups) {
        const groupLabel = GROUP_LABELS[group.tipoUnidad];
        for (const row of group.rows) {
          csvRows.push([
            groupLabel,
            row.unidad.Codigo,
            row.unidad.Modelo,
            ...months.map((m) => row.monthlyTotals[m] ?? 0),
            row.promedioMensual,
            row.importeTotal,
          ]);
        }
        csvRows.push([
          `Subtotal ${groupLabel}`,
          '',
          '',
          ...months.map((m) => group.subtotalByMonth[m] ?? 0),
          group.subtotalPromedioMensual,
          group.subtotalTotal,
        ]);
      }

      csvRows.push([
        'GRAN TOTAL',
        '',
        '',
        ...months.map((m) => rawGastosPivot.grandTotalByMonth[m] ?? 0),
        rawGastosPivot.grandTotalPromedioMensual,
        rawGastosPivot.grandTotal,
      ]);

      downloadCsvFile(`CECASA_Matriz_Gastos_${horizon}_${dateStamp}.csv`, csvRows);
      pushToast('success', 'CSV exportado', `${TAB_LABELS[activeTab]} descargada correctamente.`);
      return;
    }

    const months = rawFuelPivot.months;
    const csvRows: Array<Array<string | number>> = [
      [
        'Grupo',
        'Código',
        'Modelo',
        ...months.map((m) => formatMonthKey(m)),
        'Litros Período',
        'Promedio Mensual (MXN)',
        'Total Período (MXN)',
      ],
    ];

    let grandTotalLitros = 0;
    for (const group of visibleFuelGroups) {
      const groupLabel = GROUP_LABELS[group.tipoUnidad];
      let groupLitros = 0;
      for (const row of group.rows) {
        const unitLitros = Number((litersByUnit.get(row.unidad.ID_Unidad) ?? 0).toFixed(1));
        groupLitros += unitLitros;
        csvRows.push([
          groupLabel,
          row.unidad.Codigo,
          row.unidad.Modelo,
          ...months.map((m) => row.monthlyTotals[m] ?? 0),
          unitLitros,
          row.promedioMensual,
          row.importeTotal,
        ]);
      }
      grandTotalLitros += groupLitros;
      csvRows.push([
        `Subtotal ${groupLabel}`,
        '',
        '',
        ...months.map((m) => group.subtotalByMonth[m] ?? 0),
        Number(groupLitros.toFixed(1)),
        group.subtotalPromedioMensual,
        group.subtotalTotal,
      ]);
    }

    csvRows.push([
      'GRAN TOTAL',
      '',
      '',
      ...months.map((m) => rawFuelPivot.grandTotalByMonth[m] ?? 0),
      Number(grandTotalLitros.toFixed(1)),
      rawFuelPivot.grandTotalPromedioMensual,
      rawFuelPivot.grandTotal,
    ]);

    downloadCsvFile(`CECASA_Resumen_Combustible_${horizon}_${dateStamp}.csv`, csvRows);
    pushToast('success', 'CSV exportado', `${TAB_LABELS[activeTab]} descargada correctamente.`);
  };

  const handlePrint = (): void => {
    window.print();
  };

  const totalFuelLitersVisible = useMemo(() => {
    let sum = 0;
    for (const group of visibleFuelGroups) {
      for (const row of group.rows) {
        sum += litersByUnit.get(row.unidad.ID_Unidad) ?? 0;
      }
    }
    return sum;
  }, [visibleFuelGroups, litersByUnit]);

  return (
    <div className="flex min-w-0 flex-col gap-6 overflow-x-hidden font-sans">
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
          .print-table-wrapper {
            border-color: rgba(0, 53, 87, 0.25) !important;
            background: #FFFFFF !important;
          }
          .print-table-scroll {
            overflow: visible !important;
          }
          .print-table-wrapper table {
            font-size: 10px !important;
          }
          .print-table-wrapper th,
          .print-table-wrapper td {
            color: #26292B !important;
          }
          .print-table-wrapper thead th {
            background-color: #003557 !important;
            color: #FFFFFF !important;
          }
        }
      `}</style>

      {/* Encabezado institucional solo visible en impresión */}
      <div className="hidden items-center justify-between border-b border-[#003557]/25 pb-4 print:flex">
        <div className="flex items-center gap-3">
          <img
            src={`${import.meta.env.BASE_URL}logo-cecasa.png`}
            alt="CECASA"
            className="h-10 w-auto object-contain"
          />
          <div>
            <h1 className="text-base font-bold text-[#003557]">
              Maquinaria CECASA — Tabulador TCO
            </h1>
            <p className="text-xs font-medium text-[#58595B]">
              {TAB_LABELS[activeTab]}
            </p>
          </div>
        </div>
        <div className="text-right text-xs tabular-nums text-[#58595B]">
          <p className="font-semibold text-[#26292B]">Horizonte {horizon}</p>
          <p>
            {formatShortDate(startIso)} al {formatShortDate(endIso)}
          </p>
        </div>
      </div>

      {/* Encabezado de pantalla */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#176180] dark:text-[#38BDF8]">
            ANÁLISIS FINANCIERO Y EFICIENCIA
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-[#003557] sm:text-2xl dark:text-[#F1F5F9]">
            Tabulador TCO y Matrices Mensuales
          </h1>
          <p className="mt-1 text-xs tabular-nums text-[#58595B] sm:text-sm dark:text-[#94A3B8]">
            Horizonte {horizon} ({formatShortDate(startIso)} al {formatShortDate(endIso)}) · TCO acumulado:{' '}
            {formatCurrencyMXN(visibleTco.grandTotalAcumulado)} · Ratio global:{' '}
            {formatPercent(visibleTco.grandTotalRatio)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3 text-xs font-medium text-[#58595B] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] dark:text-[#94A3B8]">
            <input
              type="checkbox"
              checked={showZeroMovement}
              onChange={(e) => setShowZeroMovement(e.target.checked)}
              className="h-3.5 w-3.5 rounded-[4px] accent-[#003557] dark:accent-[#1E7A9E]"
            />
            <span>Mostrar sin movimiento</span>
          </label>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[rgba(0,53,87,0.18)] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#003557] transition-colors hover:bg-[#EDF4F8] dark:border-[rgba(255,255,255,0.12)] dark:bg-[#121826] dark:text-[#BAE6FD] dark:hover:bg-[#192234]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex h-9 items-center gap-1.5 rounded-[4px] bg-[#003557] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#176180] dark:bg-[#1E7A9E] dark:hover:bg-[#176180]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Imprimir / Exportar PDF</span>
          </button>
        </div>
      </div>

      {/* Sub-tabs segmentados */}
      <div
        role="tablist"
        aria-label="Vistas del Tabulador TCO"
        className="no-print inline-flex w-fit flex-wrap items-center gap-1 rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] p-1 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]"
      >
        {(Object.keys(TAB_LABELS) as TabuladorTab[]).map((tabKey) => {
          const isActive = activeTab === tabKey;
          return (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tabKey)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
                isActive
                  ? 'bg-[#003557] text-white dark:bg-[#1E7A9E]'
                  : 'text-[#58595B] hover:bg-[#EDF4F8] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:bg-[#192234] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {TAB_LABELS[tabKey]}
            </button>
          );
        })}
      </div>

      {/* Contenido de pestaña activa */}
      {activeTab === 'tco' ? (
        visibleTco.groups.length === 0 ? (
          <EmptyState
            title="Sin movimiento TCO en el período"
            description="No hay unidades con costos acumulados en el horizonte activo. Activa 'Mostrar sin movimiento' para visualizar todas las unidades."
          />
        ) : (
          <div className="print-table-wrapper overflow-hidden rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
            <div className="print-table-scroll overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#003557] text-white dark:bg-[#0F273B]">
                  <tr>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Unidad</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Valuación Base</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Combustible</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Gastos / Rep.</th>
                    <th
                      className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]"
                      title={`Seguro prorrateado al horizonte ${horizon} según vigencia anualizada`}
                    >
                      Seguro (período)
                    </th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Total TCO</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Ratio</th>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Semáforo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(0,53,87,0.08)] dark:divide-[rgba(255,255,255,0.06)]">
                  {visibleTco.groups.map((group) => (
                    <Fragment key={group.tipoUnidad}>
                      <tr className="bg-[#EDF4F8] dark:bg-[#192234]">
                        <td
                          colSpan={8}
                          className="px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[#003557] dark:text-[#BAE6FD]"
                        >
                          {GROUP_LABELS[group.tipoUnidad]} ({group.rows.length})
                        </td>
                      </tr>
                      {group.rows.map((row) => (
                        <tr
                          key={row.unidad.ID_Unidad}
                          className="hover:bg-[#EDF4F8]/50 dark:hover:bg-[#192234]/50"
                        >
                          <td className="px-4 py-2.5 font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                            <span className="tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                              {row.unidad.Codigo}
                            </span>{' '}
                            <span className="font-normal text-[#58595B] dark:text-[#94A3B8]">
                              {row.unidad.Modelo}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                            {formatCurrencyMXN(row.valuacionBase, false)}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                            {formatCurrencyMXN(row.gastoCombustible, false)}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                            {formatCurrencyMXN(row.gastoReparaciones, false)}
                          </td>
                          <td
                            className="px-4 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]"
                            title={`Anualizado: ${formatCurrencyMXN(row.costoSeguroAnual, false)} · Período (${horizon}): ${formatCurrencyMXN(row.costoSeguroPeriodo, false)}`}
                          >
                            {formatCurrencyMXN(row.costoSeguroPeriodo, false)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                            {formatCurrencyMXN(row.totalAcumulado, false)}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                            {formatPercent(row.ratioGastoValor)}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${TCO_SEMAFORO_CLASSES[row.semaforo]}`}
                            >
                              {row.semaforo}
                            </span>
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-[#F6F9FB] font-semibold dark:bg-[#0F172A]">
                        <td className="px-4 py-2.5 text-[#003557] dark:text-[#BAE6FD]">
                          Subtotal {GROUP_LABELS[group.tipoUnidad]}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatCurrencyMXN(group.subtotalValuacion, false)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatCurrencyMXN(group.subtotalCombustible, false)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatCurrencyMXN(group.subtotalReparaciones, false)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatCurrencyMXN(group.subtotalSeguros, false)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                          {formatCurrencyMXN(group.subtotalAcumulado, false)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatPercent(group.subtotalRatio)}
                        </td>
                        <td className="px-4 py-2.5" />
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#003557]/30 bg-[#EDF4F8] font-bold dark:border-[#1E7A9E]/40 dark:bg-[#0F273B]">
                    <td className="px-4 py-3 text-[#003557] dark:text-white">GRAN TOTAL</td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#003557] dark:text-white">
                      {formatCurrencyMXN(visibleTco.grandTotalValuacion, false)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#003557] dark:text-white">
                      {formatCurrencyMXN(visibleTco.grandTotalCombustible, false)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#003557] dark:text-white">
                      {formatCurrencyMXN(visibleTco.grandTotalReparaciones, false)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#003557] dark:text-white">
                      {formatCurrencyMXN(visibleTco.grandTotalSeguros, false)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#003557] dark:text-white">
                      {formatCurrencyMXN(visibleTco.grandTotalAcumulado, false)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#003557] dark:text-white">
                      {formatPercent(visibleTco.grandTotalRatio)}
                    </td>
                    <td className="px-4 py-3" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )
      ) : activeTab === 'gastos' ? (
        visibleGastosGroups.length === 0 ? (
          <EmptyState
            title="Sin gastos registrados en el período"
            description="No hay unidades con gastos o reparaciones en el horizonte activo. Activa 'Mostrar sin movimiento' para ver el padrón completo."
          />
        ) : (
          <div className="print-table-wrapper overflow-hidden rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
            <div className="print-table-scroll overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#003557] text-white dark:bg-[#0F273B]">
                  <tr>
                    <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Unidad</th>
                    {rawGastosPivot.months.map((m) => (
                      <th key={m} className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] tabular-nums text-white dark:bg-[#0F273B]">
                        {formatMonthKey(m)}
                      </th>
                    ))}
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Prom. Mensual</th>
                    <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Total Período</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(0,53,87,0.08)] dark:divide-[rgba(255,255,255,0.06)]">
                  {visibleGastosGroups.map((group) => (
                    <Fragment key={group.tipoUnidad}>
                      <tr className="bg-[#EDF4F8] dark:bg-[#192234]">
                        <td
                          colSpan={rawGastosPivot.months.length + 3}
                          className="px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[#003557] dark:text-[#BAE6FD]"
                        >
                          {GROUP_LABELS[group.tipoUnidad]} ({group.rows.length})
                        </td>
                      </tr>
                      {group.rows.map((row) => (
                        <tr
                          key={row.unidad.ID_Unidad}
                          className="hover:bg-[#EDF4F8]/50 dark:hover:bg-[#192234]/50"
                        >
                          <td className="px-4 py-2.5 font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                            <span className="tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                              {row.unidad.Codigo}
                            </span>{' '}
                            <span className="font-normal text-[#58595B] dark:text-[#94A3B8]">
                              {row.unidad.Modelo}
                            </span>
                          </td>
                          {rawGastosPivot.months.map((m) => {
                            const val = row.monthlyTotals[m] ?? 0;
                            return (
                              <td
                                key={m}
                                className={`px-3 py-2.5 text-right tabular-nums ${
                                  val === 0
                                    ? 'text-[#58595B]/50 dark:text-[#94A3B8]/40'
                                    : 'text-[#26292B] dark:text-[#F1F5F9]'
                                }`}
                              >
                                {formatCurrencyMXN(val, false)}
                              </td>
                            );
                          })}
                          <td className="px-4 py-2.5 text-right tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                            {formatCurrencyMXN(row.promedioMensual, false)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                            {formatCurrencyMXN(row.importeTotal, false)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-[#F6F9FB] font-semibold dark:bg-[#0F172A]">
                        <td className="px-4 py-2.5 text-[#003557] dark:text-[#BAE6FD]">
                          Subtotal {GROUP_LABELS[group.tipoUnidad]}
                        </td>
                        {rawGastosPivot.months.map((m) => (
                          <td
                            key={m}
                            className="px-3 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]"
                          >
                            {formatCurrencyMXN(group.subtotalByMonth[m] ?? 0, false)}
                          </td>
                        ))}
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatCurrencyMXN(group.subtotalPromedioMensual, false)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                          {formatCurrencyMXN(group.subtotalTotal, false)}
                        </td>
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#003557]/30 bg-[#EDF4F8] font-bold dark:border-[#1E7A9E]/40 dark:bg-[#0F273B]">
                    <td className="px-4 py-3 text-[#003557] dark:text-white">GRAN TOTAL</td>
                    {rawGastosPivot.months.map((m) => (
                      <td
                        key={m}
                        className="px-3 py-3 text-right tabular-nums text-[#003557] dark:text-white"
                      >
                        {formatCurrencyMXN(rawGastosPivot.grandTotalByMonth[m] ?? 0, false)}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right tabular-nums text-[#003557] dark:text-white">
                      {formatCurrencyMXN(rawGastosPivot.grandTotalPromedioMensual, false)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#003557] dark:text-white">
                      {formatCurrencyMXN(rawGastosPivot.grandTotal, false)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )
      ) : visibleFuelGroups.length === 0 ? (
        <EmptyState
          title="Sin consumo de combustible en el período"
          description="No hay unidades con cargas de combustible en el horizonte activo. Activa 'Mostrar sin movimiento' para ver el padrón completo."
        />
      ) : (
        <div className="print-table-wrapper overflow-hidden rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
          <div className="print-table-scroll overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-[#003557] text-white dark:bg-[#0F273B]">
                <tr>
                  <th className="bg-[#003557] px-4 py-3 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Unidad</th>
                  {rawFuelPivot.months.map((m) => (
                    <th key={m} className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] tabular-nums text-white dark:bg-[#0F273B]">
                      {formatMonthKey(m)}
                    </th>
                  ))}
                  <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Litros Período</th>
                  <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Prom. Mensual</th>
                  <th className="bg-[#003557] px-4 py-3 text-right text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">Total Período</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(0,53,87,0.08)] dark:divide-[rgba(255,255,255,0.06)]">
                {visibleFuelGroups.map((group) => {
                  const groupLitros = group.rows.reduce(
                    (acc, row) => acc + (litersByUnit.get(row.unidad.ID_Unidad) ?? 0),
                    0,
                  );
                  return (
                    <Fragment key={group.tipoUnidad}>
                      <tr className="bg-[#EDF4F8] dark:bg-[#192234]">
                        <td
                          colSpan={rawFuelPivot.months.length + 4}
                          className="px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[#003557] dark:text-[#BAE6FD]"
                        >
                          {GROUP_LABELS[group.tipoUnidad]} ({group.rows.length})
                        </td>
                      </tr>
                      {group.rows.map((row) => {
                        const unitLitros = litersByUnit.get(row.unidad.ID_Unidad) ?? 0;
                        return (
                          <tr
                            key={row.unidad.ID_Unidad}
                            className="hover:bg-[#EDF4F8]/50 dark:hover:bg-[#192234]/50"
                          >
                            <td className="px-4 py-2.5 font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                              <span className="tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                                {row.unidad.Codigo}
                              </span>{' '}
                              <span className="font-normal text-[#58595B] dark:text-[#94A3B8]">
                                {row.unidad.Modelo}
                              </span>
                            </td>
                            {rawFuelPivot.months.map((m) => {
                              const val = row.monthlyTotals[m] ?? 0;
                              return (
                                <td
                                  key={m}
                                  className={`px-3 py-2.5 text-right tabular-nums ${
                                    val === 0
                                      ? 'text-[#58595B]/50 dark:text-[#94A3B8]/40'
                                      : 'text-[#26292B] dark:text-[#F1F5F9]'
                                  }`}
                                >
                                  {formatCurrencyMXN(val, false)}
                                </td>
                              );
                            })}
                            <td className="px-4 py-2.5 text-right tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                              {formatLiters(unitLitros)}
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                              {formatCurrencyMXN(row.promedioMensual, false)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                              {formatCurrencyMXN(row.importeTotal, false)}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-[#F6F9FB] font-semibold dark:bg-[#0F172A]">
                        <td className="px-4 py-2.5 text-[#003557] dark:text-[#BAE6FD]">
                          Subtotal {GROUP_LABELS[group.tipoUnidad]}
                        </td>
                        {rawFuelPivot.months.map((m) => (
                          <td
                            key={m}
                            className="px-3 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]"
                          >
                            {formatCurrencyMXN(group.subtotalByMonth[m] ?? 0, false)}
                          </td>
                        ))}
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatLiters(groupLitros)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                          {formatCurrencyMXN(group.subtotalPromedioMensual, false)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                          {formatCurrencyMXN(group.subtotalTotal, false)}
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#003557]/30 bg-[#EDF4F8] font-bold dark:border-[#1E7A9E]/40 dark:bg-[#0F273B]">
                  <td className="px-4 py-3 text-[#003557] dark:text-white">GRAN TOTAL</td>
                  {rawFuelPivot.months.map((m) => (
                    <td
                      key={m}
                      className="px-3 py-3 text-right tabular-nums text-[#003557] dark:text-white"
                    >
                      {formatCurrencyMXN(rawFuelPivot.grandTotalByMonth[m] ?? 0, false)}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right tabular-nums text-[#003557] dark:text-white">
                    {formatLiters(totalFuelLitersVisible)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#003557] dark:text-white">
                    {formatCurrencyMXN(rawFuelPivot.grandTotalPromedioMensual, false)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#003557] dark:text-white">
                    {formatCurrencyMXN(rawFuelPivot.grandTotal, false)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
