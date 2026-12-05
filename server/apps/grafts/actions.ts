import {
  defineAction,
  z,
  type ActionsModule,
  type Ctx,
} from "../../space-compat";
import { asc, desc, eq } from "../../space-compat";
import * as schema from "./schema";

const money = z.number().finite().min(0).max(100_000_000);
const pct = z.number().finite().min(0).max(100);
const qty = z.number().finite().min(0).max(100_000_000);
const dateStr = z.string().max(10);

const materialShape = z.object({
  id: z.number(),
  name: z.string(),
  category: z.string(),
  brand: z.string(),
  supplier: z.string(),
  purchase_date: z.string(),
  unit: z.string(),
  pack_price: z.number(),
  pack_qty: z.number(),
  freight: z.number(),
  purchase_taxes: z.number(),
  use_unit: z.string(),
  conv_factor: z.number(),
  waste_pct: z.number(),
  stock_qty: z.number(),
  min_stock: z.number(),
  storage_location: z.string(),
  notes: z.string(),
  specs: z.string(),
  image_url: z.string(),
});

const materialInput = z.object({
  name: z.string().trim().min(1).max(90),
  category: z.string().trim().max(60),
  brand: z.string().trim().max(60),
  supplier: z.string().trim().max(60),
  purchase_date: dateStr,
  unit: z.string().trim().min(1).max(20),
  pack_price: money,
  pack_qty: z.number().finite().positive().max(100_000_000),
  freight: money,
  purchase_taxes: money,
  use_unit: z.string().trim().max(20),
  conv_factor: z.number().finite().positive().max(1_000_000),
  waste_pct: pct,
  stock_qty: qty,
  min_stock: qty,
  storage_location: z.string().trim().max(60),
  notes: z.string().trim().max(300),
  specs: z.string().trim().max(200),
});

const stageShape = z.object({ name: z.string(), minutes: z.number() });

const productItemShape = z.object({
  material_id: z.number().nullable(),
  qty: qty,
});

const productShape = z.object({
  id: z.number(),
  name: z.string(),
  category: z.string(),
  code: z.string(),
  description: z.string(),
  size: z.string(),
  labor_minutes: z.number(),
  units_per_batch: z.number(),
  packaging_cost: z.number(),
  other_costs: z.number(),
  profit_pct: z.number(),
  tax_pct: z.number(),
  platform_pct: z.number(),
  fixed_fee: z.number(),
  items: z.array(productItemShape),
  stages: z.array(stageShape),
  printer_id: z.number().nullable(),
  pages: z.number(),
  equipment_id: z.number().nullable(),
  equipment_minutes: z.number(),
  sale_price: z.number(),
  image_url: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

const equipmentShape = z.object({
  id: z.number(),
  name: z.string(),
  kind: z.string(),
  brand_model: z.string(),
  purchase_price: z.number(),
  purchase_date: z.string(),
  life_years: z.number(),
  residual_value: z.number(),
  maintenance_yearly: z.number(),
  energy_watts: z.number(),
  hours_used: z.number(),
});

const printerShape = z.object({
  id: z.number(),
  name: z.string(),
  brand: z.string(),
  type: z.string(),
  ink_type: z.string(),
  refill_cost: z.number(),
  capacity_ml: z.number(),
  yield_pages: z.number(),
});

const expenseShape = z.object({
  id: z.number(),
  name: z.string(),
  kind: z.string(),
  category: z.string(),
  amount: z.number(),
});

const saleShape = z.object({
  id: z.number(),
  client_name: z.string(),
  product_id: z.number().nullable(),
  product_name: z.string(),
  qty: z.number(),
  unit_price: z.number(),
  discount: z.number(),
  payment_method: z.string(),
  fee_pct: z.number(),
  sale_date: z.string(),
  unit_cost: z.number(),
  status: z.string(),
});

const quoteItemShape = z.object({
  product_id: z.number().nullable(),
  description: z.string(),
  qty: qty,
  unit_price: z.number(),
});

const quoteShape = z.object({
  id: z.number(),
  client_id: z.number().nullable(),
  client_name: z.string(),
  quote_date: z.string(),
  valid_until: z.string(),
  status: z.string(),
  items: z.array(quoteItemShape),
  discount: z.number(),
  notes: z.string(),
  created_at: z.string(),
});

function parseQuoteItems(raw: string): z.infer<typeof quoteItemShape>[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (it): it is {
          product_id: number | null;
          description: string;
          qty: number;
          unit_price: number;
        } =>
          typeof it === "object" &&
          it !== null &&
          typeof (it as { description: unknown }).description === "string" &&
          typeof (it as { qty: unknown }).qty === "number" &&
          typeof (it as { unit_price: unknown }).unit_price === "number",
      )
      .map((it) => ({
        product_id: typeof it.product_id === "number" ? it.product_id : null,
        description: it.description,
        qty: it.qty,
        unit_price: it.unit_price,
      }));
  } catch {
    return [];
  }
}

const clientShape = z.object({
  id: z.number(),
  name: z.string(),
  phone: z.string(),
  email: z.string(),
  birthday: z.string(),
  notes: z.string(),
  party_date: z.string(),
  party_theme: z.string(),
  party_person_name: z.string(),
  party_age: z.string(),
  party_place: z.string(),
  party_time: z.string(),
  party_notes: z.string(),
});

const productionShape = z.object({
  id: z.number(),
  product_id: z.number().nullable(),
  product_name: z.string(),
  qty: z.number(),
  status: z.string(),
  unit_cost: z.number(),
  created_at: z.string(),
  completed_at: z.string().nullable(),
});

const movementShape = z.object({
  id: z.number(),
  material_id: z.number(),
  delta: z.number(),
  reason: z.string(),
  ref_id: z.number().nullable(),
  note: z.string(),
  created_at: z.string(),
});

const settingsShape = z.object({
  company_name: z.string(),
  hourly_rate: z.number(),
  salary_desired: z.number(),
  labor_charges: z.number(),
  labor_benefits: z.number(),
  work_days_month: z.number(),
  hours_per_day: z.number(),
  productive_hours_month: z.number(),
  monthly_fixed_costs: z.number(),
  monthly_work_hours: z.number(),
  allocation_basis: z.string(),
  monthly_units_estimate: z.number(),
  energy_price: z.number(),
  default_tax_pct: z.number(),
  default_platform_pct: z.number(),
  default_fixed_fee: z.number(),
  default_profit_pct: z.number(),
  eco_margin_pct: z.number(),
  premium_margin_pct: z.number(),
  logo_url: z.string(),
  atelier_location: z.string(),
  home_cost_pct: z.number(),
});

type ProductRow = typeof schema.products.$inferSelect;

function parseItems(raw: string): z.infer<typeof productItemShape>[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (it): it is { material_id: number | null; qty: number } =>
          typeof it === "object" &&
          it !== null &&
          "qty" in it &&
          typeof (it as { qty: unknown }).qty === "number",
      )
      .map((it) => ({
        material_id: typeof it.material_id === "number" ? it.material_id : null,
        qty: it.qty,
      }));
  } catch {
    return [];
  }
}

function parseStages(raw: string): z.infer<typeof stageShape>[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (it): it is { name: string; minutes: number } =>
          typeof it === "object" &&
          it !== null &&
          typeof (it as { name: unknown }).name === "string" &&
          typeof (it as { minutes: unknown }).minutes === "number",
      )
      .map((it) => ({ name: it.name, minutes: it.minutes }));
  } catch {
    return [];
  }
}

function toProduct(
  row: ProductRow,
  imageUrl = "",
): z.infer<typeof productShape> {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    code: row.code,
    description: row.description,
    size: row.size,
    labor_minutes: row.laborMinutes,
    units_per_batch: row.unitsPerBatch,
    packaging_cost: row.packagingCost,
    other_costs: row.otherCosts,
    profit_pct: row.profitPct,
    tax_pct: row.taxPct,
    platform_pct: row.platformPct,
    fixed_fee: row.fixedFee,
    items: parseItems(row.items),
    stages: parseStages(row.stages),
    printer_id: row.printerId,
    pages: row.pages,
    equipment_id: row.equipmentId,
    equipment_minutes: row.equipmentMinutes,
    sale_price: row.salePrice,
    image_url: imageUrl,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

const defaultSettings: z.infer<typeof settingsShape> = {
  company_name: "",
  hourly_rate: 0,
  salary_desired: 0,
  labor_charges: 0,
  labor_benefits: 0,
  work_days_month: 22,
  hours_per_day: 8,
  productive_hours_month: 0,
  monthly_fixed_costs: 0,
  monthly_work_hours: 160,
  allocation_basis: "horas",
  monthly_units_estimate: 0,
  energy_price: 0,
  default_tax_pct: 0,
  default_platform_pct: 0,
  default_fixed_fee: 0,
  default_profit_pct: 30,
  eco_margin_pct: 20,
  premium_margin_pct: 50,
  logo_url: "",
  atelier_location: "casa",
  home_cost_pct: 30,
};

function toSettings(
  s: typeof schema.settings.$inferSelect,
  logoUrl = "",
) {
  return {
    company_name: s.companyName,
    hourly_rate: s.hourlyRate,
    salary_desired: s.salaryDesired,
    labor_charges: s.laborCharges,
    labor_benefits: s.laborBenefits,
    work_days_month: s.workDaysMonth,
    hours_per_day: s.hoursPerDay,
    productive_hours_month: s.productiveHoursMonth,
    monthly_fixed_costs: s.monthlyFixedCosts,
    monthly_work_hours: s.monthlyWorkHours,
    allocation_basis: s.allocationBasis,
    monthly_units_estimate: s.monthlyUnitsEstimate,
    energy_price: s.energyPrice,
    default_tax_pct: s.defaultTaxPct,
    default_platform_pct: s.defaultPlatformPct,
    default_fixed_fee: s.defaultFixedFee,
    default_profit_pct: s.defaultProfitPct,
    eco_margin_pct: s.ecoMarginPct,
    premium_margin_pct: s.premiumMarginPct,
    logo_url: logoUrl,
    atelier_location: s.atelierLocation,
    home_cost_pct: s.homeCostPct,
  };
}

const okResponse = z.object({ ok: z.literal(true) });
type Ok = z.infer<typeof okResponse>;

const imageInput = z.object({
  id: z.number().int().positive(),
  data_base64: z.string().min(1).max(12_000_000),
  mime_type: z.enum(["image/jpeg", "image/png", "image/webp"]),
});
const imageResponse = z.object({ ok: z.literal(true), url: z.string() });
type ImageResult = z.infer<typeof imageResponse>;

/** Guarda a foto enviada (produto ou material) no armazenamento do app. */
async function storeImage(
  ctx: Ctx,
  folder: string,
  id: number,
  dataBase64: string,
  mimeType: string,
): Promise<{ key: string; url: string }> {
  const bytes = new Uint8Array(Buffer.from(dataBase64, "base64"));
  if (bytes.length === 0) throw new Error("A foto enviada está vazia.");
  if (bytes.length > 8_000_000)
    throw new Error("Foto muito grande: o limite é 8 MB por foto.");
  const ext =
    mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
  const key = `${folder}/${id}-${Date.now()}.${ext}`;
  await ctx.blobs.put(key, bytes, { contentType: mimeType });
  const url = await ctx.blobs.getUrl(key);
  return { key, url };
}

export const Actions = {
  getState: defineAction({
    description:
      "Returns everything for the Magic Grafts paper pricing app: materials with stock, products with technical sheets, equipment, printers, expenses, sales, productions, stock movements and settings.",
    request: z.object({}),
    response: z.object({
      materials: z.array(materialShape),
      products: z.array(productShape),
      equipment: z.array(equipmentShape),
      printers: z.array(printerShape),
      expenses: z.array(expenseShape),
      sales: z.array(saleShape),
      clients: z.array(clientShape),
      quotes: z.array(quoteShape),
      productions: z.array(productionShape),
      movements: z.array(movementShape),
      settings: settingsShape,
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [mats, prods, equips, prns, exps, sls, cls, qts, prds, movs, sets] =
        await Promise.all([
          db.select().from(schema.materials).orderBy(asc(schema.materials.name)),
          db.select().from(schema.products).orderBy(desc(schema.products.updatedAt)),
          db.select().from(schema.equipment).orderBy(asc(schema.equipment.name)),
          db.select().from(schema.printers).orderBy(asc(schema.printers.name)),
          db.select().from(schema.expenses).orderBy(asc(schema.expenses.name)),
          db.select().from(schema.sales).orderBy(desc(schema.sales.id)),
          db.select().from(schema.clients).orderBy(asc(schema.clients.name)),
          db.select().from(schema.quotes).orderBy(desc(schema.quotes.id)),
          db.select().from(schema.productions).orderBy(desc(schema.productions.id)),
          db
            .select()
            .from(schema.stockMovements)
            .orderBy(desc(schema.stockMovements.id)),
          db.select().from(schema.settings).where(eq(schema.settings.id, 1)),
        ]);
      const s = sets[0];
      const logoUrl = s?.logoBlobKey
        ? await ctx.blobs.getUrl(s.logoBlobKey)
        : "";
      const imageUrls = new Map<string, string>();
      await Promise.all(
        [...mats, ...prods].map(async (r) => {
          if (r.imageBlobKey && !imageUrls.has(r.imageBlobKey)) {
            imageUrls.set(
              r.imageBlobKey,
              await ctx.blobs.getUrl(r.imageBlobKey),
            );
          }
        }),
      );
      return {
        materials: mats.map((m) => ({
          id: m.id,
          name: m.name,
          category: m.category,
          brand: m.brand,
          supplier: m.supplier,
          purchase_date: m.purchaseDate,
          unit: m.unit,
          pack_price: m.packPrice,
          pack_qty: m.packQty,
          freight: m.freight,
          purchase_taxes: m.purchaseTaxes,
          use_unit: m.useUnit || m.unit,
          conv_factor: m.convFactor,
          waste_pct: m.wastePct,
          stock_qty: m.stockQty,
          min_stock: m.minStock,
          storage_location: m.storageLocation,
          notes: m.notes,
          specs: m.specs,
          image_url: m.imageBlobKey ? (imageUrls.get(m.imageBlobKey) ?? "") : "",
        })),
        products: prods.map((p) =>
          toProduct(
            p,
            p.imageBlobKey ? (imageUrls.get(p.imageBlobKey) ?? "") : "",
          ),
        ),
        equipment: equips.map((e) => ({
          id: e.id,
          name: e.name,
          kind: e.kind,
          brand_model: e.brandModel,
          purchase_price: e.purchasePrice,
          purchase_date: e.purchaseDate,
          life_years: e.lifeYears,
          residual_value: e.residualValue,
          maintenance_yearly: e.maintenanceYearly,
          energy_watts: e.energyWatts,
          hours_used: e.hoursUsed,
        })),
        printers: prns.map((p) => ({
          id: p.id,
          name: p.name,
          brand: p.brand,
          type: p.type,
          ink_type: p.inkType,
          refill_cost: p.refillCost,
          capacity_ml: p.capacityMl,
          yield_pages: p.yieldPages,
        })),
        expenses: exps.map((e) => ({
          id: e.id,
          name: e.name,
          kind: e.kind,
          category: e.category,
          amount: e.amount,
        })),
        sales: sls.map((v) => ({
          id: v.id,
          client_name: v.clientName,
          product_id: v.productId,
          product_name: v.productName,
          qty: v.qty,
          unit_price: v.unitPrice,
          discount: v.discount,
          payment_method: v.paymentMethod,
          fee_pct: v.feePct,
          sale_date: v.saleDate,
          unit_cost: v.unitCost,
          status: v.status,
        })),
        clients: cls.map((c) => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          email: c.email,
          birthday: c.birthday,
          notes: c.notes,
          party_date: c.partyDate,
          party_theme: c.partyTheme,
          party_person_name: c.partyPersonName,
          party_age: c.partyAge,
          party_place: c.partyPlace,
          party_time: c.partyTime,
          party_notes: c.partyNotes,
        })),
        quotes: qts.map((q) => ({
          id: q.id,
          client_id: q.clientId,
          client_name: q.clientName,
          quote_date: q.quoteDate,
          valid_until: q.validUntil,
          status: q.status,
          items: parseQuoteItems(q.items),
          discount: q.discount,
          notes: q.notes,
          created_at: q.createdAt.toISOString(),
        })),
        productions: prds.map((p) => ({
          id: p.id,
          product_id: p.productId,
          product_name: p.productName,
          qty: p.qty,
          status: p.status,
          unit_cost: p.unitCost,
          created_at: p.createdAt.toISOString(),
          completed_at: p.completedAt ? p.completedAt.toISOString() : null,
        })),
        movements: movs.slice(0, 300).map((mv) => ({
          id: mv.id,
          material_id: mv.materialId,
          delta: mv.delta,
          reason: mv.reason,
          ref_id: mv.refId,
          note: mv.note,
          created_at: mv.createdAt.toISOString(),
        })),
        settings: s ? toSettings(s, logoUrl) : defaultSettings,
      };
    },
  }),

  saveSettings: defineAction({
    description:
      "Saves business settings: labor cost (salary, charges, benefits, productive hours), monthly fixed costs and allocation basis, energy price, default fees and eco/premium margins.",
    request: settingsShape.omit({ logo_url: true }).extend({
      company_name: z.string().trim().max(80),
      allocation_basis: z.enum(["horas", "unidades"]),
      atelier_location: z.enum(["casa", "fora"]),
    }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      const values = {
        companyName: args.company_name,
        hourlyRate: args.hourly_rate,
        salaryDesired: args.salary_desired,
        laborCharges: args.labor_charges,
        laborBenefits: args.labor_benefits,
        workDaysMonth: Math.max(1, args.work_days_month),
        hoursPerDay: Math.max(0.5, args.hours_per_day),
        productiveHoursMonth: Math.max(0, args.productive_hours_month),
        monthlyFixedCosts: args.monthly_fixed_costs,
        monthlyWorkHours: Math.max(1, args.monthly_work_hours),
        allocationBasis: args.allocation_basis,
        monthlyUnitsEstimate: Math.max(0, args.monthly_units_estimate),
        energyPrice: args.energy_price,
        defaultTaxPct: args.default_tax_pct,
        defaultPlatformPct: args.default_platform_pct,
        defaultFixedFee: args.default_fixed_fee,
        defaultProfitPct: args.default_profit_pct,
        ecoMarginPct: args.eco_margin_pct,
        premiumMarginPct: args.premium_margin_pct,
        atelierLocation: args.atelier_location,
        homeCostPct: args.home_cost_pct,
      };
      await db
        .insert(schema.settings)
        .values({ id: 1, ...values })
        .onConflictDoUpdate({ target: schema.settings.id, set: values });
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  addMaterial: defineAction({
    description:
      "Adds a material/supply with full purchase data (price, freight, taxes, units and conversion) and opening stock, recording a stock movement.",
    request: materialInput,
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const result = await db
        .insert(schema.materials)
        .values({
          name: args.name,
          category: args.category,
          brand: args.brand,
          supplier: args.supplier,
          purchaseDate: args.purchase_date,
          unit: args.unit,
          packPrice: args.pack_price,
          packQty: args.pack_qty,
          freight: args.freight,
          purchaseTaxes: args.purchase_taxes,
          useUnit: args.use_unit || args.unit,
          convFactor: args.conv_factor,
          wastePct: args.waste_pct,
          stockQty: args.stock_qty,
          minStock: args.min_stock,
          storageLocation: args.storage_location,
          notes: args.notes,
          specs: args.specs,
        })
        .returning({ id: schema.materials.id });
      const inserted = result[0];
      if (!inserted) throw new Error("addMaterial: insert returned no rows");
      if (args.stock_qty > 0) {
        await db.insert(schema.stockMovements).values({
          materialId: inserted.id,
          delta: args.stock_qty,
          reason: "compra",
          note: "Estoque inicial do cadastro",
        });
      }
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  updateMaterial: defineAction({
    description: "Updates an existing material/supply (stock quantity is changed only through stock adjustments).",
    request: materialInput.extend({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.materials)
        .set({
          name: args.name,
          category: args.category,
          brand: args.brand,
          supplier: args.supplier,
          purchaseDate: args.purchase_date,
          unit: args.unit,
          packPrice: args.pack_price,
          packQty: args.pack_qty,
          freight: args.freight,
          purchaseTaxes: args.purchase_taxes,
          useUnit: args.use_unit || args.unit,
          convFactor: args.conv_factor,
          wastePct: args.waste_pct,
          minStock: args.min_stock,
          storageLocation: args.storage_location,
          notes: args.notes,
          specs: args.specs,
        })
        .where(eq(schema.materials.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteMaterial: defineAction({
    description: "Deletes a material/supply from the library.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.materials).where(eq(schema.materials.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  adjustStock: defineAction({
    description:
      "Adjusts a material's stock to an exact quantity (purchase receipt, inventory count or correction), recording an auditable movement.",
    request: z.object({
      id: z.number().int().positive(),
      new_qty: qty,
      note: z.string().trim().max(200),
    }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.materials)
        .where(eq(schema.materials.id, args.id));
      const m = rows[0];
      if (!m) throw new Error("Material não encontrado.");
      const delta = args.new_qty - m.stockQty;
      if (delta !== 0) {
        await db.insert(schema.stockMovements).values({
          materialId: args.id,
          delta,
          reason: delta > 0 ? "compra" : "ajuste",
          note: args.note || (delta > 0 ? "Entrada de estoque" : "Ajuste de estoque"),
        });
      }
      await db
        .update(schema.materials)
        .set({ stockQty: args.new_qty })
        .where(eq(schema.materials.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  saveProduct: defineAction({
    description:
      "Creates or updates a product with its full technical sheet: materials, production stages, printing, equipment, packaging and pricing percentages.",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1).max(90),
      category: z.string().trim().max(40),
      code: z.string().trim().max(30),
      description: z.string().trim().max(400),
      size: z.string().trim().max(60),
      labor_minutes: z.number().finite().min(0).max(100_000),
      units_per_batch: z.number().finite().positive().max(100_000),
      packaging_cost: money,
      other_costs: money,
      profit_pct: pct,
      tax_pct: pct,
      platform_pct: pct,
      fixed_fee: money,
      items: z.array(productItemShape).max(80),
      stages: z
        .array(
          z.object({
            name: z.string().trim().min(1).max(40),
            minutes: z.number().finite().min(0).max(100_000),
          }),
        )
        .max(20),
      printer_id: z.number().int().positive().nullable(),
      pages: z.number().finite().min(0).max(100_000),
      equipment_id: z.number().int().positive().nullable(),
      equipment_minutes: z.number().finite().min(0).max(100_000),
      sale_price: money,
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.name,
        category: args.category,
        code: args.code,
        description: args.description,
        size: args.size,
        laborMinutes: args.labor_minutes,
        unitsPerBatch: args.units_per_batch,
        packagingCost: args.packaging_cost,
        otherCosts: args.other_costs,
        profitPct: args.profit_pct,
        taxPct: args.tax_pct,
        platformPct: args.platform_pct,
        fixedFee: args.fixed_fee,
        items: JSON.stringify(args.items),
        stages: JSON.stringify(args.stages),
        printerId: args.printer_id,
        pages: args.pages,
        equipmentId: args.equipment_id,
        equipmentMinutes: args.equipment_minutes,
        salePrice: args.sale_price,
      };
      if (args.id) {
        await db
          .update(schema.products)
          .set({ ...values, updatedAt: new Date() })
          .where(eq(schema.products.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const result = await db
        .insert(schema.products)
        .values(values)
        .returning({ id: schema.products.id });
      const inserted = result[0];
      if (!inserted) throw new Error("saveProduct: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deleteProduct: defineAction({
    description: "Deletes a saved product.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.products).where(eq(schema.products.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  setProductImage: defineAction({
    description:
      "Uploads the product's photo (JPEG, PNG or WebP, up to 8 MB). The photo appears on the product card and in the PDF catalog.",
    request: imageInput,
    response: imageResponse,
    handler: async (ctx, args): Promise<ImageResult> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.products)
        .where(eq(schema.products.id, args.id));
      if (!rows[0]) throw new Error("Produto não encontrado.");
      const { key, url } = await storeImage(
        ctx,
        "products",
        args.id,
        args.data_base64,
        args.mime_type,
      );
      await db
        .update(schema.products)
        .set({ imageBlobKey: key })
        .where(eq(schema.products.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const, url };
    },
  }),

  removeProductImage: defineAction({
    description: "Removes the product's photo.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.products)
        .set({ imageBlobKey: null })
        .where(eq(schema.products.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  setMaterialImage: defineAction({
    description:
      "Uploads the material's photo (JPEG, PNG or WebP, up to 8 MB), shown in the materials list.",
    request: imageInput,
    response: imageResponse,
    handler: async (ctx, args): Promise<ImageResult> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.materials)
        .where(eq(schema.materials.id, args.id));
      if (!rows[0]) throw new Error("Material não encontrado.");
      const { key, url } = await storeImage(
        ctx,
        "materials",
        args.id,
        args.data_base64,
        args.mime_type,
      );
      await db
        .update(schema.materials)
        .set({ imageBlobKey: key })
        .where(eq(schema.materials.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const, url };
    },
  }),

  removeMaterialImage: defineAction({
    description: "Removes the material's photo.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.materials)
        .set({ imageBlobKey: null })
        .where(eq(schema.materials.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  setLogo: defineAction({
    description:
      "Uploads the business logo (JPEG, PNG or WebP, up to 8 MB). The logo appears in the header of every PDF: quotes, receipts, catalog, tech sheets and reports.",
    request: z.object({
      data_base64: z.string().min(1).max(12_000_000),
      mime_type: z.enum(["image/jpeg", "image/png", "image/webp"]),
    }),
    response: imageResponse,
    handler: async (ctx, args): Promise<ImageResult> => {
      const db = ctx.db<typeof schema>();
      const { key, url } = await storeImage(
        ctx,
        "logo",
        1,
        args.data_base64,
        args.mime_type,
      );
      await db
        .insert(schema.settings)
        .values({ id: 1, logoBlobKey: key })
        .onConflictDoUpdate({
          target: schema.settings.id,
          set: { logoBlobKey: key },
        });
      ctx.invalidateQueries();
      return { ok: true as const, url };
    },
  }),

  removeLogo: defineAction({
    description: "Removes the business logo from the PDF documents.",
    request: z.object({}),
    response: okResponse,
    handler: async (ctx): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.settings)
        .set({ logoBlobKey: null })
        .where(eq(schema.settings.id, 1));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  saveEquipment: defineAction({
    description: "Creates or updates an equipment item (printer, cutter, laminator...) with depreciation data.",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1).max(80),
      kind: z.string().trim().max(40),
      brand_model: z.string().trim().max(80),
      purchase_price: money,
      purchase_date: dateStr,
      life_years: z.number().finite().positive().max(50),
      residual_value: money,
      maintenance_yearly: money,
      energy_watts: z.number().finite().min(0).max(100_000),
      hours_used: z.number().finite().min(0).max(1_000_000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.name,
        kind: args.kind,
        brandModel: args.brand_model,
        purchasePrice: args.purchase_price,
        purchaseDate: args.purchase_date,
        lifeYears: args.life_years,
        residualValue: args.residual_value,
        maintenanceYearly: args.maintenance_yearly,
        energyWatts: args.energy_watts,
        hoursUsed: args.hours_used,
      };
      if (args.id) {
        await db
          .update(schema.equipment)
          .set(values)
          .where(eq(schema.equipment.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const result = await db
        .insert(schema.equipment)
        .values(values)
        .returning({ id: schema.equipment.id });
      const inserted = result[0];
      if (!inserted) throw new Error("saveEquipment: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deleteEquipment: defineAction({
    description: "Deletes an equipment item.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.equipment).where(eq(schema.equipment.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  savePrinter: defineAction({
    description: "Creates or updates a printer profile with refill cost, tank capacity and page yield for printing cost calculation.",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1).max(80),
      brand: z.string().trim().max(60),
      type: z.string().trim().max(40),
      ink_type: z.string().trim().max(40),
      refill_cost: money,
      capacity_ml: z.number().finite().min(0).max(100_000),
      yield_pages: z.number().finite().min(0).max(10_000_000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.name,
        brand: args.brand,
        type: args.type,
        inkType: args.ink_type,
        refillCost: args.refill_cost,
        capacityMl: args.capacity_ml,
        yieldPages: args.yield_pages,
      };
      if (args.id) {
        await db
          .update(schema.printers)
          .set(values)
          .where(eq(schema.printers.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const result = await db
        .insert(schema.printers)
        .values(values)
        .returning({ id: schema.printers.id });
      const inserted = result[0];
      if (!inserted) throw new Error("savePrinter: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deletePrinter: defineAction({
    description: "Deletes a printer profile.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.printers).where(eq(schema.printers.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  saveExpense: defineAction({
    description: "Creates or updates a business expense (fixed monthly or variable).",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1).max(80),
      kind: z.enum(["fixa", "variavel"]),
      category: z.string().trim().max(40),
      amount: money,
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.name,
        kind: args.kind,
        category: args.category,
        amount: args.amount,
      };
      if (args.id) {
        await db
          .update(schema.expenses)
          .set(values)
          .where(eq(schema.expenses.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const result = await db
        .insert(schema.expenses)
        .values(values)
        .returning({ id: schema.expenses.id });
      const inserted = result[0];
      if (!inserted) throw new Error("saveExpense: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deleteExpense: defineAction({
    description: "Deletes a business expense.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.expenses).where(eq(schema.expenses.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  saveSale: defineAction({
    description: "Creates or updates a sale record with client, product, price, discount, payment fee and status.",
    request: z.object({
      id: z.number().int().positive().optional(),
      client_name: z.string().trim().max(80),
      product_id: z.number().int().positive().nullable(),
      product_name: z.string().trim().min(1).max(90),
      qty: z.number().finite().positive().max(100_000),
      unit_price: money,
      discount: money,
      payment_method: z.string().trim().max(30),
      fee_pct: pct,
      sale_date: dateStr,
      unit_cost: money,
      status: z.enum(["paga", "pendente", "cancelada"]),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        clientName: args.client_name,
        productId: args.product_id,
        productName: args.product_name,
        qty: args.qty,
        unitPrice: args.unit_price,
        discount: args.discount,
        paymentMethod: args.payment_method,
        feePct: args.fee_pct,
        saleDate: args.sale_date,
        unitCost: args.unit_cost,
        status: args.status,
      };
      if (args.id) {
        await db
          .update(schema.sales)
          .set(values)
          .where(eq(schema.sales.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const result = await db
        .insert(schema.sales)
        .values(values)
        .returning({ id: schema.sales.id });
      const inserted = result[0];
      if (!inserted) throw new Error("saveSale: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  saveClient: defineAction({
    description:
      "Creates or updates a client: contact, birthday date, general notes and the party info (date, theme, birthday person's name and age, venue, time and party notes).",
    request: z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(1).max(90),
      phone: z.string().trim().max(30),
      email: z.string().trim().max(90),
      birthday: dateStr,
      notes: z.string().trim().max(400),
      party_date: dateStr,
      party_theme: z.string().trim().max(80),
      party_person_name: z.string().trim().max(90),
      party_age: z.string().trim().max(20),
      party_place: z.string().trim().max(120),
      party_time: z.string().trim().max(10),
      party_notes: z.string().trim().max(500),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        name: args.name,
        phone: args.phone,
        email: args.email,
        birthday: args.birthday,
        notes: args.notes,
        partyDate: args.party_date,
        partyTheme: args.party_theme,
        partyPersonName: args.party_person_name,
        partyAge: args.party_age,
        partyPlace: args.party_place,
        partyTime: args.party_time,
        partyNotes: args.party_notes,
      };
      if (args.id) {
        await db
          .update(schema.clients)
          .set(values)
          .where(eq(schema.clients.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const result = await db
        .insert(schema.clients)
        .values(values)
        .returning({ id: schema.clients.id });
      const inserted = result[0];
      if (!inserted) throw new Error("saveClient: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deleteClient: defineAction({
    description: "Deletes a client record.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.clients).where(eq(schema.clients.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  saveQuote: defineAction({
    description:
      "Creates or updates a client quote (orçamento): client, date, validity, status, item rows (product or free description, qty, unit price), discount and notes.",
    request: z.object({
      id: z.number().int().positive().optional(),
      client_id: z.number().int().positive().nullable(),
      client_name: z.string().trim().min(1).max(90),
      quote_date: dateStr,
      valid_until: dateStr,
      status: z.enum([
        "rascunho",
        "enviado",
        "aprovado",
        "recusado",
        "expirado",
      ]),
      items: z
        .array(
          z.object({
            product_id: z.number().int().positive().nullable(),
            description: z.string().trim().min(1).max(120),
            qty: z.number().finite().positive().max(100_000),
            unit_price: money,
          }),
        )
        .min(1)
        .max(60),
      discount: money,
      notes: z.string().trim().max(500),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        clientId: args.client_id,
        clientName: args.client_name,
        quoteDate: args.quote_date,
        validUntil: args.valid_until,
        status: args.status,
        items: JSON.stringify(args.items),
        discount: args.discount,
        notes: args.notes,
      };
      if (args.id) {
        await db
          .update(schema.quotes)
          .set(values)
          .where(eq(schema.quotes.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const result = await db
        .insert(schema.quotes)
        .values(values)
        .returning({ id: schema.quotes.id });
      const inserted = result[0];
      if (!inserted) throw new Error("saveQuote: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deleteQuote: defineAction({
    description: "Deletes a quote.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.quotes).where(eq(schema.quotes.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteSale: defineAction({
    description: "Deletes a sale record.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.sales).where(eq(schema.sales.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  createProduction: defineAction({
    description:
      "Creates a production plan (planned or in progress) for a product and quantity. Planning never deducts stock.",
    request: z.object({
      product_id: z.number().int().positive(),
      qty: z.number().finite().positive().max(1_000_000),
      status: z.enum(["planejada", "em_andamento"]),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.products)
        .where(eq(schema.products.id, args.product_id));
      const p = rows[0];
      if (!p) throw new Error("Produto não encontrado.");
      const result = await db
        .insert(schema.productions)
        .values({
          productId: p.id,
          productName: p.name,
          qty: args.qty,
          status: args.status,
        })
        .returning({ id: schema.productions.id });
      const inserted = result[0];
      if (!inserted) throw new Error("createProduction: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  setProductionStatus: defineAction({
    description: "Moves a production between planned and in-progress (no stock change).",
    request: z.object({
      id: z.number().int().positive(),
      status: z.enum(["planejada", "em_andamento"]),
    }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.productions)
        .set({ status: args.status })
        .where(eq(schema.productions.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  completeProduction: defineAction({
    description:
      "Confirms a production as done: deducts the technical-sheet materials (with waste) from stock, records auditable movements and snapshots the unit cost.",
    request: z.object({
      id: z.number().int().positive(),
      unit_cost: money,
      consumption: z
        .array(
          z.object({
            material_id: z.number().int().positive(),
            qty: z.number().finite().min(0).max(100_000_000),
          }),
        )
        .max(80),
    }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.productions)
        .where(eq(schema.productions.id, args.id));
      const prod = rows[0];
      if (!prod) throw new Error("Produção não encontrada.");
      if (prod.status === "concluida")
        throw new Error("Esta produção já foi concluída.");
      if (prod.status === "cancelada")
        throw new Error("Esta produção foi cancelada.");
      for (const c of args.consumption) {
        if (c.qty <= 0) continue;
        const mrows = await db
          .select()
          .from(schema.materials)
          .where(eq(schema.materials.id, c.material_id));
        const m = mrows[0];
        if (!m) continue;
        await db
          .update(schema.materials)
          .set({ stockQty: m.stockQty - c.qty })
          .where(eq(schema.materials.id, m.id));
        await db.insert(schema.stockMovements).values({
          materialId: m.id,
          delta: -c.qty,
          reason: "producao",
          refId: prod.id,
          note: `Produção: ${prod.productName} × ${prod.qty}`,
        });
      }
      await db
        .update(schema.productions)
        .set({
          status: "concluida",
          unitCost: args.unit_cost,
          completedAt: new Date(),
        })
        .where(eq(schema.productions.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  cancelProduction: defineAction({
    description:
      "Cancels a production. If it was already completed, every stock deduction is reversed with auditable reversal movements.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<Ok> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.productions)
        .where(eq(schema.productions.id, args.id));
      const prod = rows[0];
      if (!prod) throw new Error("Produção não encontrada.");
      if (prod.status === "concluida") {
        const movs = await db
          .select()
          .from(schema.stockMovements)
          .where(eq(schema.stockMovements.refId, args.id));
        for (const mv of movs) {
          if (mv.reason !== "producao") continue;
          const mrows = await db
            .select()
            .from(schema.materials)
            .where(eq(schema.materials.id, mv.materialId));
          const m = mrows[0];
          if (!m) continue;
          await db
            .update(schema.materials)
            .set({ stockQty: m.stockQty - mv.delta })
            .where(eq(schema.materials.id, m.id));
          await db.insert(schema.stockMovements).values({
            materialId: m.id,
            delta: -mv.delta,
            reason: "estorno",
            refId: prod.id,
            note: `Estorno da produção: ${prod.productName}`,
          });
        }
      }
      await db
        .update(schema.productions)
        .set({ status: "cancelada" })
        .where(eq(schema.productions.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  askAssistant: defineAction({
    description:
      "Assistente Precifica: analyzes only the user's registered data (never invents prices) and returns grounded pricing insights in Portuguese.",
    request: z.object({
      summary: z.string().min(1).max(6000),
      question: z.string().trim().max(300),
    }),
    response: z.object({
      insights: z.array(
        z.object({
          title: z.string(),
          detail: z.string(),
          severity: z.enum(["info", "atencao", "critico"]),
        }),
      ),
    }),
    async handler(ctx, args) {
      const result = await ctx.inference.complete(
        `Você é o Assistente Precifica do aplicativo Magic Grafts, de precificação de papelaria personalizada. Analise SOMENTE os dados cadastrados abaixo. Nunca invente preços de materiais, custos ou valores que não estejam nos dados. Quando faltar informação, diga exatamente o que falta cadastrar. Responda em português brasileiro, de forma prática e direta, com no máximo 6 apontamentos: custos esquecidos (salário, tempo de arte/impressão/corte/montagem, manutenção e desgaste de equipamentos, energia, desperdício, taxas, impostos, despesas fixas), produtos com margem baixa, preço que não cobre os custos, desperdícios e estoque baixo.\n\nPergunta da usuária: ${args.question || "(nenhuma — faça a análise geral)"}\n\nDADOS CADASTRADOS:\n${args.summary}`,
        {
          schema: z.object({
            insights: z.array(
              z.object({
                title: z.string(),
                detail: z.string(),
                severity: z.enum(["info", "atencao", "critico"]),
              }),
            ),
          }),
        },
      );
      return result;
    },
  }),
} satisfies ActionsModule;
