import type { ApiResponse } from "./api";
import type { api } from "./api";

export type State = ApiResponse<typeof api, "getState">;
export type Material = State["materials"][number];
export type Product = State["products"][number];
export type Equipment = State["equipment"][number];
export type Printer = State["printers"][number];
export type Expense = State["expenses"][number];
export type Sale = State["sales"][number];
export type Client = State["clients"][number];
export type Quote = State["quotes"][number];
export type Production = State["productions"][number];
export type Movement = State["movements"][number];
export type Settings = State["settings"];

export const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function fmt(n: number): string {
  return brl.format(Number.isFinite(n) ? n : 0);
}

export function fmtQty(n: number): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(
    Number.isFinite(n) ? n : 0,
  );
}

/** Aceita "12,50", "12.50" e "1.234,56". */
export function parseNum(s: string): number {
  const t = s.trim();
  if (!t) return 0;
  const normalized = t.includes(",")
    ? t.replace(/\./g, "").replace(",", ".")
    : t;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

export function numStr(n: number): string {
  if (!Number.isFinite(n) || n === 0) return "";
  return String(Math.round(n * 10000) / 10000).replace(".", ",");
}

/* ---------- Unidades e conversão ---------- */

export const PURCHASE_UNITS = [
  "un",
  "pacote",
  "caixa",
  "resma",
  "folha",
  "L",
  "ml",
  "kg",
  "g",
  "m",
  "cm",
  "rolo",
  "kit",
];

export const USE_UNITS = [
  "un",
  "folha",
  "ml",
  "g",
  "cm",
  "m",
  "L",
  "kg",
  "pacote",
];

/** Quantas unidades de uso cabem em 1 unidade de compra (null = incompatível). */
const CONVERSIONS: Record<string, number> = {
  "L>ml": 1000,
  "kg>g": 1000,
  "m>cm": 100,
  "resma>folha": 500,
};

export function conversionFactor(from: string, to: string): number | null {
  if (!from || !to || from === to) return 1;
  return CONVERSIONS[`${from}>${to}`] ?? null;
}

export function useUnitOf(m: Material): string {
  return m.use_unit || m.unit;
}

/** Custo total da compra (produto + frete + taxas) por unidade de compra. */
export function purchaseUnitCost(m: Material): number {
  if (m.pack_qty <= 0) return 0;
  return (m.pack_price + m.freight + m.purchase_taxes) / m.pack_qty;
}

/** Custo real por unidade de uso, já com o desperdício. */
export function materialCostPerUnit(m: Material): number {
  const f = m.conv_factor > 0 ? m.conv_factor : 1;
  return (purchaseUnitCost(m) / f) * (1 + m.waste_pct / 100);
}

/** Custo por unidade de uso sem desperdício (valor do estoque). */
export function materialBaseCostPerUnit(m: Material): number {
  const f = m.conv_factor > 0 ? m.conv_factor : 1;
  return purchaseUnitCost(m) / f;
}

export function stockStatus(m: Material): "ok" | "baixo" | "falta" {
  if (m.stock_qty <= 0) return "falta";
  if (m.min_stock > 0 && m.stock_qty <= m.min_stock) return "baixo";
  return "ok";
}

/* ---------- Impressoras e equipamentos ---------- */

export function printerCostPerPage(p: Printer): number {
  return p.yield_pages > 0 ? p.refill_cost / p.yield_pages : 0;
}

export function printerCostPerMl(p: Printer): number {
  return p.capacity_ml > 0 ? p.refill_cost / p.capacity_ml : 0;
}

export function productiveHours(s: Settings): number {
  if (s.productive_hours_month > 0) return s.productive_hours_month;
  return Math.max(1, s.work_days_month * s.hours_per_day);
}

/**
 * Valor da hora vigente, sempre derivado das configurações salvas:
 * (salário + encargos + benefícios) ÷ horas produtivas. Se o salário não
 * está cadastrado, usa o valor da hora salvo. Assim, mudar o salário uma
 * vez atualiza automaticamente todas as precificações.
 */
export function effectiveHourlyRate(s: Settings): number {
  const monthly = s.salary_desired + s.labor_charges + s.labor_benefits;
  if (monthly > 0) return monthly / productiveHours(s);
  return s.hourly_rate;
}

/**
 * Custos fixos mensais que entram de fato no rateio dos produtos.
 * Ateliê em casa: só o percentual configurado das contas (luz, água e
 * demais custos da casa). Ateliê fora de casa: 100%.
 */
export function effectiveFixedCosts(s: Settings): number {
  if (s.atelier_location === "casa") {
    const pct = Math.min(100, Math.max(0, s.home_cost_pct));
    return (s.monthly_fixed_costs * pct) / 100;
  }
  return s.monthly_fixed_costs;
}

/** Depreciação mensal: (aquisição − residual) ÷ (vida útil em meses). */
export function equipmentDepreciationMonth(e: Equipment): number {
  const months = e.life_years * 12;
  return months > 0 ? Math.max(0, e.purchase_price - e.residual_value) / months : 0;
}

/** Custo por hora do equipamento: depreciação + manutenção + energia. */
export function equipmentHourlyCost(e: Equipment, s: Settings): number {
  const hours = s.monthly_work_hours > 0 ? s.monthly_work_hours : 160;
  const dep = equipmentDepreciationMonth(e) / hours;
  const maint = e.maintenance_yearly / 12 / hours;
  const energy = (e.energy_watts / 1000) * s.energy_price;
  return dep + maint + energy;
}

export function equipmentEnergyHourly(e: Equipment, s: Settings): number {
  return (e.energy_watts / 1000) * s.energy_price;
}

/* ---------- Ficha técnica / precificação ---------- */

export interface DraftItem {
  materialId: number;
  qty: string;
}

export interface DraftStage {
  name: string;
  minutes: string;
}

export interface Draft {
  name: string;
  category: string;
  code: string;
  description: string;
  size: string;
  items: DraftItem[];
  stages: DraftStage[];
  laborMinutes: string;
  unitsPerBatch: string;
  packaging: string;
  other: string;
  profitPct: string;
  taxPct: string;
  platformPct: string;
  fixedFee: string;
  printerId: number | null;
  pages: string;
  equipmentId: number | null;
  equipmentMinutes: string;
  salePrice: string;
}

export function effectiveLaborMinutes(p: {
  labor_minutes: number;
  stages: { minutes: number }[];
}): number {
  if (p.stages.length > 0)
    return p.stages.reduce((a, st) => a + st.minutes, 0);
  return p.labor_minutes;
}

export interface Breakdown {
  materialsPerBatch: number;
  printCost: number;
  laborMinutes: number;
  laborCost: number;
  equipmentCost: number;
  energyCost: number;
  fixedCost: number;
  extrasPerBatch: number;
  batchCost: number;
  unitCost: number;
  price: number | null;
  priceEco: number | null;
  pricePremium: number | null;
  feeValue: number;
  taxValue: number;
  profitValue: number;
  missingMaterial: boolean;
  invalidReason: string | null;
}

interface CalcFields {
  items: { material_id: number | null; qty: number }[];
  laborMinutes: number;
  unitsPerBatch: number;
  packaging: number;
  other: number;
  profitPct: number;
  taxPct: number;
  platformPct: number;
  fixedFee: number;
  printerId: number | null;
  pages: number;
  equipmentId: number | null;
  equipmentMinutes: number;
}

function priceForMargin(
  unitCost: number,
  fixedFee: number,
  taxPct: number,
  platformPct: number,
  marginPct: number,
): number | null {
  const denominator = 1 - (marginPct + taxPct + platformPct) / 100;
  if (denominator <= 0.02) return null;
  return (unitCost + fixedFee) / denominator;
}

export function computeBreakdown(
  f: CalcFields,
  materials: Material[],
  settings: Settings,
  printers: Printer[],
  equipment: Equipment[],
): Breakdown {
  const byId = new Map(materials.map((m) => [m.id, m]));
  let materialsPerBatch = 0;
  let missingMaterial = false;
  for (const it of f.items) {
    if (it.material_id === null) continue;
    const m = byId.get(it.material_id);
    if (!m) {
      missingMaterial = true;
      continue;
    }
    materialsPerBatch += materialCostPerUnit(m) * it.qty;
  }

  const printer = f.printerId
    ? printers.find((p) => p.id === f.printerId)
    : undefined;
  const printCost = printer ? f.pages * printerCostPerPage(printer) : 0;

  const hours = f.laborMinutes / 60;
  const laborCost = hours * effectiveHourlyRate(settings);

  const equip = f.equipmentId
    ? equipment.find((e) => e.id === f.equipmentId)
    : undefined;
  const equipHours = f.equipmentMinutes / 60;
  const equipmentCost = equip
    ? equipHours * equipmentHourlyCost(equip, settings)
    : 0;
  const energyCost = equip
    ? equipHours * equipmentEnergyHourly(equip, settings)
    : 0;

  let fixedCost = 0;
  const fixedMonthly = effectiveFixedCosts(settings);
  if (settings.allocation_basis === "unidades") {
    if (settings.monthly_units_estimate > 0)
      fixedCost =
        (fixedMonthly / settings.monthly_units_estimate) * f.unitsPerBatch;
  } else if (settings.monthly_work_hours > 0) {
    fixedCost = hours * (fixedMonthly / settings.monthly_work_hours);
  }

  const extrasPerBatch = f.packaging + f.other;
  const batchCost =
    materialsPerBatch +
    printCost +
    laborCost +
    equipmentCost +
    fixedCost +
    extrasPerBatch;
  const units = f.unitsPerBatch > 0 ? f.unitsPerBatch : 1;
  const unitCost = batchCost / units;

  const price = priceForMargin(
    unitCost,
    f.fixedFee,
    f.taxPct,
    f.platformPct,
    f.profitPct,
  );
  const priceEco = priceForMargin(
    unitCost,
    f.fixedFee,
    f.taxPct,
    f.platformPct,
    settings.eco_margin_pct,
  );
  const pricePremium = priceForMargin(
    unitCost,
    f.fixedFee,
    f.taxPct,
    f.platformPct,
    settings.premium_margin_pct,
  );

  const totalPct = f.profitPct + f.taxPct + f.platformPct;
  const invalidReason =
    price === null
      ? `Margem (${f.profitPct}%) + impostos (${f.taxPct}%) + taxas (${f.platformPct}%) somam ${totalPct}%. Acima de ~98% o preço fica impossível: reduza a margem ou as taxas.`
      : null;

  return {
    materialsPerBatch,
    printCost,
    laborMinutes: f.laborMinutes,
    laborCost,
    equipmentCost,
    energyCost,
    fixedCost,
    extrasPerBatch,
    batchCost,
    unitCost,
    price,
    priceEco,
    pricePremium,
    feeValue: price !== null ? price * (f.platformPct / 100) : 0,
    taxValue: price !== null ? price * (f.taxPct / 100) : 0,
    profitValue: price !== null ? price * (f.profitPct / 100) : 0,
    missingMaterial,
    invalidReason,
  };
}

export function emptyDraft(s: Settings): Draft {
  return {
    name: "",
    category: "",
    code: "",
    description: "",
    size: "",
    items: [],
    stages: [],
    laborMinutes: "",
    unitsPerBatch: "1",
    packaging: "",
    other: "",
    profitPct: numStr(s.default_profit_pct) || "30",
    taxPct: numStr(s.default_tax_pct),
    platformPct: numStr(s.default_platform_pct),
    fixedFee: numStr(s.default_fixed_fee),
    printerId: null,
    pages: "",
    equipmentId: null,
    equipmentMinutes: "",
    salePrice: "",
  };
}

export function draftFromProduct(p: Product): Draft {
  return {
    name: p.name,
    category: p.category,
    code: p.code,
    description: p.description,
    size: p.size,
    items: p.items
      .filter((it) => it.material_id !== null)
      .map((it) => ({
        materialId: it.material_id as number,
        qty: numStr(it.qty),
      })),
    stages: p.stages.map((st) => ({
      name: st.name,
      minutes: numStr(st.minutes),
    })),
    laborMinutes: numStr(p.labor_minutes),
    unitsPerBatch: numStr(p.units_per_batch) || "1",
    packaging: numStr(p.packaging_cost),
    other: numStr(p.other_costs),
    profitPct: numStr(p.profit_pct),
    taxPct: numStr(p.tax_pct),
    platformPct: numStr(p.platform_pct),
    fixedFee: numStr(p.fixed_fee),
    printerId: p.printer_id,
    pages: numStr(p.pages),
    equipmentId: p.equipment_id,
    equipmentMinutes: numStr(p.equipment_minutes),
    salePrice: numStr(p.sale_price),
  };
}

export function draftLaborMinutes(d: Draft): number {
  if (d.stages.length > 0)
    return d.stages.reduce((a, st) => a + parseNum(st.minutes), 0);
  return parseNum(d.laborMinutes);
}

export function breakdownForDraft(
  d: Draft,
  materials: Material[],
  settings: Settings,
  printers: Printer[],
  equipment: Equipment[],
): Breakdown {
  return computeBreakdown(
    {
      items: d.items.map((it) => ({
        material_id: it.materialId,
        qty: parseNum(it.qty),
      })),
      laborMinutes: draftLaborMinutes(d),
      unitsPerBatch: parseNum(d.unitsPerBatch),
      packaging: parseNum(d.packaging),
      other: parseNum(d.other),
      profitPct: parseNum(d.profitPct),
      taxPct: parseNum(d.taxPct),
      platformPct: parseNum(d.platformPct),
      fixedFee: parseNum(d.fixedFee),
      printerId: d.printerId,
      pages: parseNum(d.pages),
      equipmentId: d.equipmentId,
      equipmentMinutes: parseNum(d.equipmentMinutes),
    },
    materials,
    settings,
    printers,
    equipment,
  );
}

export function breakdownForProduct(
  p: Product,
  materials: Material[],
  settings: Settings,
  printers: Printer[],
  equipment: Equipment[],
): Breakdown {
  return computeBreakdown(
    {
      items: p.items,
      laborMinutes: effectiveLaborMinutes(p),
      unitsPerBatch: p.units_per_batch,
      packaging: p.packaging_cost,
      other: p.other_costs,
      profitPct: p.profit_pct,
      taxPct: p.tax_pct,
      platformPct: p.platform_pct,
      fixedFee: p.fixed_fee,
      printerId: p.printer_id,
      pages: p.pages,
      equipmentId: p.equipment_id,
      equipmentMinutes: p.equipment_minutes,
    },
    materials,
    settings,
    printers,
    equipment,
  );
}

/* ---------- Produção, estoque e vendas ---------- */

export interface Need {
  material: Material;
  needed: number;
  available: number;
  missing: number;
}

/** Materiais necessários para produzir qty unidades do produto (com perdas). */
export function productionNeeds(
  p: Product,
  qtyUnits: number,
  materials: Material[],
): Need[] {
  const byId = new Map(materials.map((m) => [m.id, m]));
  const perBatch = p.units_per_batch > 0 ? p.units_per_batch : 1;
  const batches = qtyUnits / perBatch;
  const needs: Need[] = [];
  for (const it of p.items) {
    if (it.material_id === null) continue;
    const m = byId.get(it.material_id);
    if (!m) continue;
    const needed = it.qty * batches * (1 + m.waste_pct / 100);
    needs.push({
      material: m,
      needed,
      available: m.stock_qty,
      missing: Math.max(0, needed - m.stock_qty),
    });
  }
  return needs;
}

export function saleRevenue(v: Sale): number {
  return Math.max(0, v.qty * v.unit_price - v.discount);
}

export function saleFees(v: Sale): number {
  return saleRevenue(v) * (v.fee_pct / 100);
}

export function saleProfit(v: Sale): number {
  if (v.status === "cancelada") return 0;
  return saleRevenue(v) - saleFees(v) - v.unit_cost * v.qty;
}

/** Arredonda para cima até o próximo valor terminado em ,90. */
export function roundTo90(price: number): number {
  if (price <= 0) return 0;
  const candidate = Math.floor(price) + 0.9;
  return candidate >= price ? candidate : candidate + 1;
}

export function downloadCsv(filename: string, rows: string[][]): void {
  const csv = rows
    .map((r) =>
      r
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(";"),
    )
    .join("\n");
  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const MATERIAL_CATEGORIES = [
  "Papéis",
  "Tintas e impressão",
  "Acabamento",
  "Embalagens",
  "Encadernação",
  "Outros",
];

export const PAPER_TYPES = [
  "Papel fotográfico",
  "Papel offset",
  "Papel sulfite",
  "Papel adesivo",
  "Papel glossy",
  "Papel matte",
  "Papel kraft",
  "Papel color plus",
  "Papel vergê",
  "Papel vegetal",
  "Papel couchê",
  "Papel cartão",
  "Papel paraná",
  "Papelão holler",
  "Papelão cinza",
  "Papel scrapbook",
  "Papel especial",
  "Papel para sublimação",
  "Outro papel",
];

export const PRODUCT_CATEGORIES = [
  "Agendas",
  "Planners",
  "Cadernos",
  "Bloquinhos",
  "Caixas personalizadas",
  "Convites",
  "Lembrancinhas",
  "Papelaria para festas",
  "Topos de bolo",
  "Tags",
  "Cartões",
  "Embalagens",
  "Encadernação",
  "Personalizados",
  "Outros",
];

export const DEFAULT_STAGES = [
  "Criação da arte",
  "Preparação do arquivo",
  "Impressão",
  "Corte",
  "Laminação",
  "Montagem",
  "Encadernação",
  "Acabamento",
  "Embalagem",
];

export const EQUIPMENT_KINDS = [
  "Impressora",
  "Encadernadora",
  "Guilhotina",
  "Laminadora",
  "Silhouette",
  "Cricut",
  "Prensa",
  "Computador",
  "Máquina de corte",
  "Furador",
  "Plastificadora",
  "Outro",
];

export const PAYMENT_METHODS = [
  "Pix",
  "Cartão de crédito",
  "Cartão de débito",
  "Dinheiro",
  "Boleto",
  "Marketplace",
  "Loja virtual",
  "Outro",
];
