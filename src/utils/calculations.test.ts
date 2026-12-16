import { describe, expect, it } from 'vitest';
import type {
  Chofer,
  RegistroCombustible,
  RegistroGasto,
  RegistroMantenimiento,
  Seguro,
  Unidad,
} from '../types';
import {
  buildMonthsEndingAt,
  calcAnnualizedInsurance,
  calcBudgetDeviations,
  calcComparativePivotReport,
  calcExpensesDetailedReport,
  calcExpensesSummaryReport,
  calcFuelDetailedReport,
  calcFuelMetrics,
  calcFuelSummaryReport,
  calcMonthlyPivot,
  calcProratedInsurance,
  calcReminders,
  calcUnitTcoSummary,
  getPeriodRange,
  getPolizaStatusInfo,
  sortChronologicallyDesc,
} from './calculations';

const refDate = new Date(2026, 11, 16); // 2026-12-16

const sampleUnits: Unidad[] = [
  {
    ID_Unidad: 'U-01',
    Codigo: 'A-06',
    Modelo: 'JETTA BLANCO',
    Fecha: '2022-03-10',
    Valor_Adquisicion: 380000,
    Razon_Social: 'CEC',
    Descripcion: 'Sedán supervisión',
    Placas: 'FTR-412-A',
    No_Serie: '3VW2B7AJ9NM012345',
    Area: 'Proyectos',
    Tipo_Unidad: 'Ligera',
    ID_Chofer: 'CH-01',
    Tipo_Combustible: 'Gasolina Magna',
    Km_Inicial: 12000,
    Km_Actual: 68500,
    Valor_Mercado: 265000,
    Activo: true,
    Presupuesto: 1500,
    Factura: 'FAC-1001',
  },
  {
    ID_Unidad: 'U-02',
    Codigo: 'M-22',
    Modelo: 'RETROEXCAVADORA 310SL',
    Fecha: '2021-03-15',
    Valor_Adquisicion: 1850000,
    Razon_Social: 'CEC',
    Descripcion: 'Retroexcavadora John Deere 310SL',
    Placas: 'N/A',
    No_Serie: '1T0310SLKHE318492',
    Area: 'Urbanización',
    Tipo_Unidad: 'Pesada',
    ID_Chofer: 'CH-02',
    Tipo_Combustible: 'Diésel',
    Km_Inicial: 500,
    Km_Actual: 4280,
    Valor_Mercado: 0,
    Activo: true,
    Presupuesto: 4500,
    Factura: 'FAC-1002',
  },
  {
    ID_Unidad: 'U-03',
    Codigo: 'V-11',
    Modelo: 'TRACTOCAMIÓN T800',
    Fecha: '2020-06-01',
    Valor_Adquisicion: 2100000,
    Razon_Social: 'IMP',
    Descripcion: 'Kenworth T800',
    Placas: 'JX-8812-B',
    No_Serie: '1XKDPB9X9LJ401928',
    Area: 'Maquinaria',
    Tipo_Unidad: 'Camiones',
    ID_Chofer: 'CH-03',
    Tipo_Combustible: 'Diésel',
    Km_Inicial: 80000,
    Km_Actual: 195000,
    Valor_Mercado: 0,
    Activo: true,
    Presupuesto: 6000,
    Factura: 'FAC-1003',
  },
];

describe('getPeriodRange', () => {
  it('computes 3M range from Oct to Dec 2026 with chronological month keys', () => {
    const range = getPeriodRange('3M', refDate);
    expect(range.months).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(range.start.getFullYear()).toBe(2026);
    expect(range.start.getMonth()).toBe(9);
    expect(range.start.getDate()).toBe(1);
    expect(range.weeks).toBe(11);
  });

  it('computes 18M range spanning 2025 and 2026 chronologically', () => {
    const range = getPeriodRange('18M', refDate);
    expect(range.months).toHaveLength(18);
    expect(range.months[0]).toBe('2025-07');
    expect(range.months[17]).toBe('2026-12');
  });
});

describe('calcFuelMetrics', () => {
  it('calculates importe, recorrido and rendimiento cleanly', () => {
    const result = calcFuelMetrics({
      Litros: 40,
      Precio: 23.5,
      Km_Actual: 68500,
      Km_Anterior: 68100,
    });
    expect(result.importe).toBe(940);
    expect(result.recorrido).toBe(400);
    expect(result.rendimiento).toBe(10);
  });

  it('handles Km_Actual === 0 and Litros === 0 without NaN or Infinity', () => {
    const zeroKm = calcFuelMetrics({
      Litros: 50,
      Precio: 25,
      Km_Actual: 0,
      Km_Anterior: 1200,
    });
    expect(zeroKm.importe).toBe(1250);
    expect(zeroKm.recorrido).toBe(0);
    expect(zeroKm.rendimiento).toBeNull();

    const zeroLiters = calcFuelMetrics({
      Litros: 0,
      Precio: 25,
      Km_Actual: 1500,
      Km_Anterior: 1200,
    });
    expect(zeroLiters.importe).toBe(0);
    expect(zeroLiters.recorrido).toBe(300);
    expect(zeroLiters.rendimiento).toBeNull();
  });
});

describe('calcUnitTcoSummary', () => {
  it('uses Valor_Mercado > 10 else Valor_Adquisicion > 10, classifies semaphores and groups totals', () => {
    const range = getPeriodRange('3M', refDate);
    const fuel: RegistroCombustible[] = [
      {
        ID_Registro: 'FC-1',
        Fecha: '2026-11-10',
        Folio_Nota: 'F-1',
        ID_Unidad: 'U-01',
        ID_Chofer: 'CH-01',
        Litros: 1000,
        Precio: 25,
        Km_Actual: 68500,
        Km_Anterior: 67500,
      },
      {
        ID_Registro: 'FC-2',
        Fecha: '2026-11-15',
        Folio_Nota: 'F-2',
        ID_Unidad: 'U-02',
        ID_Chofer: 'CH-02',
        Litros: 10000,
        Precio: 80,
        Km_Actual: 4280,
        Km_Anterior: 4100,
      },
    ];
    const gastos: RegistroGasto[] = [
      {
        ID_Registro: 'G-1',
        Fecha: '2026-10-20',
        ID_Unidad: 'U-01',
        Proveedor: 'Taller Sur',
        Tipo: 'Servicios',
        Documento: 'Factura',
        Folio_Documento: 'FAC-1',
        Descripcion: 'Afinación',
        Importe: 75000,
      },
      {
        ID_Registro: 'G-2',
        Fecha: '2026-12-01',
        ID_Unidad: 'U-02',
        Proveedor: 'Hidráulica Bajío',
        Tipo: 'Reparaciones',
        Documento: 'Factura',
        Folio_Documento: 'FAC-2',
        Descripcion: 'Reparación mayor',
        Importe: 300000,
      },
    ];
    const seguros: Seguro[] = [
      {
        ID_Seguro: 'S-1',
        ID_Unidad: 'U-01',
        Aseguradora: 'Qualitas',
        Tipo_Seguro: 'Amplia',
        Poliza: 'Q-1',
        Fecha_Pago: '2026-06-01',
        Tipo_Vigencia: 'Anual',
        Vigencia: '2027-06-01',
        Compañia: 'CEC',
        Encargado: 'Felipe Rivera',
        Telefono: '3121000000',
        Costo: 15000,
        Telefono_Emergencia: '8008002880',
        Tipo_Cobertura: 'Responsabilidad Civil',
        Poliza_Archivo: 'q1.pdf',
      },
    ];

    const summary = calcUnitTcoSummary(sampleUnits, fuel, gastos, seguros, range);
    expect(summary.groups).toHaveLength(3);

    const u1 = summary.rows.find((r) => r.unidad.ID_Unidad === 'U-01');
    expect(u1?.valuacionBase).toBe(265000);
    expect(u1?.costoSeguroAnual).toBe(15000);
    expect(u1?.costoSeguroPeriodo).toBe(3750); // 15000 * 3/12
    expect(u1?.totalAcumulado).toBe(103750); // 25000 + 75000 + 3750 = 103750 -> 39.2%
    expect(u1?.semaforo).toBe('Revisar');

    const u2 = summary.rows.find((r) => r.unidad.ID_Unidad === 'U-02');
    expect(u2?.valuacionBase).toBe(1850000);
    expect(u2?.totalAcumulado).toBe(1100000); // 800000 + 300000 -> 59.5%
    expect(u2?.semaforo).toBe('Evaluar Renovación');

    const u3 = summary.rows.find((r) => r.unidad.ID_Unidad === 'U-03');
    expect(u3?.totalAcumulado).toBe(0);
    expect(u3?.semaforo).toBe('Conservar');

    expect(summary.grandTotalAcumulado).toBe(1203750);
  });

  it('annualizes insurance by Tipo_Vigencia and prorates to selected TCO horizon (1M, 3M, 6M, 12M, 18M)', () => {
    const semestralSeguro: Seguro = {
      ID_Seguro: 'S-SEM',
      ID_Unidad: 'U-01',
      Aseguradora: 'Qualitas',
      Tipo_Seguro: 'Amplia',
      Poliza: 'Q-SEM',
      Fecha_Pago: '2026-11-13',
      Tipo_Vigencia: 'Semestral',
      Vigencia: '2027-05-13',
      Compañia: 'CEC',
      Encargado: 'Felipe Rivera',
      Telefono: '3121000000',
      Costo: 6000,
      Telefono_Emergencia: '8008002880',
      Tipo_Cobertura: 'Amplia',
      Poliza_Archivo: '',
    };

    const annualized = calcAnnualizedInsurance(semestralSeguro);
    expect(annualized).toBe(12000);
    expect(calcProratedInsurance(annualized, '1M')).toBe(1000);
    expect(calcProratedInsurance(annualized, '3M')).toBe(3000);
    expect(calcProratedInsurance(annualized, '6M')).toBe(6000);
    expect(calcProratedInsurance(annualized, '12M')).toBe(12000);
    expect(calcProratedInsurance(annualized, '18M')).toBe(18000);

    expect(calcAnnualizedInsurance({ Costo: 3000, Tipo_Vigencia: 'Trimestral' })).toBe(12000);
    expect(calcAnnualizedInsurance({ Costo: 2000, Tipo_Vigencia: 'Bimestral' })).toBe(12000);
    expect(calcAnnualizedInsurance({ Costo: 1000, Tipo_Vigencia: 'Mensual' })).toBe(12000);

    const summary6M = calcUnitTcoSummary(
      [sampleUnits[0]],
      [],
      [],
      [semestralSeguro],
      getPeriodRange('6M', refDate),
    );
    expect(summary6M.rows[0].costoSeguroAnual).toBe(12000);
    expect(summary6M.rows[0].costoSeguroPeriodo).toBe(6000);
    expect(summary6M.grandTotalSeguros).toBe(6000);
    expect(summary6M.grandTotalAcumulado).toBe(6000);
  });

  it('marks units without market or acquisition value > 10 as Sin valuar', () => {
    const noValUnit: Unidad = {
      ...sampleUnits[0],
      ID_Unidad: 'U-99',
      Valor_Mercado: 5,
      Valor_Adquisicion: 0,
    };
    const range = getPeriodRange('3M', refDate);
    const summary = calcUnitTcoSummary([noValUnit], [], [], [], range);
    expect(summary.rows[0].valuacionBase).toBe(0);
    expect(summary.rows[0].ratioGastoValor).toBeNull();
    expect(summary.rows[0].semaforo).toBe('Sin valuar');
  });
});

describe('calcMonthlyPivot', () => {
  it('builds chronologically ordered columns, averages, subtotals and grand total', () => {
    const range = getPeriodRange('3M', refDate);
    const fuel: RegistroCombustible[] = [
      {
        ID_Registro: 'FC-1',
        Fecha: '2026-10-12',
        Folio_Nota: 'N-1',
        ID_Unidad: 'U-01',
        ID_Chofer: 'CH-01',
        Litros: 40,
        Precio: 25,
        Km_Actual: 67500,
        Km_Anterior: 67100,
      },
      {
        ID_Registro: 'FC-2',
        Fecha: '2026-12-05',
        Folio_Nota: 'N-2',
        ID_Unidad: 'U-01',
        ID_Chofer: 'CH-01',
        Litros: 80,
        Precio: 25,
        Km_Actual: 68500,
        Km_Anterior: 67500,
      },
    ];

    const pivot = calcMonthlyPivot(sampleUnits, fuel, [], range, 'combustible');
    expect(pivot.months).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(pivot.grandTotalByMonth['2026-10']).toBe(1000);
    expect(pivot.grandTotalByMonth['2026-11']).toBe(0);
    expect(pivot.grandTotalByMonth['2026-12']).toBe(2000);
    expect(pivot.grandTotal).toBe(3000);
    expect(pivot.grandTotalPromedioMensual).toBe(1000);
  });
});

describe('calcBudgetDeviations', () => {
  it('prorates weekly budget by period weeks and sorts by highest deviation', () => {
    const range = getPeriodRange('3M', refDate); // 11 weeks
    const fuel: RegistroCombustible[] = [
      {
        ID_Registro: 'FC-1',
        Fecha: '2026-11-01',
        Folio_Nota: 'N-1',
        ID_Unidad: 'U-01',
        ID_Chofer: 'CH-01',
        Litros: 1000,
        Precio: 22,
        Km_Actual: 68500,
        Km_Anterior: 67500,
      },
    ];

    const deviations = calcBudgetDeviations(sampleUnits, fuel, range);
    expect(deviations[0].unidad.ID_Unidad).toBe('U-01');
    expect(deviations[0].presupuestoPeriodo).toBe(16500); // 1500 * 11
    expect(deviations[0].importePeriodo).toBe(22000);
    expect(deviations[0].desviacionMXN).toBe(5500);
    expect(deviations[0].semaforo).toBe('Excedido');
  });
});

describe('calcReminders and sortChronologicallyDesc', () => {
  it('detects expired/upcoming licenses, policies, uninsured units and preventive maintenance', () => {
    const choferes: Chofer[] = [
      {
        ID_Chofer: 'CH-01',
        Nombre_Completo: 'Juan Pérez',
        Fecha_Nacimiento: '1988-04-10',
        Domicilio: 'Colima, Col.',
        Fecha_Licencia: '2026-11-20', // vencida (-26d)
        Tipo_Licencia: 'Tipo B',
        Tipo_Sangre: 'O+',
        Telefono: '3121112233',
        Area: 'Proyectos',
        Licencia: 'LIC-01',
      },
      {
        ID_Chofer: 'CH-02',
        Nombre_Completo: 'Carlos Ruiz',
        Fecha_Nacimiento: '1990-02-14',
        Domicilio: 'Villa de Álvarez',
        Fecha_Licencia: '2027-01-15', // próxima (+30d)
        Tipo_Licencia: 'Tipo C',
        Tipo_Sangre: 'A+',
        Telefono: '3124445566',
        Area: 'Urbanización',
        Licencia: 'LIC-02',
      },
    ];

    const seguros: Seguro[] = [
      {
        ID_Seguro: 'S-1',
        ID_Unidad: 'U-01',
        Aseguradora: 'Qualitas',
        Tipo_Seguro: 'Amplia',
        Poliza: 'Q-2026-01',
        Fecha_Pago: '2026-01-10',
        Tipo_Vigencia: 'Anual',
        Vigencia: '2027-01-10', // próxima (+25d)
        Compañia: 'CEC',
        Encargado: 'Felipe Rivera',
        Telefono: '3121000000',
        Costo: 14500,
        Telefono_Emergencia: '8008002880',
        Tipo_Cobertura: 'Responsabilidad Civil',
        Poliza_Archivo: 'q1.pdf',
      },
    ];

    const mantenimientos: RegistroMantenimiento[] = [
      {
        ID_Registro: 'M-1',
        Fecha: '2026-04-01', // > 6 meses al 2026-12-16
        ID_Unidad: 'U-01',
        Folio: 'MNT-01',
        Km_Actual: 57000, // +11,500 km desde 57,000 hasta 68,500
        Tipo_Mantenimiento: 'Preventivo',
        Descripcion: 'Servicio 60k',
        Taller: 'Taller CECASA',
        Factura: 'FAC-M1',
      },
    ];

    const reminders = calcReminders(choferes, seguros, sampleUnits, mantenimientos, refDate);
    expect(reminders.licencias).toHaveLength(2);
    expect(reminders.licencias[0].severidad).toBe('vencida');
    expect(reminders.licencias[1].severidad).toBe('proxima');

    expect(reminders.polizas).toHaveLength(1);
    expect(reminders.unidadesSinPolizaCount).toBe(2); // U-02 y U-03 activas sin póliza

    expect(reminders.mantenimientos).toHaveLength(2); // U-01 (>6m & >10k km) y U-03 (sin preventivo previo y >10k km desde inicial)
    expect(reminders.alertas[0].severidad).toBe('vencida');
  });

  it('evaluates policy status strictly against Vigencia (never Fecha_Pago) and derives fallback when Vigencia is empty', () => {
    const paidRecentValidUntilMay: Seguro = {
      ID_Seguro: 'S-NOV',
      ID_Unidad: 'U-01',
      Aseguradora: 'GNP',
      Tipo_Seguro: 'Amplia',
      Poliza: 'GNP-2026-11',
      Fecha_Pago: '2026-11-13',
      Tipo_Vigencia: 'Semestral',
      Vigencia: '2027-05-13',
      Compañia: 'CEC',
      Encargado: 'Felipe Rivera',
      Telefono: '',
      Costo: 8500,
      Telefono_Emergencia: '',
      Tipo_Cobertura: 'Responsabilidad Civil',
      Poliza_Archivo: '',
    };

    const statusInfo = getPolizaStatusInfo(paidRecentValidUntilMay, refDate);
    expect(statusInfo.status).toBe('Vigente');
    expect(statusInfo.diasRestantes).toBe(148);
    expect(statusInfo.fechaVigencia).toBe('2027-05-13');

    const reminders = calcReminders([], [paidRecentValidUntilMay], [sampleUnits[0]], [], refDate);
    expect(reminders.polizas).toHaveLength(0);

    const missingVigencia: Seguro = {
      ...paidRecentValidUntilMay,
      ID_Seguro: 'S-DERIVED',
      Vigencia: '',
    };
    const derivedStatus = getPolizaStatusInfo(missingVigencia, refDate);
    expect(derivedStatus.status).toBe('Vigente');
    expect(derivedStatus.diasRestantes).toBe(148);
    expect(derivedStatus.fechaVigencia).toBe('2027-05-13');
  });

  it('sorts items chronologically descending regardless of month name', () => {
    const items = [
      { id: 1, Fecha: '2026-02-10' },
      { id: 2, Fecha: '2026-12-01' },
      { id: 3, Fecha: '2025-11-30' },
      { id: 4, Fecha: '2026-04-15' },
    ];
    const sorted = sortChronologicallyDesc(items);
    expect(sorted.map((i) => i.id)).toEqual([2, 4, 1, 3]);
  });
});

describe('Reportes PDF pure calculations (8 AppSheet variants)', () => {
  const choferes: Chofer[] = [
    {
      ID_Chofer: 'CH-01',
      Nombre_Completo: 'Felipe Rivera',
      Fecha_Nacimiento: '1984-05-18',
      Domicilio: 'Colima',
      Fecha_Licencia: '2027-08-20',
      Tipo_Licencia: 'Tipo A',
      Tipo_Sangre: 'O+',
      Telefono: '3121458890',
      Area: 'Proyectos',
      Licencia: 'LIC-01',
    },
  ];

  const fuel: RegistroCombustible[] = [
    {
      ID_Registro: 'FC-1',
      Fecha: '2026-10-10',
      Folio_Nota: 'F-10',
      ID_Unidad: 'U-01',
      ID_Chofer: 'CH-01',
      Litros: 50,
      Precio: 24,
      Km_Actual: 68000,
      Km_Anterior: 67500,
    },
    {
      ID_Registro: 'FC-2',
      Fecha: '2026-12-05',
      Folio_Nota: 'F-12',
      ID_Unidad: 'U-01',
      ID_Chofer: 'CH-01',
      Litros: 40,
      Precio: 25,
      Km_Actual: 68500,
      Km_Anterior: 68000,
    },
    {
      ID_Registro: 'FC-3',
      Fecha: '2026-07-15',
      Folio_Nota: 'F-07',
      ID_Unidad: 'U-02',
      ID_Chofer: 'CH-01',
      Litros: 100,
      Precio: 25,
      Km_Actual: 4200,
      Km_Anterior: 4100,
    },
  ];

  const gastos: RegistroGasto[] = [
    {
      ID_Registro: 'RG-1',
      Fecha: '2026-10-12',
      ID_Unidad: 'U-01',
      Proveedor: 'Taller Sur',
      Tipo: 'Servicios',
      Documento: 'Factura',
      Folio_Documento: 'FAC-1',
      Descripcion: 'Afinación',
      Importe: 3000,
    },
    {
      ID_Registro: 'RG-2',
      Fecha: '2026-12-02',
      ID_Unidad: 'U-02',
      Proveedor: 'Llantas Pacífico',
      Tipo: 'Llantas',
      Documento: 'Factura',
      Folio_Documento: 'FAC-2',
      Descripcion: 'Llantas traseras',
      Importe: 9000,
    },
    {
      ID_Registro: 'RG-3',
      Fecha: '2026-07-20',
      ID_Unidad: 'U-01',
      Proveedor: 'Refaccionaria',
      Tipo: 'Refacciones',
      Documento: 'Nota',
      Folio_Documento: 'FAC-0',
      Descripcion: 'Filtro aire',
      Importe: 1500,
    },
  ];

  it('builds 3M and 6M closing month windows cleanly', () => {
    const r3 = buildMonthsEndingAt('2026-12', 3);
    expect(r3.months).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(r3.startIso).toBe('2026-10-01');
    expect(r3.endIso).toBe('2026-12-31');

    const r6 = buildMonthsEndingAt('2026-12', 6);
    expect(r6.months).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
    expect(r6.startIso).toBe('2026-07-01');
  });

  it('computes Combustible Resumen and Detallado reports with subtotals and grand total', () => {
    const summary = calcFuelSummaryReport(sampleUnits, fuel, '2026-10-01', '2026-12-31');
    expect(summary.rows).toHaveLength(1);
    expect(summary.rows[0].unidad.ID_Unidad).toBe('U-01');
    expect(summary.rows[0].cargas).toBe(2);
    expect(summary.totalLitros).toBe(90);
    expect(summary.totalImporte).toBe(2200);
    expect(summary.totalRecorrido).toBe(1000);
    expect(summary.rows[0].participacionPct).toBe(100);

    const detailed = calcFuelDetailedReport(
      sampleUnits,
      choferes,
      fuel,
      '2026-10-01',
      '2026-12-31',
    );
    expect(detailed.rows).toHaveLength(2);
    expect(detailed.rows[0].registro.Folio_Nota).toBe('F-10');
    expect(detailed.rows[1].registro.Folio_Nota).toBe('F-12');
    expect(detailed.unitSubtotals).toHaveLength(1);
    expect(detailed.grandTotalImporte).toBe(2200);
  });

  it('computes Gastos Resumen and Detallado reports', () => {
    const summary = calcExpensesSummaryReport(
      sampleUnits,
      gastos,
      '2026-10-01',
      '2026-12-31',
    );
    expect(summary.totalRegistros).toBe(2);
    expect(summary.totalImporte).toBe(12000);
    expect(summary.byUnit[0].unidad.ID_Unidad).toBe('U-02');
    expect(summary.byUnit[0].participacionPct).toBe(75);
    expect(summary.byTipo.map((t) => t.tipo)).toEqual(['Llantas', 'Servicios']);

    const detailed = calcExpensesDetailedReport(
      sampleUnits,
      gastos,
      '2026-10-01',
      '2026-12-31',
    );
    expect(detailed.rows).toHaveLength(2);
    expect(detailed.unitSubtotals).toHaveLength(2);
    expect(detailed.grandTotalImporte).toBe(12000);
  });

  it('computes Trimestral (3M) and Semestral (6M) comparative pivots for Combustible and Gastos', () => {
    const fuel3M = calcComparativePivotReport(
      sampleUnits,
      fuel,
      gastos,
      'combustible',
      '2026-12',
      3,
    );
    expect(fuel3M.months).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(fuel3M.grandTotal).toBe(2200);
    expect(fuel3M.rows[0].monthlyTotals['2026-10']).toBe(1200);
    expect(fuel3M.rows[0].monthlyTotals['2026-12']).toBe(1000);

    const gastos6MByTipo = calcComparativePivotReport(
      sampleUnits,
      fuel,
      gastos,
      'gastos',
      '2026-12',
      6,
      'tipo',
    );
    expect(gastos6MByTipo.months).toHaveLength(6);
    expect(gastos6MByTipo.grandTotal).toBe(13500);
    expect(gastos6MByTipo.grandPromedioMensual).toBe(2250);
    expect(gastos6MByTipo.rows.map((r) => r.label)).toEqual([
      'Llantas',
      'Servicios',
      'Refacciones',
    ]);
  });
});
