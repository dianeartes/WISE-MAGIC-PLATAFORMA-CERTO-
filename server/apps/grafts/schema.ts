import { integer, real, sqliteTable, text } from "../../space-compat";

// Materiais/insumos com estoque. Compra: packPrice + freight + purchaseTaxes
// por packQty na unidade de compra (unit). Uso na produção: useUnit, com
// convFactor unidades de uso por 1 unidade de compra (ex.: 1 L = 1000 ml).
// stockQty é guardado em unidades de uso.
export const materials = sqliteTable("materials", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  category: text("category").notNull().default(""),
  brand: text("brand").notNull().default(""),
  supplier: text("supplier").notNull().default(""),
  purchaseDate: text("purchase_date").notNull().default(""),
  unit: text("unit").notNull().default("un"),
  packPrice: real("pack_price").notNull().default(0),
  packQty: real("pack_qty").notNull().default(1),
  freight: real("freight").notNull().default(0),
  purchaseTaxes: real("purchase_taxes").notNull().default(0),
  useUnit: text("use_unit").notNull().default(""),
  convFactor: real("conv_factor").notNull().default(1),
  wastePct: real("waste_pct").notNull().default(0),
  stockQty: real("stock_qty").notNull().default(0),
  minStock: real("min_stock").notNull().default(0),
  storageLocation: text("storage_location").notNull().default(""),
  notes: text("notes").notNull().default(""),
  specs: text("specs").notNull().default(""),
  imageBlobKey: text("image_blob_key"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Produtos com ficha técnica. items: [{ materialId|null, qty }] em unidades
// de uso do material, por leva. stages: [{ name, minutes }] — quando há
// etapas, o tempo de mão de obra é a soma delas. printerId/pages e
// equipmentId/equipmentMinutes alimentam os custos de impressão e de
// equipamento/depreciação/energia por leva.
export const products = sqliteTable("products", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  category: text("category").notNull().default(""),
  code: text("code").notNull().default(""),
  description: text("description").notNull().default(""),
  size: text("size").notNull().default(""),
  laborMinutes: real("labor_minutes").notNull().default(0),
  unitsPerBatch: real("units_per_batch").notNull().default(1),
  packagingCost: real("packaging_cost").notNull().default(0),
  otherCosts: real("other_costs").notNull().default(0),
  profitPct: real("profit_pct").notNull().default(30),
  taxPct: real("tax_pct").notNull().default(0),
  platformPct: real("platform_pct").notNull().default(0),
  fixedFee: real("fixed_fee").notNull().default(0),
  items: text("items").notNull().default("[]"),
  stages: text("stages").notNull().default("[]"),
  printerId: integer("printer_id"),
  pages: real("pages").notNull().default(0),
  equipmentId: integer("equipment_id"),
  equipmentMinutes: real("equipment_minutes").notNull().default(0),
  salePrice: real("sale_price").notNull().default(0),
  imageBlobKey: text("image_blob_key"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Configuração única do negócio (linha id = 1): mão de obra (salário +
// encargos + benefícios ÷ horas produtivas), custos fixos mensais e rateio,
// percentuais padrão e margens econômica/premium.
export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  companyName: text("company_name").notNull().default(""),
  hourlyRate: real("hourly_rate").notNull().default(0),
  salaryDesired: real("salary_desired").notNull().default(0),
  laborCharges: real("labor_charges").notNull().default(0),
  laborBenefits: real("labor_benefits").notNull().default(0),
  workDaysMonth: real("work_days_month").notNull().default(22),
  hoursPerDay: real("hours_per_day").notNull().default(8),
  productiveHoursMonth: real("productive_hours_month").notNull().default(0),
  monthlyFixedCosts: real("monthly_fixed_costs").notNull().default(0),
  monthlyWorkHours: real("monthly_work_hours").notNull().default(160),
  allocationBasis: text("allocation_basis").notNull().default("horas"),
  monthlyUnitsEstimate: real("monthly_units_estimate").notNull().default(0),
  energyPrice: real("energy_price").notNull().default(0),
  defaultTaxPct: real("default_tax_pct").notNull().default(0),
  defaultPlatformPct: real("default_platform_pct").notNull().default(0),
  defaultFixedFee: real("default_fixed_fee").notNull().default(0),
  defaultProfitPct: real("default_profit_pct").notNull().default(30),
  ecoMarginPct: real("eco_margin_pct").notNull().default(20),
  premiumMarginPct: real("premium_margin_pct").notNull().default(50),
  logoBlobKey: text("logo_blob_key"),
  // Ateliê em casa ("casa") ou fora ("fora"): em casa, só homeCostPct% dos
  // custos fixos (luz, água e demais contas) entra no rateio dos produtos.
  atelierLocation: text("atelier_location").notNull().default("casa"),
  homeCostPct: real("home_cost_pct").notNull().default(30),
});

// Equipamentos: depreciação = (aquisição − residual) ÷ vida útil;
// manutenção anual e energia (watts × tarifa) entram no custo por hora.
export const equipment = sqliteTable("equipment", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  kind: text("kind").notNull().default(""),
  brandModel: text("brand_model").notNull().default(""),
  purchasePrice: real("purchase_price").notNull().default(0),
  purchaseDate: text("purchase_date").notNull().default(""),
  lifeYears: real("life_years").notNull().default(5),
  residualValue: real("residual_value").notNull().default(0),
  maintenanceYearly: real("maintenance_yearly").notNull().default(0),
  energyWatts: real("energy_watts").notNull().default(0),
  hoursUsed: real("hours_used").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Impressoras: custo por página = refillCost ÷ yieldPages;
// custo por ml = refillCost ÷ capacityMl.
export const printers = sqliteTable("printers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  brand: text("brand").notNull().default(""),
  type: text("type").notNull().default(""),
  inkType: text("ink_type").notNull().default(""),
  refillCost: real("refill_cost").notNull().default(0),
  capacityMl: real("capacity_ml").notNull().default(0),
  yieldPages: real("yield_pages").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Despesas do negócio: fixas (mensais) e variáveis (por venda/período).
export const expenses = sqliteTable("expenses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  kind: text("kind", { enum: ["fixa", "variavel"] }).notNull().default("fixa"),
  category: text("category").notNull().default(""),
  amount: real("amount").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Vendas registradas: faturamento, taxas e lucro estimado por venda.
// unitCost é o custo unitário do produto no momento da venda (snapshot).
export const sales = sqliteTable("sales", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clientName: text("client_name").notNull().default(""),
  productId: integer("product_id"),
  productName: text("product_name").notNull().default(""),
  qty: real("qty").notNull().default(1),
  unitPrice: real("unit_price").notNull().default(0),
  discount: real("discount").notNull().default(0),
  paymentMethod: text("payment_method").notNull().default(""),
  feePct: real("fee_pct").notNull().default(0),
  saleDate: text("sale_date").notNull().default(""),
  unitCost: real("unit_cost").notNull().default(0),
  status: text("status", { enum: ["paga", "pendente", "cancelada"] })
    .notNull()
    .default("paga"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Clientes: contato, aniversário e informações da festa/encomenda
// (data, tema, aniversariante, idade, local, horário e observações).
export const clients = sqliteTable("clients", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  birthday: text("birthday").notNull().default(""),
  notes: text("notes").notNull().default(""),
  partyDate: text("party_date").notNull().default(""),
  partyTheme: text("party_theme").notNull().default(""),
  partyPersonName: text("party_person_name").notNull().default(""),
  partyAge: text("party_age").notNull().default(""),
  partyPlace: text("party_place").notNull().default(""),
  partyTime: text("party_time").notNull().default(""),
  partyNotes: text("party_notes").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Orçamentos para clientes: itens [{ productId|null, description, qty,
// unitPrice }] em JSON, desconto, validade e status.
export const quotes = sqliteTable("quotes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clientId: integer("client_id"),
  clientName: text("client_name").notNull().default(""),
  quoteDate: text("quote_date").notNull().default(""),
  validUntil: text("valid_until").notNull().default(""),
  status: text("status", {
    enum: ["rascunho", "enviado", "aprovado", "recusado", "expirado"],
  })
    .notNull()
    .default("rascunho"),
  items: text("items").notNull().default("[]"),
  discount: real("discount").notNull().default(0),
  notes: text("notes").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Produções planejadas/em andamento/concluídas. Concluir baixa o estoque
// pela ficha técnica e grava o custo unitário do momento (snapshot).
export const productions = sqliteTable("productions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  productId: integer("product_id"),
  productName: text("product_name").notNull().default(""),
  qty: real("qty").notNull().default(1),
  status: text("status", {
    enum: ["planejada", "em_andamento", "concluida", "cancelada"],
  })
    .notNull()
    .default("planejada"),
  unitCost: real("unit_cost").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  completedAt: integer("completed_at", { mode: "timestamp_ms" }),
});

// Movimentações de estoque (auditoria): compras, produção, estornos, ajustes.
export const stockMovements = sqliteTable("stock_movements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  materialId: integer("material_id").notNull(),
  delta: real("delta").notNull().default(0),
  reason: text("reason").notNull().default(""),
  refId: integer("ref_id"),
  note: text("note").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
