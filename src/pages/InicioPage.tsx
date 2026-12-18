import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Fuel, ShieldCheck, Wrench } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { EmptyState } from '../components/ui/EmptyState';
import { KpiCard, type KpiSemanticTone } from '../components/ui/KpiCard';
import { REFERENCE_CUTOFF_DATE, useAppContext } from '../context/AppContext';
import {
  calcBudgetDeviations,
  calcFuelMetrics,
  calcReminders,
  getPolizaStatusInfo,
  isDateInRange,
  toIsoDateString,
  type AlertaCategoria,
  type AlertaItem,
  type BudgetSemaforo,
} from '../utils/calculations';
import {
  formatCurrencyMXN,
  formatLiters,
  formatNumber,
  formatPercent,
  formatShortDate,
} from '../utils/formatters';

type ReminderFilter = 'todos' | AlertaCategoria;

interface DonutSlice {
  name: string;
  value: number;
  percentage: number;
  color: string;
}

interface ChartTooltipPayloadItem {
  name?: string;
  value?: number;
  payload?: DonutSlice;
}

interface CustomDonutTooltipProps {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  isDark: boolean;
}

const CECASA_CHART_COLORS: readonly string[] = [
  '#003557',
  '#1E7A9E',
  '#499443',
  '#D97706',
  '#6366F1',
  '#C62828',
  '#0D9488',
  '#64748B',
];

const BUDGET_SEMAFORO_CLASSES: Record<BudgetSemaforo, string> = {
  Normal:
    'bg-[#499443]/15 text-[#499443] border border-[#499443]/30 dark:bg-[#132A19] dark:text-[#86EFAC]',
  Alerta:
    'bg-[#D97706]/15 text-[#D97706] border border-[#D97706]/30 dark:bg-[#2B1E0A] dark:text-[#FCD34D]',
  Excedido:
    'bg-[#C62828]/15 text-[#C62828] border border-[#C62828]/30 dark:bg-[#2D1216] dark:text-[#FCA5A5]',
  'Sin presupuesto':
    'bg-[#64748B]/15 text-[#58595B] border border-[#64748B]/25 dark:bg-[#1E293B] dark:text-[#94A3B8]',
};

const BUDGET_BAR_CLASSES: Record<BudgetSemaforo, string> = {
  Normal: 'bg-[#499443]',
  Alerta: 'bg-[#D97706]',
  Excedido: 'bg-[#C62828]',
  'Sin presupuesto': 'bg-[#64748B]',
};

function CustomDonutTooltip({
  active,
  payload,
  isDark,
}: CustomDonutTooltipProps): React.JSX.Element | null {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const item = payload[0]?.payload;
  if (!item) {
    return null;
  }

  return (
    <div
      className={`rounded-lg border px-3 py-2 text-xs tabular-nums ${
        isDark
          ? 'border-[rgba(255,255,255,0.12)] bg-[#192234] text-[#F1F5F9]'
          : 'border-[rgba(0,53,87,0.15)] bg-[#FFFFFF] text-[#26292B]'
      }`}
    >
      <div className="flex items-center gap-2 font-semibold">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: item.color }}
        />
        <span>{item.name}</span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-4 text-[11px] text-[#58595B] dark:text-[#94A3B8]">
        <span>{formatCurrencyMXN(item.value, false)}</span>
        <span className="font-semibold text-[#26292B] dark:text-[#F1F5F9]">
          {formatPercent(item.percentage)}
        </span>
      </div>
    </div>
  );
}

interface DonutCardProps {
  title: string;
  subtitle: string;
  slices: DonutSlice[];
  total: number;
  emptyTitle: string;
  emptyDescription: string;
  isDark: boolean;
}

function DonutCard({
  title,
  subtitle,
  slices,
  total,
  emptyTitle,
  emptyDescription,
  isDark,
}: DonutCardProps): React.JSX.Element {
  return (
    <section className="rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-5 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
      <div>
        <h2 className="text-sm font-semibold text-[#26292B] dark:text-[#F1F5F9]">
          {title}
        </h2>
        <p className="mt-0.5 text-xs text-[#58595B] dark:text-[#94A3B8]">{subtitle}</p>
      </div>

      {slices.length === 0 || total <= 0 ? (
        <EmptyState
          className="mt-4 py-8"
          title={emptyTitle}
          description={emptyDescription}
        />
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          <div className="relative mx-auto h-48 w-full max-w-[220px]">
            <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-medium uppercase tracking-wider text-[#58595B] dark:text-[#94A3B8]">
                Total
              </span>
              <span className="mt-0.5 text-sm font-bold tabular-nums text-[#26292B] dark:text-[#F1F5F9]">
                {formatCurrencyMXN(total, false)}
              </span>
            </div>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={54}
                  outerRadius={78}
                  paddingAngle={2}
                  stroke={isDark ? '#121826' : '#FFFFFF'}
                  strokeWidth={2}
                >
                  {slices.map((slice) => (
                    <Cell key={slice.name} fill={slice.color} />
                  ))}
                </Pie>
                <Tooltip
                  wrapperStyle={{ zIndex: 50 }}
                  content={<CustomDonutTooltip isDark={isDark} />}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="flex flex-col gap-2">
            {slices.map((slice) => (
              <li
                key={slice.name}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[rgba(0,53,87,0.08)] bg-[#F6F9FB] px-3 py-1.5 text-xs dark:border-[rgba(255,255,255,0.06)] dark:bg-[#192234]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="font-medium text-[#26292B] dark:text-[#F1F5F9]">
                    {slice.name}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2 tabular-nums">
                  <span className="text-[#58595B] dark:text-[#94A3B8]">
                    {formatCurrencyMXN(slice.value, false)}
                  </span>
                  <span className="w-12 text-right font-semibold text-[#003557] dark:text-[#BAE6FD]">
                    {formatPercent(slice.percentage)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function InicioPage(): React.JSX.Element {
  const { data, filteredUnidades, periodRange, horizon, isDark, permissions } = useAppContext();
  const navigate = useNavigate();

  const [reminderFilter, setReminderFilter] = useState<ReminderFilter>('todos');
  const [showZeroMovement, setShowZeroMovement] = useState<boolean>(false);

  const unitById = useMemo(
    () => new Map(filteredUnidades.map((u) => [u.ID_Unidad, u])),
    [filteredUnidades],
  );

  const unitIds = useMemo(
    () => new Set(filteredUnidades.map((u) => u.ID_Unidad)),
    [filteredUnidades],
  );

  const fuelInPeriod = useMemo(
    () =>
      data.registrosCombustible.filter(
        (r) => unitIds.has(r.ID_Unidad) && isDateInRange(r.Fecha, periodRange),
      ),
    [data.registrosCombustible, unitIds, periodRange],
  );

  const gastosInPeriod = useMemo(
    () =>
      data.registrosGastos.filter(
        (g) => unitIds.has(g.ID_Unidad) && isDateInRange(g.Fecha, periodRange),
      ),
    [data.registrosGastos, unitIds, periodRange],
  );

  const { totalCombustible, totalLitros } = useMemo(() => {
    let importeSum = 0;
    let litrosSum = 0;
    for (const reg of fuelInPeriod) {
      importeSum += calcFuelMetrics(reg).importe;
      litrosSum += Number.isFinite(reg.Litros) && reg.Litros > 0 ? reg.Litros : 0;
    }
    return { totalCombustible: importeSum, totalLitros: litrosSum };
  }, [fuelInPeriod]);

  const totalGastos = useMemo(
    () =>
      gastosInPeriod.reduce(
        (acc, g) => acc + (Number.isFinite(g.Importe) ? g.Importe : 0),
        0,
      ),
    [gastosInPeriod],
  );

  const promedioGasto =
    gastosInPeriod.length > 0 ? totalGastos / gastosInPeriod.length : 0;

  const reminders = useMemo(
    () =>
      calcReminders(
        data.choferes,
        data.seguros,
        filteredUnidades,
        data.registrosMantenimiento,
        REFERENCE_CUTOFF_DATE,
      ),
    [data.choferes, data.seguros, filteredUnidades, data.registrosMantenimiento],
  );

  const budgetDeviations = useMemo(
    () => calcBudgetDeviations(filteredUnidades, fuelInPeriod, periodRange),
    [filteredUnidades, fuelInPeriod, periodRange],
  );

  const visibleBudgetDeviations = useMemo(
    () =>
      showZeroMovement
        ? budgetDeviations
        : budgetDeviations.filter((row) => row.importePeriodo > 0),
    [budgetDeviations, showZeroMovement],
  );

  const activeUnits = useMemo(
    () => filteredUnidades.filter((u) => u.Activo),
    [filteredUnidades],
  );
  const activeUnitsCount = activeUnits.length;

  const { activeUnitsConPolizaCount, activeUnitsPolizaVigenteCount } = useMemo(() => {
    const activeIds = new Set(activeUnits.map((u) => u.ID_Unidad));
    const withAnyPolicy = new Set<string>();
    const withValidPolicy = new Set<string>();

    for (const seguro of data.seguros) {
      if (!activeIds.has(seguro.ID_Unidad)) {
        continue;
      }
      withAnyPolicy.add(seguro.ID_Unidad);
      const statusInfo = getPolizaStatusInfo(seguro, REFERENCE_CUTOFF_DATE);
      if (statusInfo.status !== 'Vencida') {
        withValidPolicy.add(seguro.ID_Unidad);
      }
    }

    return {
      activeUnitsConPolizaCount: withAnyPolicy.size,
      activeUnitsPolizaVigenteCount: withValidPolicy.size,
    };
  }, [activeUnits, data.seguros]);

  const totalPresupuesto = useMemo(
    () => budgetDeviations.reduce((acc, row) => acc + row.presupuestoPeriodo, 0),
    [budgetDeviations],
  );

  const porcentajeEjercidoGlobal =
    totalPresupuesto > 0 ? (totalCombustible / totalPresupuesto) * 100 : null;
  const variacionPresupuestoPct =
    totalPresupuesto > 0
      ? ((totalCombustible - totalPresupuesto) / totalPresupuesto) * 100
      : null;

  const fuelKpiTone: KpiSemanticTone =
    porcentajeEjercidoGlobal === null
      ? 'primary'
      : porcentajeEjercidoGlobal > 100
        ? 'error'
        : porcentajeEjercidoGlobal > 90
          ? 'warning'
          : 'success';

  const fuelKpiBadge =
    variacionPresupuestoPct !== null
      ? `${variacionPresupuestoPct >= 0 ? '+' : ''}${formatNumber(variacionPresupuestoPct, 1)}% vs pres.`
      : 'Sin presupuesto';

  const hasVencidas = useMemo(
    () => reminders.alertas.some((a) => a.severidad === 'vencida'),
    [reminders.alertas],
  );

  const alertsKpiTone: KpiSemanticTone = hasVencidas
    ? 'error'
    : reminders.alertas.length > 0
      ? 'warning'
      : 'success';

  const filteredReminders = useMemo(() => {
    switch (reminderFilter) {
      case 'licencia':
        return reminders.licencias;
      case 'poliza':
        return reminders.polizas;
      case 'mantenimiento':
        return reminders.mantenimientos;
      default:
        return reminders.alertas;
    }
  }, [reminderFilter, reminders]);

  const gastoPorTipoSlices = useMemo<DonutSlice[]>(() => {
    const map = new Map<string, number>();
    for (const gasto of gastosInPeriod) {
      const amount = Number.isFinite(gasto.Importe) && gasto.Importe > 0 ? gasto.Importe : 0;
      if (amount <= 0) {
        continue;
      }
      map.set(gasto.Tipo, (map.get(gasto.Tipo) ?? 0) + amount);
    }

    const entries = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((acc, [, val]) => acc + val, 0);
    if (total <= 0) {
      return [];
    }

    return entries.map(([name, value], idx) => ({
      name,
      value: Number(value.toFixed(2)),
      percentage: Number(((value / total) * 100).toFixed(1)),
      color: CECASA_CHART_COLORS[idx % CECASA_CHART_COLORS.length],
    }));
  }, [gastosInPeriod]);

  const gastoPorCombustibleSlices = useMemo<DonutSlice[]>(() => {
    const map = new Map<string, number>();
    for (const reg of fuelInPeriod) {
      const { importe } = calcFuelMetrics(reg);
      if (importe <= 0) {
        continue;
      }
      const tipo = unitById.get(reg.ID_Unidad)?.Tipo_Combustible ?? 'Otro';
      map.set(tipo, (map.get(tipo) ?? 0) + importe);
    }

    const entries = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((acc, [, val]) => acc + val, 0);
    if (total <= 0) {
      return [];
    }

    return entries.map(([name, value], idx) => ({
      name,
      value: Number(value.toFixed(2)),
      percentage: Number(((value / total) * 100).toFixed(1)),
      color: CECASA_CHART_COLORS[idx % CECASA_CHART_COLORS.length],
    }));
  }, [fuelInPeriod, unitById]);

  const canAttendAlert = (alerta: AlertaItem): boolean => {
    if (alerta.categoria === 'licencia') {
      return permissions.canAccessAdmin;
    }
    if (alerta.categoria === 'poliza') {
      return permissions.canAccessFlotilla;
    }
    return permissions.canAccessOperacion;
  };

  const handleAttendAlert = (alerta: AlertaItem): void => {
    if (!canAttendAlert(alerta)) {
      return;
    }
    if (alerta.categoria === 'licencia') {
      navigate('/administracion', {
        state: { focusId: alerta.entidadId, tab: 'choferes' },
      });
      return;
    }
    if (alerta.categoria === 'poliza') {
      navigate('/flotilla', {
        state: { focusId: alerta.entidadId, tab: 'seguro' },
      });
      return;
    }
    navigate('/operacion', {
      state: { focusId: alerta.entidadId, tab: 'mantenimiento' },
    });
  };

  const reminderTabs: Array<{ id: ReminderFilter; label: string; count: number }> = [
    { id: 'todos', label: 'Todos', count: reminders.alertas.length },
    { id: 'licencia', label: 'Licencias', count: reminders.licencias.length },
    { id: 'poliza', label: 'Seguros', count: reminders.polizas.length },
    { id: 'mantenimiento', label: 'Preventivos', count: reminders.mantenimientos.length },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6 overflow-x-hidden font-sans">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#176180] dark:text-[#38BDF8]">
            DIRECCIÓN DE MAQUINARIA · VISIÓN EJECUTIVA
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-[#003557] sm:text-2xl dark:text-[#F1F5F9]">
            Resumen Ejecutivo
          </h1>
          <p className="mt-1 text-xs tabular-nums text-[#58595B] sm:text-sm dark:text-[#94A3B8]">
            Horizonte {horizon} · Del {formatShortDate(toIsoDateString(periodRange.start))} al{' '}
            {formatShortDate(toIsoDateString(periodRange.end))} · Corte al{' '}
            {formatShortDate(toIsoDateString(REFERENCE_CUTOFF_DATE))}
          </p>
        </div>
      </div>

      {/* Fila superior: 4 KpiCard */}
      <section
        aria-label="Indicadores clave de flotilla"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          title="Combustible Período"
          value={formatCurrencyMXN(totalCombustible)}
          badge={fuelKpiBadge}
          subtitle={`${formatLiters(totalLitros)} · Presupuesto: ${formatCurrencyMXN(totalPresupuesto)}`}
          tone={fuelKpiTone}
          icon={<Fuel className="h-4 w-4" aria-hidden="true" />}
        />
        <KpiCard
          title="Gastos y Reparaciones"
          value={formatCurrencyMXN(totalGastos)}
          subtitle={`${formatNumber(gastosInPeriod.length)} registros · Promedio: ${formatCurrencyMXN(promedioGasto)}`}
          tone="primary"
          icon={<Wrench className="h-4 w-4" aria-hidden="true" />}
        />
        <KpiCard
          title="Flotilla Activa y Seguros"
          value={`${activeUnitsCount} / ${filteredUnidades.length} unidades`}
          subtitle={
            activeUnitsPolizaVigenteCount === activeUnitsConPolizaCount
              ? `${activeUnitsPolizaVigenteCount} con póliza vigente · ${reminders.unidadesSinPolizaCount} sin póliza`
              : `${activeUnitsConPolizaCount} con póliza (${activeUnitsPolizaVigenteCount} vigentes) · ${reminders.unidadesSinPolizaCount} sin póliza`
          }
          tone={reminders.unidadesSinPolizaCount > 0 ? 'warning' : 'success'}
          icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
        />
        <KpiCard
          title="Alertas Activas"
          value={`${reminders.alertas.length} ${reminders.alertas.length === 1 ? 'pendiente' : 'pendientes'}`}
          subtitle={`${reminders.licencias.length} licencias · ${reminders.polizas.length} seguros · ${reminders.mantenimientos.length} preventivos`}
          tone={alertsKpiTone}
          icon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />}
        />
      </section>

      {/* Bloque Centro de Recordatorios */}
      <section
        aria-label="Centro de Recordatorios"
        className="rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-5 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-[#26292B] dark:text-[#F1F5F9]">
              Centro de Recordatorios
            </h2>
            <p className="mt-0.5 text-xs text-[#58595B] dark:text-[#94A3B8]">
              Licencias, pólizas por vencer (&le; 60 días) y mantenimientos preventivos (6 meses o 10,000 km).
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filtrar recordatorios por categoría"
            className="inline-flex shrink-0 flex-wrap items-center gap-0.5 rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-1 lg:flex-nowrap dark:border-[rgba(255,255,255,0.08)] dark:bg-[#0B0F19]"
          >
            {reminderTabs.map((tab) => {
              const isActive = reminderFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setReminderFilter(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-medium transition-colors focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
                    isActive
                      ? 'bg-[#003557] text-white dark:bg-[#1E7A9E]'
                      : 'text-[#58595B] hover:bg-[#EDF4F8] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:bg-[#192234] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#EDF4F8] text-[#003557] dark:bg-[#192234] dark:text-[#BAE6FD]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {filteredReminders.length === 0 ? (
          <EmptyState
            className="mt-4 py-8"
            title="Sin alertas en esta categoría"
            description="No hay vencimientos próximos ni pendientes críticos para el filtro seleccionado."
          />
        ) : (
          <div className="mt-4 max-h-[340px] divide-y divide-[rgba(0,53,87,0.08)] overflow-y-auto pr-1 pb-4 dark:divide-[rgba(255,255,255,0.06)]">
            {filteredReminders.map((alerta) => (
              <div
                key={alerta.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs sm:flex-nowrap"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        alerta.severidad === 'vencida'
                          ? 'bg-[#C62828]/15 text-[#C62828] dark:bg-[#2D1216] dark:text-[#FCA5A5]'
                          : 'bg-[#D97706]/15 text-[#D97706] dark:bg-[#2B1E0A] dark:text-[#FCD34D]'
                      }`}
                    >
                      {alerta.severidad === 'vencida' ? 'Vencida' : 'Próxima'}
                    </span>
                    <p className="truncate font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                      {alerta.titulo}
                    </p>
                  </div>
                  <p className="mt-1 truncate tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                    {alerta.detalle} · Fecha objetivo: {formatShortDate(alerta.fechaObjetivo)}
                  </p>
                </div>

                {canAttendAlert(alerta) ? (
                  <button
                    type="button"
                    onClick={() => handleAttendAlert(alerta)}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[4px] border border-[rgba(0,53,87,0.18)] bg-[#EDF4F8] px-3 text-xs font-semibold text-[#003557] transition-colors hover:bg-[#003557] hover:text-white dark:border-[#1E7A9E]/35 dark:bg-[#0F273B] dark:text-[#BAE6FD] dark:hover:bg-[#1E7A9E] dark:hover:text-white"
                  >
                    <span>Atender</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Fila inferior 60%/40% */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Izquierda 60% (7/12): Desviación vs Presupuesto */}
        <section className="flex flex-col rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-5 xl:col-span-7 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                Top Unidades con Desviación vs Presupuesto
              </h2>
              <p className="mt-0.5 text-xs text-[#58595B] dark:text-[#94A3B8]">
                Consumo de combustible frente al presupuesto proporcional del período ({formatNumber(periodRange.weeks, 1)} semanas).
              </p>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-2.5 py-1.5 text-xs font-medium text-[#58595B] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#94A3B8]">
              <input
                type="checkbox"
                checked={showZeroMovement}
                onChange={(e) => setShowZeroMovement(e.target.checked)}
                className="h-3.5 w-3.5 rounded-[4px] accent-[#003557] dark:accent-[#1E7A9E]"
              />
              <span>Mostrar sin movimiento</span>
            </label>
          </div>

          {visibleBudgetDeviations.length === 0 ? (
            <EmptyState
              className="mt-4 py-10"
              title="Sin movimiento de combustible en el período"
              description="No hay unidades con consumo registrado en el horizonte activo. Activa 'Mostrar sin movimiento' para ver el padrón completo."
            />
          ) : (
            <div className="mt-4 overflow-hidden rounded-xl border border-[rgba(0,53,87,0.12)] dark:border-[rgba(255,255,255,0.08)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] table-fixed border-collapse text-left text-xs">
                  <thead className="bg-[#003557] text-white dark:bg-[#0F273B]">
                    <tr>
                      <th className="w-[24%] bg-[#003557] px-2 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">
                        Unidad
                      </th>
                      <th className="w-[15%] bg-[#003557] px-2 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">
                        Avance
                      </th>
                      <th className="w-[22%] bg-[#003557] px-2 py-2.5 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                        Ejercido
                      </th>
                      <th className="w-[17%] bg-[#003557] px-2 py-2.5 text-right text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap text-white dark:bg-[#0F273B]">
                        Desviación
                      </th>
                      <th className="w-[22%] bg-[#003557] px-2 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-white dark:bg-[#0F273B]">
                        Estado
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(0,53,87,0.08)] dark:divide-[rgba(255,255,255,0.06)]">
                    {visibleBudgetDeviations.map((row) => {
                      const barWidth = Math.min(100, Math.max(0, row.porcentajeEjercido));
                      return (
                        <tr
                          key={row.unidad.ID_Unidad}
                          className="hover:bg-[#EDF4F8]/50 dark:hover:bg-[#192234]/50"
                        >
                          <td className="px-2 py-2">
                            <div className="truncate font-semibold tabular-nums text-[#003557] dark:text-[#BAE6FD]">
                              {row.unidad.Codigo}
                            </div>
                            <div className="truncate text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                              {row.unidad.Modelo}
                            </div>
                          </td>
                          <td className="px-2 py-2">
                            <div className="flex w-full flex-col gap-1">
                              <div className="h-2 w-full overflow-hidden rounded-full bg-[#EDF4F8] dark:bg-[#192234]">
                                <div
                                  className={`h-full rounded-full ${BUDGET_BAR_CLASSES[row.semaforo]}`}
                                  style={{ width: `${barWidth}%` }}
                                />
                              </div>
                              <span className="truncate text-[10px] font-semibold tabular-nums text-[#58595B] dark:text-[#94A3B8]">
                                {row.presupuestoPeriodo > 0
                                  ? formatPercent(row.porcentajeEjercido)
                                  : 'Sin pres.'}
                              </span>
                            </div>
                          </td>
                          <td className="px-2 py-2 text-right whitespace-nowrap tabular-nums">
                            <div className="font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                              {formatCurrencyMXN(row.importePeriodo, false)}
                            </div>
                            <div className="text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                              / {formatCurrencyMXN(row.presupuestoPeriodo, false)}
                            </div>
                          </td>
                          <td
                            className={`px-2 py-2 text-right font-semibold whitespace-nowrap tabular-nums ${
                              row.desviacionMXN > 0
                                ? 'text-[#C62828] dark:text-[#FCA5A5]'
                                : 'text-[#499443] dark:text-[#86EFAC]'
                            }`}
                          >
                            {row.desviacionMXN > 0 ? '+' : ''}
                            {formatCurrencyMXN(row.desviacionMXN, false)}
                          </td>
                          <td className="px-2 py-2 whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${BUDGET_SEMAFORO_CLASSES[row.semaforo]}`}
                            >
                              {row.semaforo}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* Derecha 40% (5/12): 2 Gráficas Donut */}
        <div className="flex flex-col gap-6 xl:col-span-5">
          <DonutCard
            title="Gasto por Tipo"
            subtitle="Distribución de gastos y reparaciones en el período"
            slices={gastoPorTipoSlices}
            total={totalGastos}
            emptyTitle="Sin gastos registrados"
            emptyDescription="No hay registros de gastos en el horizonte y filtros actuales."
            isDark={isDark}
          />
          <DonutCard
            title="Gasto por Combustible"
            subtitle="Distribución de cargas por tipo de combustible"
            slices={gastoPorCombustibleSlices}
            total={totalCombustible}
            emptyTitle="Sin cargas de combustible"
            emptyDescription="No hay cargas registradas en el horizonte y filtros actuales."
            isDark={isDark}
          />
        </div>
      </div>
    </div>
  );
}
