import { TIPOS_UNIDAD } from '../constants/catalogs';
import type {
  Chofer,
  RegistroCombustible,
  RegistroGasto,
  RegistroMantenimiento,
  Seguro,
  TimeHorizon,
  TipoUnidad,
  TipoVigencia,
  Unidad,
} from '../types';

export interface PeriodRange {
  horizon: TimeHorizon;
  start: Date;
  end: Date;
  weeks: number;
  months: string[];
}

export interface FuelMetrics {
  importe: number;
  recorrido: number;
  rendimiento: number | null;
}

export type TcoSemaforo = 'Conservar' | 'Revisar' | 'Evaluar Renovación' | 'Sin valuar';

export type PolizaStatus = 'Vigente' | 'Próxima <60d' | 'Vencida' | 'Sin póliza';

export interface PolizaStatusInfo {
  status: PolizaStatus;
  diasRestantes: number | null;
  fechaVigencia: string;
}

export interface UnitTcoRow {
  unidad: Unidad;
  valuacionBase: number;
  gastoCombustible: number;
  gastoReparaciones: number;
  costoSeguroAnual: number;
  costoSeguroPeriodo: number;
  totalAcumulado: number;
  ratioGastoValor: number | null;
  semaforo: TcoSemaforo;
}

export interface TcoGroupSummary {
  tipoUnidad: TipoUnidad;
  rows: UnitTcoRow[];
  subtotalValuacion: number;
  subtotalCombustible: number;
  subtotalReparaciones: number;
  subtotalSeguros: number;
  subtotalAcumulado: number;
  subtotalRatio: number | null;
}

export interface UnitTcoSummaryResult {
  groups: TcoGroupSummary[];
  rows: UnitTcoRow[];
  grandTotalValuacion: number;
  grandTotalCombustible: number;
  grandTotalReparaciones: number;
  grandTotalSeguros: number;
  grandTotalAcumulado: number;
  grandTotalRatio: number | null;
}

export type PivotMode = 'combustible' | 'gastos';

export interface MonthlyPivotRow {
  unidad: Unidad;
  monthlyTotals: Record<string, number>;
  promedioMensual: number;
  importeTotal: number;
}

export interface MonthlyPivotGroup {
  tipoUnidad: TipoUnidad;
  rows: MonthlyPivotRow[];
  subtotalByMonth: Record<string, number>;
  subtotalPromedioMensual: number;
  subtotalTotal: number;
}

export interface MonthlyPivotResult {
  mode: PivotMode;
  months: string[];
  groups: MonthlyPivotGroup[];
  grandTotalByMonth: Record<string, number>;
  grandTotalPromedioMensual: number;
  grandTotal: number;
}

export type BudgetSemaforo = 'Normal' | 'Alerta' | 'Excedido' | 'Sin presupuesto';

export interface BudgetDeviationRow {
  unidad: Unidad;
  importePeriodo: number;
  presupuestoPeriodo: number;
  desviacionMXN: number;
  porcentajeEjercido: number;
  semaforo: BudgetSemaforo;
}

export type AlertaCategoria = 'licencia' | 'poliza' | 'mantenimiento';
export type AlertaSeveridad = 'vencida' | 'proxima';

export interface AlertaItem {
  id: string;
  categoria: AlertaCategoria;
  severidad: AlertaSeveridad;
  titulo: string;
  detalle: string;
  diasRestantes: number;
  fechaObjetivo: string;
  entidadId: string;
}

export interface RemindersResult {
  alertas: AlertaItem[];
  licencias: AlertaItem[];
  polizas: AlertaItem[];
  mantenimientos: AlertaItem[];
  unidadesSinPolizaCount: number;
  unidadesSinPolizaIds: string[];
}

const HORIZON_MONTHS: Record<TimeHorizon, number> = {
  '1M': 1,
  '3M': 3,
  '6M': 6,
  '12M': 12,
  '18M': 18,
};

const VIGENCIA_ANNUAL_FACTOR: Record<TipoVigencia, number> = {
  Anual: 1,
  Semestral: 2,
  Trimestral: 4,
  Bimestral: 6,
  Mensual: 12,
};

const VIGENCIA_MONTHS: Record<TipoVigencia, number> = {
  Anual: 12,
  Semestral: 6,
  Trimestral: 3,
  Bimestral: 2,
  Mensual: 1,
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MS_PER_WEEK = 7 * MS_PER_DAY;

export function parseIsoDate(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const date = new Date(year, month, day, 0, 0, 0, 0);
    if (
      date.getFullYear() === year &&
      date.getMonth() === month &&
      date.getDate() === day
    ) {
      return date;
    }
    return null;
  }

  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function toMonthKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function toIsoDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isDateInRange(isoDate: string, range: PeriodRange): boolean {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) {
    return false;
  }
  const time = parsed.getTime();
  return time >= range.start.getTime() && time <= range.end.getTime();
}

export function getPeriodRange(
  horizon: TimeHorizon,
  referenceDate: Date = new Date(),
): PeriodRange {
  const monthsCount = HORIZON_MONTHS[horizon];
  const ref = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0,
  );

  const start = new Date(
    ref.getFullYear(),
    ref.getMonth() - (monthsCount - 1),
    1,
    0,
    0,
    0,
    0,
  );
  const end = new Date(
    ref.getFullYear(),
    ref.getMonth(),
    ref.getDate(),
    23,
    59,
    59,
    999,
  );

  const months: string[] = [];
  for (let idx = 0; idx < monthsCount; idx += 1) {
    const cursor = new Date(start.getFullYear(), start.getMonth() + idx, 1);
    months.push(toMonthKey(cursor));
  }

  const rawWeeks = (end.getTime() - start.getTime() + 1) / MS_PER_WEEK;
  const weeks = Math.max(1, Number(rawWeeks.toFixed(2)));

  return {
    horizon,
    start,
    end,
    weeks,
    months,
  };
}

export function calcFuelMetrics(
  registro: Pick<RegistroCombustible, 'Litros' | 'Precio' | 'Km_Actual' | 'Km_Anterior'>,
): FuelMetrics {
  const litros = Number.isFinite(registro.Litros) && registro.Litros > 0 ? registro.Litros : 0;
  const precio = Number.isFinite(registro.Precio) && registro.Precio > 0 ? registro.Precio : 0;
  const kmActual =
    Number.isFinite(registro.Km_Actual) && registro.Km_Actual > 0 ? registro.Km_Actual : 0;
  const kmAnterior =
    Number.isFinite(registro.Km_Anterior) && registro.Km_Anterior > 0 ? registro.Km_Anterior : 0;

  const importe = Number((litros * precio).toFixed(2));
  const recorrido = kmActual > kmAnterior && kmAnterior > 0 ? kmActual - kmAnterior : 0;
  const rendimiento =
    recorrido > 0 && litros > 0 ? Number((recorrido / litros).toFixed(2)) : null;

  return {
    importe,
    recorrido,
    rendimiento,
  };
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

function resolveTcoSemaforo(valuacionBase: number, ratio: number | null): TcoSemaforo {
  if (valuacionBase === 0 || ratio === null) {
    return 'Sin valuar';
  }
  if (ratio < 35) {
    return 'Conservar';
  }
  if (ratio <= 55) {
    return 'Revisar';
  }
  return 'Evaluar Renovación';
}

export function calcAnnualizedInsurance(
  seguro: Pick<Seguro, 'Costo' | 'Tipo_Vigencia'>,
): number {
  const costo = Number.isFinite(seguro.Costo) && seguro.Costo > 0 ? seguro.Costo : 0;
  const factor = VIGENCIA_ANNUAL_FACTOR[seguro.Tipo_Vigencia] ?? 1;
  return Number((costo * factor).toFixed(2));
}

export function calcProratedInsurance(
  annualizedCost: number,
  horizon: TimeHorizon,
): number {
  const safeAnnual = Number.isFinite(annualizedCost) && annualizedCost > 0 ? annualizedCost : 0;
  const months = HORIZON_MONTHS[horizon] ?? 12;
  return Number(((safeAnnual * months) / 12).toFixed(2));
}

export function resolveSeguroExpiryDate(
  seguro: Pick<Seguro, 'Vigencia' | 'Fecha_Pago' | 'Tipo_Vigencia'>,
): { date: Date | null; iso: string } {
  const vigenciaDate = parseIsoDate(seguro.Vigencia);
  if (vigenciaDate) {
    return {
      date: vigenciaDate,
      iso: toIsoDateString(vigenciaDate),
    };
  }

  const fechaPago = parseIsoDate(seguro.Fecha_Pago);
  if (!fechaPago) {
    return { date: null, iso: '' };
  }

  const monthsToAdd = VIGENCIA_MONTHS[seguro.Tipo_Vigencia] ?? 12;
  const derived = addMonths(fechaPago, monthsToAdd);
  return {
    date: derived,
    iso: toIsoDateString(derived),
  };
}

export function getPolizaStatusInfo(
  seguro: Seguro | undefined,
  referenceDate: Date = new Date(),
): PolizaStatusInfo {
  if (!seguro) {
    return {
      status: 'Sin póliza',
      diasRestantes: null,
      fechaVigencia: '',
    };
  }

  const expiry = resolveSeguroExpiryDate(seguro);
  if (!expiry.date) {
    return {
      status: 'Vigente',
      diasRestantes: null,
      fechaVigencia: '',
    };
  }

  const dias = diffDays(expiry.date, referenceDate);
  if (dias < 0) {
    return {
      status: 'Vencida',
      diasRestantes: dias,
      fechaVigencia: expiry.iso,
    };
  }
  if (dias <= 60) {
    return {
      status: 'Próxima <60d',
      diasRestantes: dias,
      fechaVigencia: expiry.iso,
    };
  }
  return {
    status: 'Vigente',
    diasRestantes: dias,
    fechaVigencia: expiry.iso,
  };
}

export function calcUnitTcoSummary(
  unidades: readonly Unidad[],
  combustible: readonly RegistroCombustible[],
  gastos: readonly RegistroGasto[],
  seguros: readonly Seguro[],
  range: PeriodRange,
): UnitTcoSummaryResult {
  const fuelByUnit = new Map<string, number>();
  for (const reg of combustible) {
    if (!isDateInRange(reg.Fecha, range)) {
      continue;
    }
    const { importe } = calcFuelMetrics(reg);
    fuelByUnit.set(reg.ID_Unidad, (fuelByUnit.get(reg.ID_Unidad) ?? 0) + importe);
  }

  const expensesByUnit = new Map<string, number>();
  for (const gasto of gastos) {
    if (!isDateInRange(gasto.Fecha, range)) {
      continue;
    }
    const importe = Number.isFinite(gasto.Importe) ? gasto.Importe : 0;
    expensesByUnit.set(gasto.ID_Unidad, (expensesByUnit.get(gasto.ID_Unidad) ?? 0) + importe);
  }

  const insuranceByUnit = new Map<string, number>();
  for (const seguro of seguros) {
    const annualized = calcAnnualizedInsurance(seguro);
    insuranceByUnit.set(
      seguro.ID_Unidad,
      (insuranceByUnit.get(seguro.ID_Unidad) ?? 0) + annualized,
    );
  }

  const allRows: UnitTcoRow[] = [];
  const groups: TcoGroupSummary[] = [];

  for (const tipoUnidad of TIPOS_UNIDAD) {
    const groupUnits = unidades
      .filter((u) => u.Tipo_Unidad === tipoUnidad)
      .slice()
      .sort((a, b) => a.Codigo.localeCompare(b.Codigo, 'es-MX'));

    if (groupUnits.length === 0) {
      continue;
    }

    const groupRows: UnitTcoRow[] = groupUnits.map((unidad) => {
      const valuacionBase = getUnitValuationBase(unidad);
      const gastoCombustible = Number((fuelByUnit.get(unidad.ID_Unidad) ?? 0).toFixed(2));
      const gastoReparaciones = Number((expensesByUnit.get(unidad.ID_Unidad) ?? 0).toFixed(2));
      const costoSeguroAnual = Number((insuranceByUnit.get(unidad.ID_Unidad) ?? 0).toFixed(2));
      const costoSeguroPeriodo = calcProratedInsurance(costoSeguroAnual, range.horizon);
      const totalAcumulado = Number(
        (gastoCombustible + gastoReparaciones + costoSeguroPeriodo).toFixed(2),
      );
      const ratioGastoValor =
        valuacionBase > 0
          ? Number(((totalAcumulado / valuacionBase) * 100).toFixed(1))
          : null;
      const semaforo = resolveTcoSemaforo(valuacionBase, ratioGastoValor);

      const row: UnitTcoRow = {
        unidad,
        valuacionBase,
        gastoCombustible,
        gastoReparaciones,
        costoSeguroAnual,
        costoSeguroPeriodo,
        totalAcumulado,
        ratioGastoValor,
        semaforo,
      };
      allRows.push(row);
      return row;
    });

    const subtotalValuacion = groupRows.reduce((acc, r) => acc + r.valuacionBase, 0);
    const subtotalCombustible = Number(
      groupRows.reduce((acc, r) => acc + r.gastoCombustible, 0).toFixed(2),
    );
    const subtotalReparaciones = Number(
      groupRows.reduce((acc, r) => acc + r.gastoReparaciones, 0).toFixed(2),
    );
    const subtotalSeguros = Number(
      groupRows.reduce((acc, r) => acc + r.costoSeguroPeriodo, 0).toFixed(2),
    );
    const subtotalAcumulado = Number(
      (subtotalCombustible + subtotalReparaciones + subtotalSeguros).toFixed(2),
    );
    const subtotalRatio =
      subtotalValuacion > 0
        ? Number(((subtotalAcumulado / subtotalValuacion) * 100).toFixed(1))
        : null;

    groups.push({
      tipoUnidad,
      rows: groupRows,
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
    rows: allRows,
    grandTotalValuacion,
    grandTotalCombustible,
    grandTotalReparaciones,
    grandTotalSeguros,
    grandTotalAcumulado,
    grandTotalRatio,
  };
}

export function calcMonthlyPivot(
  unidades: readonly Unidad[],
  combustible: readonly RegistroCombustible[],
  gastos: readonly RegistroGasto[],
  range: PeriodRange,
  mode: PivotMode,
): MonthlyPivotResult {
  const months = range.months.slice();
  const monthSet = new Set(months);
  const byUnitMonth = new Map<string, Map<string, number>>();

  const addEntry = (unitId: string, isoDate: string, amount: number): void => {
    if (!isDateInRange(isoDate, range)) {
      return;
    }
    const parsed = parseIsoDate(isoDate);
    if (!parsed) {
      return;
    }
    const monthKey = toMonthKey(parsed);
    if (!monthSet.has(monthKey)) {
      return;
    }
    let unitMap = byUnitMonth.get(unitId);
    if (!unitMap) {
      unitMap = new Map<string, number>();
      byUnitMonth.set(unitId, unitMap);
    }
    unitMap.set(monthKey, (unitMap.get(monthKey) ?? 0) + amount);
  };

  if (mode === 'combustible') {
    for (const reg of combustible) {
      const { importe } = calcFuelMetrics(reg);
      addEntry(reg.ID_Unidad, reg.Fecha, importe);
    }
  } else {
    for (const gasto of gastos) {
      const importe = Number.isFinite(gasto.Importe) ? gasto.Importe : 0;
      addEntry(gasto.ID_Unidad, gasto.Fecha, importe);
    }
  }

  const monthCount = Math.max(1, months.length);
  const groups: MonthlyPivotGroup[] = [];
  const grandTotalByMonth: Record<string, number> = {};
  for (const m of months) {
    grandTotalByMonth[m] = 0;
  }

  for (const tipoUnidad of TIPOS_UNIDAD) {
    const groupUnits = unidades
      .filter((u) => u.Tipo_Unidad === tipoUnidad)
      .slice()
      .sort((a, b) => a.Codigo.localeCompare(b.Codigo, 'es-MX'));

    if (groupUnits.length === 0) {
      continue;
    }

    const subtotalByMonth: Record<string, number> = {};
    for (const m of months) {
      subtotalByMonth[m] = 0;
    }

    const rows: MonthlyPivotRow[] = groupUnits.map((unidad) => {
      const unitMap = byUnitMonth.get(unidad.ID_Unidad);
      const monthlyTotals: Record<string, number> = {};
      let importeTotal = 0;

      for (const m of months) {
        const val = Number((unitMap?.get(m) ?? 0).toFixed(2));
        monthlyTotals[m] = val;
        importeTotal += val;
        subtotalByMonth[m] = Number((subtotalByMonth[m] + val).toFixed(2));
        grandTotalByMonth[m] = Number((grandTotalByMonth[m] + val).toFixed(2));
      }

      importeTotal = Number(importeTotal.toFixed(2));
      const promedioMensual = Number((importeTotal / monthCount).toFixed(2));

      return {
        unidad,
        monthlyTotals,
        promedioMensual,
        importeTotal,
      };
    });

    const subtotalTotal = Number(
      rows.reduce((acc, r) => acc + r.importeTotal, 0).toFixed(2),
    );
    const subtotalPromedioMensual = Number((subtotalTotal / monthCount).toFixed(2));

    groups.push({
      tipoUnidad,
      rows,
      subtotalByMonth,
      subtotalPromedioMensual,
      subtotalTotal,
    });
  }

  const grandTotal = Number(
    groups.reduce((acc, g) => acc + g.subtotalTotal, 0).toFixed(2),
  );
  const grandTotalPromedioMensual = Number((grandTotal / monthCount).toFixed(2));

  return {
    mode,
    months,
    groups,
    grandTotalByMonth,
    grandTotalPromedioMensual,
    grandTotal,
  };
}

export function calcBudgetDeviations(
  unidades: readonly Unidad[],
  combustible: readonly RegistroCombustible[],
  range: PeriodRange,
): BudgetDeviationRow[] {
  const fuelByUnit = new Map<string, number>();
  for (const reg of combustible) {
    if (!isDateInRange(reg.Fecha, range)) {
      continue;
    }
    const { importe } = calcFuelMetrics(reg);
    fuelByUnit.set(reg.ID_Unidad, (fuelByUnit.get(reg.ID_Unidad) ?? 0) + importe);
  }

  const rows: BudgetDeviationRow[] = unidades.map((unidad) => {
    const importePeriodo = Number((fuelByUnit.get(unidad.ID_Unidad) ?? 0).toFixed(2));
    const weeklyBudget =
      Number.isFinite(unidad.Presupuesto) && unidad.Presupuesto > 0 ? unidad.Presupuesto : 0;
    const presupuestoPeriodo = Number((weeklyBudget * range.weeks).toFixed(2));
    const desviacionMXN = Number((importePeriodo - presupuestoPeriodo).toFixed(2));

    let porcentajeEjercido = 0;
    let semaforo: BudgetSemaforo = 'Sin presupuesto';

    if (presupuestoPeriodo > 0) {
      porcentajeEjercido = Number(((importePeriodo / presupuestoPeriodo) * 100).toFixed(1));
      if (porcentajeEjercido > 100) {
        semaforo = 'Excedido';
      } else if (porcentajeEjercido > 90) {
        semaforo = 'Alerta';
      } else {
        semaforo = 'Normal';
      }
    } else if (importePeriodo > 0) {
      porcentajeEjercido = 100;
      semaforo = 'Sin presupuesto';
    }

    return {
      unidad,
      importePeriodo,
      presupuestoPeriodo,
      desviacionMXN,
      porcentajeEjercido,
      semaforo,
    };
  });

  return rows.sort((a, b) => {
    if (b.desviacionMXN !== a.desviacionMXN) {
      return b.desviacionMXN - a.desviacionMXN;
    }
    if (b.porcentajeEjercido !== a.porcentajeEjercido) {
      return b.porcentajeEjercido - a.porcentajeEjercido;
    }
    return a.unidad.Codigo.localeCompare(b.unidad.Codigo, 'es-MX');
  });
}

function diffDays(target: Date, base: Date): number {
  const t = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const b = new Date(base.getFullYear(), base.getMonth(), base.getDate()).getTime();
  return Math.round((t - b) / MS_PER_DAY);
}

function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, date.getDate());
}

export function sortChronologicallyDesc<T extends { Fecha: string }>(items: readonly T[]): T[] {
  return items.slice().sort((a, b) => {
    const dateA = parseIsoDate(a.Fecha)?.getTime() ?? 0;
    const dateB = parseIsoDate(b.Fecha)?.getTime() ?? 0;
    return dateB - dateA;
  });
}

export function calcReminders(
  choferes: readonly Chofer[],
  seguros: readonly Seguro[],
  unidades: readonly Unidad[],
  mantenimientos: readonly RegistroMantenimiento[],
  referenceDate: Date = new Date(),
): RemindersResult {
  const ref = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );

  const unitById = new Map<string, Unidad>();
  for (const u of unidades) {
    unitById.set(u.ID_Unidad, u);
  }

  const licencias: AlertaItem[] = [];
  for (const chofer of choferes) {
    const fechaLic = parseIsoDate(chofer.Fecha_Licencia);
    if (!fechaLic) {
      continue;
    }
    const dias = diffDays(fechaLic, ref);
    if (dias <= 60) {
      licencias.push({
        id: `lic-${chofer.ID_Chofer}`,
        categoria: 'licencia',
        severidad: dias < 0 ? 'vencida' : 'proxima',
        titulo: `Licencia ${chofer.Nombre_Completo}`,
        detalle:
          dias < 0
            ? `${chofer.Tipo_Licencia} · Vencida hace ${Math.abs(dias)} días (${chofer.Area})`
            : `${chofer.Tipo_Licencia} · Vence en ${dias} días (${chofer.Area})`,
        diasRestantes: dias,
        fechaObjetivo: chofer.Fecha_Licencia,
        entidadId: chofer.ID_Chofer,
      });
    }
  }

  const polizas: AlertaItem[] = [];
  const insuredUnitIds = new Set<string>();

  for (const seguro of seguros) {
    insuredUnitIds.add(seguro.ID_Unidad);
    const unidad = unitById.get(seguro.ID_Unidad);
    const unitLabel = unidad ? `${unidad.Codigo} ${unidad.Modelo}` : seguro.ID_Unidad;

    const expiry = resolveSeguroExpiryDate(seguro);
    if (!expiry.date) {
      continue;
    }

    const dias = diffDays(expiry.date, ref);
    if (dias <= 60) {
      polizas.push({
        id: `pol-${seguro.ID_Seguro}`,
        categoria: 'poliza',
        severidad: dias < 0 ? 'vencida' : 'proxima',
        titulo: `${unitLabel} · Póliza ${seguro.Poliza}`,
        detalle:
          dias < 0
            ? `${seguro.Aseguradora} · Vigencia póliza vencida hace ${Math.abs(dias)} días`
            : `${seguro.Aseguradora} · Vigencia póliza en ${dias} días`,
        diasRestantes: dias,
        fechaObjetivo: expiry.iso,
        entidadId: seguro.ID_Seguro,
      });
    }
  }

  const unidadesSinPolizaIds = unidades
    .filter((u) => u.Activo && !insuredUnitIds.has(u.ID_Unidad))
    .map((u) => u.ID_Unidad);

  const mantenimientosAlerts: AlertaItem[] = [];
  for (const unidad of unidades) {
    if (!unidad.Activo || unidad.Km_Actual <= 0) {
      continue;
    }

    const unitPreventives = sortChronologicallyDesc(
      mantenimientos.filter(
        (m) => m.ID_Unidad === unidad.ID_Unidad && m.Tipo_Mantenimiento === 'Preventivo',
      ),
    );

    const ultimoPreventivo = unitPreventives[0];
    if (!ultimoPreventivo) {
      const kmDesdeInicial = unidad.Km_Actual - unidad.Km_Inicial;
      if (kmDesdeInicial >= 10000) {
        mantenimientosAlerts.push({
          id: `mnt-${unidad.ID_Unidad}`,
          categoria: 'mantenimiento',
          severidad: 'vencida',
          titulo: `Servicio preventivo ${unidad.Codigo} ${unidad.Modelo}`,
          detalle: `Sin preventivo previo registrado · ${kmDesdeInicial.toLocaleString('es-MX')} km recorridos desde alta`,
          diasRestantes: -1,
          fechaObjetivo: toIsoDateString(ref),
          entidadId: unidad.ID_Unidad,
        });
      }
      continue;
    }

    const lastDate = parseIsoDate(ultimoPreventivo.Fecha);
    if (!lastDate) {
      continue;
    }

    const nextDueDate = addMonths(lastDate, 6);
    const diasParaFechaLimite = diffDays(nextDueDate, ref);
    const kmDesdeServicio = Math.max(0, unidad.Km_Actual - ultimoPreventivo.Km_Actual);

    const vencidoPorTiempo = diasParaFechaLimite <= 0;
    const vencidoPorKm = kmDesdeServicio >= 10000;
    const proximoPorTiempo = !vencidoPorTiempo && diasParaFechaLimite <= 30;
    const proximoPorKm = !vencidoPorKm && kmDesdeServicio >= 9000;

    if (vencidoPorTiempo || vencidoPorKm || proximoPorTiempo || proximoPorKm) {
      const isVencida = vencidoPorTiempo || vencidoPorKm;
      const motivos: string[] = [];
      if (vencidoPorTiempo) {
        motivos.push(`>= 6 meses (último: ${ultimoPreventivo.Fecha})`);
      } else if (proximoPorTiempo) {
        motivos.push(`vence por tiempo en ${diasParaFechaLimite} días`);
      }
      if (vencidoPorKm) {
        motivos.push(`+${kmDesdeServicio.toLocaleString('es-MX')} km desde último servicio`);
      } else if (proximoPorKm) {
        motivos.push(`${kmDesdeServicio.toLocaleString('es-MX')} km / 10,000 km`);
      }

      mantenimientosAlerts.push({
        id: `mnt-${unidad.ID_Unidad}`,
        categoria: 'mantenimiento',
        severidad: isVencida ? 'vencida' : 'proxima',
        titulo: `Servicio preventivo ${unidad.Codigo} ${unidad.Modelo}`,
        detalle: motivos.join(' · '),
        diasRestantes: vencidoPorKm && diasParaFechaLimite > 0 ? 0 : diasParaFechaLimite,
        fechaObjetivo: toIsoDateString(nextDueDate),
        entidadId: unidad.ID_Unidad,
      });
    }
  }

  const sortAlerts = (list: AlertaItem[]): AlertaItem[] =>
    list.slice().sort((a, b) => {
      if (a.severidad !== b.severidad) {
        return a.severidad === 'vencida' ? -1 : 1;
      }
      return a.diasRestantes - b.diasRestantes;
    });

  const sortedLicencias = sortAlerts(licencias);
  const sortedPolizas = sortAlerts(polizas);
  const sortedMantenimientos = sortAlerts(mantenimientosAlerts);
  const allAlertas = sortAlerts([
    ...sortedLicencias,
    ...sortedPolizas,
    ...sortedMantenimientos,
  ]);

  return {
    alertas: allAlertas,
    licencias: sortedLicencias,
    polizas: sortedPolizas,
    mantenimientos: sortedMantenimientos,
    unidadesSinPolizaCount: unidadesSinPolizaIds.length,
    unidadesSinPolizaIds,
  };
}

// ---------------------------------------------------------------------------
// Centro de Reportes PDF (Paridad 100% con los 2 Bots de AppSheet)
// ---------------------------------------------------------------------------

export type ReportCategory = 'combustible' | 'gastos';
export type ReportModality = 'resumen' | 'detallado' | 'trimestral' | 'semestral';
export type ComparativeGroupBy = 'unidad' | 'tipo';

export interface CustomDateRange {
  start: Date;
  end: Date;
  startIso: string;
  endIso: string;
  weeks: number;
  months: string[];
}

export interface ClosingMonthsRange extends CustomDateRange {
  closingMonthKey: string;
}

export interface FuelSummaryReportRow {
  unidad: Unidad;
  cargas: number;
  litros: number;
  importe: number;
  recorrido: number;
  rendimientoPromedio: number | null;
  presupuestoPeriodo: number;
  desviacionMXN: number;
  participacionPct: number;
}

export interface FuelSummaryReportResult {
  startIso: string;
  endIso: string;
  weeks: number;
  rows: FuelSummaryReportRow[];
  totalCargas: number;
  totalLitros: number;
  totalImporte: number;
  totalRecorrido: number;
  totalPresupuesto: number;
  totalDesviacion: number;
}

export interface FuelDetailedReportRow {
  registro: RegistroCombustible;
  unidad: Unidad | null;
  choferNombre: string;
  importe: number;
  recorrido: number;
  rendimiento: number | null;
}

export interface FuelDetailedUnitSubtotal {
  unidadId: string;
  codigo: string;
  modelo: string;
  cargas: number;
  litros: number;
  importe: number;
  recorrido: number;
}

export interface FuelDetailedReportResult {
  startIso: string;
  endIso: string;
  rows: FuelDetailedReportRow[];
  unitSubtotals: FuelDetailedUnitSubtotal[];
  grandTotalCargas: number;
  grandTotalLitros: number;
  grandTotalImporte: number;
  grandTotalRecorrido: number;
}

export interface ExpenseSummaryUnitRow {
  unidad: Unidad;
  registros: number;
  importe: number;
  participacionPct: number;
}

export interface ExpenseSummaryTipoRow {
  tipo: string;
  registros: number;
  importe: number;
  participacionPct: number;
}

export interface ExpensesSummaryReportResult {
  startIso: string;
  endIso: string;
  byUnit: ExpenseSummaryUnitRow[];
  byTipo: ExpenseSummaryTipoRow[];
  totalRegistros: number;
  totalImporte: number;
}

export interface ExpenseDetailedReportRow {
  gasto: RegistroGasto;
  unidad: Unidad | null;
  importe: number;
}

export interface ExpenseDetailedUnitSubtotal {
  unidadId: string;
  codigo: string;
  modelo: string;
  registros: number;
  importe: number;
}

export interface ExpensesDetailedReportResult {
  startIso: string;
  endIso: string;
  rows: ExpenseDetailedReportRow[];
  unitSubtotals: ExpenseDetailedUnitSubtotal[];
  grandTotalRegistros: number;
  grandTotalImporte: number;
}

export interface ComparativePivotReportRow {
  key: string;
  label: string;
  secondaryLabel: string;
  monthlyTotals: Record<string, number>;
  total: number;
  promedioMensual: number;
  participacionPct: number;
}

export interface ComparativePivotReportResult {
  category: ReportCategory;
  periodMonths: 3 | 6;
  groupBy: ComparativeGroupBy;
  months: string[];
  startIso: string;
  endIso: string;
  rows: ComparativePivotReportRow[];
  totalsByMonth: Record<string, number>;
  grandTotal: number;
  grandPromedioMensual: number;
}

export function buildCustomDateRange(
  rawStartIso: string,
  rawEndIso: string,
): CustomDateRange {
  const parsedStart = parseIsoDate(rawStartIso) ?? new Date(2026, 0, 1);
  const parsedEnd = parseIsoDate(rawEndIso) ?? parsedStart;

  const startBase =
    parsedStart.getTime() <= parsedEnd.getTime() ? parsedStart : parsedEnd;
  const endBase =
    parsedStart.getTime() <= parsedEnd.getTime() ? parsedEnd : parsedStart;

  const start = new Date(
    startBase.getFullYear(),
    startBase.getMonth(),
    startBase.getDate(),
    0,
    0,
    0,
    0,
  );
  const end = new Date(
    endBase.getFullYear(),
    endBase.getMonth(),
    endBase.getDate(),
    23,
    59,
    59,
    999,
  );

  const months: string[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const endMonth = new Date(end.getFullYear(), end.getMonth(), 1);
  while (cursor.getTime() <= endMonth.getTime()) {
    months.push(toMonthKey(cursor));
    cursor.setMonth(cursor.getMonth() + 1);
  }

  const rawWeeks = (end.getTime() - start.getTime() + 1) / MS_PER_WEEK;
  const weeks = Math.max(1, Number(rawWeeks.toFixed(2)));

  return {
    start,
    end,
    startIso: toIsoDateString(start),
    endIso: toIsoDateString(end),
    weeks,
    months,
  };
}

export function buildMonthsEndingAt(
  closingMonthKey: string,
  count: 3 | 6,
): ClosingMonthsRange {
  const match = /^(\d{4})-(\d{2})$/.exec(closingMonthKey.trim());
  const baseYear = match ? Number(match[1]) : 2026;
  const baseMonthIndex = match ? Math.max(0, Math.min(11, Number(match[2]) - 1)) : 11;

  const start = new Date(baseYear, baseMonthIndex - (count - 1), 1, 0, 0, 0, 0);
  const end = new Date(baseYear, baseMonthIndex + 1, 0, 23, 59, 59, 999);

  const months: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const cursor = new Date(start.getFullYear(), start.getMonth() + i, 1);
    months.push(toMonthKey(cursor));
  }

  const rawWeeks = (end.getTime() - start.getTime() + 1) / MS_PER_WEEK;
  const weeks = Math.max(1, Number(rawWeeks.toFixed(2)));

  return {
    closingMonthKey: `${baseYear}-${String(baseMonthIndex + 1).padStart(2, '0')}`,
    start,
    end,
    startIso: toIsoDateString(start),
    endIso: toIsoDateString(end),
    weeks,
    months,
  };
}

function isDateInCustomRange(isoDate: string, range: CustomDateRange): boolean {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) {
    return false;
  }
  const time = parsed.getTime();
  return time >= range.start.getTime() && time <= range.end.getTime();
}

export function calcFuelSummaryReport(
  unidades: readonly Unidad[],
  combustible: readonly RegistroCombustible[],
  startIso: string,
  endIso: string,
): FuelSummaryReportResult {
  const range = buildCustomDateRange(startIso, endIso);
  const unitSet = new Set(unidades.map((u) => u.ID_Unidad));
  const statsByUnit = new Map<
    string,
    { cargas: number; litros: number; importe: number; recorrido: number }
  >();

  for (const reg of combustible) {
    if (!unitSet.has(reg.ID_Unidad) || !isDateInCustomRange(reg.Fecha, range)) {
      continue;
    }
    const metrics = calcFuelMetrics(reg);
    const litros = Number.isFinite(reg.Litros) && reg.Litros > 0 ? reg.Litros : 0;
    const prev = statsByUnit.get(reg.ID_Unidad) ?? {
      cargas: 0,
      litros: 0,
      importe: 0,
      recorrido: 0,
    };
    prev.cargas += 1;
    prev.litros += litros;
    prev.importe += metrics.importe;
    prev.recorrido += metrics.recorrido;
    statsByUnit.set(reg.ID_Unidad, prev);
  }

  const rawRows = unidades
    .map((unidad) => {
      const stats = statsByUnit.get(unidad.ID_Unidad) ?? {
        cargas: 0,
        litros: 0,
        importe: 0,
        recorrido: 0,
      };
      const weeklyBudget =
        Number.isFinite(unidad.Presupuesto) && unidad.Presupuesto > 0
          ? unidad.Presupuesto
          : 0;
      const presupuestoPeriodo = Number((weeklyBudget * range.weeks).toFixed(2));
      const importe = Number(stats.importe.toFixed(2));
      const litros = Number(stats.litros.toFixed(2));
      const recorrido = Math.round(stats.recorrido);
      const rendimientoPromedio =
        recorrido > 0 && litros > 0 ? Number((recorrido / litros).toFixed(2)) : null;
      const desviacionMXN = Number((importe - presupuestoPeriodo).toFixed(2));

      return {
        unidad,
        cargas: stats.cargas,
        litros,
        importe,
        recorrido,
        rendimientoPromedio,
        presupuestoPeriodo,
        desviacionMXN,
      };
    })
    .filter((row) => row.cargas > 0 || unidades.length === 1);

  const totalImporte = Number(
    rawRows.reduce((acc, r) => acc + r.importe, 0).toFixed(2),
  );
  const totalLitros = Number(
    rawRows.reduce((acc, r) => acc + r.litros, 0).toFixed(2),
  );
  const totalCargas = rawRows.reduce((acc, r) => acc + r.cargas, 0);
  const totalRecorrido = rawRows.reduce((acc, r) => acc + r.recorrido, 0);
  const totalPresupuesto = Number(
    rawRows.reduce((acc, r) => acc + r.presupuestoPeriodo, 0).toFixed(2),
  );
  const totalDesviacion = Number((totalImporte - totalPresupuesto).toFixed(2));

  const rows: FuelSummaryReportRow[] = rawRows
    .map((row) => ({
      ...row,
      participacionPct:
        totalImporte > 0
          ? Number(((row.importe / totalImporte) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => {
      if (b.importe !== a.importe) {
        return b.importe - a.importe;
      }
      return a.unidad.Codigo.localeCompare(b.unidad.Codigo, 'es-MX');
    });

  return {
    startIso: range.startIso,
    endIso: range.endIso,
    weeks: range.weeks,
    rows,
    totalCargas,
    totalLitros,
    totalImporte,
    totalRecorrido,
    totalPresupuesto,
    totalDesviacion,
  };
}

export function calcFuelDetailedReport(
  unidades: readonly Unidad[],
  choferes: readonly Chofer[],
  combustible: readonly RegistroCombustible[],
  startIso: string,
  endIso: string,
): FuelDetailedReportResult {
  const range = buildCustomDateRange(startIso, endIso);
  const unitById = new Map(unidades.map((u) => [u.ID_Unidad, u]));
  const choferById = new Map(choferes.map((c) => [c.ID_Chofer, c]));

  const filtered = combustible
    .filter((reg) => unitById.has(reg.ID_Unidad) && isDateInCustomRange(reg.Fecha, range))
    .slice()
    .sort((a, b) => {
      const dateA = parseIsoDate(a.Fecha)?.getTime() ?? 0;
      const dateB = parseIsoDate(b.Fecha)?.getTime() ?? 0;
      if (dateA !== dateB) {
        return dateA - dateB;
      }
      return a.Folio_Nota.localeCompare(b.Folio_Nota, 'es-MX', { numeric: true });
    });

  const subtotalMap = new Map<string, FuelDetailedUnitSubtotal>();
  let grandTotalLitros = 0;
  let grandTotalImporte = 0;
  let grandTotalRecorrido = 0;

  const rows: FuelDetailedReportRow[] = filtered.map((registro) => {
    const unidad = unitById.get(registro.ID_Unidad) ?? null;
    const chofer = choferById.get(registro.ID_Chofer);
    const metrics = calcFuelMetrics(registro);
    const litros = Number.isFinite(registro.Litros) && registro.Litros > 0 ? registro.Litros : 0;

    grandTotalLitros += litros;
    grandTotalImporte += metrics.importe;
    grandTotalRecorrido += metrics.recorrido;

    const existing = subtotalMap.get(registro.ID_Unidad) ?? {
      unidadId: registro.ID_Unidad,
      codigo: unidad?.Codigo ?? registro.ID_Unidad,
      modelo: unidad?.Modelo ?? 'Unidad',
      cargas: 0,
      litros: 0,
      importe: 0,
      recorrido: 0,
    };
    existing.cargas += 1;
    existing.litros = Number((existing.litros + litros).toFixed(2));
    existing.importe = Number((existing.importe + metrics.importe).toFixed(2));
    existing.recorrido += metrics.recorrido;
    subtotalMap.set(registro.ID_Unidad, existing);

    return {
      registro,
      unidad,
      choferNombre: chofer?.Nombre_Completo ?? (registro.ID_Chofer || 'Sin chofer'),
      importe: metrics.importe,
      recorrido: metrics.recorrido,
      rendimiento: metrics.rendimiento,
    };
  });

  const unitSubtotals = Array.from(subtotalMap.values()).sort((a, b) =>
    a.codigo.localeCompare(b.codigo, 'es-MX', { numeric: true }),
  );

  return {
    startIso: range.startIso,
    endIso: range.endIso,
    rows,
    unitSubtotals,
    grandTotalCargas: rows.length,
    grandTotalLitros: Number(grandTotalLitros.toFixed(2)),
    grandTotalImporte: Number(grandTotalImporte.toFixed(2)),
    grandTotalRecorrido,
  };
}

export function calcExpensesSummaryReport(
  unidades: readonly Unidad[],
  gastos: readonly RegistroGasto[],
  startIso: string,
  endIso: string,
): ExpensesSummaryReportResult {
  const range = buildCustomDateRange(startIso, endIso);
  const unitById = new Map(unidades.map((u) => [u.ID_Unidad, u]));

  const unitStats = new Map<string, { registros: number; importe: number }>();
  const tipoStats = new Map<string, { registros: number; importe: number }>();

  let totalRegistros = 0;
  let totalImporte = 0;

  for (const gasto of gastos) {
    if (!unitById.has(gasto.ID_Unidad) || !isDateInCustomRange(gasto.Fecha, range)) {
      continue;
    }
    const importe = Number.isFinite(gasto.Importe) ? gasto.Importe : 0;
    totalRegistros += 1;
    totalImporte += importe;

    const uPrev = unitStats.get(gasto.ID_Unidad) ?? { registros: 0, importe: 0 };
    uPrev.registros += 1;
    uPrev.importe += importe;
    unitStats.set(gasto.ID_Unidad, uPrev);

    const tKey = gasto.Tipo || 'Otros';
    const tPrev = tipoStats.get(tKey) ?? { registros: 0, importe: 0 };
    tPrev.registros += 1;
    tPrev.importe += importe;
    tipoStats.set(tKey, tPrev);
  }

  const safeTotal = Number(totalImporte.toFixed(2));

  const byUnit: ExpenseSummaryUnitRow[] = Array.from(unitStats.entries())
    .map(([unitId, stats]) => {
      const unidad = unitById.get(unitId)!;
      const importe = Number(stats.importe.toFixed(2));
      return {
        unidad,
        registros: stats.registros,
        importe,
        participacionPct:
          safeTotal > 0 ? Number(((importe / safeTotal) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => {
      if (b.importe !== a.importe) {
        return b.importe - a.importe;
      }
      return a.unidad.Codigo.localeCompare(b.unidad.Codigo, 'es-MX');
    });

  const byTipo: ExpenseSummaryTipoRow[] = Array.from(tipoStats.entries())
    .map(([tipo, stats]) => {
      const importe = Number(stats.importe.toFixed(2));
      return {
        tipo,
        registros: stats.registros,
        importe,
        participacionPct:
          safeTotal > 0 ? Number(((importe / safeTotal) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => {
      if (b.importe !== a.importe) {
        return b.importe - a.importe;
      }
      return a.tipo.localeCompare(b.tipo, 'es-MX');
    });

  return {
    startIso: range.startIso,
    endIso: range.endIso,
    byUnit,
    byTipo,
    totalRegistros,
    totalImporte: safeTotal,
  };
}

export function calcExpensesDetailedReport(
  unidades: readonly Unidad[],
  gastos: readonly RegistroGasto[],
  startIso: string,
  endIso: string,
): ExpensesDetailedReportResult {
  const range = buildCustomDateRange(startIso, endIso);
  const unitById = new Map(unidades.map((u) => [u.ID_Unidad, u]));

  const filtered = gastos
    .filter((g) => unitById.has(g.ID_Unidad) && isDateInCustomRange(g.Fecha, range))
    .slice()
    .sort((a, b) => {
      const dateA = parseIsoDate(a.Fecha)?.getTime() ?? 0;
      const dateB = parseIsoDate(b.Fecha)?.getTime() ?? 0;
      if (dateA !== dateB) {
        return dateA - dateB;
      }
      return a.Folio_Documento.localeCompare(b.Folio_Documento, 'es-MX', {
        numeric: true,
      });
    });

  const subtotalMap = new Map<string, ExpenseDetailedUnitSubtotal>();
  let grandTotalImporte = 0;

  const rows: ExpenseDetailedReportRow[] = filtered.map((gasto) => {
    const unidad = unitById.get(gasto.ID_Unidad) ?? null;
    const importe = Number.isFinite(gasto.Importe) ? Number(gasto.Importe.toFixed(2)) : 0;
    grandTotalImporte += importe;

    const existing = subtotalMap.get(gasto.ID_Unidad) ?? {
      unidadId: gasto.ID_Unidad,
      codigo: unidad?.Codigo ?? gasto.ID_Unidad,
      modelo: unidad?.Modelo ?? 'Unidad',
      registros: 0,
      importe: 0,
    };
    existing.registros += 1;
    existing.importe = Number((existing.importe + importe).toFixed(2));
    subtotalMap.set(gasto.ID_Unidad, existing);

    return {
      gasto,
      unidad,
      importe,
    };
  });

  const unitSubtotals = Array.from(subtotalMap.values()).sort((a, b) =>
    a.codigo.localeCompare(b.codigo, 'es-MX', { numeric: true }),
  );

  return {
    startIso: range.startIso,
    endIso: range.endIso,
    rows,
    unitSubtotals,
    grandTotalRegistros: rows.length,
    grandTotalImporte: Number(grandTotalImporte.toFixed(2)),
  };
}

export function calcComparativePivotReport(
  unidades: readonly Unidad[],
  combustible: readonly RegistroCombustible[],
  gastos: readonly RegistroGasto[],
  category: ReportCategory,
  closingMonthKey: string,
  periodMonths: 3 | 6,
  groupBy: ComparativeGroupBy = 'unidad',
): ComparativePivotReportResult {
  const effectiveGroupBy: ComparativeGroupBy =
    category === 'combustible' ? 'unidad' : groupBy;
  const range = buildMonthsEndingAt(closingMonthKey, periodMonths);
  const monthSet = new Set(range.months);
  const unitById = new Map(unidades.map((u) => [u.ID_Unidad, u]));

  const bucketMap = new Map<
    string,
    { label: string; secondaryLabel: string; months: Map<string, number> }
  >();

  if (effectiveGroupBy === 'unidad') {
    for (const u of unidades) {
      bucketMap.set(u.ID_Unidad, {
        label: u.Codigo,
        secondaryLabel: `${u.Modelo} · ${u.Tipo_Unidad}`,
        months: new Map<string, number>(),
      });
    }
  }

  const addValue = (
    key: string,
    label: string,
    secondaryLabel: string,
    isoDate: string,
    amount: number,
  ): void => {
    if (!isDateInCustomRange(isoDate, range)) {
      return;
    }
    const parsed = parseIsoDate(isoDate);
    if (!parsed) {
      return;
    }
    const monthKey = toMonthKey(parsed);
    if (!monthSet.has(monthKey)) {
      return;
    }
    let entry = bucketMap.get(key);
    if (!entry) {
      entry = { label, secondaryLabel, months: new Map<string, number>() };
      bucketMap.set(key, entry);
    }
    entry.months.set(monthKey, (entry.months.get(monthKey) ?? 0) + amount);
  };

  if (category === 'combustible') {
    for (const reg of combustible) {
      const unidad = unitById.get(reg.ID_Unidad);
      if (!unidad) {
        continue;
      }
      const { importe } = calcFuelMetrics(reg);
      addValue(
        unidad.ID_Unidad,
        unidad.Codigo,
        `${unidad.Modelo} · ${unidad.Tipo_Unidad}`,
        reg.Fecha,
        importe,
      );
    }
  } else {
    for (const gasto of gastos) {
      const unidad = unitById.get(gasto.ID_Unidad);
      if (!unidad) {
        continue;
      }
      const importe = Number.isFinite(gasto.Importe) ? gasto.Importe : 0;
      if (effectiveGroupBy === 'tipo') {
        const tipoKey = gasto.Tipo || 'Otros';
        addValue(tipoKey, tipoKey, 'Categoría de gasto', gasto.Fecha, importe);
      } else {
        addValue(
          unidad.ID_Unidad,
          unidad.Codigo,
          `${unidad.Modelo} · ${unidad.Tipo_Unidad}`,
          gasto.Fecha,
          importe,
        );
      }
    }
  }

  const totalsByMonth: Record<string, number> = {};
  for (const m of range.months) {
    totalsByMonth[m] = 0;
  }

  const prelimRows = Array.from(bucketMap.entries())
    .map(([key, bucket]) => {
      const monthlyTotals: Record<string, number> = {};
      let total = 0;
      for (const m of range.months) {
        const val = Number((bucket.months.get(m) ?? 0).toFixed(2));
        monthlyTotals[m] = val;
        total += val;
      }
      const roundedTotal = Number(total.toFixed(2));
      return {
        key,
        label: bucket.label,
        secondaryLabel: bucket.secondaryLabel,
        monthlyTotals,
        total: roundedTotal,
        promedioMensual: Number((roundedTotal / periodMonths).toFixed(2)),
      };
    })
    .filter((row) => row.total > 0 || (effectiveGroupBy === 'unidad' && unidades.length === 1));

  const grandTotal = Number(
    prelimRows.reduce((acc, r) => acc + r.total, 0).toFixed(2),
  );

  for (const row of prelimRows) {
    for (const m of range.months) {
      totalsByMonth[m] = Number((totalsByMonth[m] + (row.monthlyTotals[m] ?? 0)).toFixed(2));
    }
  }

  const rows: ComparativePivotReportRow[] = prelimRows
    .map((row) => ({
      ...row,
      participacionPct:
        grandTotal > 0 ? Number(((row.total / grandTotal) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => {
      if (b.total !== a.total) {
        return b.total - a.total;
      }
      return a.label.localeCompare(b.label, 'es-MX', { numeric: true });
    });

  return {
    category,
    periodMonths,
    groupBy: effectiveGroupBy,
    months: range.months,
    startIso: range.startIso,
    endIso: range.endIso,
    rows,
    totalsByMonth,
    grandTotal,
    grandPromedioMensual: Number((grandTotal / periodMonths).toFixed(2)),
  };
}
