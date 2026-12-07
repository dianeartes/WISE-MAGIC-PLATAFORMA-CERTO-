import "./theme.css";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryClient } from "../../../lib/space-client";
import {
  SafeAreaTopScrim,
  fileToBase64,
  setFailureNoticeText,
} from "../../../lib/space-client";
import { actionFields } from "../../../lib/space-fields";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Boxes,
  Calculator,
  Camera,
  CheckCircle2,
  ClipboardList,
  Download,
  Factory,
  FileText,
  LayoutDashboard,
  Package,
  Pencil,
  PiggyBank,
  Plus,
  Printer as PrinterIcon,
  Receipt,
  Search,
  Settings as SettingsIcon,
  ShoppingCart,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  Wand2,
  Wrench,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Actions } from "../../../../server/apps/grafts/actions";
import { api } from "./api";
import {
  DEFAULT_STAGES,
  EQUIPMENT_KINDS,
  MATERIAL_CATEGORIES,
  PAPER_TYPES,
  PAYMENT_METHODS,
  PRODUCT_CATEGORIES,
  PURCHASE_UNITS,
  USE_UNITS,
  breakdownForDraft,
  breakdownForProduct,
  conversionFactor,
  downloadCsv,
  draftFromProduct,
  draftLaborMinutes,
  effectiveFixedCosts,
  effectiveHourlyRate,
  effectiveLaborMinutes,
  emptyDraft,
  equipmentDepreciationMonth,
  equipmentHourlyCost,
  fmt,
  fmtQty,
  materialBaseCostPerUnit,
  materialCostPerUnit,
  numStr,
  parseNum,
  printerCostPerMl,
  printerCostPerPage,
  productiveHours,
  productionNeeds,
  purchaseUnitCost,
  roundTo90,
  saleFees,
  saleProfit,
  saleRevenue,
  stockStatus,
  useUnitOf,
  type Draft,
  type Equipment,
  type Client,
  type Material,
  type Printer,
  type Product,
  type Quote,
  type Sale,
  type State,
} from "./pricing";
import {
  fetchAsJpeg,
  saveCatalogPdf,
  saveDocPdf,
  type PdfImageData,
} from "./pdf";

setFailureNoticeText(
  (error) =>
    `Não foi possível salvar: ${error instanceof Error ? error.message : String(error)} Toque de novo para tentar outra vez.`,
);

const FIELDS = actionFields<typeof Actions>();

type Tab =
  | "inicio"
  | "materiais"
  | "produtos"
  | "catalogo"
  | "calcular"
  | "estoque"
  | "producao"
  | "compras"
  | "vendas"
  | "clientes"
  | "orcamentos"
  | "equipamentos"
  | "despesas"
  | "assistente"
  | "config";

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: "inicio", label: "Início", icon: <LayoutDashboard size={17} /> },
  { id: "materiais", label: "Materiais", icon: <LayersIcon /> },
  { id: "produtos", label: "Produtos", icon: <Package size={17} /> },
  { id: "catalogo", label: "Catálogo e PDF", icon: <BookOpen size={17} /> },
  { id: "calcular", label: "Precificar", icon: <Calculator size={17} /> },
  { id: "estoque", label: "Estoque", icon: <Boxes size={17} /> },
  { id: "producao", label: "Produção", icon: <Factory size={17} /> },
  { id: "compras", label: "Preciso comprar", icon: <ShoppingCart size={17} /> },
  { id: "vendas", label: "Vendas", icon: <TrendingUp size={17} /> },
  { id: "clientes", label: "Clientes", icon: <Users size={17} /> },
  { id: "orcamentos", label: "Orçamentos", icon: <FileText size={17} /> },
  { id: "equipamentos", label: "Equipamentos", icon: <Wrench size={17} /> },
  { id: "despesas", label: "Despesas", icon: <Wallet size={17} /> },
  { id: "assistente", label: "Assistente", icon: <Sparkles size={17} /> },
  { id: "config", label: "Configurações", icon: <SettingsIcon size={17} /> },
];

function LayersIcon() {
  return <ClipboardList size={17} />;
}

/* ---------- Componentes base ---------- */

function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm ${className}`}
    >
      {children}
    </section>
  );
}

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs lg:text-base font-semibold tracking-wide text-[var(--dim)] uppercase">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="mt-1 block text-xs lg:text-base text-[var(--dim)]">{hint}</span>
      ) : null}
    </label>
  );
}

const inputCls =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base lg:text-lg text-[var(--text)] outline-none focus:border-[var(--accent)]";
const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm lg:text-lg font-semibold text-white transition hover:bg-[var(--accent-strong)] disabled:opacity-50";
const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm lg:text-lg font-semibold text-[var(--text)] transition hover:bg-[var(--surface-alt)] disabled:opacity-50";
const btnDanger =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] px-2.5 py-1.5 text-xs lg:text-base font-semibold text-[var(--red)] transition hover:bg-[var(--red-soft)] disabled:opacity-50";

function NumInput({
  value,
  onChange,
  placeholder,
  fieldProps,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  fieldProps?: Record<string, unknown>;
  ariaLabel?: string;
}) {
  return (
    <input
      {...fieldProps}
      type="text"
      inputMode="decimal"
      className={inputCls}
      value={value}
      placeholder={placeholder ?? "0"}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function ConfirmDelete({
  onConfirm,
  label = "Excluir",
}: {
  onConfirm: () => void;
  label?: string;
}) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming)
    return (
      <button type="button" className={btnDanger} onClick={() => setConfirming(true)}>
        <Trash2 size={13} /> {label}
      </button>
    );
  return (
    <span className="inline-flex items-center gap-1.5">
      <button
        type="button"
        className="inline-flex items-center gap-1 rounded-xl bg-[var(--red)] px-2.5 py-1.5 text-xs lg:text-base font-bold text-white"
        onClick={onConfirm}
      >
        Confirmar exclusão
      </button>
      <button type="button" className={btnDanger} onClick={() => setConfirming(false)}>
        Não
      </button>
    </span>
  );
}

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "arquivo"
  );
}

type ImageMime = "image/jpeg" | "image/png" | "image/webp";

/** Logo do negócio pronta para entrar no cabeçalho dos PDFs (ou null). */
async function brandLogo(data: State): Promise<PdfImageData | null> {
  return data.settings.logo_url
    ? await fetchAsJpeg(data.settings.logo_url)
    : null;
}

/** Prepara os argumentos de envio de foto a partir do arquivo escolhido. */
async function imageUploadArgs(id: number, file: File) {
  if (file.size > 8_000_000)
    throw new Error("Foto muito grande: o limite é 8 MB por foto.");
  const { dataBase64, mimeType } = await fileToBase64(file);
  if (
    mimeType !== "image/jpeg" &&
    mimeType !== "image/png" &&
    mimeType !== "image/webp"
  )
    throw new Error("Use uma foto JPG, PNG ou WebP.");
  return { id, data_base64: dataBase64, mime_type: mimeType as ImageMime };
}

function PhotoButton({
  hasPhoto,
  busy,
  label,
  onFile,
}: {
  hasPhoto: boolean;
  busy: boolean;
  label: string;
  onFile: (f: File) => void;
}) {
  return (
    <label
      className={`${btnGhost} cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}
    >
      <Camera size={14} /> {hasPhoto ? "Trocar foto" : "Enviar foto"}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        aria-label={label}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
    </label>
  );
}

function PhotoField({
  imageUrl,
  busy,
  label,
  onFile,
  onRemove,
}: {
  imageUrl: string;
  busy: boolean;
  label: string;
  onFile: (f: File) => void;
  onRemove: () => void;
}) {
  return (
    <div>
      <span className="mb-1 block text-xs lg:text-base font-semibold tracking-wide text-[var(--dim)] uppercase">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-3">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            className="h-20 w-20 rounded-xl border border-[var(--border)] object-cover"
          />
        ) : (
          <span className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed border-[var(--border)] text-[var(--dim)]">
            <Camera size={22} />
          </span>
        )}
        <div className="flex flex-wrap gap-1.5">
          <PhotoButton
            hasPhoto={!!imageUrl}
            busy={busy}
            label={label}
            onFile={onFile}
          />
          {imageUrl ? (
            <button
              type="button"
              className={btnDanger}
              disabled={busy}
              onClick={onRemove}
            >
              Remover foto
            </button>
          ) : null}
        </div>
      </div>
      <p className="mt-1 text-xs lg:text-base text-[var(--dim)]">
        JPG, PNG ou WebP, até 8 MB. A foto aparece no cartão do item e nos
        documentos em PDF.
      </p>
    </div>
  );
}

function Kpi({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "accent" | "pink" | "green" | "amber" | "red";
}) {
  const toneCls =
    tone === "pink"
      ? "text-[var(--pink)]"
      : tone === "green"
        ? "text-[var(--green)]"
        : tone === "amber"
          ? "text-[var(--amber)]"
          : tone === "red"
            ? "text-[var(--red)]"
            : "text-[var(--accent-strong)]";
  return (
    <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-sm">
      <p className="text-xs lg:text-base font-semibold tracking-wide text-[var(--dim)] uppercase">
        {label}
      </p>
      <p className={`font-display mt-1 text-xl lg:text-2xl font-bold ${toneCls}`}>{value}</p>
      {sub ? <p className="mt-0.5 text-xs lg:text-base text-[var(--dim)]">{sub}</p> : null}
    </div>
  );
}

function EmptyState({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-[var(--surface)] p-6 text-center">
      <p className="text-sm lg:text-lg text-[var(--dim)]">{text}</p>
      {action ? <div className="mt-3 flex justify-center">{action}</div> : null}
    </div>
  );
}

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(key: string): string {
  const [y = "", m = ""] = key.split("-");
  const names = [
    "jan", "fev", "mar", "abr", "mai", "jun",
    "jul", "ago", "set", "out", "nov", "dez",
  ];
  return `${names[Number(m) - 1] ?? m}/${y.slice(2)}`;
}

/* ---------- App ---------- */

function AppInner() {
  const [tab, setTab] = useState<Tab>("inicio");
  const [calcProductId, setCalcProductId] = useState<number | null>(null);
  const [calcNonce, setCalcNonce] = useState(0);
  const navRef = useRef<HTMLElement | null>(null);

  // No celular a navegação é uma linha só: mantém a pílula do módulo
  // ativo visível na rolagem horizontal ao trocar de aba.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (!active) return;
    nav.scrollTo({
      left: active.offsetLeft - nav.clientWidth / 2 + active.clientWidth / 2,
      behavior: "smooth",
    });
  }, [tab]);
  const queryClient = useQueryClient();
  const state = useQuery({
    queryKey: ["state"],
    queryFn: () => api.getState({}),
  });

  const data = state.data;
  const lowStockCount = data
    ? data.materials.filter((m) => stockStatus(m) !== "ok").length
    : 0;

  function goCalc(productId: number | null) {
    setCalcProductId(productId);
    setCalcNonce((n) => n + 1);
    setTab("calcular");
  }

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["state"] });
  }

  return (
    <div className="magic-grafts-app min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim />
      <header className="hero-grad text-white">
        <div className="mx-auto flex max-w-6xl lg:max-w-[1600px] items-center gap-3 px-4 pt-4 pb-3 sm:pt-6 sm:pb-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/20 sm:h-11 sm:w-11">
            <Wand2 size={22} />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-xl lg:text-2xl leading-tight font-bold sm:text-2xl lg:text-3xl">
              Magic Grafts
            </h1>
            <p className="text-sm lg:text-lg text-white/85">
              Sua produção no controle, seu preço com inteligência.
            </p>
            {data?.settings.company_name ? (
              <p className="text-xs lg:text-base text-white/70">{data.settings.company_name}</p>
            ) : null}
          </div>
        </div>
        <nav
          ref={navRef}
          aria-label="Módulos do aplicativo"
          className="nav-scroll mx-auto flex max-w-6xl lg:max-w-[1600px] flex-nowrap gap-1.5 overflow-x-auto px-4 pb-3 sm:flex-wrap sm:overflow-x-visible sm:pb-4"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] lg:text-lg font-semibold whitespace-nowrap transition ${
                tab === t.id
                  ? "bg-white text-[var(--accent-strong)] shadow"
                  : "bg-white/15 text-white hover:bg-white/25"
              }`}
            >
              {t.icon}
              {t.label}
              {t.id === "compras" && lowStockCount > 0 ? (
                <span className="rounded-full bg-[var(--pink)] px-1.5 text-xs lg:text-base font-bold text-white">
                  {lowStockCount}
                </span>
              ) : null}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl lg:max-w-[1600px] px-4 py-4 pb-16 sm:py-5">
        {state.isPending ? (
          <p className="py-16 text-center text-[var(--dim)]">Carregando…</p>
        ) : state.isError || !data ? (
          <div className="py-16 text-center">
            <p className="text-[var(--dim)]">
              Não foi possível carregar os dados.
            </p>
            <button
              type="button"
              className={`${btnPrimary} mt-4`}
              onClick={refresh}
            >
              Tentar de novo
            </button>
          </div>
        ) : (
          <>
            {tab === "inicio" && (
              <Dashboard data={data} goCalc={goCalc} go={setTab} />
            )}
            {tab === "materiais" && <MaterialsTab data={data} />}
            {tab === "produtos" && (
              <ProductsTab data={data} goCalc={goCalc} go={setTab} />
            )}
            {tab === "catalogo" && <CatalogTab data={data} />}
            {tab === "calcular" && (
              <CalculatorTab
                key={`${calcProductId ?? "novo"}-${calcNonce}`}
                data={data}
                productId={calcProductId}
                go={setTab}
              />
            )}
            {tab === "estoque" && <StockTab data={data} />}
            {tab === "producao" && <ProductionTab data={data} />}
            {tab === "compras" && <ShoppingTab data={data} />}
            {tab === "vendas" && <SalesTab data={data} />}
            {tab === "clientes" && <ClientsTab data={data} />}
            {tab === "orcamentos" && <QuotesTab data={data} />}
            {tab === "equipamentos" && <EquipmentTab data={data} />}
            {tab === "despesas" && <ExpensesTab data={data} />}
            {tab === "assistente" && <AssistantTab data={data} />}
            {tab === "config" && <SettingsTab data={data} />}
          </>
        )}
      </main>
    </div>
  );
}

/* ---------- Dashboard ---------- */

function Dashboard({
  data,
  goCalc,
  go,
}: {
  data: State;
  goCalc: (id: number | null) => void;
  go: (t: Tab) => void;
}) {
  const { materials, products, sales, expenses, productions, settings } = data;
  const now = new Date();
  const thisMonth = monthKey(now);

  const activeSales = sales.filter((v) => v.status !== "cancelada");
  const monthSales = activeSales.filter((v) =>
    v.sale_date.startsWith(thisMonth),
  );
  const monthRevenue = monthSales.reduce((a, v) => a + saleRevenue(v), 0);
  const monthProfit = monthSales.reduce((a, v) => a + saleProfit(v), 0);
  const fixedTotal = expenses
    .filter((e) => e.kind === "fixa")
    .reduce((a, e) => a + e.amount, 0);
  const variableTotal = expenses
    .filter((e) => e.kind === "variavel")
    .reduce((a, e) => a + e.amount, 0);
  const netEstimate = monthProfit - fixedTotal - variableTotal;

  const stockValue = materials.reduce(
    (a, m) => a + m.stock_qty * materialBaseCostPerUnit(m),
    0,
  );
  const productCosts = products.map((p) => ({
    product: p,
    b: breakdownForProduct(p, materials, settings, data.printers, data.equipment),
  }));
  const avgCost =
    productCosts.length > 0
      ? productCosts.reduce((a, x) => a + x.b.unitCost, 0) / productCosts.length
      : 0;
  const inProgress = productions.filter(
    (p) => p.status === "em_andamento" || p.status === "planejada",
  ).length;
  const lowStock = materials.filter((m) => stockStatus(m) !== "ok");

  const byMargin = [...productCosts]
    .filter((x) => x.b.price !== null)
    .sort((a, b) => b.product.profit_pct - a.product.profit_pct);
  const mostProfitable = byMargin.slice(0, 3);
  const leastMargin = [...byMargin].reverse().slice(0, 3);

  // Gráfico: últimos 6 meses (faturamento, lucro, despesas fixas+variáveis)
  const chartData = useMemo(() => {
    const rows: {
      mes: string;
      Faturamento: number;
      Lucro: number;
      Despesas: number;
    }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = monthKey(d);
      const ms = activeSales.filter((v) => v.sale_date.startsWith(key));
      rows.push({
        mes: monthLabel(key),
        Faturamento: Math.round(ms.reduce((a, v) => a + saleRevenue(v), 0) * 100) / 100,
        Lucro: Math.round(ms.reduce((a, v) => a + saleProfit(v), 0) * 100) / 100,
        Despesas: Math.round((fixedTotal + variableTotal) * 100) / 100,
      });
    }
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sales, expenses]);

  const soldByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const v of activeSales)
      map.set(v.product_name, (map.get(v.product_name) ?? 0) + v.qty);
    return [...map.entries()]
      .map(([nome, qtd]) => ({ nome, qtd }))
      .sort((a, b) => b.qtd - a.qtd)
      .slice(0, 5);
  }, [activeSales]);

  const usedMaterials = useMemo(() => {
    const map = new Map<number, number>();
    for (const mv of data.movements)
      if (mv.reason === "producao")
        map.set(mv.material_id, (map.get(mv.material_id) ?? 0) + Math.abs(mv.delta));
    return [...map.entries()]
      .map(([id, qtd]) => ({
        nome: materials.find((m) => m.id === id)?.name ?? "Material",
        qtd: Math.round(qtd * 100) / 100,
      }))
      .sort((a, b) => b.qtd - a.qtd)
      .slice(0, 5);
  }, [data.movements, materials]);

  const pieData = [
    { name: "Fixas", value: fixedTotal },
    { name: "Variáveis", value: variableTotal },
  ].filter((x) => x.value > 0);

  const nothingYet =
    products.length === 0 && materials.length === 0 && sales.length === 0;

  return (
    <div className="space-y-5">
      {nothingYet ? (
        <Card className="card-grad">
          <h2 className="font-display text-lg lg:text-xl font-bold">
            Bem-vinda ao Magic Grafts!
          </h2>
          <p className="mt-1 text-sm lg:text-lg text-[var(--dim)]">
            Comece pelo passo a passo: cadastre seus materiais, monte a ficha
            técnica do primeiro produto e descubra o preço certo — com salário,
            tempo, equipamentos, energia e taxas dentro da conta.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} onClick={() => go("materiais")}>
              <Plus size={16} /> 1. Cadastrar material
            </button>
            <button type="button" className={btnGhost} onClick={() => goCalc(null)}>
              <Calculator size={16} /> 2. Fazer precificação
            </button>
            <button type="button" className={btnGhost} onClick={() => go("config")}>
              <SettingsIcon size={16} /> 3. Meu salário e custos fixos
            </button>
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Produtos cadastrados" value={String(products.length)} />
        <Kpi label="Materiais cadastrados" value={String(materials.length)} />
        <Kpi
          label="Valor em estoque"
          value={fmt(stockValue)}
          sub="pelo custo de compra"
        />
        <Kpi
          label="Custo médio de produção"
          value={products.length ? fmt(avgCost) : "—"}
          sub="por unidade, das fichas"
        />
        <Kpi
          label="Faturamento do mês"
          value={fmt(monthRevenue)}
          tone="pink"
          sub={`${monthSales.length} venda(s) no mês`}
        />
        <Kpi
          label="Lucro bruto do mês"
          value={fmt(monthProfit)}
          tone={monthProfit >= 0 ? "green" : "red"}
          sub="vendas − custo − taxas"
        />
        <Kpi
          label="Despesas fixas"
          value={fmt(fixedTotal)}
          tone="amber"
          sub="cadastradas no mês"
        />
        <Kpi
          label="Despesas variáveis"
          value={fmt(variableTotal)}
          tone="amber"
          sub="cadastradas no mês"
        />
        <Kpi
          label="Lucro líquido estimado"
          value={fmt(netEstimate)}
          tone={netEstimate >= 0 ? "green" : "red"}
          sub="lucro bruto − despesas do mês"
        />
        <Kpi
          label="Produções em andamento"
          value={String(inProgress)}
          sub="planejadas + em produção"
        />
        <Kpi
          label="Materiais com estoque baixo"
          value={String(lowStock.length)}
          tone={lowStock.length ? "red" : undefined}
          sub="abaixo do mínimo ou zerados"
        />
        <Kpi
          label="Valor da sua hora"
          value={
            effectiveHourlyRate(settings) > 0
              ? fmt(effectiveHourlyRate(settings))
              : "—"
          }
          sub={
            effectiveHourlyRate(settings) > 0
              ? "salário + encargos ÷ horas produtivas (das Configurações)"
              : "configure em Configurações"
          }
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h3 className="font-display mb-3 flex items-center gap-2 text-base lg:text-lg font-bold">
            <BarChart3 size={18} className="text-[var(--accent)]" />
            Faturamento, lucro e despesas — 6 meses
          </h3>
          {chartData.some((r) => r.Faturamento > 0 || r.Despesas > 0) ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} width={48} />
                  <Tooltip formatter={(v) => fmt(Number(v ?? 0))} />
                  <Bar dataKey="Faturamento" fill="#a855f7" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Lucro" fill="#db2777" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Despesas" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm lg:text-lg text-[var(--dim)]">
              Registre vendas e despesas para ver o gráfico do seu negócio.
            </p>
          )}
        </Card>

        <Card>
          <h3 className="font-display mb-3 flex items-center gap-2 text-base lg:text-lg font-bold">
            <PiggyBank size={18} className="text-[var(--pink)]" />
            Despesas do mês por tipo
          </h3>
          {pieData.length ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={3}
                  >
                    <Cell fill="#7c3aed" />
                    <Cell fill="#ec4899" />
                  </Pie>
                  <Tooltip formatter={(v) => fmt(Number(v ?? 0))} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-4 text-xs lg:text-base text-[var(--dim)]">
                <span>■ Fixas {fmt(fixedTotal)}</span>
                <span>■ Variáveis {fmt(variableTotal)}</span>
              </div>
            </div>
          ) : (
            <p className="text-sm lg:text-lg text-[var(--dim)]">
              Nenhuma despesa cadastrada ainda. Cadastre em Despesas para o
              lucro líquido ficar real.
            </p>
          )}
        </Card>

        <Card>
          <h3 className="font-display mb-3 text-base lg:text-lg font-bold">
            Produtos mais vendidos
          </h3>
          {soldByProduct.length ? (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={soldByProduct} layout="vertical">
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis
                    type="category"
                    dataKey="nome"
                    tick={{ fontSize: 12 }}
                    width={110}
                  />
                  <Tooltip />
                  <Bar dataKey="qtd" fill="#7c3aed" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm lg:text-lg text-[var(--dim)]">
              Sem vendas registradas ainda.
            </p>
          )}
        </Card>

        <Card>
          <h3 className="font-display mb-3 text-base lg:text-lg font-bold">
            Materiais mais utilizados
          </h3>
          {usedMaterials.length ? (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={usedMaterials} layout="vertical">
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis
                    type="category"
                    dataKey="nome"
                    tick={{ fontSize: 12 }}
                    width={110}
                  />
                  <Tooltip />
                  <Bar dataKey="qtd" fill="#ec4899" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm lg:text-lg text-[var(--dim)]">
              O consumo aparece aqui quando você conclui produções.
            </p>
          )}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <h3 className="font-display mb-2 text-base lg:text-lg font-bold">
            Mais lucrativos (margem)
          </h3>
          {mostProfitable.length ? (
            <ul className="space-y-2 text-sm lg:text-lg">
              {mostProfitable.map(({ product, b }) => (
                <li key={product.id} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    className="text-left font-medium text-[var(--accent-strong)] underline-offset-2 hover:underline"
                    onClick={() => goCalc(product.id)}
                  >
                    {product.name}
                  </button>
                  <span className="text-[var(--green)]">
                    {product.profit_pct}% · {b.price ? fmt(b.price) : "—"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm lg:text-lg text-[var(--dim)]">Nenhum produto precificado ainda.</p>
          )}
        </Card>
        <Card>
          <h3 className="font-display mb-2 text-base lg:text-lg font-bold">
            Menor margem — atenção
          </h3>
          {leastMargin.length ? (
            <ul className="space-y-2 text-sm lg:text-lg">
              {leastMargin.map(({ product, b }) => (
                <li key={product.id} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    className="text-left font-medium text-[var(--accent-strong)] underline-offset-2 hover:underline"
                    onClick={() => goCalc(product.id)}
                  >
                    {product.name}
                  </button>
                  <span className="text-[var(--amber)]">
                    {product.profit_pct}% · {b.price ? fmt(b.price) : "—"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm lg:text-lg text-[var(--dim)]">Nenhum produto precificado ainda.</p>
          )}
        </Card>
        <Card>
          <h3 className="font-display mb-2 flex items-center gap-2 text-base lg:text-lg font-bold">
            <AlertTriangle size={17} className="text-[var(--red)]" />
            Precisa comprar
          </h3>
          {lowStock.length ? (
            <>
              <ul className="space-y-2 text-sm lg:text-lg">
                {lowStock.slice(0, 5).map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2">
                    <span className="font-medium">{m.name}</span>
                    <span className="text-[var(--red)]">
                      {fmtQty(m.stock_qty)} {useUnitOf(m)}
                    </span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className={`${btnPrimary} mt-3 w-full`}
                onClick={() => go("compras")}
              >
                <ShoppingCart size={16} /> Ver lista de compras
              </button>
            </>
          ) : (
            <p className="text-sm lg:text-lg text-[var(--dim)]">
              Estoque tranquilo: nada abaixo do mínimo.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ---------- Materiais ---------- */

interface MaterialDraft {
  name: string;
  category: string;
  brand: string;
  supplier: string;
  purchaseDate: string;
  unit: string;
  packPrice: string;
  packQty: string;
  freight: string;
  purchaseTaxes: string;
  useUnit: string;
  convFactor: string;
  wastePct: string;
  stockQty: string;
  minStock: string;
  storageLocation: string;
  notes: string;
  specs: string;
}

function emptyMaterialDraft(): MaterialDraft {
  return {
    name: "",
    category: "Papéis",
    brand: "",
    supplier: "",
    purchaseDate: "",
    unit: "pacote",
    packPrice: "",
    packQty: "",
    freight: "",
    purchaseTaxes: "",
    useUnit: "un",
    convFactor: "1",
    wastePct: "",
    stockQty: "",
    minStock: "",
    storageLocation: "",
    notes: "",
    specs: "",
  };
}

function materialDraftFrom(m: Material): MaterialDraft {
  return {
    name: m.name,
    category: m.category || "Outros",
    brand: m.brand,
    supplier: m.supplier,
    purchaseDate: m.purchase_date,
    unit: m.unit,
    packPrice: numStr(m.pack_price),
    packQty: numStr(m.pack_qty),
    freight: numStr(m.freight),
    purchaseTaxes: numStr(m.purchase_taxes),
    useUnit: m.use_unit,
    convFactor: numStr(m.conv_factor) || "1",
    wastePct: numStr(m.waste_pct),
    stockQty: numStr(m.stock_qty),
    minStock: numStr(m.min_stock),
    storageLocation: m.storage_location,
    notes: m.notes,
    specs: m.specs,
  };
}

function MaterialsTab({ data }: { data: State }) {
  const [editing, setEditing] = useState<Material | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<MaterialDraft>(emptyMaterialDraft());
  const [nameError, setNameError] = useState("");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("todas");
  const [adjustId, setAdjustId] = useState<number | null>(null);
  const [adjustQty, setAdjustQty] = useState("");

  const add = useMutation({
    mutationFn: async (args: Parameters<typeof api.addMaterial>[0]) =>
      await api.addMaterial(args),
  });
  const update = useMutation({
    mutationFn: async (args: Parameters<typeof api.updateMaterial>[0]) =>
      await api.updateMaterial(args),
  });
  const del = useMutation({
    mutationFn: async (id: number) => await api.deleteMaterial({ id }),
  });
  const adjust = useMutation({
    mutationFn: async (args: Parameters<typeof api.adjustStock>[0]) =>
      await api.adjustStock(args),
    onSuccess: () => setAdjustId(null),
  });
  const setPhoto = useMutation({
    mutationFn: async (args: { id: number; file: File }) =>
      await api.setMaterialImage(await imageUploadArgs(args.id, args.file)),
  });
  const removePhoto = useMutation({
    mutationFn: async (id: number) => await api.removeMaterialImage({ id }),
  });

  const preview: Material = {
    id: 0,
    name: draft.name,
    category: draft.category,
    brand: draft.brand,
    supplier: draft.supplier,
    purchase_date: draft.purchaseDate,
    unit: draft.unit,
    pack_price: parseNum(draft.packPrice),
    pack_qty: parseNum(draft.packQty) || 1,
    freight: parseNum(draft.freight),
    purchase_taxes: parseNum(draft.purchaseTaxes),
    use_unit: draft.useUnit || draft.unit,
    conv_factor: parseNum(draft.convFactor) || 1,
    waste_pct: parseNum(draft.wastePct),
    stock_qty: parseNum(draft.stockQty),
    min_stock: parseNum(draft.minStock),
    storage_location: draft.storageLocation,
    notes: draft.notes,
    specs: draft.specs,
    image_url: editing?.image_url ?? "",
  };
  const knownConv = conversionFactor(draft.unit, draft.useUnit);
  const convMismatch =
    knownConv !== null &&
    Math.abs((parseNum(draft.convFactor) || 1) - knownConv) > 0.001;

  function setUnitPair(unit: string, useUnit: string) {
    const f = conversionFactor(unit, useUnit);
    setDraft((d) => ({
      ...d,
      unit,
      useUnit,
      convFactor: f !== null ? numStr(f) || "1" : d.convFactor,
    }));
  }

  function openNew() {
    setEditing(null);
    setDraft(emptyMaterialDraft());
    setNameError("");
    setShowForm(true);
  }

  function openEdit(m: Material) {
    setEditing(m);
    setDraft(materialDraftFrom(m));
    setNameError("");
    setShowForm(true);
  }

  function save() {
    if (!draft.name.trim()) {
      setNameError("Dê um nome ao material para salvar.");
      return;
    }
    const base = {
      name: draft.name,
      category: draft.category,
      brand: draft.brand,
      supplier: draft.supplier,
      purchase_date: draft.purchaseDate,
      unit: draft.unit,
      pack_price: parseNum(draft.packPrice),
      pack_qty: parseNum(draft.packQty) || 1,
      freight: parseNum(draft.freight),
      purchase_taxes: parseNum(draft.purchaseTaxes),
      use_unit: draft.useUnit,
      conv_factor: parseNum(draft.convFactor) || 1,
      waste_pct: parseNum(draft.wastePct),
      min_stock: parseNum(draft.minStock),
      storage_location: draft.storageLocation,
      notes: draft.notes,
      specs: draft.specs,
    };
    if (editing) {
      update.mutate(
        { ...base, stock_qty: editing.stock_qty, id: editing.id },
        { onSuccess: () => setShowForm(false) },
      );
    } else {
      add.mutate(
        { ...base, stock_qty: parseNum(draft.stockQty) },
        { onSuccess: () => setShowForm(false) },
      );
    }
  }

  const filtered = data.materials.filter((m) => {
    if (catFilter !== "todas" && m.category !== catFilter) return false;
    if (search && !m.name.toLowerCase().includes(search.toLowerCase()))
      return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-44 flex-1">
          <Search
            size={16}
            className="absolute top-1/2 left-3 -translate-y-1/2 text-[var(--dim)]"
          />
          <input
            className={`${inputCls} pl-9`}
            placeholder="Buscar material…"
            aria-label="Buscar material"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm lg:text-lg"
          aria-label="Filtrar por categoria"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
        >
          <option value="todas">Todas as categorias</option>
          {MATERIAL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button type="button" className={btnPrimary} onClick={openNew}>
          <Plus size={16} /> Cadastrar material
        </button>
      </div>

      {showForm ? (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base lg:text-lg font-bold">
              {editing ? `Editar: ${editing.name}` : "Novo material"}
            </h3>
            <button
              type="button"
              className={btnGhost}
              aria-label="Fechar formulário"
              onClick={() => setShowForm(false)}
            >
              <X size={16} />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Nome do material">
              <input
                {...FIELDS.addMaterial.name}
                className={inputCls}
                value={draft.name}
                placeholder="Ex.: Papel fotográfico glossy"
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
              {nameError ? (
                <span className="mt-1 block text-xs lg:text-base text-[var(--red)]">
                  {nameError}
                </span>
              ) : null}
            </Field>
            <Field label="Categoria">
              <select
                className={inputCls}
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}
              >
                {MATERIAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Tipo / especificação"
              hint="Para papéis: tipo, gramatura, tamanho e cor. Ex.: Fotográfico 180g A4 brilhante"
            >
              <input
                {...FIELDS.addMaterial.specs}
                className={inputCls}
                value={draft.specs}
                list="paper-types"
                placeholder="Tipo do papel ou detalhe"
                onChange={(e) => setDraft({ ...draft, specs: e.target.value })}
              />
              <datalist id="paper-types">
                {PAPER_TYPES.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </Field>
            <Field label="Marca / fabricante">
              <input
                {...FIELDS.addMaterial.brand}
                className={inputCls}
                value={draft.brand}
                onChange={(e) => setDraft({ ...draft, brand: e.target.value })}
              />
            </Field>
            <Field label="Fornecedor">
              <input
                {...FIELDS.addMaterial.supplier}
                className={inputCls}
                value={draft.supplier}
                onChange={(e) => setDraft({ ...draft, supplier: e.target.value })}
              />
            </Field>
            <Field label="Data da compra">
              <input
                type="date"
                className={inputCls}
                value={draft.purchaseDate}
                onChange={(e) =>
                  setDraft({ ...draft, purchaseDate: e.target.value })
                }
              />
            </Field>
            <Field label="Preço do pacote (R$)">
              <NumInput
                fieldProps={FIELDS.addMaterial.pack_price}
                value={draft.packPrice}
                onChange={(v) => setDraft({ ...draft, packPrice: v })}
              />
            </Field>
            <Field label="Frete da compra (R$)">
              <NumInput
                fieldProps={FIELDS.addMaterial.freight}
                value={draft.freight}
                onChange={(v) => setDraft({ ...draft, freight: v })}
              />
            </Field>
            <Field label="Impostos/taxas da compra (R$)">
              <NumInput
                fieldProps={FIELDS.addMaterial.purchase_taxes}
                value={draft.purchaseTaxes}
                onChange={(v) => setDraft({ ...draft, purchaseTaxes: v })}
              />
            </Field>
            <Field label="Quantidade no pacote">
              <NumInput
                fieldProps={FIELDS.addMaterial.pack_qty}
                value={draft.packQty}
                onChange={(v) => setDraft({ ...draft, packQty: v })}
              />
            </Field>
            <Field label="Unidade de compra">
              <select
                className={inputCls}
                value={draft.unit}
                onChange={(e) => setUnitPair(e.target.value, draft.useUnit)}
              >
                {PURCHASE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Unidade de uso na produção">
              <select
                className={inputCls}
                value={draft.useUnit}
                onChange={(e) => setUnitPair(draft.unit, e.target.value)}
              >
                {USE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label={`Conversão: 1 ${draft.unit} = ? ${draft.useUnit}`}
              hint={
                knownConv !== null
                  ? `Conversão conhecida: 1 ${draft.unit} = ${fmtQty(knownConv)} ${draft.useUnit}.`
                  : "Unidades personalizadas: informe quantas unidades de uso há em 1 de compra."
              }
            >
              <NumInput
                fieldProps={FIELDS.addMaterial.conv_factor}
                value={draft.convFactor}
                onChange={(v) => setDraft({ ...draft, convFactor: v })}
              />
              {convMismatch ? (
                <span className="mt-1 block text-xs lg:text-base text-[var(--amber)]">
                  Atenção: diferente da conversão padrão ({fmtQty(knownConv ?? 1)}).
                  Confira se é isso mesmo.
                </span>
              ) : null}
            </Field>
            <Field label="Desperdício / perda (%)">
              <NumInput
                fieldProps={FIELDS.addMaterial.waste_pct}
                value={draft.wastePct}
                onChange={(v) => setDraft({ ...draft, wastePct: v })}
              />
            </Field>
            {!editing ? (
              <Field label={`Estoque inicial (${draft.useUnit})`}>
                <NumInput
                  fieldProps={FIELDS.addMaterial.stock_qty}
                  value={draft.stockQty}
                  onChange={(v) => setDraft({ ...draft, stockQty: v })}
                />
              </Field>
            ) : null}
            <Field label={`Estoque mínimo (${draft.useUnit})`}>
              <NumInput
                fieldProps={FIELDS.addMaterial.min_stock}
                value={draft.minStock}
                onChange={(v) => setDraft({ ...draft, minStock: v })}
              />
            </Field>
            <Field label="Local de armazenamento">
              <input
                {...FIELDS.addMaterial.storage_location}
                className={inputCls}
                value={draft.storageLocation}
                placeholder="Ex.: Gaveta 2, prateleira de papéis"
                onChange={(e) =>
                  setDraft({ ...draft, storageLocation: e.target.value })
                }
              />
            </Field>
            <Field label="Observações">
              <input
                {...FIELDS.addMaterial.notes}
                className={inputCls}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </Field>
          </div>
          {editing ? (
            <div className="mt-4">
              <PhotoField
                imageUrl={
                  data.materials.find((m) => m.id === editing.id)?.image_url ??
                  ""
                }
                busy={setPhoto.isPending || removePhoto.isPending}
                label="Foto do material"
                onFile={(f) => setPhoto.mutate({ id: editing.id, file: f })}
                onRemove={() => removePhoto.mutate(editing.id)}
              />
            </div>
          ) : (
            <p className="mt-4 text-xs lg:text-base text-[var(--dim)]">
              Depois de salvar o material, você pode enviar a foto dele pelo
              cartão na lista.
            </p>
          )}
          <div className="card-grad mt-4 rounded-xl p-3 text-sm lg:text-lg">
            <strong>Custo unitário real:</strong>{" "}
            {parseNum(draft.packQty) > 0 ? (
              <>
                {fmt(purchaseUnitCost(preview))} por {draft.unit} ·{" "}
                <strong>{fmt(materialCostPerUnit(preview))}</strong> por{" "}
                {draft.useUnit} (já com frete, taxas e desperdício)
              </>
            ) : (
              "preencha preço e quantidade do pacote para ver o custo por unidade de uso."
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className={btnPrimary}
              disabled={add.isPending || update.isPending}
              onClick={save}
            >
              {editing ? "Salvar alterações" : "Salvar material"}
            </button>
            <button type="button" className={btnGhost} onClick={() => setShowForm(false)}>
              Cancelar
            </button>
          </div>
        </Card>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          text={
            data.materials.length === 0
              ? "Nenhum material cadastrado. Cadastre papéis, tintas, acabamentos e embalagens com o preço real que você pagou."
              : "Nenhum material encontrado com esse filtro."
          }
          action={
            data.materials.length === 0 ? (
              <button type="button" className={btnPrimary} onClick={openNew}>
                <Plus size={16} /> Cadastrar o primeiro material
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((m) => {
            const st = stockStatus(m);
            return (
              <Card key={m.id} className="flex flex-col">
                {m.image_url ? (
                  <img
                    src={m.image_url}
                    alt={`Foto de ${m.name}`}
                    className="-mx-4 -mt-4 mb-3 h-36 w-[calc(100%+2rem)] max-w-none rounded-t-[var(--radius)] object-cover"
                  />
                ) : null}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-display font-bold">{m.name}</h4>
                    <p className="text-xs lg:text-base text-[var(--dim)]">
                      {m.category}
                      {m.specs ? ` · ${m.specs}` : ""}
                      {m.brand ? ` · ${m.brand}` : ""}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs lg:text-base font-bold ${
                      st === "ok"
                        ? "bg-[var(--green-soft)] text-[var(--green)]"
                        : st === "baixo"
                          ? "bg-[var(--amber-soft)] text-[var(--amber)]"
                          : "bg-[var(--red-soft)] text-[var(--red)]"
                    }`}
                  >
                    {st === "ok" ? "Em estoque" : st === "baixo" ? "Estoque baixo" : "Em falta"}
                  </span>
                </div>
                <dl className="mt-3 space-y-1 text-sm lg:text-lg">
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Custo por {useUnitOf(m)}</dt>
                    <dd className="font-semibold">{fmt(materialCostPerUnit(m))}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Compra</dt>
                    <dd>
                      {fmt(purchaseUnitCost(m))}/{m.unit} ({fmtQty(m.pack_qty)} no
                      pacote)
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Estoque</dt>
                    <dd className="font-semibold">
                      {fmtQty(m.stock_qty)} {useUnitOf(m)}
                      {m.min_stock > 0 ? (
                        <span className="font-normal text-[var(--dim)]">
                          {" "}
                          (mín. {fmtQty(m.min_stock)})
                        </span>
                      ) : null}
                    </dd>
                  </div>
                  {m.supplier ? (
                    <div className="flex justify-between">
                      <dt className="text-[var(--dim)]">Fornecedor</dt>
                      <dd>{m.supplier}</dd>
                    </div>
                  ) : null}
                  {m.storage_location ? (
                    <div className="flex justify-between">
                      <dt className="text-[var(--dim)]">Local</dt>
                      <dd>{m.storage_location}</dd>
                    </div>
                  ) : null}
                </dl>
                {adjustId === m.id ? (
                  <div className="mt-3 flex items-end gap-2">
                    <div className="flex-1">
                      <Field label={`Novo estoque (${useUnitOf(m)})`}>
                        <NumInput
                          value={adjustQty}
                          onChange={setAdjustQty}
                          ariaLabel={`Novo estoque de ${m.name}`}
                        />
                      </Field>
                    </div>
                    <button
                      type="button"
                      className={btnPrimary}
                      disabled={adjust.isPending}
                      onClick={() =>
                        adjust.mutate({
                          id: m.id,
                          new_qty: parseNum(adjustQty),
                          note: "Ajuste manual de estoque",
                        })
                      }
                    >
                      Salvar
                    </button>
                    <button type="button" className={btnGhost} onClick={() => setAdjustId(null)}>
                      <X size={15} />
                    </button>
                  </div>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-3">
                  <button
                    type="button"
                    className={btnGhost}
                    onClick={() => {
                      setAdjustId(m.id);
                      setAdjustQty(numStr(m.stock_qty));
                    }}
                  >
                    <Boxes size={14} /> Ajustar estoque
                  </button>
                  <button type="button" className={btnGhost} onClick={() => openEdit(m)}>
                    <Pencil size={14} /> Editar
                  </button>
                  <PhotoButton
                    hasPhoto={!!m.image_url}
                    busy={setPhoto.isPending}
                    label={`Foto do material ${m.name}`}
                    onFile={(f) => setPhoto.mutate({ id: m.id, file: f })}
                  />
                  {m.image_url ? (
                    <button
                      type="button"
                      className={btnDanger}
                      disabled={removePhoto.isPending}
                      onClick={() => removePhoto.mutate(m.id)}
                    >
                      Remover foto
                    </button>
                  ) : null}
                  <ConfirmDelete onConfirm={() => del.mutate(m.id)} />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- Produtos ---------- */

function ProductsTab({
  data,
  goCalc,
  go,
}: {
  data: State;
  goCalc: (id: number | null) => void;
  go: (t: Tab) => void;
}) {
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("todas");
  const del = useMutation({
    mutationFn: async (id: number) => await api.deleteProduct({ id }),
  });
  const plan = useMutation({
    mutationFn: async (args: Parameters<typeof api.createProduction>[0]) =>
      await api.createProduction(args),
  });
  const setPhoto = useMutation({
    mutationFn: async (args: { id: number; file: File }) =>
      await api.setProductImage(await imageUploadArgs(args.id, args.file)),
  });
  const removePhoto = useMutation({
    mutationFn: async (id: number) => await api.removeProductImage({ id }),
  });
  const [pdfBusy, setPdfBusy] = useState(false);

  async function downloadTechSheet(p: Product) {
    setPdfBusy(true);
    try {
      const b = breakdownForProduct(
        p,
        data.materials,
        data.settings,
        data.printers,
        data.equipment,
      );
      const img = p.image_url ? await fetchAsJpeg(p.image_url) : null;
      const logo = await brandLogo(data);
      const printer = data.printers.find((x) => x.id === p.printer_id);
      const equip = data.equipment.find((x) => x.id === p.equipment_id);
      saveDocPdf(`ficha-tecnica-${slugify(p.name)}.pdf`, {
        brand: data.settings.company_name || "Magic Grafts",
        logo,
        title: `Ficha técnica — ${p.name}`,
        subtitle: new Date().toLocaleDateString("pt-BR"),
        image: img,
        lines: [
          ["Categoria", p.category || "—"],
          ["Código interno", p.code || "—"],
          ["Tamanho", p.size || "—"],
          ["Descrição", p.description || "—"],
          ["Unidades por leva", fmtQty(p.units_per_batch)],
          [
            "Tempo de produção",
            `${fmtQty(effectiveLaborMinutes(p))} min por leva`,
          ],
          ...(printer
            ? [
                [
                  "Impressora",
                  `${printer.name} · ${fmtQty(p.pages)} páginas por leva`,
                ] as [string, string],
              ]
            : []),
          ...(equip
            ? [
                [
                  "Equipamento",
                  `${equip.name} · ${fmtQty(p.equipment_minutes)} min por leva`,
                ] as [string, string],
              ]
            : []),
        ],
        tables: [
          {
            title: "Materiais da ficha (por leva)",
            head: ["Material", "Qtd", "Custo un.", "Total"],
            weights: [3, 1, 1.2, 1.2],
            rows: p.items
              .filter((i) => i.material_id !== null)
              .map((i) => {
                const m = data.materials.find((x) => x.id === i.material_id);
                if (!m) return ["(material excluído)", fmtQty(i.qty), "—", "—"];
                return [
                  m.name,
                  `${fmtQty(i.qty)} ${useUnitOf(m)}`,
                  fmt(materialCostPerUnit(m)),
                  fmt(materialCostPerUnit(m) * i.qty),
                ];
              }),
          },
          ...(p.stages.length > 0
            ? [
                {
                  title: "Etapas de produção",
                  head: ["Etapa", "Tempo"],
                  weights: [3, 1],
                  rows: p.stages.map((s) => [
                    s.name,
                    `${fmtQty(s.minutes)} min`,
                  ]),
                },
              ]
            : []),
          {
            title: "Composição do custo (por leva)",
            head: ["Item", "Valor"],
            weights: [3, 1.2],
            rows: [
              ["Materiais (com desperdício)", fmt(b.materialsPerBatch)],
              ["Impressão", fmt(b.printCost)],
              ["Mão de obra", fmt(b.laborCost)],
              [
                "Equipamentos + energia",
                fmt(b.equipmentCost + b.energyCost),
              ],
              ["Rateio das despesas fixas", fmt(b.fixedCost)],
              ["Embalagem e outros", fmt(b.extrasPerBatch)],
              ["Custo da leva", fmt(b.batchCost)],
              ["Custo unitário", fmt(b.unitCost)],
            ],
          },
        ],
        totalLine: [
          "Preço de venda sugerido",
          b.price !== null
            ? `${fmt(b.price)} (econômico ${b.priceEco !== null ? fmt(b.priceEco) : "—"} · premium ${b.pricePremium !== null ? fmt(b.pricePremium) : "—"})`
            : "—",
        ],
        note: "Preço calculado com a margem sobre o custo (não é markup): preço = custo ÷ (1 − taxas − margem). Valores refletem os cadastros atuais de materiais, salário, equipamentos e despesas.",
      });
    } finally {
      setPdfBusy(false);
    }
  }

  const filtered = data.products.filter((p) => {
    if (catFilter !== "todas" && p.category !== catFilter) return false;
    if (search && !p.name.toLowerCase().includes(search.toLowerCase()))
      return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-44 flex-1">
          <Search
            size={16}
            className="absolute top-1/2 left-3 -translate-y-1/2 text-[var(--dim)]"
          />
          <input
            className={`${inputCls} pl-9`}
            placeholder="Buscar produto…"
            aria-label="Buscar produto"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm lg:text-lg"
          aria-label="Filtrar por categoria"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
        >
          <option value="todas">Todas as categorias</option>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button type="button" className={btnPrimary} onClick={() => goCalc(null)}>
          <Plus size={16} /> Novo produto / ficha técnica
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          text={
            data.products.length === 0
              ? "Nenhum produto ainda. Crie a ficha técnica do primeiro produto na calculadora: materiais, etapas de produção, impressão e taxas — o preço sai completo."
              : "Nenhum produto encontrado com esse filtro."
          }
          action={
            data.products.length === 0 ? (
              <button type="button" className={btnPrimary} onClick={() => goCalc(null)}>
                <Calculator size={16} /> Criar ficha técnica
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const b = breakdownForProduct(
              p,
              data.materials,
              data.settings,
              data.printers,
              data.equipment,
            );
            const displayPrice = p.sale_price > 0 ? p.sale_price : b.price;
            return (
              <Card key={p.id} className="flex flex-col">
                {p.image_url ? (
                  <img
                    src={p.image_url}
                    alt={`Foto de ${p.name}`}
                    className="-mx-4 -mt-4 mb-3 h-44 w-[calc(100%+2rem)] max-w-none rounded-t-[var(--radius)] object-cover"
                  />
                ) : null}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-display font-bold">{p.name}</h4>
                    <p className="text-xs lg:text-base text-[var(--dim)]">
                      {p.category || "Sem categoria"}
                      {p.code ? ` · cód. ${p.code}` : ""}
                      {p.size ? ` · ${p.size}` : ""}
                    </p>
                  </div>
                  <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs lg:text-base font-bold text-[var(--accent-strong)]">
                    margem {p.profit_pct}%
                  </span>
                </div>
                {p.description ? (
                  <p className="mt-1 line-clamp-2 text-sm lg:text-lg text-[var(--dim)]">
                    {p.description}
                  </p>
                ) : null}
                <dl className="mt-3 space-y-1 text-sm lg:text-lg">
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Custo unitário</dt>
                    <dd className="font-semibold">{fmt(b.unitCost)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">
                      {p.sale_price > 0 ? "Preço de venda" : "Preço sugerido"}
                    </dt>
                    <dd className="font-display text-base lg:text-lg font-bold text-[var(--accent-strong)]">
                      {displayPrice ? fmt(displayPrice) : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Lucro por unidade</dt>
                    <dd className="text-[var(--green)]">
                      {displayPrice ? fmt(displayPrice - b.unitCost - (p.sale_price > 0 ? 0 : b.feeValue + b.taxValue)) : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Tempo de produção</dt>
                    <dd>{fmtQty(effectiveLaborMinutes(p))} min</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Materiais na ficha</dt>
                    <dd>{p.items.filter((i) => i.material_id !== null).length}</dd>
                  </div>
                </dl>
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-3">
                  <button type="button" className={btnPrimary} onClick={() => goCalc(p.id)}>
                    <Calculator size={14} /> Abrir ficha / precificar
                  </button>
                  <button
                    type="button"
                    className={btnGhost}
                    disabled={plan.isPending}
                    onClick={() =>
                      plan.mutate(
                        { product_id: p.id, qty: 1, status: "planejada" },
                        { onSuccess: () => go("producao") },
                      )
                    }
                  >
                    <Factory size={14} /> Planejar produção
                  </button>
                  <PhotoButton
                    hasPhoto={!!p.image_url}
                    busy={setPhoto.isPending}
                    label={`Foto do produto ${p.name}`}
                    onFile={(f) => setPhoto.mutate({ id: p.id, file: f })}
                  />
                  {p.image_url ? (
                    <button
                      type="button"
                      className={btnDanger}
                      disabled={removePhoto.isPending}
                      onClick={() => removePhoto.mutate(p.id)}
                    >
                      Remover foto
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={btnGhost}
                    disabled={pdfBusy}
                    onClick={() => void downloadTechSheet(p)}
                  >
                    <FileText size={14} /> Ficha em PDF
                  </button>
                  <ConfirmDelete onConfirm={() => del.mutate(p.id)} />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- Calculadora / ficha técnica ---------- */

const FEE_PRESETS: { label: string; tax: number; platform: number; fee: number }[] = [
  { label: "Venda direta (Pix/dinheiro)", tax: 0, platform: 0, fee: 0 },
  { label: "Cartão / maquininha", tax: 0, platform: 3.5, fee: 0 },
  { label: "Marketplace", tax: 0, platform: 16, fee: 5 },
  { label: "Loja virtual", tax: 0, platform: 5, fee: 0 },
];

function CalculatorTab({
  data,
  productId,
  go,
}: {
  data: State;
  productId: number | null;
  go: (t: Tab) => void;
}) {
  const existing = productId
    ? data.products.find((p) => p.id === productId)
    : undefined;
  const [draft, setDraft] = useState<Draft>(() =>
    existing ? draftFromProduct(existing) : emptyDraft(data.settings),
  );
  const [nameError, setNameError] = useState("");
  const [saved, setSaved] = useState(false);
  const [discountPct, setDiscountPct] = useState("");
  const [planQty, setPlanQty] = useState("10");

  const save = useMutation({
    mutationFn: async (args: Parameters<typeof api.saveProduct>[0]) =>
      await api.saveProduct(args),
    onSuccess: () => setSaved(true),
  });
  const plan = useMutation({
    mutationFn: async (args: Parameters<typeof api.createProduction>[0]) =>
      await api.createProduction(args),
  });
  const setPhoto = useMutation({
    mutationFn: async (args: { id: number; file: File }) =>
      await api.setProductImage(await imageUploadArgs(args.id, args.file)),
  });
  const removePhoto = useMutation({
    mutationFn: async (id: number) => await api.removeProductImage({ id }),
  });

  const b = breakdownForDraft(
    draft,
    data.materials,
    data.settings,
    data.printers,
    data.equipment,
  );
  const laborMin = draftLaborMinutes(draft);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    setSaved(false);
  }

  function doSave() {
    if (!draft.name.trim()) {
      setNameError("Dê um nome ao produto para salvar a ficha técnica.");
      return;
    }
    save.mutate({
      ...(existing ? { id: existing.id } : {}),
      name: draft.name,
      category: draft.category,
      code: draft.code,
      description: draft.description,
      size: draft.size,
      labor_minutes: parseNum(draft.laborMinutes),
      units_per_batch: parseNum(draft.unitsPerBatch) || 1,
      packaging_cost: parseNum(draft.packaging),
      other_costs: parseNum(draft.other),
      profit_pct: parseNum(draft.profitPct),
      tax_pct: parseNum(draft.taxPct),
      platform_pct: parseNum(draft.platformPct),
      fixed_fee: parseNum(draft.fixedFee),
      items: draft.items.map((it) => ({
        material_id: it.materialId,
        qty: parseNum(it.qty),
      })),
      stages: draft.stages.map((st) => ({
        name: st.name,
        minutes: parseNum(st.minutes),
      })),
      printer_id: draft.printerId,
      pages: parseNum(draft.pages),
      equipment_id: draft.equipmentId,
      equipment_minutes: parseNum(draft.equipmentMinutes),
      sale_price: parseNum(draft.salePrice),
    });
  }

  const disc = parseNum(discountPct);
  const discPrice = b.price !== null ? b.price * (1 - disc / 100) : null;
  const discProfit =
    discPrice !== null
      ? discPrice -
        b.unitCost -
        discPrice * ((parseNum(draft.taxPct) + parseNum(draft.platformPct)) / 100) -
        parseNum(draft.fixedFee)
      : null;

  const qtyRows = [1, 10, 25, 50, 100].map((q) => ({
    q,
    unit: b.price,
    total: b.price !== null ? b.price * q : null,
    profit:
      b.price !== null ? (b.price - b.unitCost - b.feeValue - b.taxValue) * q : null,
  }));

  const breakdownRows: { label: string; value: number; hint?: string }[] = [
    { label: "1. Materiais (com desperdício)", value: b.materialsPerBatch },
    {
      label: "2. Impressão (tinta/consumível)",
      value: b.printCost,
      hint: draft.printerId ? undefined : "selecione a impressora",
    },
    {
      label: `3. Mão de obra (${fmtQty(laborMin)} min × ${fmt(effectiveHourlyRate(data.settings))}/h)`,
      value: b.laborCost,
      hint: effectiveHourlyRate(data.settings) <= 0 ? "valor da hora zerado — configure seu salário em Configurações" : undefined,
    },
    {
      label: "4. Equipamentos (depreciação + manutenção)",
      value: b.equipmentCost - b.energyCost,
    },
    { label: "5. Energia elétrica do equipamento", value: b.energyCost },
    { label: "6. Embalagem", value: parseNum(draft.packaging) },
    {
      label: `7. Rateio das despesas fixas (${data.settings.allocation_basis === "unidades" ? "por unidade produzida" : "por hora produtiva"})`,
      value: b.fixedCost,
      hint:
        data.settings.atelier_location === "casa"
          ? `ateliê em casa: só ${fmtQty(data.settings.home_cost_pct)}% das contas entram no custo`
          : undefined,
    },
    { label: "8. Outros custos / acabamento", value: parseNum(draft.other) },
  ];

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_380px]">
      <div className="space-y-5">
        <Card>
          <h3 className="font-display mb-3 text-base lg:text-lg font-bold">
            {existing ? `Ficha técnica: ${existing.name}` : "Novo produto — ficha técnica"}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nome do produto">
              <input
                {...FIELDS.saveProduct.name}
                className={inputCls}
                value={draft.name}
                placeholder="Ex.: Agenda personalizada A5"
                onChange={(e) => set("name", e.target.value)}
              />
              {nameError ? (
                <span className="mt-1 block text-xs lg:text-base text-[var(--red)]">{nameError}</span>
              ) : null}
            </Field>
            <Field label="Categoria">
              <select
                className={inputCls}
                value={draft.category}
                onChange={(e) => set("category", e.target.value)}
              >
                <option value="">Selecione…</option>
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Código interno">
              <input
                {...FIELDS.saveProduct.code}
                className={inputCls}
                aria-label="Código interno do produto"
                value={draft.code}
                onChange={(e) => set("code", e.target.value)}
              />
            </Field>
            <Field label="Tamanho / dimensões / peso">
              <input
                {...FIELDS.saveProduct.size}
                className={inputCls}
                value={draft.size}
                placeholder="Ex.: A5, 15×21 cm, 400 g"
                onChange={(e) => set("size", e.target.value)}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Descrição">
                <input
                  {...FIELDS.saveProduct.description}
                  className={inputCls}
                  aria-label="Descrição do produto"
                  value={draft.description}
                  onChange={(e) => set("description", e.target.value)}
                />
              </Field>
            </div>
            <Field label="Unidades por leva" hint="Quantas peças saem de uma produção com esta ficha">
              <NumInput
                fieldProps={FIELDS.saveProduct.units_per_batch}
                value={draft.unitsPerBatch}
                onChange={(v) => set("unitsPerBatch", v)}
              />
            </Field>
            <Field label="Preço de venda praticado (R$)" hint="Opcional: se você já vende por um valor, informe para comparar com o sugerido">
              <NumInput
                fieldProps={FIELDS.saveProduct.sale_price}
                value={draft.salePrice}
                onChange={(v) => set("salePrice", v)}
              />
            </Field>
          </div>
          <div className="mt-4 border-t border-[var(--border)] pt-4">
            {existing ? (
              <PhotoField
                imageUrl={
                  data.products.find((p) => p.id === existing.id)?.image_url ??
                  ""
                }
                busy={setPhoto.isPending || removePhoto.isPending}
                label="Foto do produto"
                onFile={(f) => setPhoto.mutate({ id: existing.id, file: f })}
                onRemove={() => removePhoto.mutate(existing.id)}
              />
            ) : (
              <p className="text-xs lg:text-base text-[var(--dim)]">
                Salve a ficha técnica para enviar a foto do produto — ela
                aparece no cartão do produto e no catálogo em PDF.
              </p>
            )}
          </div>
        </Card>

        <Card>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base lg:text-lg font-bold">Materiais da ficha</h3>
            <button
              type="button"
              className={btnGhost}
              disabled={data.materials.length === 0}
              onClick={() =>
                set("items", [
                  ...draft.items,
                  { materialId: data.materials[0]?.id ?? 0, qty: "" },
                ])
              }
            >
              <Plus size={15} /> Adicionar material
            </button>
          </div>
          {data.materials.length === 0 ? (
            <p className="text-sm lg:text-lg text-[var(--dim)]">
              Cadastre materiais primeiro para montar a ficha.{" "}
              <button
                type="button"
                className="font-semibold text-[var(--accent-strong)] underline"
                onClick={() => go("materiais")}
              >
                Ir para Materiais
              </button>
            </p>
          ) : draft.items.length === 0 ? (
            <p className="text-sm lg:text-lg text-[var(--dim)]">
              Nenhum material na ficha. Adicione tudo que a peça consome: papéis,
              capa, wire-o, elástico, cola (em ml ou g), embalagem, etiqueta…
            </p>
          ) : (
            <ul className="space-y-2">
              {draft.items.map((it, i) => {
                const m = data.materials.find((x) => x.id === it.materialId);
                return (
                  <li key={i} className="flex flex-wrap items-end gap-2">
                    <div className="min-w-44 flex-1">
                      <Field label={i === 0 ? "Material" : ""}>
                        <select
                          className={inputCls}
                          aria-label={`Material ${i + 1}`}
                          value={it.materialId}
                          onChange={(e) => {
                            const items = [...draft.items];
                            items[i] = { ...it, materialId: Number(e.target.value) };
                            set("items", items);
                          }}
                        >
                          {data.materials.map((mm) => (
                            <option key={mm.id} value={mm.id}>
                              {mm.name} ({fmt(materialCostPerUnit(mm))}/{useUnitOf(mm)})
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>
                    <div className="w-28">
                      <Field label={i === 0 ? `Qtd (${m ? useUnitOf(m) : "un"})` : ""}>
                        <NumInput
                          value={it.qty}
                          ariaLabel={`Quantidade do material ${i + 1}`}
                          onChange={(v) => {
                            const items = [...draft.items];
                            items[i] = { ...it, qty: v };
                            set("items", items);
                          }}
                        />
                      </Field>
                    </div>
                    <span className="pb-2 text-sm lg:text-lg font-semibold">
                      {m ? fmt(materialCostPerUnit(m) * parseNum(it.qty)) : "—"}
                    </span>
                    <button
                      type="button"
                      className={btnDanger}
                      aria-label={`Remover material ${i + 1}`}
                      onClick={() =>
                        set("items", draft.items.filter((_, j) => j !== i))
                      }
                    >
                      <X size={13} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {b.missingMaterial ? (
            <p className="mt-2 flex items-center gap-1.5 text-sm lg:text-lg text-[var(--amber)]">
              <AlertTriangle size={15} /> Um material da ficha foi excluído do
              cadastro — o custo dele não está na conta.
            </p>
          ) : null}
        </Card>

        <Card>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base lg:text-lg font-bold">
              Etapas de produção (mão de obra)
            </h3>
            <span className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className={btnGhost}
                onClick={() =>
                  set(
                    "stages",
                    DEFAULT_STAGES.map((name) => ({ name, minutes: "" })),
                  )
                }
              >
                Usar etapas padrão
              </button>
              <button
                type="button"
                className={btnGhost}
                onClick={() =>
                  set("stages", [...draft.stages, { name: "", minutes: "" }])
                }
              >
                <Plus size={15} /> Etapa
              </button>
            </span>
          </div>
          {draft.stages.length === 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Tempo total de produção (min)"
                hint="Sem etapas, informe o tempo total: arte + impressão + corte + montagem + acabamento"
              >
                <NumInput
                  fieldProps={FIELDS.saveProduct.labor_minutes}
                  value={draft.laborMinutes}
                  onChange={(v) => set("laborMinutes", v)}
                />
              </Field>
            </div>
          ) : (
            <>
              <ul className="space-y-2">
                {draft.stages.map((st, i) => (
                  <li key={i} className="flex flex-wrap items-end gap-2">
                    <div className="min-w-44 flex-1">
                      <Field label={i === 0 ? "Etapa" : ""}>
                        <input
                          {...FIELDS.saveProduct.stages.name}
                          className={inputCls}
                          value={st.name}
                          list="stage-names"
                          aria-label={`Nome da etapa ${i + 1}`}
                          onChange={(e) => {
                            const stages = [...draft.stages];
                            stages[i] = { ...st, name: e.target.value };
                            set("stages", stages);
                          }}
                        />
                      </Field>
                    </div>
                    <div className="w-28">
                      <Field label={i === 0 ? "Minutos" : ""}>
                        <NumInput
                          value={st.minutes}
                          ariaLabel={`Minutos da etapa ${i + 1}`}
                          onChange={(v) => {
                            const stages = [...draft.stages];
                            stages[i] = { ...st, minutes: v };
                            set("stages", stages);
                          }}
                        />
                      </Field>
                    </div>
                    <span className="pb-2 text-sm lg:text-lg font-semibold">
                      {fmt((parseNum(st.minutes) / 60) * effectiveHourlyRate(data.settings))}
                    </span>
                    <button
                      type="button"
                      className={btnDanger}
                      aria-label={`Remover etapa ${i + 1}`}
                      onClick={() =>
                        set("stages", draft.stages.filter((_, j) => j !== i))
                      }
                    >
                      <X size={13} />
                    </button>
                  </li>
                ))}
              </ul>
              <datalist id="stage-names">
                {DEFAULT_STAGES.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <p className="mt-2 text-sm lg:text-lg text-[var(--dim)]">
                Tempo total: <strong>{fmtQty(laborMin)} min</strong> · Custo de
                mão de obra: <strong>{fmt(b.laborCost)}</strong> (seu salário
                entra aqui — nada de trabalhar de graça)
              </p>
            </>
          )}
        </Card>

        <Card>
          <h3 className="font-display mb-3 text-base lg:text-lg font-bold">
            Impressão e equipamentos
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Impressora">
              <select
                className={inputCls}
                value={draft.printerId ?? ""}
                onChange={(e) =>
                  set("printerId", e.target.value ? Number(e.target.value) : null)
                }
              >
                <option value="">Nenhuma / impressão já nos materiais</option>
                {data.printers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {fmt(printerCostPerPage(p))}/página
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Páginas impressas por leva">
              <NumInput
                fieldProps={FIELDS.saveProduct.pages}
                value={draft.pages}
                onChange={(v) => set("pages", v)}
              />
            </Field>
            <Field label="Equipamento principal">
              <select
                className={inputCls}
                value={draft.equipmentId ?? ""}
                onChange={(e) =>
                  set("equipmentId", e.target.value ? Number(e.target.value) : null)
                }
              >
                <option value="">Nenhum</option>
                {data.equipment.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} — {fmt(equipmentHourlyCost(e, data.settings))}/hora
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Minutos de uso do equipamento por leva">
              <NumInput
                fieldProps={FIELDS.saveProduct.equipment_minutes}
                value={draft.equipmentMinutes}
                onChange={(v) => set("equipmentMinutes", v)}
              />
            </Field>
            <Field label="Embalagem por leva (R$)">
              <NumInput
                fieldProps={FIELDS.saveProduct.packaging_cost}
                value={draft.packaging}
                onChange={(v) => set("packaging", v)}
              />
            </Field>
            <Field label="Outros custos por leva (R$)" hint="Acabamentos e serviços não listados como material">
              <NumInput
                fieldProps={FIELDS.saveProduct.other_costs}
                value={draft.other}
                onChange={(v) => set("other", v)}
              />
            </Field>
          </div>
          {(data.printers.length === 0 || data.equipment.length === 0) && (
            <p className="mt-2 text-sm lg:text-lg text-[var(--dim)]">
              Cadastre impressoras e equipamentos na aba Equipamentos para o
              custo de tinta, depreciação e energia entrarem sozinhos.
            </p>
          )}
        </Card>

        <Card>
          <h3 className="font-display mb-3 text-base lg:text-lg font-bold">
            Taxas e margem de lucro
          </h3>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {FEE_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className={btnGhost}
                onClick={() => {
                  setDraft((d) => ({
                    ...d,
                    taxPct: numStr(p.tax),
                    platformPct: numStr(p.platform),
                    fixedFee: numStr(p.fee),
                  }));
                  setSaved(false);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Margem de lucro (%)">
              <NumInput
                fieldProps={FIELDS.saveProduct.profit_pct}
                value={draft.profitPct}
                onChange={(v) => set("profitPct", v)}
              />
            </Field>
            <Field label="Impostos (%)">
              <NumInput
                fieldProps={FIELDS.saveProduct.tax_pct}
                value={draft.taxPct}
                onChange={(v) => set("taxPct", v)}
              />
            </Field>
            <Field label="Taxa plataforma/cartão (%)">
              <NumInput
                fieldProps={FIELDS.saveProduct.platform_pct}
                value={draft.platformPct}
                onChange={(v) => set("platformPct", v)}
              />
            </Field>
            <Field label="Taxa fixa por venda (R$)">
              <NumInput
                fieldProps={FIELDS.saveProduct.fixed_fee}
                value={draft.fixedFee}
                onChange={(v) => set("fixedFee", v)}
              />
            </Field>
          </div>
          <p className="mt-2 text-xs lg:text-base text-[var(--dim)]">
            Margem não é markup: o preço é custo ÷ (1 − taxas − margem), então a
            margem escolhida é o que sobra de verdade sobre o preço de venda.
          </p>
        </Card>
      </div>

      {/* Resultado */}
      <div className="space-y-5 lg:sticky lg:top-4">
        <div className="hero-grad rounded-[var(--radius)] p-5 text-white shadow-md">
          <p className="text-xs lg:text-base font-semibold tracking-wide uppercase opacity-85">
            Preço recomendado
          </p>
          {b.price !== null ? (
            <>
              <p className="font-display mt-1 text-4xl lg:text-5xl font-bold">
                {fmt(roundTo90(b.price))}
              </p>
              <p className="text-sm lg:text-lg opacity-85">
                cálculo exato {fmt(b.price)} · arredondado para ,90
              </p>
            </>
          ) : (
            <p className="mt-1 text-lg lg:text-xl font-bold">
              Não dá para calcular com essas taxas
            </p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2 text-sm lg:text-lg">
            <div className="rounded-xl bg-white/15 p-2.5">
              <p className="text-xs lg:text-base uppercase opacity-80">
                Econômico ({data.settings.eco_margin_pct}%)
              </p>
              <p className="font-display text-lg lg:text-xl font-bold">
                {b.priceEco !== null ? fmt(roundTo90(b.priceEco)) : "—"}
              </p>
            </div>
            <div className="rounded-xl bg-white/15 p-2.5">
              <p className="text-xs lg:text-base uppercase opacity-80">
                Premium ({data.settings.premium_margin_pct}%)
              </p>
              <p className="font-display text-lg lg:text-xl font-bold">
                {b.pricePremium !== null ? fmt(roundTo90(b.pricePremium)) : "—"}
              </p>
            </div>
          </div>
          <p className="mt-2 text-xs lg:text-base opacity-75">
            Margens econômica e premium são configuráveis em Configurações —
            são escolhas suas, não regras de mercado.
          </p>
          {parseNum(draft.salePrice) > 0 && b.price !== null ? (
            <p className="mt-3 rounded-xl bg-white/15 p-2.5 text-sm lg:text-lg">
              Você pratica {fmt(parseNum(draft.salePrice))}:{" "}
              {parseNum(draft.salePrice) >= b.price
                ? "acima do recomendado — margem saudável."
                : "abaixo do recomendado — confira se não está pagando para trabalhar."}
            </p>
          ) : null}
        </div>

        {b.invalidReason ? (
          <div className="flex gap-2 rounded-[var(--radius)] border border-[var(--amber)] bg-[var(--amber-soft)] p-3 text-sm lg:text-lg text-[var(--amber)]">
            <AlertTriangle size={18} className="shrink-0" />
            <span>{b.invalidReason}</span>
          </div>
        ) : null}

        <Card>
          <h3 className="font-display mb-2 text-base lg:text-lg font-bold">
            De onde sai o preço (por leva)
          </h3>
          <ul className="space-y-1.5 text-sm lg:text-lg">
            {breakdownRows.map((r) => (
              <li key={r.label} className="flex items-baseline justify-between gap-2">
                <span className="text-[var(--dim)]">
                  {r.label}
                  {r.hint ? (
                    <span className="block text-xs lg:text-base text-[var(--amber)]">{r.hint}</span>
                  ) : null}
                </span>
                <span className="font-semibold whitespace-nowrap">{fmt(r.value)}</span>
              </li>
            ))}
            <li className="flex justify-between border-t border-[var(--border)] pt-2 font-semibold">
              <span>9. Custo total da leva</span>
              <span>{fmt(b.batchCost)}</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[var(--dim)]">10. Custo unitário</span>
              <span className="font-semibold">{fmt(b.unitCost)}</span>
            </li>
            {b.price !== null ? (
              <>
                <li className="flex justify-between">
                  <span className="text-[var(--dim)]">11. Impostos no preço</span>
                  <span>{fmt(b.taxValue)}</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[var(--dim)]">12. Taxas no preço</span>
                  <span>{fmt(b.feeValue + parseNum(draft.fixedFee))}</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[var(--dim)]">13. Lucro por unidade</span>
                  <span className="font-semibold text-[var(--green)]">
                    {fmt(b.profitValue)}
                  </span>
                </li>
              </>
            ) : null}
          </ul>

          <div className="mt-4 border-t border-[var(--border)] pt-3">
            <Field label="Simular desconto (%)" hint="Veja se ainda sobra lucro antes de aceitar">
              <NumInput value={discountPct} onChange={setDiscountPct} />
            </Field>
            {disc > 0 && discPrice !== null ? (
              <p className="mt-2 text-sm lg:text-lg">
                Com {fmtQty(disc)}% off: <strong>{fmt(discPrice)}</strong> · lucro{" "}
                <strong className={discProfit !== null && discProfit < 0 ? "text-[var(--red)]" : "text-[var(--green)]"}>
                  {discProfit !== null ? fmt(discProfit) : "—"}
                </strong>
                {discProfit !== null && discProfit < 0
                  ? " — prejuízo! Não aceite esse desconto."
                  : " por unidade."}
              </p>
            ) : null}
          </div>

          {b.price !== null ? (
            <div className="mt-4 border-t border-[var(--border)] pt-3">
              <h4 className="mb-2 text-sm lg:text-lg font-bold">Preço por quantidade</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm lg:text-lg">
                  <thead>
                    <tr className="text-left text-[var(--dim)]">
                      <th className="pb-1 font-medium">Qtd</th>
                      <th className="pb-1 font-medium">Unit.</th>
                      <th className="pb-1 font-medium">Total</th>
                      <th className="pb-1 font-medium">Lucro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {qtyRows.map((r) => (
                      <tr key={r.q} className="border-t border-[var(--border)]">
                        <td className="py-1">{r.q}</td>
                        <td className="py-1">{r.unit ? fmt(r.unit) : "—"}</td>
                        <td className="py-1">{r.total ? fmt(r.total) : "—"}</td>
                        <td className="py-1 text-[var(--green)]">
                          {r.profit !== null && r.profit !== undefined ? fmt(r.profit) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          <div className="mt-4 flex flex-col gap-2 border-t border-[var(--border)] pt-4">
            <button
              type="button"
              className={btnPrimary}
              disabled={save.isPending}
              onClick={doSave}
            >
              {existing ? "Salvar ficha técnica" : "Salvar produto e ficha técnica"}
            </button>
            {saved ? (
              <p className="flex items-center gap-1.5 text-sm lg:text-lg text-[var(--green)]">
                <CheckCircle2 size={16} /> Ficha salva! O preço recalcula sozinho
                quando um material muda de preço.
              </p>
            ) : null}
            {existing ? (
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Field label="Planejar produção (unidades)">
                    <NumInput value={planQty} onChange={setPlanQty} />
                  </Field>
                </div>
                <button
                  type="button"
                  className={btnGhost}
                  disabled={plan.isPending}
                  onClick={() =>
                    plan.mutate(
                      {
                        product_id: existing.id,
                        qty: parseNum(planQty) || 1,
                        status: "planejada",
                      },
                      { onSuccess: () => go("producao") },
                    )
                  }
                >
                  <Factory size={15} /> Planejar
                </button>
              </div>
            ) : (
              <p className="text-xs lg:text-base text-[var(--dim)]">
                Salve a ficha para poder planejar a produção e baixar o estoque
                automaticamente.
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ---------- Estoque ---------- */

const REASON_LABELS: Record<string, string> = {
  compra: "Compra / entrada",
  producao: "Produção",
  estorno: "Estorno",
  ajuste: "Ajuste",
};

function StockTab({ data }: { data: State }) {
  const consumedBy = useMemo(() => {
    const map = new Map<number, number>();
    for (const mv of data.movements)
      if (mv.reason === "producao")
        map.set(mv.material_id, (map.get(mv.material_id) ?? 0) + Math.abs(mv.delta));
    return map;
  }, [data.movements]);

  const reservedBy = useMemo(() => {
    const map = new Map<number, number>();
    for (const prod of data.productions) {
      if (prod.status !== "planejada" && prod.status !== "em_andamento")
        continue;
      const p = data.products.find((x) => x.id === prod.product_id);
      if (!p) continue;
      for (const n of productionNeeds(p, prod.qty, data.materials))
        map.set(n.material.id, (map.get(n.material.id) ?? 0) + n.needed);
    }
    return map;
  }, [data.productions, data.products, data.materials]);

  function exportCsv() {
    downloadCsv("estoque-magic-grafts.csv", [
      ["Material", "Categoria", "Estoque atual", "Unidade", "Estoque mínimo", "Reservado", "Disponível", "Consumido", "Custo por unidade", "Valor em estoque"],
      ...data.materials.map((m) => [
        m.name,
        m.category,
        String(m.stock_qty),
        useUnitOf(m),
        String(m.min_stock),
        String(Math.round((reservedBy.get(m.id) ?? 0) * 100) / 100),
        String(Math.round((m.stock_qty - (reservedBy.get(m.id) ?? 0)) * 100) / 100),
        String(Math.round((consumedBy.get(m.id) ?? 0) * 100) / 100),
        fmt(materialBaseCostPerUnit(m)),
        fmt(m.stock_qty * materialBaseCostPerUnit(m)),
      ]),
    ]);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm lg:text-lg text-[var(--dim)]">
          O estoque só baixa quando uma produção é <strong>concluída</strong> —
          simulações e planejamentos não mexem nele.
        </p>
        <button type="button" className={btnGhost} onClick={exportCsv}>
          <Download size={15} /> Exportar CSV
        </button>
      </div>

      {data.materials.length === 0 ? (
        <EmptyState text="Nenhum material cadastrado ainda." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-sm lg:text-lg">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-[var(--dim)]">
                <th className="p-3 font-semibold">Material</th>
                <th className="p-3 font-semibold">Estoque atual</th>
                <th className="p-3 font-semibold">Mínimo</th>
                <th className="p-3 font-semibold">Reservado</th>
                <th className="p-3 font-semibold">Disponível</th>
                <th className="p-3 font-semibold">Consumido</th>
                <th className="p-3 font-semibold">Situação</th>
              </tr>
            </thead>
            <tbody>
              {data.materials.map((m) => {
                const reserved = reservedBy.get(m.id) ?? 0;
                const st = stockStatus(m);
                return (
                  <tr key={m.id} className="border-b border-[var(--border)] last:border-0">
                    <td className="p-3 font-medium">{m.name}</td>
                    <td className="p-3">
                      {fmtQty(m.stock_qty)} {useUnitOf(m)}
                    </td>
                    <td className="p-3">{m.min_stock > 0 ? fmtQty(m.min_stock) : "—"}</td>
                    <td className="p-3">{reserved > 0 ? fmtQty(reserved) : "—"}</td>
                    <td className="p-3 font-semibold">
                      {fmtQty(m.stock_qty - reserved)} {useUnitOf(m)}
                    </td>
                    <td className="p-3">{fmtQty(consumedBy.get(m.id) ?? 0)}</td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs lg:text-base font-bold ${
                          st === "ok"
                            ? "bg-[var(--green-soft)] text-[var(--green)]"
                            : st === "baixo"
                              ? "bg-[var(--amber-soft)] text-[var(--amber)]"
                              : "bg-[var(--red-soft)] text-[var(--red)]"
                        }`}
                      >
                        {st === "ok" ? "OK" : st === "baixo" ? "Baixo" : "Em falta"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      <Card>
        <h3 className="font-display mb-3 text-base lg:text-lg font-bold">
          Histórico de movimentações
        </h3>
        {data.movements.length === 0 ? (
          <p className="text-sm lg:text-lg text-[var(--dim)]">
            Nenhuma movimentação ainda. Compras, produções, estornos e ajustes
            aparecem aqui para auditoria.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)] text-sm lg:text-lg">
            {data.movements.slice(0, 40).map((mv) => {
              const m = data.materials.find((x) => x.id === mv.material_id);
              return (
                <li key={mv.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                  <span>
                    <strong>{m?.name ?? "Material excluído"}</strong>{" "}
                    <span className={mv.delta >= 0 ? "text-[var(--green)]" : "text-[var(--red)]"}>
                      {mv.delta >= 0 ? "+" : "−"}
                      {fmtQty(Math.abs(mv.delta))} {m ? useUnitOf(m) : ""}
                    </span>{" "}
                    <span className="text-[var(--dim)]">
                      · {REASON_LABELS[mv.reason] ?? mv.reason}
                      {mv.note ? ` · ${mv.note}` : ""}
                    </span>
                  </span>
                  <span className="text-xs lg:text-base text-[var(--dim)]">
                    {new Date(mv.created_at).toLocaleString("pt-BR")}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

/* ---------- Produção ---------- */

function ProductionTab({ data }: { data: State }) {
  const [productId, setProductId] = useState<number | "">("");
  const [qty, setQty] = useState("10");
  const [formError, setFormError] = useState("");

  const create = useMutation({
    mutationFn: async (args: Parameters<typeof api.createProduction>[0]) =>
      await api.createProduction(args),
  });
  const setStatus = useMutation({
    mutationFn: async (args: Parameters<typeof api.setProductionStatus>[0]) =>
      await api.setProductionStatus(args),
  });
  const complete = useMutation({
    mutationFn: async (args: Parameters<typeof api.completeProduction>[0]) =>
      await api.completeProduction(args),
  });
  const cancel = useMutation({
    mutationFn: async (id: number) => await api.cancelProduction({ id }),
  });

  function productOf(prod: (typeof data.productions)[number]) {
    return data.products.find((p) => p.id === prod.product_id);
  }

  return (
    <div className="space-y-5">
      <Card>
        <h3 className="font-display mb-3 text-base lg:text-lg font-bold">
          Planejar nova produção
        </h3>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-52 flex-1">
            <Field label="Produto">
              <select
                className={inputCls}
                value={productId}
                onChange={(e) =>
                  setProductId(e.target.value ? Number(e.target.value) : "")
                }
              >
                <option value="">Selecione o produto…</option>
                {data.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="w-32">
            <Field label="Quantidade">
              <NumInput value={qty} onChange={setQty} />
            </Field>
          </div>
          <button
            type="button"
            className={btnPrimary}
            disabled={create.isPending}
            onClick={() => {
              if (productId === "") {
                setFormError("Escolha um produto para planejar.");
                return;
              }
              setFormError("");
              create.mutate({
                product_id: productId,
                qty: parseNum(qty) || 1,
                status: "planejada",
              });
            }}
          >
            <Plus size={16} /> Planejar produção
          </button>
        </div>
        {formError ? (
          <p className="mt-2 text-sm lg:text-lg text-[var(--red)]">{formError}</p>
        ) : null}
        {data.products.length === 0 ? (
          <p className="mt-2 text-sm lg:text-lg text-[var(--dim)]">
            Cadastre um produto com ficha técnica para planejar produções.
          </p>
        ) : null}
      </Card>

      {data.productions.length === 0 ? (
        <EmptyState text="Nenhuma produção planejada. Planeje acima: o app calcula materiais, tempo e custo — e só baixa o estoque quando você concluir." />
      ) : (
        <div className="space-y-3">
          {data.productions.map((prod) => {
            const p = productOf(prod);
            const needs = p ? productionNeeds(p, prod.qty, data.materials) : [];
            const missing = needs.filter((n) => n.missing > 0);
            const b = p
              ? breakdownForProduct(p, data.materials, data.settings, data.printers, data.equipment)
              : null;
            const totalMinutes = p ? effectiveLaborMinutes(p) * (prod.qty / (p.units_per_batch || 1)) : 0;
            const statusInfo = {
              planejada: { label: "Planejada", cls: "bg-[var(--accent-soft)] text-[var(--accent-strong)]" },
              em_andamento: { label: "Em andamento", cls: "bg-[var(--amber-soft)] text-[var(--amber)]" },
              concluida: { label: "Concluída", cls: "bg-[var(--green-soft)] text-[var(--green)]" },
              cancelada: { label: "Cancelada", cls: "bg-[var(--red-soft)] text-[var(--red)]" },
            }[prod.status] ?? { label: prod.status, cls: "" };
            return (
              <Card key={prod.id}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="font-display font-bold">
                      {prod.product_name} × {fmtQty(prod.qty)}
                    </h4>
                    <p className="text-xs lg:text-base text-[var(--dim)]">
                      Criada em {new Date(prod.created_at).toLocaleString("pt-BR")}
                      {prod.completed_at
                        ? ` · concluída em ${new Date(prod.completed_at).toLocaleString("pt-BR")}`
                        : ""}
                      {b
                        ? ` · custo estimado ${fmt(b.unitCost)}/un · total ${fmt(b.unitCost * prod.qty)} · tempo ~${fmtQty(totalMinutes)} min`
                        : ""}
                      {prod.status === "concluida"
                        ? ` · custo registrado ${fmt(prod.unit_cost)}/un`
                        : ""}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs lg:text-base font-bold ${statusInfo.cls}`}>
                    {statusInfo.label}
                  </span>
                </div>

                {p ? (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[480px] text-sm lg:text-lg">
                      <thead>
                        <tr className="text-left text-[var(--dim)]">
                          <th className="pb-1 font-medium">Material</th>
                          <th className="pb-1 font-medium">Necessário</th>
                          <th className="pb-1 font-medium">Disponível</th>
                          <th className="pb-1 font-medium">Falta</th>
                        </tr>
                      </thead>
                      <tbody>
                        {needs.map((n) => (
                          <tr key={n.material.id} className="border-t border-[var(--border)]">
                            <td className="py-1.5">{n.material.name}</td>
                            <td className="py-1.5">
                              {fmtQty(n.needed)} {useUnitOf(n.material)}
                            </td>
                            <td className="py-1.5">
                              {fmtQty(n.available)} {useUnitOf(n.material)}
                            </td>
                            <td className={`py-1.5 font-semibold ${n.missing > 0 ? "text-[var(--red)]" : "text-[var(--green)]"}`}>
                              {n.missing > 0 ? `${fmtQty(n.missing)} ${useUnitOf(n.material)}` : "OK"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="mt-2 text-sm lg:text-lg text-[var(--amber)]">
                    O produto desta produção foi excluído.
                  </p>
                )}

                {(prod.status === "planejada" || prod.status === "em_andamento") && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                    {prod.status === "planejada" ? (
                      <button
                        type="button"
                        className={btnGhost}
                        disabled={setStatus.isPending}
                        onClick={() =>
                          setStatus.mutate({ id: prod.id, status: "em_andamento" })
                        }
                      >
                        Iniciar produção
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className={btnPrimary}
                      disabled={complete.isPending || !p}
                      onClick={() => {
                        if (!p || !b) return;
                        complete.mutate({
                          id: prod.id,
                          unit_cost: b.unitCost,
                          consumption: needs.map((n) => ({
                            material_id: n.material.id,
                            qty: n.needed,
                          })),
                        });
                      }}
                    >
                      <CheckCircle2 size={15} /> Concluir e baixar estoque
                    </button>
                    {missing.length > 0 ? (
                      <span className="flex items-center gap-1 text-xs lg:text-base text-[var(--amber)]">
                        <AlertTriangle size={13} /> Faltam {missing.length}{" "}
                        material(is) — concluir mesmo assim deixa o estoque
                        negativo para você ver a falta.
                      </span>
                    ) : null}
                    <ConfirmDelete
                      label="Cancelar"
                      onConfirm={() => cancel.mutate(prod.id)}
                    />
                  </div>
                )}
                {prod.status === "concluida" && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
                    <ConfirmDelete
                      label="Cancelar e estornar estoque"
                      onConfirm={() => cancel.mutate(prod.id)}
                    />
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- Preciso comprar ---------- */

function ShoppingTab({ data }: { data: State }) {
  const [buyQty, setBuyQty] = useState<Record<number, string>>({});
  const adjust = useMutation({
    mutationFn: async (args: Parameters<typeof api.adjustStock>[0]) =>
      await api.adjustStock(args),
  });

  interface Row {
    material: Material;
    needed: number;
    available: number;
    missing: number;
    origin: string;
  }
  const rows: Row[] = [];
  const byId = new Map<number, Row>();

  for (const m of data.materials) {
    if (m.min_stock > 0 && m.stock_qty < m.min_stock) {
      byId.set(m.id, {
        material: m,
        needed: m.min_stock,
        available: m.stock_qty,
        missing: m.min_stock - m.stock_qty,
        origin: "Abaixo do estoque mínimo",
      });
    }
  }
  for (const prod of data.productions) {
    if (prod.status !== "planejada" && prod.status !== "em_andamento")
      continue;
    const p = data.products.find((x) => x.id === prod.product_id);
    if (!p) continue;
    for (const n of productionNeeds(p, prod.qty, data.materials)) {
      if (n.missing <= 0) continue;
      const existingRow = byId.get(n.material.id);
      if (existingRow) {
        existingRow.needed += n.needed;
        existingRow.missing = Math.max(
          existingRow.missing,
          existingRow.needed - existingRow.available,
        );
        if (!existingRow.origin.includes(prod.product_name))
          existingRow.origin += ` · ${prod.product_name} × ${fmtQty(prod.qty)}`;
      } else {
        byId.set(n.material.id, {
          material: n.material,
          needed: n.needed,
          available: n.available,
          missing: n.missing,
          origin: `Produção: ${prod.product_name} × ${fmtQty(prod.qty)}`,
        });
      }
    }
  }
  rows.push(...byId.values());

  const totalEstimated = rows.reduce((a, r) => {
    const packs = Math.ceil(r.missing / ((r.material.conv_factor || 1) * (r.material.pack_qty || 1)));
    return a + packs * (r.material.pack_price + r.material.freight + r.material.purchase_taxes);
  }, 0);

  function exportCsv() {
    downloadCsv("preciso-comprar-magic-grafts.csv", [
      ["Material", "Necessário", "Disponível", "Faltante", "Unidade", "Fornecedor", "Custo estimado"],
      ...rows.map((r) => {
        const packs = Math.ceil(r.missing / ((r.material.conv_factor || 1) * (r.material.pack_qty || 1)));
        return [
          r.material.name,
          String(Math.round(r.needed * 100) / 100),
          String(Math.round(r.available * 100) / 100),
          String(Math.round(r.missing * 100) / 100),
          useUnitOf(r.material),
          r.material.supplier,
          fmt(packs * (r.material.pack_price + r.material.freight + r.material.purchase_taxes)),
        ];
      }),
    ]);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-xl text-sm lg:text-lg text-[var(--dim)]">
          Lista automática: materiais abaixo do estoque mínimo e materiais que
          faltam para as produções planejadas.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={btnPrimary}
            disabled={rows.length === 0}
            onClick={async () => {
              const logo = await brandLogo(data);
              saveDocPdf("preciso-comprar-magic-grafts.pdf", {
                brand: data.settings.company_name || "Magic Grafts",
                logo,
                title: "Preciso comprar — lista de compras",
                subtitle: new Date().toLocaleDateString("pt-BR"),
                tables: [
                  {
                    head: [
                      "Material",
                      "Necessário",
                      "Disponível",
                      "Faltante",
                      "Fornecedor",
                      "Custo est.",
                    ],
                    weights: [2.4, 1, 1, 1, 1.4, 1],
                    rows: rows.map((r) => {
                      const packs = Math.ceil(
                        r.missing /
                          ((r.material.conv_factor || 1) *
                            (r.material.pack_qty || 1)),
                      );
                      return [
                        r.material.name,
                        `${fmtQty(r.needed)} ${useUnitOf(r.material)}`,
                        `${fmtQty(r.available)} ${useUnitOf(r.material)}`,
                        `${fmtQty(r.missing)} ${useUnitOf(r.material)}`,
                        r.material.supplier || "—",
                        fmt(
                          packs *
                            (r.material.pack_price +
                              r.material.freight +
                              r.material.purchase_taxes),
                        ),
                      ];
                    }),
                  },
                ],
                totalLine: ["Custo estimado total", fmt(totalEstimated)],
                note: "Custo estimado pelos preços da última compra cadastrada de cada material.",
              });
            }}
          >
            <FileText size={15} /> Lista em PDF
          </button>
          <button type="button" className={btnGhost} onClick={exportCsv} disabled={rows.length === 0}>
            <Download size={15} /> Exportar lista (CSV)
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState text="Nada para comprar agora: o estoque cobre o mínimo e as produções planejadas." />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((r) => {
              const m = r.material;
              const packs = Math.ceil(
                r.missing / ((m.conv_factor || 1) * (m.pack_qty || 1)),
              );
              const estCost =
                packs * (m.pack_price + m.freight + m.purchase_taxes);
              return (
                <Card key={m.id} className="flex flex-col">
                  <h4 className="font-display font-bold">{m.name}</h4>
                  <p className="text-xs lg:text-base text-[var(--dim)]">{r.origin}</p>
                  <dl className="mt-3 space-y-1 text-sm lg:text-lg">
                    <div className="flex justify-between">
                      <dt className="text-[var(--dim)]">Necessário</dt>
                      <dd>
                        {fmtQty(r.needed)} {useUnitOf(m)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[var(--dim)]">Disponível</dt>
                      <dd>
                        {fmtQty(r.available)} {useUnitOf(m)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[var(--dim)]">Faltante</dt>
                      <dd className="font-bold text-[var(--red)]">
                        {fmtQty(r.missing)} {useUnitOf(m)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[var(--dim)]">Comprar</dt>
                      <dd>
                        {packs} × {m.unit} de {fmtQty(m.pack_qty)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[var(--dim)]">Custo estimado</dt>
                      <dd className="font-semibold">{fmt(estCost)}</dd>
                    </div>
                    {m.supplier ? (
                      <div className="flex justify-between">
                        <dt className="text-[var(--dim)]">Fornecedor</dt>
                        <dd>{m.supplier}</dd>
                      </div>
                    ) : null}
                  </dl>
                  <div className="mt-3 flex items-end gap-2 border-t border-[var(--border)] pt-3">
                    <div className="flex-1">
                      <Field label={`Recebi (${useUnitOf(m)})`}>
                        <NumInput
                          value={buyQty[m.id] ?? numStr(r.missing)}
                          ariaLabel={`Quantidade recebida de ${m.name}`}
                          onChange={(v) =>
                            setBuyQty((s) => ({ ...s, [m.id]: v }))
                          }
                        />
                      </Field>
                    </div>
                    <button
                      type="button"
                      className={btnPrimary}
                      disabled={adjust.isPending}
                      onClick={() =>
                        adjust.mutate({
                          id: m.id,
                          new_qty:
                            m.stock_qty + parseNum(buyQty[m.id] ?? numStr(r.missing)),
                          note: "Compra registrada pela lista Preciso Comprar",
                        })
                      }
                    >
                      Registrar compra
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
          <p className="text-sm lg:text-lg text-[var(--dim)]">
            Custo estimado total da lista:{" "}
            <strong className="text-[var(--text)]">{fmt(totalEstimated)}</strong>{" "}
            (pelos preços da última compra cadastrada).
          </p>
        </>
      )}
    </div>
  );
}

/* ---------- Clientes ---------- */

interface ClientDraft {
  name: string;
  phone: string;
  email: string;
  birthday: string;
  notes: string;
  partyDate: string;
  partyTheme: string;
  partyPersonName: string;
  partyAge: string;
  partyPlace: string;
  partyTime: string;
  partyNotes: string;
}

function emptyClientDraft(): ClientDraft {
  return {
    name: "",
    phone: "",
    email: "",
    birthday: "",
    notes: "",
    partyDate: "",
    partyTheme: "",
    partyPersonName: "",
    partyAge: "",
    partyPlace: "",
    partyTime: "",
    partyNotes: "",
  };
}

function clientDraftFrom(c: Client): ClientDraft {
  return {
    name: c.name,
    phone: c.phone,
    email: c.email,
    birthday: c.birthday,
    notes: c.notes,
    partyDate: c.party_date,
    partyTheme: c.party_theme,
    partyPersonName: c.party_person_name,
    partyAge: c.party_age,
    partyPlace: c.party_place,
    partyTime: c.party_time,
    partyNotes: c.party_notes,
  };
}

function fmtDateBr(d: string): string {
  if (!d) return "—";
  const dt = new Date(`${d}T00:00:00`);
  return Number.isNaN(dt.getTime()) ? "—" : dt.toLocaleDateString("pt-BR");
}

/** Idade atual a partir da data de nascimento (null se inválida). */
function ageFromBirthday(birthday: string): number | null {
  if (!birthday) return null;
  const b = new Date(`${birthday}T00:00:00`);
  if (Number.isNaN(b.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age >= 0 ? age : null;
}

/** Dias até o próximo aniversário (0 = hoje). */
function daysUntilBirthday(birthday: string): number | null {
  if (!birthday) return null;
  const b = new Date(`${birthday}T00:00:00`);
  if (Number.isNaN(b.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), b.getMonth(), b.getDate());
  if (next < today) next = new Date(now.getFullYear() + 1, b.getMonth(), b.getDate());
  return Math.round((next.getTime() - today.getTime()) / 86_400_000);
}

function ClientsTab({ data }: { data: State }) {
  const [editing, setEditing] = useState<Client | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<ClientDraft>(emptyClientDraft());
  const [nameError, setNameError] = useState("");
  const [search, setSearch] = useState("");

  const save = useMutation({
    mutationFn: async (args: Parameters<typeof api.saveClient>[0]) =>
      await api.saveClient(args),
    onSuccess: () => {
      setShowForm(false);
      setEditing(null);
      setDraft(emptyClientDraft());
    },
  });
  const del = useMutation({
    mutationFn: async (id: number) => await api.deleteClient({ id }),
  });

  function set<K extends keyof ClientDraft>(k: K, v: ClientDraft[K]) {
    setDraft((d) => ({ ...d, [k]: v }));
  }

  function openNew() {
    setEditing(null);
    setDraft(emptyClientDraft());
    setNameError("");
    setShowForm(true);
  }

  function openEdit(c: Client) {
    setEditing(c);
    setDraft(clientDraftFrom(c));
    setNameError("");
    setShowForm(true);
  }

  function doSave() {
    if (!draft.name.trim()) {
      setNameError("Informe o nome do cliente para salvar.");
      return;
    }
    save.mutate({
      ...(editing ? { id: editing.id } : {}),
      name: draft.name,
      phone: draft.phone,
      email: draft.email,
      birthday: draft.birthday,
      notes: draft.notes,
      party_date: draft.partyDate,
      party_theme: draft.partyTheme,
      party_person_name: draft.partyPersonName,
      party_age: draft.partyAge,
      party_place: draft.partyPlace,
      party_time: draft.partyTime,
      party_notes: draft.partyNotes,
    });
  }

  const now = new Date();
  const birthdaysThisMonth = data.clients.filter((c) => {
    if (!c.birthday) return false;
    const b = new Date(`${c.birthday}T00:00:00`);
    return !Number.isNaN(b.getTime()) && b.getMonth() === now.getMonth();
  });

  const filtered = data.clients.filter(
    (c) =>
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.party_person_name.toLowerCase().includes(search.toLowerCase()) ||
      c.party_theme.toLowerCase().includes(search.toLowerCase()),
  );

  const hasParty = (c: Client) =>
    !!(
      c.party_date ||
      c.party_theme ||
      c.party_person_name ||
      c.party_age ||
      c.party_place ||
      c.party_time ||
      c.party_notes
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-44 flex-1">
          <Search
            size={16}
            className="absolute top-1/2 left-3 -translate-y-1/2 text-[var(--dim)]"
          />
          <input
            className={`${inputCls} pl-9`}
            placeholder="Buscar cliente, aniversariante ou tema…"
            aria-label="Buscar cliente"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button type="button" className={btnPrimary} onClick={openNew}>
          <Plus size={16} /> Cadastrar cliente
        </button>
      </div>

      {birthdaysThisMonth.length > 0 ? (
        <div className="card-grad rounded-[var(--radius)] p-4">
          <h3 className="font-display text-sm lg:text-lg font-bold">
            Aniversariantes deste mês
          </h3>
          <p className="mt-1 text-sm lg:text-lg">
            {birthdaysThisMonth
              .map((c) => {
                const days = daysUntilBirthday(c.birthday);
                const when =
                  days === 0
                    ? "hoje!"
                    : days === 1
                      ? "amanhã"
                      : `em ${days} dias`;
                return `${c.name} (${fmtDateBr(c.birthday).slice(0, 5)} — ${when})`;
              })
              .join(" · ")}
          </p>
        </div>
      ) : null}

      {showForm ? (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base lg:text-lg font-bold">
              {editing ? `Editar cliente: ${editing.name}` : "Novo cliente"}
            </h3>
            <button
              type="button"
              className={btnGhost}
              aria-label="Fechar formulário de cliente"
              onClick={() => setShowForm(false)}
            >
              <X size={16} />
            </button>
          </div>

          <h4 className="font-display mb-2 text-sm lg:text-lg font-bold text-[var(--accent-strong)]">
            Dados do cliente
          </h4>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Nome do cliente">
              <input
                {...FIELDS.saveClient.name}
                className={inputCls}
                value={draft.name}
                placeholder="Ex.: Juliana Souza"
                onChange={(e) => set("name", e.target.value)}
              />
              {nameError ? (
                <span className="mt-1 block text-xs lg:text-base text-[var(--red)]">
                  {nameError}
                </span>
              ) : null}
            </Field>
            <Field label="Telefone / WhatsApp">
              <input
                {...FIELDS.saveClient.phone}
                className={inputCls}
                value={draft.phone}
                onChange={(e) => set("phone", e.target.value)}
              />
            </Field>
            <Field label="E-mail">
              <input
                {...FIELDS.saveClient.email}
                type="email"
                className={inputCls}
                value={draft.email}
                onChange={(e) => set("email", e.target.value)}
              />
            </Field>
            <Field label="Data de aniversário" hint="Aparece no aviso de aniversariantes do mês">
              <input
                type="date"
                className={inputCls}
                aria-label="Data de aniversário do cliente"
                value={draft.birthday}
                onChange={(e) => set("birthday", e.target.value)}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Observações do cliente">
                <input
                  {...FIELDS.saveClient.notes}
                  className={inputCls}
                  value={draft.notes}
                  placeholder="Preferências, restrições, como conheceu o ateliê…"
                  onChange={(e) => set("notes", e.target.value)}
                />
              </Field>
            </div>
          </div>

          <h4 className="font-display mt-5 mb-2 text-sm lg:text-lg font-bold text-[var(--accent-strong)]">
            Informações da festa
          </h4>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Data da festa">
              <input
                type="date"
                className={inputCls}
                aria-label="Data da festa"
                value={draft.partyDate}
                onChange={(e) => set("partyDate", e.target.value)}
              />
            </Field>
            <Field label="Tema da festa">
              <input
                {...FIELDS.saveClient.party_theme}
                className={inputCls}
                placeholder="Ex.: Fundo do mar, Jardim encantado…"
                value={draft.partyTheme}
                onChange={(e) => set("partyTheme", e.target.value)}
              />
            </Field>
            <Field label="Nome do aniversariante">
              <input
                {...FIELDS.saveClient.party_person_name}
                className={inputCls}
                placeholder="Ex.: Maria Clara"
                value={draft.partyPersonName}
                onChange={(e) => set("partyPersonName", e.target.value)}
              />
            </Field>
            <Field label="Idade que vai fazer">
              <input
                {...FIELDS.saveClient.party_age}
                className={inputCls}
                placeholder="Ex.: 5 anos"
                value={draft.partyAge}
                onChange={(e) => set("partyAge", e.target.value)}
              />
            </Field>
            <Field label="Local da festa">
              <input
                {...FIELDS.saveClient.party_place}
                className={inputCls}
                placeholder="Salão, casa, buffet, endereço…"
                value={draft.partyPlace}
                onChange={(e) => set("partyPlace", e.target.value)}
              />
            </Field>
            <Field label="Horário da festa">
              <input
                type="time"
                className={inputCls}
                aria-label="Horário da festa"
                value={draft.partyTime}
                onChange={(e) => set("partyTime", e.target.value)}
              />
            </Field>
            <div className="sm:col-span-2 lg:col-span-3">
              <Field label="Observações da festa">
                <textarea
                  {...FIELDS.saveClient.party_notes}
                  className={`${inputCls} min-h-20`}
                  placeholder="Cores, itens encomendados, entrega/retirada, restrições, detalhes combinados…"
                  value={draft.partyNotes}
                  onChange={(e) => set("partyNotes", e.target.value)}
                />
              </Field>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className={btnPrimary}
              disabled={save.isPending}
              onClick={doSave}
            >
              {editing ? "Salvar alterações" : "Salvar cliente"}
            </button>
            <button
              type="button"
              className={btnGhost}
              onClick={() => setShowForm(false)}
            >
              Cancelar
            </button>
          </div>
        </Card>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          text={
            data.clients.length === 0
              ? "Nenhum cliente cadastrado ainda. Cadastre com a data de aniversário e as informações da festa para não perder nenhum detalhe da encomenda."
              : "Nenhum cliente encontrado com essa busca."
          }
          action={
            data.clients.length === 0 ? (
              <button type="button" className={btnPrimary} onClick={openNew}>
                <Users size={16} /> Cadastrar o primeiro cliente
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => {
            const age = ageFromBirthday(c.birthday);
            const days = daysUntilBirthday(c.birthday);
            return (
              <Card key={c.id} className="flex flex-col">
                <h4 className="font-display font-bold">{c.name}</h4>
                <dl className="mt-2 space-y-1 text-sm lg:text-lg">
                  {c.phone ? (
                    <div className="flex justify-between gap-2">
                      <dt className="text-[var(--dim)]">Telefone</dt>
                      <dd>{c.phone}</dd>
                    </div>
                  ) : null}
                  {c.email ? (
                    <div className="flex justify-between gap-2">
                      <dt className="text-[var(--dim)]">E-mail</dt>
                      <dd className="truncate">{c.email}</dd>
                    </div>
                  ) : null}
                  {c.birthday ? (
                    <div className="flex justify-between gap-2">
                      <dt className="text-[var(--dim)]">Aniversário</dt>
                      <dd className="font-semibold">
                        {fmtDateBr(c.birthday)}
                        {age !== null ? ` · ${age} anos` : ""}
                        {days === 0 ? (
                          <span className="text-[var(--pink)]"> · hoje!</span>
                        ) : days !== null && days <= 30 ? (
                          <span className="text-[var(--pink)]">
                            {" "}
                            · em {days} dias
                          </span>
                        ) : null}
                      </dd>
                    </div>
                  ) : null}
                  {c.notes ? (
                    <div>
                      <dt className="text-[var(--dim)]">Observações</dt>
                      <dd className="text-sm lg:text-lg">{c.notes}</dd>
                    </div>
                  ) : null}
                </dl>
                {hasParty(c) ? (
                  <div className="mt-3 rounded-xl bg-[var(--accent-soft)] p-3 text-sm lg:text-lg">
                    <p className="font-display mb-1.5 text-xs lg:text-base font-bold tracking-wide text-[var(--accent-strong)] uppercase">
                      Festa
                      {c.party_theme ? ` — ${c.party_theme}` : ""}
                    </p>
                    <dl className="space-y-1">
                      {c.party_person_name ? (
                        <div className="flex justify-between gap-2">
                          <dt className="text-[var(--dim)]">Aniversariante</dt>
                          <dd className="font-semibold">
                            {c.party_person_name}
                            {c.party_age ? ` · ${c.party_age}` : ""}
                          </dd>
                        </div>
                      ) : null}
                      {c.party_date ? (
                        <div className="flex justify-between gap-2">
                          <dt className="text-[var(--dim)]">Data</dt>
                          <dd>
                            {fmtDateBr(c.party_date)}
                            {c.party_time ? ` às ${c.party_time}` : ""}
                          </dd>
                        </div>
                      ) : null}
                      {c.party_place ? (
                        <div className="flex justify-between gap-2">
                          <dt className="text-[var(--dim)]">Local</dt>
                          <dd>{c.party_place}</dd>
                        </div>
                      ) : null}
                      {c.party_notes ? (
                        <div>
                          <dt className="text-[var(--dim)]">Observações</dt>
                          <dd>{c.party_notes}</dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>
                ) : null}
                <div className="mt-auto flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-3 [margin-top:auto]">
                  <button
                    type="button"
                    className={btnGhost}
                    onClick={() => openEdit(c)}
                  >
                    <Pencil size={14} /> Editar
                  </button>
                  <ConfirmDelete onConfirm={() => del.mutate(c.id)} />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- Orçamentos ---------- */

const QUOTE_STATUS_LABEL = {
  rascunho: "Rascunho",
  enviado: "Enviado",
  aprovado: "Aprovado",
  recusado: "Recusado",
  expirado: "Expirado",
} as const;
type QuoteStatus = keyof typeof QUOTE_STATUS_LABEL;

interface QuoteItemDraft {
  productId: number | "";
  description: string;
  qty: string;
  unitPrice: string;
}

function quoteSubtotal(items: { qty: number; unit_price: number }[]): number {
  return items.reduce((a, i) => a + i.qty * i.unit_price, 0);
}

function quoteTotalOf(q: Quote): number {
  return Math.max(0, quoteSubtotal(q.items) - q.discount);
}

function effectiveQuoteStatus(q: Quote): QuoteStatus {
  const today = new Date().toISOString().slice(0, 10);
  if (
    (q.status === "rascunho" || q.status === "enviado") &&
    q.valid_until &&
    q.valid_until < today
  )
    return "expirado";
  return (q.status as QuoteStatus) in QUOTE_STATUS_LABEL
    ? (q.status as QuoteStatus)
    : "rascunho";
}

function QuotesTab({ data }: { data: State }) {
  const today = new Date().toISOString().slice(0, 10);
  const defaultValid = new Date(Date.now() + 15 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const [editing, setEditing] = useState<Quote | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [clientId, setClientId] = useState<number | "">("");
  const [clientName, setClientName] = useState("");
  const [quoteDate, setQuoteDate] = useState(today);
  const [validUntil, setValidUntil] = useState(defaultValid);
  const [status, setStatus] = useState<QuoteStatus>("rascunho");
  const [items, setItems] = useState<QuoteItemDraft[]>([
    { productId: "", description: "", qty: "1", unitPrice: "" },
  ]);
  const [discount, setDiscount] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState("");
  const [search, setSearch] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);

  const save = useMutation({
    mutationFn: async (args: Parameters<typeof api.saveQuote>[0]) =>
      await api.saveQuote(args),
    onSuccess: () => {
      setShowForm(false);
      setEditing(null);
    },
  });
  const del = useMutation({
    mutationFn: async (id: number) => await api.deleteQuote({ id }),
  });

  function productPrice(p: Product): number {
    if (p.sale_price > 0) return p.sale_price;
    const b = breakdownForProduct(
      p,
      data.materials,
      data.settings,
      data.printers,
      data.equipment,
    );
    return b.price ?? 0;
  }

  function openNew() {
    setEditing(null);
    setClientId("");
    setClientName("");
    setQuoteDate(today);
    setValidUntil(defaultValid);
    setStatus("rascunho");
    setItems([{ productId: "", description: "", qty: "1", unitPrice: "" }]);
    setDiscount("");
    setNotes("");
    setFormError("");
    setShowForm(true);
  }

  function openEdit(q: Quote) {
    setEditing(q);
    setClientId(q.client_id ?? "");
    setClientName(q.client_name);
    setQuoteDate(q.quote_date || today);
    setValidUntil(q.valid_until || defaultValid);
    setStatus(
      (q.status as QuoteStatus) in QUOTE_STATUS_LABEL
        ? (q.status as QuoteStatus)
        : "rascunho",
    );
    setItems(
      q.items.length > 0
        ? q.items.map((i) => ({
            productId: i.product_id ?? "",
            description: i.description,
            qty: numStr(i.qty) || "1",
            unitPrice: numStr(i.unit_price),
          }))
        : [{ productId: "", description: "", qty: "1", unitPrice: "" }],
    );
    setDiscount(numStr(q.discount));
    setNotes(q.notes);
    setFormError("");
    setShowForm(true);
  }

  function setItem(idx: number, patch: Partial<QuoteItemDraft>) {
    setItems((list) =>
      list.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    );
  }

  const draftItems = items
    .filter((i) => i.description.trim())
    .map((i) => ({
      qty: parseNum(i.qty),
      unit_price: parseNum(i.unitPrice),
    }));
  const draftSubtotal = quoteSubtotal(draftItems);
  const draftTotal = Math.max(0, draftSubtotal - parseNum(discount));

  function doSave() {
    if (!clientName.trim()) {
      setFormError("Informe o cliente do orçamento (escolha um cadastrado ou digite o nome).");
      return;
    }
    const validItems = items
      .filter((i) => i.description.trim() && parseNum(i.qty) > 0)
      .map((i) => ({
        product_id: i.productId === "" ? null : i.productId,
        description: i.description.trim(),
        qty: parseNum(i.qty),
        unit_price: parseNum(i.unitPrice),
      }));
    if (validItems.length === 0) {
      setFormError("Adicione pelo menos um item com descrição e quantidade.");
      return;
    }
    setFormError("");
    save.mutate({
      ...(editing ? { id: editing.id } : {}),
      client_id: clientId === "" ? null : clientId,
      client_name: clientName,
      quote_date: quoteDate || today,
      valid_until: validUntil,
      status,
      items: validItems,
      discount: parseNum(discount),
      notes,
    });
  }

  async function downloadQuotePdf(q: Quote) {
    setPdfBusy(true);
    try {
      const logo = await brandLogo(data);
      const client = data.clients.find((c) => c.id === q.client_id);
      const eff = effectiveQuoteStatus(q);
      const lines: [string, string][] = [
        ["Cliente", q.client_name],
        ["Data do orçamento", fmtDateBr(q.quote_date)],
        ["Válido até", fmtDateBr(q.valid_until)],
        ["Status", QUOTE_STATUS_LABEL[eff] ?? eff],
      ];
      if (client) {
        if (client.party_person_name)
          lines.push([
            "Aniversariante",
            client.party_person_name +
              (client.party_age ? ` · ${client.party_age}` : ""),
          ]);
        if (client.party_theme) lines.push(["Tema da festa", client.party_theme]);
        if (client.party_date)
          lines.push([
            "Data da festa",
            fmtDateBr(client.party_date) +
              (client.party_time ? ` às ${client.party_time}` : ""),
          ]);
        if (client.party_place) lines.push(["Local da festa", client.party_place]);
      }
      const noteParts = [
        `Subtotal: ${fmt(quoteSubtotal(q.items))} · Desconto: ${fmt(q.discount)}.`,
        q.notes,
        `Orçamento válido até ${fmtDateBr(q.valid_until)}. Valores calculados a partir dos produtos e preços cadastrados no aplicativo.`,
      ].filter(Boolean);
      saveDocPdf(`orcamento-${q.id}-${slugify(q.client_name)}.pdf`, {
        brand: data.settings.company_name || "Magic Grafts",
        logo,
        title: `Orçamento nº ${q.id}`,
        subtitle: fmtDateBr(q.quote_date),
        lines,
        tables: [
          {
            head: ["Item", "Qtd", "Valor un.", "Total"],
            weights: [3.2, 0.7, 1.1, 1.1],
            rows: q.items.map((i) => [
              i.description,
              fmtQty(i.qty),
              fmt(i.unit_price),
              fmt(i.qty * i.unit_price),
            ]),
          },
        ],
        totalLine: ["Total do orçamento", fmt(quoteTotalOf(q))],
        note: noteParts.join(" "),
      });
    } finally {
      setPdfBusy(false);
    }
  }

  const filtered = data.quotes.filter(
    (q) =>
      !search ||
      q.client_name.toLowerCase().includes(search.toLowerCase()) ||
      q.items.some((i) =>
        i.description.toLowerCase().includes(search.toLowerCase()),
      ),
  );

  const selectedClient = data.clients.find((c) => c.id === clientId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-44 flex-1">
          <Search
            size={16}
            className="absolute top-1/2 left-3 -translate-y-1/2 text-[var(--dim)]"
          />
          <input
            className={`${inputCls} pl-9`}
            placeholder="Buscar orçamento por cliente ou item…"
            aria-label="Buscar orçamento"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button type="button" className={btnPrimary} onClick={openNew}>
          <Plus size={16} /> Novo orçamento
        </button>
      </div>

      {showForm ? (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base lg:text-lg font-bold">
              {editing ? `Editar orçamento nº ${editing.id}` : "Novo orçamento"}
            </h3>
            <button
              type="button"
              className={btnGhost}
              aria-label="Fechar formulário de orçamento"
              onClick={() => setShowForm(false)}
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.clients.length > 0 ? (
              <Field label="Cliente cadastrado">
                <select
                  className={inputCls}
                  value={clientId}
                  aria-label="Cliente do orçamento"
                  onChange={(e) => {
                    const id = e.target.value ? Number(e.target.value) : "";
                    setClientId(id);
                    const c = data.clients.find((x) => x.id === id);
                    if (c) setClientName(c.name);
                  }}
                >
                  <option value="">Escolher cliente…</option>
                  {data.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field label="Nome do cliente">
              <input
                {...FIELDS.saveQuote.client_name}
                className={inputCls}
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
              />
            </Field>
            <Field label="Data do orçamento">
              <input
                type="date"
                className={inputCls}
                aria-label="Data do orçamento"
                value={quoteDate}
                onChange={(e) => setQuoteDate(e.target.value)}
              />
            </Field>
            <Field label="Válido até" hint="Depois dessa data o orçamento aparece como expirado">
              <input
                type="date"
                className={inputCls}
                aria-label="Validade do orçamento"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </Field>
            <Field label="Status">
              <select
                className={inputCls}
                value={status}
                onChange={(e) => setStatus(e.target.value as QuoteStatus)}
              >
                {Object.entries(QUOTE_STATUS_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {selectedClient &&
          (selectedClient.party_theme ||
            selectedClient.party_person_name ||
            selectedClient.party_date) ? (
            <p className="mt-3 rounded-xl bg-[var(--accent-soft)] p-3 text-sm lg:text-lg">
              <strong>Festa deste cliente:</strong>{" "}
              {[
                selectedClient.party_person_name &&
                  `aniversariante ${selectedClient.party_person_name}${selectedClient.party_age ? ` (${selectedClient.party_age})` : ""}`,
                selectedClient.party_theme &&
                  `tema ${selectedClient.party_theme}`,
                selectedClient.party_date &&
                  `dia ${fmtDateBr(selectedClient.party_date)}${selectedClient.party_time ? ` às ${selectedClient.party_time}` : ""}`,
                selectedClient.party_place,
              ]
                .filter(Boolean)
                .join(" · ")}
              . Essas informações saem no PDF do orçamento.
            </p>
          ) : null}

          <h4 className="font-display mt-5 mb-2 text-sm lg:text-lg font-bold text-[var(--accent-strong)]">
            Itens do orçamento
          </h4>
          <div className="space-y-2">
            {items.map((it, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-xl border border-[var(--border)] p-3"
              >
                <div className="flex gap-2">
                  <select
                    className={`${inputCls} flex-1`}
                    aria-label={`Produto do item ${idx + 1}`}
                    value={it.productId}
                    onChange={(e) => {
                      const id = e.target.value ? Number(e.target.value) : "";
                      const p = data.products.find((x) => x.id === id);
                      setItem(idx, {
                        productId: id,
                        ...(p
                          ? {
                              description: p.name,
                              unitPrice: numStr(productPrice(p)),
                            }
                          : {}),
                      });
                    }}
                  >
                    <option value="">Item livre (sem produto cadastrado)</option>
                    {data.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={btnDanger}
                    aria-label={`Remover item ${idx + 1}`}
                    disabled={items.length <= 1}
                    onClick={() =>
                      setItems((list) => list.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <input
                  className={inputCls}
                  aria-label={`Descrição do item ${idx + 1}`}
                  placeholder="Descrição do item"
                  value={it.description}
                  onChange={(e) => setItem(idx, { description: e.target.value })}
                />
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <Field label="Qtd">
                    <NumInput
                      value={it.qty}
                      ariaLabel={`Quantidade do item ${idx + 1}`}
                      onChange={(v) => setItem(idx, { qty: v })}
                    />
                  </Field>
                  <Field label="Valor un. (R$)">
                    <NumInput
                      value={it.unitPrice}
                      ariaLabel={`Valor unitário do item ${idx + 1}`}
                      onChange={(v) => setItem(idx, { unitPrice: v })}
                    />
                  </Field>
                  <Field label="Total do item">
                    <input
                      className={inputCls}
                      readOnly
                      aria-label={`Total do item ${idx + 1}`}
                      value={fmt(parseNum(it.qty) * parseNum(it.unitPrice))}
                    />
                  </Field>
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            className={`${btnGhost} mt-2`}
            onClick={() =>
              setItems((list) => [
                ...list,
                { productId: "", description: "", qty: "1", unitPrice: "" },
              ])
            }
          >
            <Plus size={15} /> Adicionar item
          </button>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Desconto (R$)">
              <NumInput value={discount} onChange={setDiscount} />
            </Field>
            <Field label="Observações do orçamento">
              <input
                {...FIELDS.saveQuote.notes}
                className={inputCls}
                placeholder="Entrega, sinal, forma de pagamento…"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
          </div>
          <p className="card-grad mt-4 rounded-xl p-3 text-sm lg:text-lg">
            Subtotal: <strong>{fmt(draftSubtotal)}</strong> · Desconto:{" "}
            <strong>{fmt(parseNum(discount))}</strong> · Total:{" "}
            <strong className="text-[var(--accent-strong)]">
              {fmt(draftTotal)}
            </strong>
          </p>
          {formError ? (
            <p className="mt-2 text-sm lg:text-lg text-[var(--red)]">{formError}</p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className={btnPrimary}
              disabled={save.isPending}
              onClick={doSave}
            >
              {editing ? "Salvar alterações" : "Salvar orçamento"}
            </button>
            <button
              type="button"
              className={btnGhost}
              onClick={() => setShowForm(false)}
            >
              Cancelar
            </button>
          </div>
        </Card>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          text={
            data.quotes.length === 0
              ? "Nenhum orçamento ainda. Monte o orçamento do cliente com os produtos cadastrados (o preço entra sozinho), itens livres, desconto e validade — e baixe em PDF com a sua logo."
              : "Nenhum orçamento encontrado com essa busca."
          }
          action={
            data.quotes.length === 0 ? (
              <button type="button" className={btnPrimary} onClick={openNew}>
                <FileText size={16} /> Criar o primeiro orçamento
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((q) => {
            const eff = effectiveQuoteStatus(q);
            return (
              <Card key={q.id} className="flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-display font-bold">{q.client_name}</h4>
                    <p className="text-xs lg:text-base text-[var(--dim)]">
                      Orçamento nº {q.id} · {fmtDateBr(q.quote_date)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs lg:text-base font-bold ${
                      eff === "aprovado"
                        ? "bg-[var(--green-soft)] text-[var(--green)]"
                        : eff === "expirado" || eff === "recusado"
                          ? "bg-[var(--red-soft)] text-[var(--red)]"
                          : eff === "enviado"
                            ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                            : "bg-[var(--amber-soft)] text-[var(--amber)]"
                    }`}
                  >
                    {QUOTE_STATUS_LABEL[eff]}
                  </span>
                </div>
                <dl className="mt-3 space-y-1 text-sm lg:text-lg">
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Itens</dt>
                    <dd>
                      {q.items.length}{" "}
                      {q.items.length === 1 ? "item" : "itens"} ·{" "}
                      {fmtQty(q.items.reduce((a, i) => a + i.qty, 0))} un.
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Válido até</dt>
                    <dd
                      className={
                        eff === "expirado"
                          ? "font-semibold text-[var(--red)]"
                          : ""
                      }
                    >
                      {fmtDateBr(q.valid_until)}
                    </dd>
                  </div>
                  {q.discount > 0 ? (
                    <div className="flex justify-between">
                      <dt className="text-[var(--dim)]">Desconto</dt>
                      <dd>{fmt(q.discount)}</dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Total</dt>
                    <dd className="font-display text-base lg:text-lg font-bold text-[var(--accent-strong)]">
                      {fmt(quoteTotalOf(q))}
                    </dd>
                  </div>
                </dl>
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-3">
                  <button
                    type="button"
                    className={btnPrimary}
                    disabled={pdfBusy}
                    onClick={() => void downloadQuotePdf(q)}
                  >
                    <FileText size={14} /> PDF
                  </button>
                  <button
                    type="button"
                    className={btnGhost}
                    onClick={() => openEdit(q)}
                  >
                    <Pencil size={14} /> Editar
                  </button>
                  <select
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs lg:text-base"
                    aria-label={`Status do orçamento ${q.id}`}
                    value={q.status}
                    onChange={(e) =>
                      save.mutate({
                        id: q.id,
                        client_id: q.client_id,
                        client_name: q.client_name,
                        quote_date: q.quote_date || today,
                        valid_until: q.valid_until,
                        status: e.target.value as QuoteStatus,
                        items: q.items.map((i) => ({
                          product_id: i.product_id,
                          description: i.description,
                          qty: i.qty,
                          unit_price: i.unit_price,
                        })),
                        discount: q.discount,
                        notes: q.notes,
                      })
                    }
                  >
                    {Object.entries(QUOTE_STATUS_LABEL).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                  <ConfirmDelete onConfirm={() => del.mutate(q.id)} />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- Catálogo e relatórios em PDF ---------- */

function CatalogTab({ data }: { data: State }) {
  const [busy, setBusy] = useState(false);
  const brand = data.settings.company_name || "Magic Grafts";
  const today = new Date().toLocaleDateString("pt-BR");

  const priced = data.products.map((p) => {
    const b = breakdownForProduct(
      p,
      data.materials,
      data.settings,
      data.printers,
      data.equipment,
    );
    return { p, b, price: p.sale_price > 0 ? p.sale_price : b.price };
  });

  async function downloadCatalog() {
    setBusy(true);
    try {
      const items = [];
      for (const { p, price } of priced) {
        items.push({
          name: p.name,
          category: p.category,
          description: p.description,
          priceLabel: price ? fmt(price) : "Sob consulta",
          image: p.image_url ? await fetchAsJpeg(p.image_url) : null,
        });
      }
      const logo = await brandLogo(data);
      saveCatalogPdf("catalogo-magic-grafts.pdf", brand, today, items, logo);
    } finally {
      setBusy(false);
    }
  }

  const activeSales = data.sales.filter((v) => v.status !== "cancelada");
  const revenue = activeSales.reduce((a, v) => a + saleRevenue(v), 0);
  const profit = activeSales.reduce((a, v) => a + saleProfit(v), 0);
  const fixedTotal = data.expenses
    .filter((e) => e.kind === "fixa")
    .reduce((a, e) => a + e.amount, 0);
  const variableTotal = data.expenses
    .filter((e) => e.kind === "variavel")
    .reduce((a, e) => a + e.amount, 0);
  const stockValue = data.materials.reduce(
    (a, m) => a + m.stock_qty * materialBaseCostPerUnit(m),
    0,
  );

  async function reportGeral() {
    const logo = await brandLogo(data);
    const byProduct = new Map<string, { qty: number; total: number }>();
    for (const v of activeSales) {
      const cur = byProduct.get(v.product_name) ?? { qty: 0, total: 0 };
      cur.qty += v.qty;
      cur.total += saleRevenue(v);
      byProduct.set(v.product_name, cur);
    }
    const top = [...byProduct.entries()]
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 10);
    const low = data.materials.filter((m) => stockStatus(m) !== "ok");
    saveDocPdf("relatorio-geral-magic-grafts.pdf", {
      brand,
      logo,
      title: "Relatório geral do ateliê",
      subtitle: today,
      lines: [
        ["Produtos cadastrados", String(data.products.length)],
        ["Materiais cadastrados", String(data.materials.length)],
        ["Valor investido em estoque", fmt(stockValue)],
        ["Faturamento (vendas registradas)", fmt(revenue)],
        ["Lucro estimado das vendas", fmt(profit)],
        ["Despesas fixas mensais", fmt(fixedTotal)],
        ["Despesas variáveis cadastradas", fmt(variableTotal)],
        [
          "Produções em andamento",
          String(
            data.productions.filter(
              (p) => p.status === "planejada" || p.status === "em_andamento",
            ).length,
          ),
        ],
      ],
      tables: [
        ...(top.length > 0
          ? [
              {
                title: "Produtos mais vendidos",
                head: ["Produto", "Qtd vendida", "Faturamento"],
                weights: [3, 1.2, 1.4],
                rows: top.map(([name, v]) => [
                  name,
                  fmtQty(v.qty),
                  fmt(v.total),
                ]),
              },
            ]
          : []),
        ...(low.length > 0
          ? [
              {
                title: "Materiais com estoque baixo ou em falta",
                head: ["Material", "Estoque", "Mínimo", "Situação"],
                weights: [3, 1.1, 1.1, 1.3],
                rows: low.map((m) => [
                  m.name,
                  `${fmtQty(m.stock_qty)} ${useUnitOf(m)}`,
                  `${fmtQty(m.min_stock)} ${useUnitOf(m)}`,
                  stockStatus(m) === "falta" ? "Em falta" : "Estoque baixo",
                ]),
              },
            ]
          : []),
      ],
      note: "Relatório gerado a partir dos dados cadastrados no aplicativo (produtos, materiais, vendas, produções e despesas).",
    });
  }

  async function reportEstoque() {
    const logo = await brandLogo(data);
    saveDocPdf("relatorio-estoque-magic-grafts.pdf", {
      brand,
      logo,
      title: "Relatório de estoque",
      subtitle: today,
      tables: [
        {
          head: ["Material", "Estoque", "Mínimo", "Custo/un.", "Valor", "Situação"],
          weights: [2.6, 1, 0.9, 1, 1, 1.1],
          rows: data.materials.map((m) => [
            m.name,
            `${fmtQty(m.stock_qty)} ${useUnitOf(m)}`,
            `${fmtQty(m.min_stock)} ${useUnitOf(m)}`,
            fmt(materialBaseCostPerUnit(m)),
            fmt(m.stock_qty * materialBaseCostPerUnit(m)),
            stockStatus(m) === "ok"
              ? "Em estoque"
              : stockStatus(m) === "baixo"
                ? "Estoque baixo"
                : "Em falta",
          ]),
        },
      ],
      totalLine: ["Valor total em estoque", fmt(stockValue)],
    });
  }

  async function reportVendas() {
    const logo = await brandLogo(data);
    saveDocPdf("relatorio-vendas-magic-grafts.pdf", {
      brand,
      logo,
      title: "Relatório de vendas",
      subtitle: today,
      lines: [
        ["Faturamento (sem canceladas)", fmt(revenue)],
        ["Lucro estimado", fmt(profit)],
        ["Vendas registradas", String(data.sales.length)],
      ],
      tables: [
        {
          head: ["Data", "Cliente", "Produto", "Qtd", "Total", "Lucro", "Status"],
          weights: [1, 1.5, 2.2, 0.6, 1, 1, 0.9],
          rows: data.sales.map((v) => [
            v.sale_date
              ? new Date(`${v.sale_date}T00:00:00`).toLocaleDateString("pt-BR")
              : "—",
            v.client_name || "—",
            v.product_name,
            fmtQty(v.qty),
            fmt(saleRevenue(v)),
            v.status === "cancelada" ? "—" : fmt(saleProfit(v)),
            v.status,
          ]),
        },
      ],
    });
  }

  async function reportDespesas() {
    const logo = await brandLogo(data);
    const list = (kind: "fixa" | "variavel") =>
      data.expenses
        .filter((e) => e.kind === kind)
        .map((e) => [e.name, e.category || "—", fmt(e.amount)]);
    saveDocPdf("relatorio-despesas-magic-grafts.pdf", {
      brand,
      logo,
      title: "Relatório de despesas",
      subtitle: today,
      tables: [
        {
          title: "Despesas fixas (mensais)",
          head: ["Despesa", "Categoria", "Valor"],
          weights: [3, 1.6, 1.1],
          rows: list("fixa"),
        },
        {
          title: "Despesas variáveis",
          head: ["Despesa", "Categoria", "Valor"],
          weights: [3, 1.6, 1.1],
          rows: list("variavel"),
        },
      ],
      totalLine: ["Total das despesas fixas mensais", fmt(fixedTotal)],
    });
  }

  async function reportProducao() {
    const logo = await brandLogo(data);
    const statusLabel: Record<string, string> = {
      planejada: "Planejada",
      em_andamento: "Em andamento",
      concluida: "Concluída",
      cancelada: "Cancelada",
    };
    saveDocPdf("relatorio-producao-magic-grafts.pdf", {
      brand,
      logo,
      title: "Relatório de produção",
      subtitle: today,
      tables: [
        {
          head: ["Produto", "Qtd", "Status", "Custo un.", "Criada em"],
          weights: [2.6, 0.7, 1.2, 1.1, 1.1],
          rows: data.productions.map((p) => [
            p.product_name,
            fmtQty(p.qty),
            statusLabel[p.status] ?? p.status,
            p.unit_cost > 0 ? fmt(p.unit_cost) : "—",
            new Date(p.created_at).toLocaleDateString("pt-BR"),
          ]),
        },
      ],
    });
  }

  const reports: {
    label: string;
    hint: string;
    disabled: boolean;
    run: () => Promise<void>;
  }[] = [
    {
      label: "Relatório geral",
      hint: "Indicadores do ateliê, mais vendidos e estoque baixo",
      disabled: data.products.length === 0 && data.materials.length === 0,
      run: reportGeral,
    },
    {
      label: "Relatório de estoque",
      hint: "Materiais, quantidades, custo e valor em estoque",
      disabled: data.materials.length === 0,
      run: reportEstoque,
    },
    {
      label: "Relatório de vendas",
      hint: "Todas as vendas com faturamento e lucro",
      disabled: data.sales.length === 0,
      run: reportVendas,
    },
    {
      label: "Relatório de despesas",
      hint: "Despesas fixas mensais e variáveis cadastradas",
      disabled: data.expenses.length === 0,
      run: reportDespesas,
    },
    {
      label: "Relatório de produção",
      hint: "Produções planejadas, em andamento e concluídas",
      disabled: data.productions.length === 0,
      run: reportProducao,
    },
  ];

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base lg:text-lg font-bold">
              Catálogo de produtos
            </h3>
            <p className="mt-0.5 max-w-xl text-sm lg:text-lg text-[var(--dim)]">
              Os produtos aparecem com a foto enviada no cadastro. Envie ou
              troque a foto na aba Produtos ou na ficha técnica — ela sai aqui
              e no catálogo em PDF.
            </p>
          </div>
          <button
            type="button"
            className={btnPrimary}
            disabled={busy || data.products.length === 0}
            onClick={() => void downloadCatalog()}
          >
            <Download size={16} />
            {busy ? "Gerando PDF…" : "Baixar catálogo em PDF"}
          </button>
        </div>
      </Card>

      {data.products.length === 0 ? (
        <EmptyState text="Nenhum produto cadastrado ainda. Cadastre produtos e envie as fotos deles para montar o catálogo." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {priced.map(({ p, price }) => (
            <Card key={p.id} className="flex flex-col overflow-hidden p-0">
              {p.image_url ? (
                <img
                  src={p.image_url}
                  alt={`Foto de ${p.name}`}
                  className="h-48 w-full object-cover"
                />
              ) : (
                <div className="card-grad flex h-48 w-full items-center justify-center">
                  <span className="font-display text-5xl font-bold text-[var(--accent)]">
                    {p.name.slice(0, 1).toUpperCase()}
                  </span>
                </div>
              )}
              <div className="flex flex-1 flex-col p-4">
                <h4 className="font-display font-bold">{p.name}</h4>
                {p.category ? (
                  <p className="text-xs lg:text-base font-semibold tracking-wide text-[var(--pink)] uppercase">
                    {p.category}
                  </p>
                ) : null}
                {p.description ? (
                  <p className="mt-1 line-clamp-2 text-sm lg:text-lg text-[var(--dim)]">
                    {p.description}
                  </p>
                ) : null}
                <p className="font-display mt-auto pt-3 text-lg lg:text-xl font-bold text-[var(--accent-strong)]">
                  {price ? fmt(price) : "Sob consulta"}
                </p>
                {!p.image_url ? (
                  <p className="text-xs lg:text-base text-[var(--amber)]">
                    Sem foto — envie na aba Produtos para o catálogo ficar
                    completo.
                  </p>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <h3 className="font-display mb-1 text-base lg:text-lg font-bold">
          Relatórios em PDF
        </h3>
        <p className="mb-4 text-sm lg:text-lg text-[var(--dim)]">
          Gerados na hora, com os dados cadastrados no aplicativo. Recibos de
          cada venda ficam na aba Vendas, a ficha técnica de cada produto na
          aba Produtos e a lista de compras na aba Preciso Comprar.
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {reports.map((r) => (
            <button
              key={r.label}
              type="button"
              className={`${btnGhost} h-auto flex-col items-start gap-0.5 px-4 py-3 text-left`}
              disabled={r.disabled}
              onClick={r.run}
            >
              <span className="inline-flex items-center gap-2 font-semibold">
                <FileText size={15} /> {r.label}
              </span>
              <span className="text-xs lg:text-base font-normal text-[var(--dim)]">
                {r.hint}
              </span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}

/* ---------- Vendas ---------- */

function SalesTab({ data }: { data: State }) {
  const today = new Date().toISOString().slice(0, 10);
  const [clientName, setClientName] = useState("");
  const [productId, setProductId] = useState<number | "">("");
  const [qty, setQty] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [discount, setDiscount] = useState("");
  const [payment, setPayment] = useState("Pix");
  const [feePct, setFeePct] = useState("");
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState<"paga" | "pendente" | "cancelada">("paga");
  const [formError, setFormError] = useState("");

  const save = useMutation({
    mutationFn: async (args: Parameters<typeof api.saveSale>[0]) =>
      await api.saveSale(args),
    onSuccess: () => {
      setClientName("");
      setQty("1");
      setUnitPrice("");
      setDiscount("");
      setFormError("");
    },
  });
  const del = useMutation({
    mutationFn: async (id: number) => await api.deleteSale({ id }),
  });
  const setSaleStatus = useMutation({
    mutationFn: async (args: Parameters<typeof api.saveSale>[0]) =>
      await api.saveSale(args),
  });

  const selected = data.products.find((p) => p.id === productId);
  const selectedBreakdown = selected
    ? breakdownForProduct(selected, data.materials, data.settings, data.printers, data.equipment)
    : null;

  const active = data.sales.filter((v) => v.status !== "cancelada");
  const revenue = active.reduce((a, v) => a + saleRevenue(v), 0);
  const received = active
    .filter((v) => v.status === "paga")
    .reduce((a, v) => a + saleRevenue(v) - saleFees(v), 0);
  const profit = active.reduce((a, v) => a + saleProfit(v), 0);

  async function downloadReceipt(v: Sale) {
    const logo = await brandLogo(data);
    saveDocPdf(`recibo-${v.id}.pdf`, {
      brand: data.settings.company_name || "Magic Grafts",
      logo,
      title: "Recibo de venda",
      subtitle: new Date().toLocaleDateString("pt-BR"),
      lines: [
        ["Cliente", v.client_name || "—"],
        [
          "Data da venda",
          v.sale_date
            ? new Date(`${v.sale_date}T00:00:00`).toLocaleDateString("pt-BR")
            : "—",
        ],
        ["Forma de pagamento", v.payment_method || "—"],
        [
          "Status",
          v.status === "paga"
            ? "Paga"
            : v.status === "pendente"
              ? "Pendente"
              : "Cancelada",
        ],
      ],
      tables: [
        {
          head: ["Produto", "Qtd", "Preço unit.", "Subtotal"],
          weights: [3, 0.8, 1.2, 1.2],
          rows: [
            [
              v.product_name,
              fmtQty(v.qty),
              fmt(v.unit_price),
              fmt(v.qty * v.unit_price),
            ],
          ],
        },
      ],
      totalLine: ["Total da venda", fmt(saleRevenue(v))],
      note: `Desconto aplicado: ${fmt(v.discount)} · Taxa de pagamento (${fmtQty(v.fee_pct)}%): ${fmt(saleFees(v))}. Recibo gerado a partir da venda registrada no aplicativo — não é documento fiscal.`,
    });
  }

  function exportCsv() {
    downloadCsv("vendas-magic-grafts.csv", [
      ["Data", "Cliente", "Produto", "Qtd", "Preço unit.", "Desconto", "Pagamento", "Taxa %", "Faturamento", "Lucro estimado", "Status"],
      ...data.sales.map((v) => [
        v.sale_date,
        v.client_name,
        v.product_name,
        String(v.qty),
        fmt(v.unit_price),
        fmt(v.discount),
        v.payment_method,
        String(v.fee_pct),
        fmt(saleRevenue(v)),
        fmt(saleProfit(v)),
        v.status,
      ]),
    ]);
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 min-[480px]:grid-cols-3">
        <Kpi label="Faturamento (todas)" value={fmt(revenue)} tone="pink" />
        <Kpi label="Recebido (pagas, sem taxas)" value={fmt(received)} />
        <Kpi
          label="Lucro estimado"
          value={fmt(profit)}
          tone={profit >= 0 ? "green" : "red"}
        />
      </div>

      <Card>
        <h3 className="font-display mb-3 text-base lg:text-lg font-bold">Registrar venda</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.clients.length > 0 ? (
            <Field label="Cliente cadastrado" hint="Escolha para preencher o nome — ou digite ao lado">
              <select
                className={inputCls}
                value=""
                aria-label="Escolher cliente cadastrado para a venda"
                onChange={(e) => {
                  const c = data.clients.find(
                    (x) => x.id === Number(e.target.value),
                  );
                  if (c) setClientName(c.name);
                }}
              >
                <option value="">Escolher cliente…</option>
                {data.clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <Field label="Nome do cliente">
            <input
              {...FIELDS.saveSale.client_name}
              className={inputCls}
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
            />
          </Field>
          <Field label="Produto">
            <select
              className={inputCls}
              value={productId}
              onChange={(e) => {
                const id = e.target.value ? Number(e.target.value) : "";
                setProductId(id);
                const p = data.products.find((x) => x.id === id);
                if (p) {
                  const b = breakdownForProduct(p, data.materials, data.settings, data.printers, data.equipment);
                  setUnitPrice(numStr(p.sale_price > 0 ? p.sale_price : (b.price ?? 0)));
                }
              }}
            >
              <option value="">Selecione ou deixe livre abaixo…</option>
              {data.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Quantidade">
            <NumInput value={qty} onChange={setQty} />
          </Field>
          <Field
            label="Preço unitário (R$)"
            hint={selectedBreakdown ? `custo atual ${fmt(selectedBreakdown.unitCost)}/un` : undefined}
          >
            <NumInput value={unitPrice} onChange={setUnitPrice} />
          </Field>
          <Field label="Desconto (R$)">
            <NumInput value={discount} onChange={setDiscount} />
          </Field>
          <Field label="Forma de pagamento">
            <select
              className={inputCls}
              value={payment}
              onChange={(e) => setPayment(e.target.value)}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Taxa do pagamento (%)">
            <NumInput value={feePct} onChange={setFeePct} />
          </Field>
          <Field label="Data da venda">
            <input
              type="date"
              className={inputCls}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Status">
            <select
              className={inputCls}
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
            >
              <option value="paga">Paga</option>
              <option value="pendente">Pendente</option>
              <option value="cancelada">Cancelada</option>
            </select>
          </Field>
        </div>
        {formError ? (
          <p className="mt-2 text-sm lg:text-lg text-[var(--red)]">{formError}</p>
        ) : null}
        <button
          type="button"
          className={`${btnPrimary} mt-4`}
          disabled={save.isPending}
          onClick={() => {
            if (!selected) {
              setFormError("Escolha um produto cadastrado para registrar a venda (o custo dele entra automático no lucro).");
              return;
            }
            if (parseNum(unitPrice) <= 0) {
              setFormError("Informe o preço unitário da venda.");
              return;
            }
            setFormError("");
            save.mutate({
              client_name: clientName,
              product_id: selected.id,
              product_name: selected.name,
              qty: parseNum(qty) || 1,
              unit_price: parseNum(unitPrice),
              discount: parseNum(discount),
              payment_method: payment,
              fee_pct: parseNum(feePct),
              sale_date: date || today,
              unit_cost: selectedBreakdown?.unitCost ?? 0,
              status,
            });
          }}
        >
          <Plus size={16} /> Registrar venda
        </button>
      </Card>

      {data.sales.length === 0 ? (
        <EmptyState text="Nenhuma venda registrada ainda. Registre para acompanhar faturamento e lucro de verdade no Início." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <div className="flex items-center justify-between p-3 pb-0">
            <h3 className="font-display text-base lg:text-lg font-bold">Vendas registradas</h3>
            <button type="button" className={btnGhost} onClick={exportCsv}>
              <Download size={15} /> CSV
            </button>
          </div>
          <table className="w-full min-w-[760px] text-sm lg:text-lg">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-[var(--dim)]">
                <th className="p-3 font-semibold">Data</th>
                <th className="p-3 font-semibold">Cliente</th>
                <th className="p-3 font-semibold">Produto</th>
                <th className="p-3 font-semibold">Qtd</th>
                <th className="p-3 font-semibold">Total</th>
                <th className="p-3 font-semibold">Lucro</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody>
              {data.sales.map((v) => (
                <tr key={v.id} className="border-b border-[var(--border)] last:border-0">
                  <td className="p-3 whitespace-nowrap">
                    {v.sale_date
                      ? new Date(`${v.sale_date}T00:00:00`).toLocaleDateString("pt-BR")
                      : "—"}
                  </td>
                  <td className="p-3">{v.client_name || "—"}</td>
                  <td className="p-3 font-medium">{v.product_name}</td>
                  <td className="p-3">{fmtQty(v.qty)}</td>
                  <td className="p-3">{fmt(saleRevenue(v))}</td>
                  <td className={`p-3 font-semibold ${saleProfit(v) >= 0 ? "text-[var(--green)]" : "text-[var(--red)]"}`}>
                    {v.status === "cancelada" ? "—" : fmt(saleProfit(v))}
                  </td>
                  <td className="p-3">
                    <select
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs lg:text-base"
                      aria-label={`Status da venda ${v.id}`}
                      value={v.status}
                      onChange={(e) =>
                        setSaleStatus.mutate({
                          id: v.id,
                          client_name: v.client_name,
                          product_id: v.product_id,
                          product_name: v.product_name,
                          qty: v.qty,
                          unit_price: v.unit_price,
                          discount: v.discount,
                          payment_method: v.payment_method,
                          fee_pct: v.fee_pct,
                          sale_date: v.sale_date,
                          unit_cost: v.unit_cost,
                          status: e.target.value as "paga" | "pendente" | "cancelada",
                        })
                      }
                    >
                      <option value="paga">Paga</option>
                      <option value="pendente">Pendente</option>
                      <option value="cancelada">Cancelada</option>
                    </select>
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        className={btnGhost}
                        onClick={() => void downloadReceipt(v)}
                      >
                        <Receipt size={14} /> Recibo PDF
                      </button>
                      <ConfirmDelete onConfirm={() => del.mutate(v.id)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

/* ---------- Equipamentos e impressoras ---------- */

function EquipmentTab({ data }: { data: State }) {
  const [eqEditing, setEqEditing] = useState<Equipment | null>(null);
  const [eqForm, setEqForm] = useState(false);
  const [eq, setEq] = useState({
    name: "", kind: "Impressora", brandModel: "", purchasePrice: "",
    purchaseDate: "", lifeYears: "5", residualValue: "", maintenanceYearly: "",
    energyWatts: "", hoursUsed: "",
  });
  const [prEditing, setPrEditing] = useState<Printer | null>(null);
  const [prForm, setPrForm] = useState(false);
  const [pr, setPr] = useState({
    name: "", brand: "", type: "Jato de tinta", inkType: "", refillCost: "",
    capacityMl: "", yieldPages: "",
  });

  const saveEq = useMutation({
    mutationFn: async (args: Parameters<typeof api.saveEquipment>[0]) =>
      await api.saveEquipment(args),
    onSuccess: () => setEqForm(false),
  });
  const delEq = useMutation({
    mutationFn: async (id: number) => await api.deleteEquipment({ id }),
  });
  const savePr = useMutation({
    mutationFn: async (args: Parameters<typeof api.savePrinter>[0]) =>
      await api.savePrinter(args),
    onSuccess: () => setPrForm(false),
  });
  const delPr = useMutation({
    mutationFn: async (id: number) => await api.deletePrinter({ id }),
  });

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg lg:text-xl font-bold">Equipamentos</h3>
          <button
            type="button"
            className={btnPrimary}
            onClick={() => {
              setEqEditing(null);
              setEq({
                name: "", kind: "Impressora", brandModel: "", purchasePrice: "",
                purchaseDate: "", lifeYears: "5", residualValue: "",
                maintenanceYearly: "", energyWatts: "", hoursUsed: "",
              });
              setEqForm(true);
            }}
          >
            <Plus size={16} /> Cadastrar equipamento
          </button>
        </div>
        <p className="mb-3 text-sm lg:text-lg text-[var(--dim)]">
          A depreciação (desgaste), a manutenção e a energia de cada equipamento
          viram custo por hora e entram na ficha técnica dos produtos que usam
          a máquina.
        </p>
        {eqForm ? (
          <Card className="mb-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Nome">
                <input
                  {...FIELDS.saveEquipment.name}
                  className={inputCls}
                  value={eq.name}
                  placeholder="Ex.: Silhouette Cameo 4"
                  onChange={(e) => setEq({ ...eq, name: e.target.value })}
                />
              </Field>
              <Field label="Tipo">
                <select
                  className={inputCls}
                  value={eq.kind}
                  onChange={(e) => setEq({ ...eq, kind: e.target.value })}
                >
                  {EQUIPMENT_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Marca e modelo">
                <input
                  {...FIELDS.saveEquipment.brand_model}
                  className={inputCls}
                  value={eq.brandModel}
                  onChange={(e) => setEq({ ...eq, brandModel: e.target.value })}
                />
              </Field>
              <Field label="Valor de aquisição (R$)">
                <NumInput value={eq.purchasePrice} onChange={(v) => setEq({ ...eq, purchasePrice: v })} />
              </Field>
              <Field label="Data da compra">
                <input
                  type="date"
                  className={inputCls}
                  value={eq.purchaseDate}
                  onChange={(e) => setEq({ ...eq, purchaseDate: e.target.value })}
                />
              </Field>
              <Field label="Vida útil (anos)">
                <NumInput value={eq.lifeYears} onChange={(v) => setEq({ ...eq, lifeYears: v })} />
              </Field>
              <Field label="Valor residual (R$)">
                <NumInput value={eq.residualValue} onChange={(v) => setEq({ ...eq, residualValue: v })} />
              </Field>
              <Field label="Manutenção por ano (R$)">
                <NumInput value={eq.maintenanceYearly} onChange={(v) => setEq({ ...eq, maintenanceYearly: v })} />
              </Field>
              <Field label="Consumo de energia (watts)">
                <NumInput value={eq.energyWatts} onChange={(v) => setEq({ ...eq, energyWatts: v })} />
              </Field>
              <Field label="Horas de utilização">
                <NumInput value={eq.hoursUsed} onChange={(v) => setEq({ ...eq, hoursUsed: v })} />
              </Field>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className={btnPrimary}
                disabled={saveEq.isPending || !eq.name.trim()}
                onClick={() =>
                  saveEq.mutate({
                    ...(eqEditing ? { id: eqEditing.id } : {}),
                    name: eq.name,
                    kind: eq.kind,
                    brand_model: eq.brandModel,
                    purchase_price: parseNum(eq.purchasePrice),
                    purchase_date: eq.purchaseDate,
                    life_years: parseNum(eq.lifeYears) || 5,
                    residual_value: parseNum(eq.residualValue),
                    maintenance_yearly: parseNum(eq.maintenanceYearly),
                    energy_watts: parseNum(eq.energyWatts),
                    hours_used: parseNum(eq.hoursUsed),
                  })
                }
              >
                Salvar equipamento
              </button>
              <button type="button" className={btnGhost} onClick={() => setEqForm(false)}>
                Cancelar
              </button>
            </div>
          </Card>
        ) : null}
        {data.equipment.length === 0 && !eqForm ? (
          <EmptyState text="Nenhum equipamento cadastrado. Sem isso, o desgaste das máquinas fica fora do preço — e é aí que muita artesã perde dinheiro sem perceber." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.equipment.map((e) => (
              <Card key={e.id} className="flex flex-col">
                <h4 className="font-display font-bold">{e.name}</h4>
                <p className="text-xs lg:text-base text-[var(--dim)]">
                  {e.kind}
                  {e.brand_model ? ` · ${e.brand_model}` : ""}
                </p>
                <dl className="mt-3 space-y-1 text-sm lg:text-lg">
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Aquisição</dt>
                    <dd>{fmt(e.purchase_price)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Depreciação/mês</dt>
                    <dd>{fmt(equipmentDepreciationMonth(e))}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Custo por hora</dt>
                    <dd className="font-semibold">
                      {fmt(equipmentHourlyCost(e, data.settings))}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Horas de uso</dt>
                    <dd>{fmtQty(e.hours_used)} h</dd>
                  </div>
                </dl>
                <div className="mt-3 flex gap-1.5 border-t border-[var(--border)] pt-3">
                  <button
                    type="button"
                    className={btnGhost}
                    onClick={() => {
                      setEqEditing(e);
                      setEq({
                        name: e.name, kind: e.kind || "Outro",
                        brandModel: e.brand_model,
                        purchasePrice: numStr(e.purchase_price),
                        purchaseDate: e.purchase_date,
                        lifeYears: numStr(e.life_years) || "5",
                        residualValue: numStr(e.residual_value),
                        maintenanceYearly: numStr(e.maintenance_yearly),
                        energyWatts: numStr(e.energy_watts),
                        hoursUsed: numStr(e.hours_used),
                      });
                      setEqForm(true);
                    }}
                  >
                    <Pencil size={14} /> Editar
                  </button>
                  <ConfirmDelete onConfirm={() => delEq.mutate(e.id)} />
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display flex items-center gap-2 text-lg lg:text-xl font-bold">
            <PrinterIcon size={19} className="text-[var(--accent)]" />
            Impressoras e custo de impressão
          </h3>
          <button
            type="button"
            className={btnPrimary}
            onClick={() => {
              setPrEditing(null);
              setPr({
                name: "", brand: "", type: "Jato de tinta", inkType: "",
                refillCost: "", capacityMl: "", yieldPages: "",
              });
              setPrForm(true);
            }}
          >
            <Plus size={16} /> Cadastrar impressora
          </button>
        </div>
        <p className="mb-3 text-sm lg:text-lg text-[var(--dim)]">
          Cada impressora tem seu custo real por página (refil ÷ rendimento) —
          nada de valor genérico para todas.
        </p>
        {prForm ? (
          <Card className="mb-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Nome / modelo">
                <input
                  {...FIELDS.savePrinter.name}
                  className={inputCls}
                  value={pr.name}
                  placeholder="Ex.: Epson L3250"
                  onChange={(e) => setPr({ ...pr, name: e.target.value })}
                />
              </Field>
              <Field label="Marca">
                <input
                  {...FIELDS.savePrinter.brand}
                  className={inputCls}
                  value={pr.brand}
                  onChange={(e) => setPr({ ...pr, brand: e.target.value })}
                />
              </Field>
              <Field label="Tipo">
                <select
                  className={inputCls}
                  value={pr.type}
                  onChange={(e) => setPr({ ...pr, type: e.target.value })}
                >
                  {["Jato de tinta", "Laser", "Sublimação", "Tanque de tinta", "Outro"].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Tipo de tinta">
                <input
                  {...FIELDS.savePrinter.ink_type}
                  className={inputCls}
                  value={pr.inkType}
                  placeholder="Corante, pigmentada, sublimática, toner…"
                  onChange={(e) => setPr({ ...pr, inkType: e.target.value })}
                />
              </Field>
              <Field label="Valor do refil/kit (R$)">
                <NumInput value={pr.refillCost} onChange={(v) => setPr({ ...pr, refillCost: v })} />
              </Field>
              <Field label="Capacidade total (ml)">
                <NumInput value={pr.capacityMl} onChange={(v) => setPr({ ...pr, capacityMl: v })} />
              </Field>
              <Field label="Rendimento estimado (páginas)">
                <NumInput value={pr.yieldPages} onChange={(v) => setPr({ ...pr, yieldPages: v })} />
              </Field>
            </div>
            {parseNum(pr.yieldPages) > 0 ? (
              <p className="card-grad mt-3 rounded-xl p-3 text-sm lg:text-lg">
                Custo por página:{" "}
                <strong>
                  {fmt(parseNum(pr.refillCost) / parseNum(pr.yieldPages))}
                </strong>
                {parseNum(pr.capacityMl) > 0
                  ? ` · custo por ml: ${fmt(parseNum(pr.refillCost) / parseNum(pr.capacityMl))}`
                  : ""}
              </p>
            ) : null}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className={btnPrimary}
                disabled={savePr.isPending || !pr.name.trim()}
                onClick={() =>
                  savePr.mutate({
                    ...(prEditing ? { id: prEditing.id } : {}),
                    name: pr.name,
                    brand: pr.brand,
                    type: pr.type,
                    ink_type: pr.inkType,
                    refill_cost: parseNum(pr.refillCost),
                    capacity_ml: parseNum(pr.capacityMl),
                    yield_pages: parseNum(pr.yieldPages),
                  })
                }
              >
                Salvar impressora
              </button>
              <button type="button" className={btnGhost} onClick={() => setPrForm(false)}>
                Cancelar
              </button>
            </div>
          </Card>
        ) : null}
        {data.printers.length === 0 && !prForm ? (
          <EmptyState text="Nenhuma impressora cadastrada. Cadastre para o custo de tinta entrar certo em cada ficha técnica." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.printers.map((p) => (
              <Card key={p.id} className="flex flex-col">
                <h4 className="font-display font-bold">{p.name}</h4>
                <p className="text-xs lg:text-base text-[var(--dim)]">
                  {p.brand} {p.type ? `· ${p.type}` : ""}{" "}
                  {p.ink_type ? `· ${p.ink_type}` : ""}
                </p>
                <dl className="mt-3 space-y-1 text-sm lg:text-lg">
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Custo por página</dt>
                    <dd className="font-semibold">{fmt(printerCostPerPage(p))}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Custo por ml</dt>
                    <dd>{fmt(printerCostPerMl(p))}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--dim)]">Refil / rendimento</dt>
                    <dd>
                      {fmt(p.refill_cost)} / {fmtQty(p.yield_pages)} pág.
                    </dd>
                  </div>
                </dl>
                <div className="mt-3 flex gap-1.5 border-t border-[var(--border)] pt-3">
                  <button
                    type="button"
                    className={btnGhost}
                    onClick={() => {
                      setPrEditing(p);
                      setPr({
                        name: p.name, brand: p.brand, type: p.type || "Jato de tinta",
                        inkType: p.ink_type, refillCost: numStr(p.refill_cost),
                        capacityMl: numStr(p.capacity_ml),
                        yieldPages: numStr(p.yield_pages),
                      });
                      setPrForm(true);
                    }}
                  >
                    <Pencil size={14} /> Editar
                  </button>
                  <ConfirmDelete onConfirm={() => delPr.mutate(p.id)} />
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Despesas ---------- */

function ExpensesTab({ data }: { data: State }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"fixa" | "variavel">("fixa");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState("");

  const save = useMutation({
    mutationFn: async (args: Parameters<typeof api.saveExpense>[0]) =>
      await api.saveExpense(args),
    onSuccess: () => {
      setName("");
      setCategory("");
      setAmount("");
      setEditingId(null);
      setFormError("");
    },
  });
  const del = useMutation({
    mutationFn: async (id: number) => await api.deleteExpense({ id }),
  });
  const applyFixed = useMutation({
    mutationFn: async (args: Parameters<typeof api.saveSettings>[0]) =>
      await api.saveSettings(args),
  });

  const fixed = data.expenses.filter((e) => e.kind === "fixa");
  const variable = data.expenses.filter((e) => e.kind === "variavel");
  const fixedTotal = fixed.reduce((a, e) => a + e.amount, 0);
  const variableTotal = variable.reduce((a, e) => a + e.amount, 0);

  function list(title: string, items: typeof data.expenses) {
    return (
      <Card>
        <h4 className="font-display mb-2 text-base lg:text-lg font-bold">{title}</h4>
        {items.length === 0 ? (
          <p className="text-sm lg:text-lg text-[var(--dim)]">Nenhuma cadastrada.</p>
        ) : (
          <ul className="divide-y divide-[var(--border)] text-sm lg:text-lg">
            {items.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-2 py-2">
                <span>
                  <strong>{e.name}</strong>
                  {e.category ? (
                    <span className="text-[var(--dim)]"> · {e.category}</span>
                  ) : null}
                </span>
                <span className="flex items-center gap-1.5">
                  <strong>{fmt(e.amount)}</strong>
                  <button
                    type="button"
                    className={btnGhost}
                    aria-label={`Editar despesa ${e.name}`}
                    onClick={() => {
                      setEditingId(e.id);
                      setName(e.name);
                      setKind(e.kind as "fixa" | "variavel");
                      setCategory(e.category);
                      setAmount(numStr(e.amount));
                    }}
                  >
                    <Pencil size={13} />
                  </button>
                  <ConfirmDelete onConfirm={() => del.mutate(e.id)} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <Kpi label="Despesas fixas do mês" value={fmt(fixedTotal)} tone="amber" />
        <Kpi label="Despesas variáveis" value={fmt(variableTotal)} tone="pink" />
      </div>

      <Card>
        <h3 className="font-display mb-3 text-base lg:text-lg font-bold">
          {editingId ? "Editar despesa" : "Nova despesa"}
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Nome">
            <input
              {...FIELDS.saveExpense.name}
              className={inputCls}
              value={name}
              placeholder="Ex.: Aluguel, internet, MEI…"
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Tipo">
            <select
              className={inputCls}
              value={kind}
              onChange={(e) => setKind(e.target.value as "fixa" | "variavel")}
            >
              <option value="fixa">Fixa (todo mês)</option>
              <option value="variavel">Variável (por venda/período)</option>
            </select>
          </Field>
          <Field label="Categoria">
            <input
              {...FIELDS.saveExpense.category}
              className={inputCls}
              value={category}
              placeholder="Moradia, sistemas, taxas…"
              onChange={(e) => setCategory(e.target.value)}
            />
          </Field>
          <Field label="Valor (R$)">
            <NumInput value={amount} onChange={setAmount} />
          </Field>
        </div>
        {formError ? (
          <p className="mt-2 text-sm lg:text-lg text-[var(--red)]">{formError}</p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className={btnPrimary}
            disabled={save.isPending}
            onClick={() => {
              if (!name.trim()) {
                setFormError("Dê um nome à despesa para salvar.");
                return;
              }
              save.mutate({
                ...(editingId ? { id: editingId } : {}),
                name,
                kind,
                category,
                amount: parseNum(amount),
              });
            }}
          >
            {editingId ? "Salvar alterações" : "Adicionar despesa"}
          </button>
          {editingId ? (
            <button
              type="button"
              className={btnGhost}
              onClick={() => {
                setEditingId(null);
                setName("");
                setCategory("");
                setAmount("");
              }}
            >
              Cancelar edição
            </button>
          ) : null}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        {list("Despesas fixas", fixed)}
        {list("Despesas variáveis", variable)}
      </div>

      <Card className="card-grad">
        <h4 className="font-display text-base lg:text-lg font-bold">
          Rateio nos produtos — sem contar duas vezes
        </h4>
        <p className="mt-1 text-sm lg:text-lg text-[var(--dim)]">
          O rateio que entra no preço dos produtos é o valor de{" "}
          <strong>“Custos fixos mensais”</strong> em Configurações (hoje{" "}
          {fmt(data.settings.monthly_fixed_costs)}/mês), distribuído{" "}
          {data.settings.allocation_basis === "unidades"
            ? "por unidade produzida"
            : "por hora produtiva"}
          . As despesas acima servem ao controle financeiro do Início. Se o
          total das suas despesas fixas é o que deve entrar no preço, aplique
          com o botão abaixo — e não lance a mesma conta nos dois lugares.
        </p>
        <button
          type="button"
          className={`${btnPrimary} mt-3`}
          disabled={applyFixed.isPending || fixedTotal <= 0}
          onClick={() =>
            applyFixed.mutate({
              ...data.settings,
              monthly_fixed_costs: fixedTotal,
              atelier_location:
                data.settings.atelier_location === "fora" ? "fora" : "casa",
              allocation_basis:
                data.settings.allocation_basis === "unidades"
                  ? "unidades"
                  : "horas",
            })
          }
        >
          <Receipt size={15} /> Usar total das fixas ({fmt(fixedTotal)}) como
          custos fixos mensais
        </button>
      </Card>
    </div>
  );
}

/* ---------- Assistente Precifica ---------- */

function AssistantTab({ data }: { data: State }) {
  const [question, setQuestion] = useState("");
  const ask = useMutation({
    mutationFn: async (args: Parameters<typeof api.askAssistant>[0]) =>
      await api.askAssistant(args),
  });

  const local: { title: string; detail: string; severity: "info" | "atencao" | "critico" }[] = [];
  if (effectiveHourlyRate(data.settings) <= 0)
    local.push({
      title: "Seu salário ainda não está no preço",
      detail:
        "O valor da hora está zerado. Cadastre salário, encargos e horas produtivas em Configurações — sem isso, você trabalha de graça em toda peça.",
      severity: "critico",
    });
  if (data.settings.monthly_fixed_costs <= 0 && data.expenses.filter((e) => e.kind === "fixa").length === 0)
    local.push({
      title: "Despesas fixas fora da conta",
      detail:
        "Nenhum custo fixo mensal configurado (aluguel, internet, energia, MEI…). O rateio entra no preço em Configurações → Custos fixos.",
      severity: "atencao",
    });
  if (data.settings.energy_price <= 0 && data.equipment.length > 0)
    local.push({
      title: "Energia sem tarifa",
      detail:
        "Você tem equipamentos cadastrados, mas a tarifa de energia (R$/kWh) está zerada em Configurações — o custo de energia sai 0 da conta.",
      severity: "atencao",
    });
  for (const p of data.products) {
    if (p.items.filter((i) => i.material_id !== null).length === 0)
      local.push({
        title: `“${p.name}” sem materiais na ficha`,
        detail:
          "Produto sem nenhum material: o custo está incompleto e o preço sugerido não é confiável.",
        severity: "critico",
      });
    if (p.profit_pct < 15)
      local.push({
        title: `Margem baixa em “${p.name}”`,
        detail: `Margem de ${p.profit_pct}% — qualquer imprevisto (perda, desconto, taxa) pode transformar a venda em prejuízo.`,
        severity: "atencao",
      });
    if (p.sale_price > 0) {
      const b = breakdownForProduct(p, data.materials, data.settings, data.printers, data.equipment);
      if (b.price !== null && p.sale_price < b.price)
        local.push({
          title: `“${p.name}” vendido abaixo do recomendado`,
          detail: `Você pratica ${fmt(p.sale_price)} e o recomendado é ${fmt(b.price)} (custo ${fmt(b.unitCost)}). Reveja o preço ou os custos.`,
          severity: "critico",
        });
    }
  }
  for (const m of data.materials) {
    if (m.waste_pct >= 20)
      local.push({
        title: `Desperdício alto em ${m.name}`,
        detail: `${m.waste_pct}% de perda entra em todo produto que usa esse material. Vale revisar corte e aproveitamento.`,
        severity: "info",
      });
    if (stockStatus(m) === "falta")
      local.push({
        title: `${m.name} em falta`,
        detail: "Estoque zerado — veja a lista Preciso Comprar.",
        severity: "atencao",
      });
  }
  if (local.length === 0)
    local.push({
      title: "Tudo certo nos checks automáticos",
      detail:
        "Salário, custos fixos, fichas e margens parecem consistentes. Peça a análise com IA ao lado para uma revisão mais profunda dos seus números.",
      severity: "info",
    });

  function buildSummary(): string {
    const lines: string[] = [];
    const s = data.settings;
    lines.push(
      `Configurações: valor da hora ${fmt(effectiveHourlyRate(s))}; salário desejado ${fmt(s.salary_desired)} + encargos ${fmt(s.labor_charges)} + benefícios ${fmt(s.labor_benefits)}; horas produtivas/mês ${productiveHours(s)}; ateliê ${s.atelier_location === "casa" ? `em casa (só ${s.home_cost_pct}% das contas entram no custo)` : "fora de casa (100% das contas no custo)"}; custos fixos mensais ${fmt(s.monthly_fixed_costs)}, considerados no rateio ${fmt(effectiveFixedCosts(s))} (rateio por ${s.allocation_basis}); tarifa de energia ${fmt(s.energy_price)}/kWh; margens econômica ${s.eco_margin_pct}% e premium ${s.premium_margin_pct}%.`,
    );
    lines.push(
      `Despesas cadastradas: fixas ${fmt(data.expenses.filter((e) => e.kind === "fixa").reduce((a, e) => a + e.amount, 0))}/mês; variáveis ${fmt(data.expenses.filter((e) => e.kind === "variavel").reduce((a, e) => a + e.amount, 0))}.`,
    );
    lines.push(`Materiais (${data.materials.length}):`);
    for (const m of data.materials.slice(0, 30))
      lines.push(
        `- ${m.name}: custo ${fmt(materialCostPerUnit(m))}/${useUnitOf(m)}, desperdício ${m.waste_pct}%, estoque ${fmtQty(m.stock_qty)} (mín. ${fmtQty(m.min_stock)})`,
      );
    lines.push(`Produtos (${data.products.length}):`);
    for (const p of data.products.slice(0, 30)) {
      const b = breakdownForProduct(p, data.materials, s, data.printers, data.equipment);
      lines.push(
        `- ${p.name}: custo unitário ${fmt(b.unitCost)}, preço sugerido ${b.price !== null ? fmt(b.price) : "inválido"}, margem ${p.profit_pct}%, impostos ${p.tax_pct}%, taxas ${p.platform_pct}%, materiais na ficha ${p.items.filter((i) => i.material_id !== null).length}, tempo ${fmtQty(effectiveLaborMinutes(p))} min, impressão ${fmt(b.printCost)}, equipamentos ${fmt(b.equipmentCost)}, praticado ${p.sale_price > 0 ? fmt(p.sale_price) : "não informado"}`,
      );
    }
    lines.push(
      `Equipamentos: ${data.equipment.map((e) => `${e.name} (${fmt(equipmentHourlyCost(e, s))}/hora)`).join("; ") || "nenhum"}. Impressoras: ${data.printers.map((p) => `${p.name} (${fmt(printerCostPerPage(p))}/página)`).join("; ") || "nenhuma"}.`,
    );
    const active = data.sales.filter((v) => v.status !== "cancelada");
    lines.push(
      `Vendas registradas: ${active.length}, faturamento ${fmt(active.reduce((a, v) => a + saleRevenue(v), 0))}, lucro estimado ${fmt(active.reduce((a, v) => a + saleProfit(v), 0))}.`,
    );
    return lines.join("\n");
  }

  const sevCls = {
    info: "border-[var(--border)] bg-[var(--surface)]",
    atencao: "border-[var(--amber)] bg-[var(--amber-soft)]",
    critico: "border-[var(--red)] bg-[var(--red-soft)]",
  } as const;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Card>
        <h3 className="font-display mb-1 flex items-center gap-2 text-base lg:text-lg font-bold">
          <Sparkles size={18} className="text-[var(--accent)]" />
          Verificações automáticas dos seus dados
        </h3>
        <p className="mb-3 text-sm lg:text-lg text-[var(--dim)]">
          Feitas só com o que você cadastrou — nenhum valor inventado.
        </p>
        <ul className="space-y-2">
          {local.map((i, idx) => (
            <li key={idx} className={`rounded-xl border p-3 ${sevCls[i.severity]}`}>
              <p className="text-sm lg:text-lg font-bold">{i.title}</p>
              <p className="text-sm lg:text-lg text-[var(--dim)]">{i.detail}</p>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h3 className="font-display mb-1 text-base lg:text-lg font-bold">
          Pergunte ao Assistente Precifica (IA)
        </h3>
        <p className="mb-3 text-sm lg:text-lg text-[var(--dim)]">
          Ele analisa seus materiais, fichas, custos e vendas reais e aponta
          custos esquecidos, margens baixas e desperdícios. Se faltar dado, ele
          diz o que falta.
        </p>
        <Field label="Sua pergunta (opcional)">
          <input
            {...FIELDS.askAssistant.question}
            className={inputCls}
            value={question}
            placeholder="Ex.: Meu preço de agenda cobre todos os custos?"
            onChange={(e) => setQuestion(e.target.value)}
          />
        </Field>
        <button
          type="button"
          className={`${btnPrimary} mt-3 w-full`}
          disabled={ask.isPending}
          onClick={() =>
            ask.mutate({ summary: buildSummary(), question })
          }
        >
          <Sparkles size={16} />
          {ask.isPending ? "Analisando seus dados…" : "Analisar meus números com IA"}
        </button>
        {ask.isError ? (
          <p className="mt-3 text-sm lg:text-lg text-[var(--red)]">
            A análise com IA não respondeu agora. Tente de novo em instantes —
            as verificações automáticas ao lado continuam valendo.
          </p>
        ) : null}
        {ask.data ? (
          <ul className="mt-4 space-y-2">
            {ask.data.insights.map((i, idx) => (
              <li key={idx} className={`rounded-xl border p-3 ${sevCls[i.severity]}`}>
                <p className="text-sm lg:text-lg font-bold">{i.title}</p>
                <p className="text-sm lg:text-lg text-[var(--dim)]">{i.detail}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>
    </div>
  );
}

/* ---------- Configurações ---------- */

function SettingsTab({ data }: { data: State }) {
  const s = data.settings;
  const [form, setForm] = useState({
    companyName: s.company_name,
    salaryDesired: numStr(s.salary_desired),
    laborCharges: numStr(s.labor_charges),
    laborBenefits: numStr(s.labor_benefits),
    workDaysMonth: numStr(s.work_days_month) || "22",
    hoursPerDay: numStr(s.hours_per_day) || "8",
    productiveHoursMonth: numStr(s.productive_hours_month),
    monthlyFixedCosts: numStr(s.monthly_fixed_costs),
    atelierLocation: s.atelier_location || "casa",
    homeCostPct: numStr(s.home_cost_pct) || "30",
    allocationBasis: s.allocation_basis,
    monthlyUnitsEstimate: numStr(s.monthly_units_estimate),
    energyPrice: numStr(s.energy_price),
    defaultTaxPct: numStr(s.default_tax_pct),
    defaultPlatformPct: numStr(s.default_platform_pct),
    defaultFixedFee: numStr(s.default_fixed_fee),
    defaultProfitPct: numStr(s.default_profit_pct) || "30",
    ecoMarginPct: numStr(s.eco_margin_pct) || "20",
    premiumMarginPct: numStr(s.premium_margin_pct) || "50",
  });
  const [savedOk, setSavedOk] = useState(false);

  const save = useMutation({
    mutationFn: async (args: Parameters<typeof api.saveSettings>[0]) =>
      await api.saveSettings(args),
    onSuccess: () => setSavedOk(true),
  });
  const setLogo = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > 8_000_000)
        throw new Error("Foto muito grande: o limite é 8 MB por foto.");
      const { dataBase64, mimeType } = await fileToBase64(file);
      if (
        mimeType !== "image/jpeg" &&
        mimeType !== "image/png" &&
        mimeType !== "image/webp"
      )
        throw new Error("Use uma logo JPG, PNG ou WebP.");
      return await api.setLogo({
        data_base64: dataBase64,
        mime_type: mimeType as ImageMime,
      });
    },
  });
  const removeLogo = useMutation({
    mutationFn: async () => await api.removeLogo({}),
  });

  const prodHours =
    parseNum(form.productiveHoursMonth) > 0
      ? parseNum(form.productiveHoursMonth)
      : Math.max(1, parseNum(form.workDaysMonth) * parseNum(form.hoursPerDay));
  const monthlyLaborCost =
    parseNum(form.salaryDesired) +
    parseNum(form.laborCharges) +
    parseNum(form.laborBenefits);
  const hourly = prodHours > 0 ? monthlyLaborCost / prodHours : 0;

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
    setSavedOk(false);
  }

  function buildPayload(): Parameters<typeof api.saveSettings>[0] {
    return {
      company_name: form.companyName,
      hourly_rate: hourly,
      salary_desired: parseNum(form.salaryDesired),
      labor_charges: parseNum(form.laborCharges),
      labor_benefits: parseNum(form.laborBenefits),
      work_days_month: parseNum(form.workDaysMonth) || 22,
      hours_per_day: parseNum(form.hoursPerDay) || 8,
      productive_hours_month: parseNum(form.productiveHoursMonth),
      monthly_fixed_costs: parseNum(form.monthlyFixedCosts),
      atelier_location: form.atelierLocation as "casa" | "fora",
      home_cost_pct: Math.min(100, Math.max(0, parseNum(form.homeCostPct))),
      monthly_work_hours: prodHours,
      allocation_basis: form.allocationBasis as "horas" | "unidades",
      monthly_units_estimate: parseNum(form.monthlyUnitsEstimate),
      energy_price: parseNum(form.energyPrice),
      default_tax_pct: parseNum(form.defaultTaxPct),
      default_platform_pct: parseNum(form.defaultPlatformPct),
      default_fixed_fee: parseNum(form.defaultFixedFee),
      default_profit_pct: parseNum(form.defaultProfitPct),
      eco_margin_pct: parseNum(form.ecoMarginPct),
      premium_margin_pct: parseNum(form.premiumMarginPct),
    };
  }

  // Salvamento automático: parou de digitar, salvou — e já vale em tudo.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const t = setTimeout(() => save.mutate(buildPayload()), 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);

  return (
    <div className="space-y-5">
      <div className="card-grad rounded-[var(--radius)] p-4 text-sm lg:text-lg">
        <strong>Cadastre uma vez só.</strong> Salário, horas trabalhadas e
        produtivas, custos fixos, tarifa de energia e os padrões de taxas e
        margens ficam salvos aqui e entram{" "}
        <strong>automaticamente em todos os cálculos e precificações</strong>{" "}
        — você não digita de novo a cada produto. As alterações salvam
        sozinhas (e também pelo botão no fim da página) e todos os preços são
        recalculados na hora.
      </div>

      <Card>
        <h3 className="font-display mb-3 text-base lg:text-lg font-bold">Seu negócio</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nome da empresa / ateliê">
            <input
              {...FIELDS.saveSettings.company_name}
              className={inputCls}
              value={form.companyName}
              onChange={(e) => set("companyName", e.target.value)}
            />
          </Field>
          <Field label="Moeda">
            <input className={inputCls} value="Real brasileiro (R$)" readOnly />
          </Field>
        </div>
        <div className="mt-4 border-t border-[var(--border)] pt-4">
          <PhotoField
            imageUrl={data.settings.logo_url}
            busy={setLogo.isPending || removeLogo.isPending}
            label="Logo do negócio"
            onFile={(f) => setLogo.mutate(f)}
            onRemove={() => removeLogo.mutate()}
          />
          <p className="mt-1 text-xs lg:text-base text-[var(--dim)]">
            A logo aparece no cabeçalho de todos os PDFs: orçamentos, recibos,
            catálogo, fichas técnicas e relatórios.
          </p>
        </div>
      </Card>

      <Card>
        <h3 className="font-display mb-1 text-base lg:text-lg font-bold">
          Mão de obra — o seu salário entra no preço
        </h3>
        <p className="mb-3 text-sm lg:text-lg text-[var(--dim)]">
          Valor da hora = (salário + encargos + benefícios) ÷ horas produtivas
          do mês. Trabalhar em casa não significa trabalhar de graça.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Salário mensal desejado / pró-labore (R$)">
            <NumInput value={form.salaryDesired} onChange={(v) => set("salaryDesired", v)} />
          </Field>
          <Field label="Encargos trabalhistas (R$/mês)">
            <NumInput value={form.laborCharges} onChange={(v) => set("laborCharges", v)} />
          </Field>
          <Field label="Benefícios (R$/mês)">
            <NumInput value={form.laborBenefits} onChange={(v) => set("laborBenefits", v)} />
          </Field>
          <Field label="Dias trabalhados por mês">
            <NumInput value={form.workDaysMonth} onChange={(v) => set("workDaysMonth", v)} />
          </Field>
          <Field label="Horas trabalhadas por dia">
            <NumInput value={form.hoursPerDay} onChange={(v) => set("hoursPerDay", v)} />
          </Field>
          <Field
            label="Horas produtivas reais por mês"
            hint="Opcional: descontando pausas e administrativo. Vazio = dias × horas."
          >
            <NumInput value={form.productiveHoursMonth} onChange={(v) => set("productiveHoursMonth", v)} />
          </Field>
        </div>
        <p className="card-grad mt-3 rounded-xl p-3 text-sm lg:text-lg">
          Custo mensal da mão de obra: <strong>{fmt(monthlyLaborCost)}</strong> ÷{" "}
          {fmtQty(prodHours)} h produtivas ={" "}
          <strong className="text-[var(--accent-strong)]">
            valor da hora {fmt(hourly)}
          </strong>
        </p>
      </Card>

      <Card>
        <h3 className="font-display mb-3 text-base lg:text-lg font-bold">
          Custos fixos, rateio e energia
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Custos fixos mensais (R$)" hint="Aluguel, internet, energia, MEI, sistemas… Este total é rateado nos produtos.">
            <NumInput value={form.monthlyFixedCosts} onChange={(v) => set("monthlyFixedCosts", v)} />
          </Field>
          <Field
            label="Onde fica o ateliê?"
            hint="Em casa, só um percentual das contas da casa entra no custo do produto; fora de casa, entra 100%"
          >
            <select
              className={inputCls}
              value={form.atelierLocation}
              onChange={(e) => set("atelierLocation", e.target.value)}
            >
              <option value="casa">Em casa</option>
              <option value="fora">Fora de casa (ponto / sala comercial)</option>
            </select>
          </Field>
          {form.atelierLocation === "casa" ? (
            <Field
              label="Percentual das contas da casa no custo (%)"
              hint="Luz, água e outros custos da casa: só este percentual entra em cima do produto"
            >
              <NumInput value={form.homeCostPct} onChange={(v) => set("homeCostPct", v)} />
            </Field>
          ) : null}
          <Field label="Critério de rateio">
            <select
              className={inputCls}
              value={form.allocationBasis}
              onChange={(e) => set("allocationBasis", e.target.value)}
            >
              <option value="horas">Por horas produtivas</option>
              <option value="unidades">Por unidades produzidas</option>
            </select>
          </Field>
          <Field
            label="Unidades produzidas por mês (estimativa)"
            hint="Usado quando o rateio é por unidades"
          >
            <NumInput value={form.monthlyUnitsEstimate} onChange={(v) => set("monthlyUnitsEstimate", v)} />
          </Field>
          <Field label="Tarifa de energia (R$/kWh)" hint="Está na sua conta de luz; entra no custo dos equipamentos">
            <NumInput value={form.energyPrice} onChange={(v) => set("energyPrice", v)} />
          </Field>
        </div>
        <p className="card-grad mt-3 rounded-xl p-3 text-sm lg:text-lg">
          {form.atelierLocation === "casa" ? (
            <>
              Ateliê em casa: entram no rateio{" "}
              <strong>
                {fmt(
                  (parseNum(form.monthlyFixedCosts) *
                    Math.min(100, Math.max(0, parseNum(form.homeCostPct)))) /
                    100,
                )}
                /mês
              </strong>{" "}
              — {form.homeCostPct || "0"}% dos custos fixos de{" "}
              {fmt(parseNum(form.monthlyFixedCosts))} (luz, água e demais
              contas da casa).
            </>
          ) : (
            <>
              Ateliê fora de casa: entram no rateio{" "}
              <strong>{fmt(parseNum(form.monthlyFixedCosts))}/mês</strong> —
              100% dos custos fixos.
            </>
          )}
        </p>
        <p className="mt-2 text-xs lg:text-base text-[var(--dim)]">
          Cuidado para não contar duas vezes: se a energia já está nos custos
          fixos rateados, não a lance de novo como custo separado do produto.
        </p>
      </Card>

      <Card>
        <h3 className="font-display mb-3 text-base lg:text-lg font-bold">
          Padrões de precificação
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Margem de lucro padrão (%)">
            <NumInput value={form.defaultProfitPct} onChange={(v) => set("defaultProfitPct", v)} />
          </Field>
          <Field label="Imposto padrão (%)">
            <NumInput value={form.defaultTaxPct} onChange={(v) => set("defaultTaxPct", v)} />
          </Field>
          <Field label="Taxa plataforma/cartão padrão (%)">
            <NumInput value={form.defaultPlatformPct} onChange={(v) => set("defaultPlatformPct", v)} />
          </Field>
          <Field label="Taxa fixa padrão (R$)">
            <NumInput value={form.defaultFixedFee} onChange={(v) => set("defaultFixedFee", v)} />
          </Field>
          <Field label="Margem do preço econômico (%)" hint="Sua escolha — não é regra de mercado">
            <NumInput value={form.ecoMarginPct} onChange={(v) => set("ecoMarginPct", v)} />
          </Field>
          <Field label="Margem do preço premium (%)" hint="Sua escolha — não é regra de mercado">
            <NumInput value={form.premiumMarginPct} onChange={(v) => set("premiumMarginPct", v)} />
          </Field>
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={btnPrimary}
          disabled={save.isPending}
          onClick={() => save.mutate(buildPayload())}
        >
          Salvar configurações
        </button>
        {save.isPending ? (
          <span className="text-sm lg:text-lg text-[var(--dim)]">Salvando…</span>
        ) : savedOk ? (
          <span className="flex items-center gap-1.5 text-sm lg:text-lg text-[var(--green)]">
            <CheckCircle2 size={16} /> Salvo — já vale em todos os cálculos e
            precificações, sem digitar de novo.
          </span>
        ) : (
          <span className="text-sm lg:text-lg text-[var(--dim)]">
            Salvamento automático ativo: parou de digitar, salvou.
          </span>
        )}
      </div>

      <Card>
        <h3 className="font-display mb-2 flex items-center gap-2 text-base lg:text-lg font-bold">
          <Receipt size={17} className="text-[var(--accent)]" />
          Relatórios e exportação
        </h3>
        <p className="text-sm lg:text-lg text-[var(--dim)]">
          Tudo sai em PDF com a sua logo: catálogo com as fotos dos produtos e
          relatórios na aba Catálogo e PDF, orçamentos na aba Orçamentos,
          recibo de cada venda na aba Vendas, ficha técnica de cada produto na
          aba Produtos e a lista de compras na aba Preciso Comprar. O CSV
          continua disponível nas abas Estoque, Preciso Comprar e Vendas.
        </p>
      </Card>
    </div>
  );
}


export function App({ onClose }: { onClose?: () => void }) {
  // Quando o aplicativo abre a partir de um botão da WiseMagic, o App passa
  // onClose e esta barra aparece no topo para voltar à plataforma. No uso
  // isolado (sem onClose) o aplicativo abre exatamente como no espaço.
  return (
    <QueryClientProvider client={queryClient}>
      {onClose ? (
        <div className="sticky top-0 z-50 flex items-center gap-3 border-b border-white/10 bg-black/95 px-3 py-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 px-4 py-2 text-sm lg:text-lg font-bold text-white hover:bg-white/10"
          >
            ← Voltar
          </button>
          <span className="text-xs lg:text-base font-bold uppercase tracking-wider text-white/60">
            WiseMagic
          </span>
        </div>
      ) : null}
      <AppInner />
    </QueryClientProvider>
  );
}
