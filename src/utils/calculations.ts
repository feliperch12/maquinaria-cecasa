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
