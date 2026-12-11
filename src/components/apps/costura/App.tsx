import "./theme.css";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryClient } from "../../../lib/space-client";
import { SafeAreaTopScrim, fileToBase64, setFailureNoticeText } from "../../../lib/space-client";
import {
ArrowLeft, ArrowRight, BookOpen, Calculator, Camera, Check, ChevronRight, Copy,
Eraser, FileText, ImagePlus, ListChecks, Package, Pencil, Play, Plus,
Scissors, Search, Send, Tag, Trash2, TriangleAlert, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { TemplateGrid } from "../../studio/panels/TemplatePanel";
import type { Template, TemplatePart } from "../../../lib/studio/types";
import { PRECIFIQ_IMPORT_KEY, type ImportacaoDoCostura } from "../../../lib/precifiq-handoff";
import { actionFields } from "../../../lib/space-fields";
import type { Actions } from "../../../../server/apps/costura/actions";
import {
buildVars, computeCutParts, computeSupplies, expandPieces, fmt,
moldOutlineTransform, nestPieces, parseRecipe, round2, type CutPart, type NestResult, type Part,
type PlacedPiece, type Recipe, type Supply,
} from "./engine";
import { buildShapePath } from "../../../lib/studio/templates";
import { useLibrary } from "../../../lib/studio/library-store";
import { downloadFichaPdf } from "./pdf";
import { CASA_PRINCESA_PHOTO as casaPrincesaFoto } from "./seed-photo";

const FIELDS = actionFields<typeof Actions>();

setFailureNoticeText((error) => {
  const msg = error instanceof Error ? error.message : "";
  return msg ? `Não deu certo: ${msg}` : "Não deu certo. Tente de novo em instantes.";
});

export const CATEGORIES = ["Necessaires", "Estojos", "Bolsinhas", "Bolsas", "Acessórios"];
const SHAPES = ["retangular", "quadrada", "trapezoidal", "personalizado"];
const SUPPLY_UNITS = ["cm", "m", "un", "folhas"];

// Materiais que uma peça de costura costuma gastar, com o consumo por peça
// de exemplo da receita técnica. A pessoa toca para adicionar e ajusta a
// quantidade — é assim que o app sabe o gasto total de material da peça.
const SUPPLY_PRESETS: Supply[] = [
  { name: "Zíper", qtyPerUnit: 30, unit: "cm", roll: true, safetyPct: 10, where: "" },
  { name: "Cursor", qtyPerUnit: 1, unit: "un", roll: false, safetyPct: 0, where: "" },
  { name: "Folha A4 (sublimação)", qtyPerUnit: 1, unit: "folhas", roll: false, safetyPct: 0, where: "" },
  { name: "Tactel", qtyPerUnit: 1, unit: "folhas", roll: false, safetyPct: 0, where: "" },
  { name: "Nylon 600", qtyPerUnit: 1, unit: "folhas", roll: false, safetyPct: 0, where: "" },
  { name: "Napa", qtyPerUnit: 1, unit: "folhas", roll: false, safetyPct: 0, where: "" },
  { name: "EVA", qtyPerUnit: 1, unit: "folhas", roll: false, safetyPct: 0, where: "" },
  { name: "Tecido", qtyPerUnit: 50, unit: "cm", roll: true, safetyPct: 10, where: "" },
  { name: "Viés", qtyPerUnit: 60, unit: "cm", roll: true, safetyPct: 10, where: "" },
  { name: "Viés de gorgurão", qtyPerUnit: 1, unit: "m", roll: true, safetyPct: 0, where: "" },
  { name: "Vivo", qtyPerUnit: 30, unit: "cm", roll: true, safetyPct: 10, where: "" },
  { name: "Elástico", qtyPerUnit: 20, unit: "cm", roll: true, safetyPct: 10, where: "" },
  { name: "Alça", qtyPerUnit: 40, unit: "cm", roll: true, safetyPct: 10, where: "" },
  { name: "Etiqueta", qtyPerUnit: 1, unit: "un", roll: false, safetyPct: 0, where: "" },
  { name: "Botão", qtyPerUnit: 1, unit: "un", roll: false, safetyPct: 0, where: "" },
  { name: "Argola", qtyPerUnit: 1, unit: "un", roll: false, safetyPct: 0, where: "" },
  { name: "Mosquetão", qtyPerUnit: 1, unit: "un", roll: false, safetyPct: 0, where: "" },
  { name: "Velcro", qtyPerUnit: 10, unit: "cm", roll: true, safetyPct: 10, where: "" },
];

function SupplyQuickAdd({
  supplies, onAdd,
}: {
  supplies: Supply[];
  onAdd: (s: Supply) => void;
}) {
  const present = new Set(supplies.map((s) => s.name.trim().toLowerCase()));
  const available = SUPPLY_PRESETS.filter((p) => !present.has(p.name.toLowerCase()));
  return (
    <div>
      <p className="mb-2 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase lg:text-sm">
        Adicionar rápido — toque no material que a peça gasta
      </p>
      <div className="flex flex-wrap gap-2">
        {available.map((p) => (
          <button
            key={p.name}
            type="button"
            aria-label={`Adicionar ${p.name}`}
            onClick={() => onAdd({ ...p })}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--accent)] bg-[#b79cff14] px-3.5 py-1.5 text-sm font-semibold text-[var(--text)] transition active:scale-[0.97] lg:text-base"
          >
            <Plus size={15} /> {p.name}
            <span className="text-xs font-normal text-[var(--dim)] lg:text-sm">{fmt(p.qtyPerUnit)} {p.unit}</span>
          </button>
        ))}
        <button
          type="button"
          aria-label="Adicionar outro aviamento"
          onClick={() => onAdd({ name: "Novo aviamento", qtyPerUnit: 1, unit: "un", roll: false, safetyPct: 0, where: "" })}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-dashed border-[var(--border)] px-3.5 py-1.5 text-sm font-semibold text-[var(--dim)] transition active:scale-[0.97] lg:text-base"
        >
          <Plus size={15} /> Outro aviamento
        </button>
      </div>
    </div>
  );
}
type PatternRow = ApiResponse<typeof api, "listPatterns">["patterns"][number];
type StockRow = ApiResponse<typeof api, "listStock">["items"][number];
type PlanRow = ApiResponse<typeof api, "listPlans">["plans"][number];

type Screen =
  | { kind: "home" }
  | { kind: "nova" }
  | { kind: "detail"; id: number }
  | { kind: "editor"; id: number | null }
  | { kind: "flow"; id: number }
  | { kind: "ficha"; id: number }
  | { kind: "production" }
  | { kind: "stock" };

// ------------------------------------------------------------------ UI bits

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    rascunho: { label: "Rascunho", cls: "bg-[#35304d] text-[#c9c2dd]" },
    testado: { label: "Testado", cls: "bg-[#57451a] text-[#ffd479]" },
    validado: { label: "Validado", cls: "bg-[#1d4d33] text-[#7be0a3]" },
  };
  const s = map[status] ?? map["rascunho"]!;
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold lg:text-sm ${s.cls}`}>{s.label}</span>;
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="font-display mt-6 mb-2 text-lg text-[var(--text)]">{children}</h3>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold tracking-wide text-[var(--dim)] uppercase lg:text-sm">{label}</span>
      {children}
    </label>
  );
}

const inputCls =
  "w-full rounded-[10px] border border-[var(--border)] bg-[#171423] px-3 py-2 text-[15px] text-[var(--text)] outline-none focus:border-[var(--accent)]";

function NumInput({
  label, value, onChange, step = 0.5, min = 0,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
}) {
  return (
    <Field label={label}>
      <input
        aria-label={label}
        className={inputCls}
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
      />
    </Field>
  );
}

function PrimaryBtn({
  children, onClick, disabled, className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`grad-bg inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[15px] font-bold text-white shadow-lg shadow-fuchsia-900/30 transition active:scale-[0.98] disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}

function GhostBtn({
  children, onClick, disabled, className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface2)] px-4 py-2 text-sm font-semibold text-[var(--text)] transition active:scale-[0.98] disabled:opacity-40 lg:text-base ${className}`}
    >
      {children}
    </button>
  );
}

function BackBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <button
        type="button"
        aria-label="Voltar"
        onClick={onBack}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
      >
        <ArrowLeft size={19} />
      </button>
      <h2 className="font-display min-w-0 flex-1 truncate text-[22px] leading-tight">{title}</h2>
    </div>
  );
}

function isCasaPrincesa(p: PatternRow): boolean {
  return p.name.includes("Casa da Princesa");
}

function patternImage(p: PatternRow): string | null {
  if (p.imageUrl) return p.imageUrl;
  // A foto real da bolsinha casinha que a Artes enviou acompanha o app
  // enquanto ela não é gravada no armazenamento da peça.
  if (isCasaPrincesa(p)) return casaPrincesaFoto;
  return null;
}

function convertQty(qty: number, fromUnit: string, toUnit: string): number | null {
  if (fromUnit === toUnit) return qty;
  if (fromUnit === "cm" && toUnit === "m") return qty / 100;
  if (fromUnit === "m" && toUnit === "cm") return qty * 100;
  return null;
}

/** Quanto do estoque cobre uma necessidade (mesmo nome, unidade conversível). */
function stockCover(stock: StockRow[], name: string, unit: string): number {
  let total = 0;
  for (const s of stock) {
    if (s.name.trim().toLowerCase() !== name.trim().toLowerCase()) continue;
    const converted = convertQty(s.quantity, s.unit, unit);
    if (converted !== null) total += converted;
  }
  return total;
}

// ------------------------------------------------------------------ Nest SVG

/** Divide o nome da peça em até duas linhas equilibradas para caber dentro do molde. */
function splitLabel(name: string): string[] {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words;
  let best: [string, string] | null = null;
  for (let i = 1; i < words.length; i += 1) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    if (!best || Math.abs(a.length - b.length) < Math.abs(best[0].length - best[1].length)) best = [a, b];
  }
  return best ? [best[0], best[1]] : words;
}

/** Divide o nome da peça em até n linhas equilibradas para caber dentro do molde. */
function splitLabelN(name: string, n: number): string[] {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length < n) return words;
  const total = words.reduce((a, w) => a + w.length, 0) + (words.length - 1);
  const alvo = total / n;
  const linhas: string[] = [];
  let atual = "";
  for (const w of words) {
    const tentativa = atual ? `${atual} ${w}` : w;
    if (atual && tentativa.length > alvo && linhas.length < n - 1) {
      linhas.push(atual);
      atual = w;
    } else {
      atual = tentativa;
    }
  }
  linhas.push(atual);
  return linhas;
}

/** Nome e selo de quantidade dentro de um molde no plano de corte. Some quando não cabe. */
function PieceLabel({ p }: { p: PlacedPiece }) {
  // O texto gira junto com a peça: o espaço horizontal dele é o lado maior do molde.
  const tw = p.rotated ? p.h : p.w;
  const th = p.rotated ? p.w : p.h;
  // Letra em negrito é mais larga que a conta antiga (0,55): com 0,68 o
  // nome cabe de verdade dentro do molde e não gruda no desenho do lado.
  const larguraLetra = 0.68;
  // Altura máxima por linha, por número de linhas (o selo de quantidade
  // também precisa caber na altura do molde).
  const tetoAltura = [0.34, 0.22, 0.16];
  let lines: string[] | null = null;
  let fs = 0;
  for (let n = 1; n <= 3; n += 1) {
    const tentativa = n === 1 ? [p.name] : n === 2 ? splitLabel(p.name) : splitLabelN(p.name, 3);
    if (tentativa.length !== n) continue;
    const maxLen = Math.max(...tentativa.map((l) => l.length), 1);
    const f = Math.min(5.5, tw * 0.3, th * tetoAltura[n - 1], (tw * 0.92) / (maxLen * larguraLetra));
    if (f >= 2) {
      lines = tentativa;
      fs = f;
      break;
    }
  }
  if (!lines) return null;
  const lineH = fs * 1.15;
  const nameH = lines.length * lineH;
  const showBadge = th >= 12 && tw >= 8;
  const badgeH = 4.6;
  const gap = 1.6;
  const totalH = nameH + (showBadge ? gap + badgeH : 0);
  const nameTop = -totalH / 2;
  const badgeY = nameTop + nameH + gap;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  return (
    <g transform={p.rotated ? `translate(${cx} ${cy}) rotate(90)` : `translate(${cx} ${cy})`}>
      {lines.map((line, i) => (
        <text
          key={i}
          y={nameTop + lineH * (i + 0.5)}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={fs}
          fontWeight={700}
          fill="#241f38"
        >
          {line}
        </text>
      ))}
      {showBadge && (
        <g>
          <rect x={-4} y={badgeY} width={8} height={badgeH} rx={2.3} fill="#ff7ac3" />
          <text y={badgeY + badgeH / 2} textAnchor="middle" dominantBaseline="central" fontSize={3} fontWeight={700} fill="#241f38">
            {p.perUnit}×
          </text>
        </g>
      )}
    </g>
  );
}

/**
 * Plano de corte: os moldes com o formato de verdade, organizados no
 * tecido, com o nome e a quantidade em cada peça, as medidas do tecido e
 * o resumo embaixo. Sem quadrados pontilhados e sem cor por material. A
 * parte que veio de um gabarito desenha o contorno exato do molde; a parte
 * digitada à mão (sem contorno) desenha o retângulo da medida, como antes.
 * `medidasFora` são as medidas das partes que não entram no desenho (ex.:
 * o painel 125 × 38 cm): aparecem só escritas no resumo, sem quadrado.
 */
export function NestSvg({ nest, fabricWidth, unit, pieceName, qty, medidasFora }: {
  nest: NestResult; fabricWidth: number; unit: string; pieceName?: string; qty?: number;
  medidasFora?: { name: string; w: number; h: number; perUnit: number }[];
}) {
  const idPrefix = useId().replace(/:/g, "");
  if (!nest.ok || nest.placed.length === 0) return null;
  const height = Math.max(nest.usedLength, 1);
  const productionQty = Math.max(1, qty ?? 1);
  // Resumo por parte: quantas peças no plano e quantas por peça pronta.
  const summary: { name: string; w: number; h: number; total: number; perUnit: number }[] = [];
  for (const p of nest.placed) {
    const found = summary.find((s) => s.name === p.name && s.w === p.w && s.h === p.h);
    if (found) found.total += 1;
    else summary.push({ name: p.name, w: p.w, h: p.h, total: 1, perUnit: p.perUnit });
  }
  // Resumo das medidas que não entram no desenho (ex.: o painel), com o
  // total do lote: a quantidade por peça vezes a quantidade de peças.
  const resumoFora: { name: string; w: number; h: number; total: number; perUnit: number }[] = [];
  for (const m of medidasFora ?? []) {
    const found = resumoFora.find((s) => s.name === m.name && s.w === m.w && s.h === m.h);
    if (found) found.total += m.perUnit * productionQty;
    else resumoFora.push({ name: m.name, w: m.w, h: m.h, total: m.perUnit * productionQty, perUnit: m.perUnit });
  }
  return (
    <div className="overflow-hidden rounded-[10px] border border-[var(--border)] bg-[#171423] p-2">
      {pieceName && (
        <p className="mb-2 text-center">
          <span className="grad-bg inline-block rounded-full px-4 py-1 text-sm font-bold text-white lg:text-base">
            Plano de Corte – {productionQty} {pieceName}
          </span>
        </p>
      )}
      <svg viewBox={`0 0 ${fabricWidth} ${height}`} className="w-full" role="img" aria-label="Plano de corte com os moldes">
        <defs>
          {nest.placed.map((p, i) => (
            <clipPath key={i} id={`${idPrefix}-corte-${i}`}>
              <rect x={p.x} y={p.y} width={p.w} height={p.h} />
            </clipPath>
          ))}
        </defs>
        <rect x={0} y={0} width={fabricWidth} height={height} fill="#241f38" stroke="#574e7d" strokeWidth={0.4} />
        {nest.placed.map((p, i) => {
          const t = p.outlineD ? moldOutlineTransform(p.x, p.y, p.w, p.h, p.rotated, p.outlineVb) : null;
          return (
            <g key={i}>
              {t && p.outlineD ? (
                <path d={p.outlineD} transform={t} fill="#efeaf7" stroke="#8f86ad" strokeWidth={0.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              ) : (
                <rect x={p.x} y={p.y} width={p.w} height={p.h} fill="#efeaf7" stroke="#8f86ad" strokeWidth={0.5} />
              )}
              <g clipPath={`url(#${idPrefix}-corte-${i})`}>
                <PieceLabel p={p} />
              </g>
            </g>
          );
        })}
      </svg>
      <p className="mt-1 text-center text-sm font-bold text-[var(--text)] lg:text-base">
        Corte organizado: {fmt(fabricWidth)} × {fmt(nest.usedLength)} {unit} para {productionQty} {productionQty === 1 ? "peça" : "peças"}
      </p>
      <p className="text-center text-xs text-[var(--dim)] lg:text-sm">Essa é a medida que vale para comprar o tecido.</p>
      <div className="mt-2 space-y-0.5 border-t border-[var(--border)] pt-2">
        {summary.map((s, i) => (
          <p key={i} className="flex items-baseline justify-between gap-2 text-[13px] lg:text-sm">
            <span className="min-w-0 font-semibold">
              {s.name} <span className="font-normal text-[var(--dim)]">{fmt(s.w)} × {fmt(s.h)} {unit}</span>
            </span>
            <span className="shrink-0">
              {s.total} peças <span className="text-[var(--dim)]">({s.perUnit} por peça)</span>
            </span>
          </p>
        ))}
        {resumoFora.length > 0 && (
          <>
            <p className="pt-1 text-[13px] font-bold lg:text-sm">Painel — só a medida (não entra no desenho):</p>
            {resumoFora.map((s, i) => (
              <p key={i} className="flex items-baseline justify-between gap-2 text-[13px] lg:text-sm">
                <span className="min-w-0 font-semibold">
                  {s.name} <span className="font-normal text-[var(--dim)]">{fmt(s.w)} × {fmt(s.h)} {unit}</span>
                </span>
                <span className="shrink-0">
                  {s.total} peças <span className="text-[var(--dim)]">({s.perUnit} por peça)</span>
                </span>
              </p>
            ))}
          </>
        )}
        {pieceName && (
          <p className="mt-2 rounded-[10px] bg-[#b79cff14] px-3 py-2 text-center text-sm font-semibold lg:text-base">
            Com esse plano você faz {productionQty} {pieceName} com o mínimo de desperdício.
          </p>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Home

function Home({
  patterns, go,
}: {
  patterns: PatternRow[];
  go: (s: Screen) => void;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string>("Todas");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const delMut = useMutation({
    mutationFn: async (id: number) => await api.deletePattern({ id }),
    onSuccess: () => {
      setDeletingId(null);
      queryClient.invalidateQueries({ queryKey: ["patterns"] });
    },
  });
  const filtered = patterns.filter((p) => {
    if (filter !== "Todas" && p.category !== filter) return false;
    if (search.trim() && !p.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  return (
    <div>
      <div className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] px-4 py-5">
        <h2 className="font-display text-[30px] leading-none">
          Cálculo de <span className="grad-text">material</span>
        </h2>
        <p className="mt-1.5 text-sm text-[var(--dim)] lg:text-base">
          Cadastre a peça com a sua foto e saiba quanto material ela gasta: tecido, aviamentos e o que falta comprar.
        </p>
      </div>

      <button
        type="button"
        onClick={() => go({ kind: "nova" })}
        className="grad-bg mt-4 flex w-full items-center gap-3.5 rounded-[18px] p-4 text-left text-white shadow-lg shadow-fuchsia-900/30 transition active:scale-[0.99]"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20">
          <Camera size={24} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-bold">Calcular a minha peça</span>
          <span className="block text-[13px] text-white/85">
            Envie a foto da peça que você vai costurar e calcule corte, consumo e aproveitamento.
          </span>
        </span>
        <ChevronRight size={20} className="shrink-0" />
      </button>

      <div className="relative mt-4">
        <Search size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-[var(--dim)]" />
        <input
          aria-label="Buscar peça"
          className={`${inputCls} pl-10`}
          placeholder="Buscar peça…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {["Todas", ...CATEGORIES].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setFilter(c)}
            className={`min-h-[44px] rounded-full px-4 text-sm font-semibold transition ${
              filter === c ? "grad-bg text-white" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Lista de peças: 1 coluna no celular, 2 no computador. */}
      <div className="mt-5 space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
        {patterns.length === 0 ? (
          <div className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
            <p className="text-[15px] font-semibold">Nenhuma peça cadastrada ainda</p>
            <p className="mx-auto mt-1 max-w-[300px] text-sm text-[var(--dim)] lg:text-base">
              Toque em “Calcular a minha peça”, envie a foto da peça que você vai costurar e descubra o gasto de material dela.
            </p>
            <PrimaryBtn className="mt-4" onClick={() => go({ kind: "nova" })}>
              <Camera size={17} /> Enviar a foto da minha peça
            </PrimaryBtn>
          </div>
        ) : filtered.length === 0 ? (
          <p className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-5 text-center text-sm text-[var(--dim)] lg:text-base">
            Nenhuma peça encontrada nesta busca.
          </p>
        ) : null}
        {filtered.map((p) => {
          const recipe = parseRecipe(p.recipe);
          return (
            <div
              key={p.id}
              className="relative rounded-[14px] border border-[var(--border)] bg-[var(--surface)]"
            >
              <button
                type="button"
                onClick={() => go({ kind: "detail", id: p.id })}
                className="flex w-full gap-3 p-3 pr-14 text-left transition active:scale-[0.99]"
              >
                {patternImage(p) ? (
                  <img src={patternImage(p)!} alt={`Foto de ${p.name}`} className="h-[74px] w-[74px] shrink-0 rounded-[10px] object-cover" />
                ) : (
                  <span className="flex h-[74px] w-[74px] shrink-0 flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-[var(--border)] bg-[var(--surface2)] text-[var(--dim)]">
                    <Camera size={20} />
                    <span className="text-[10px] font-semibold">sem foto</span>
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[16px] font-bold">{p.name}</span>
                    <StatusBadge status={p.status} />
                  </span>
                  <span className="mt-0.5 block truncate text-[13px] text-[var(--dim)]">
                    {p.category} · {recipe.parts.length} partes · receita v{p.version}
                  </span>
                  <span className="mt-1 flex gap-2">
                    {p.origin === "biblioteca" ? (
                      <span className="rounded-full bg-[#b79cff22] px-2 py-0.5 text-[11px] font-bold text-[var(--accent)]">DEMONSTRATIVO</span>
                    ) : (
                      <span className="rounded-full bg-[#ff7ac322] px-2 py-0.5 text-[11px] font-bold text-[var(--accent2)]">MEU MOLDE</span>
                    )}
                  </span>
                </span>
              </button>
              {deletingId === p.id ? (
                <span className="absolute top-2 right-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Confirmar exclusão de ${p.name}`}
                    onClick={() => delMut.mutate(p.id)}
                    disabled={delMut.isPending}
                    className="flex min-h-[44px] items-center gap-1 rounded-full bg-[#ff547022] px-2.5 text-[12px] font-bold text-[#ff9db1] transition active:scale-95 disabled:opacity-50"
                  >
                    <Trash2 size={14} /> Excluir?
                  </button>
                  <button
                    type="button"
                    aria-label="Cancelar exclusão"
                    onClick={() => setDeletingId(null)}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface2)] text-[var(--dim)] transition active:scale-95"
                  >
                    <X size={15} />
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  aria-label={`Excluir ${p.name}`}
                  onClick={() => setDeletingId(p.id)}
                  className="absolute top-2 right-2 flex h-11 w-11 items-center justify-center rounded-full text-[#ff9db1] transition active:scale-95"
                >
                  <Trash2 size={18} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Detail

function Detail({
  pattern, go, back,
}: {
  pattern: PatternRow;
  go: (s: Screen) => void;
  back: () => void;
}) {
  const queryClient = useQueryClient();
  const recipe = useMemo(() => parseRecipe(pattern.recipe), [pattern.recipe]);
  const vars = useMemo(() => buildVars(recipe.params, pattern.seamMargin, pattern.finishMargin), [recipe, pattern]);
  const cutParts = useMemo(() => computeCutParts(recipe.parts, vars), [recipe, vars]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["patterns"] });
  const statusMut = useMutation({
    mutationFn: async (status: "rascunho" | "testado" | "validado") =>
      await api.setPatternStatus({ id: pattern.id, status }),
    onSuccess: invalidate,
  });
  const dupMut = useMutation({
    mutationFn: async () => await api.duplicatePattern({ id: pattern.id }),
    onSuccess: (r) => {
      invalidate();
      go({ kind: "detail", id: r.id });
    },
  });
  const delMut = useMutation({
    mutationFn: async () => await api.deletePattern({ id: pattern.id }),
    onSuccess: () => {
      invalidate();
      back();
    },
  });
  const uploadMut = useMutation({
    mutationFn: async (file: File) => {
      const { dataBase64, mimeType } = await fileToBase64(file);
      return await api.uploadPatternImage({ id: pattern.id, dataBase64, mimeType });
    },
    onSuccess: invalidate,
  });
  const removeImgMut = useMutation({
    mutationFn: async () => await api.removePatternImage({ id: pattern.id }),
    onSuccess: invalidate,
  });

  return (
    <div>
      <BackBar title={pattern.name} onBack={back} />
      {!patternImage(pattern) && (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploadMut.isPending}
          className="mb-4 flex w-full flex-col items-center gap-2 rounded-[16px] border-2 border-dashed border-[var(--accent)] bg-[#b79cff14] px-4 py-6 text-center transition active:scale-[0.99] disabled:opacity-50"
        >
          <span className="grad-bg flex h-12 w-12 items-center justify-center rounded-full text-white">
            <Camera size={23} />
          </span>
          <span className="text-[16px] font-bold">Envie a foto desta peça</span>
          <span className="max-w-[280px] text-[13px] text-[var(--dim)]">
            É a foto da peça real que vai ser calculada — ela aparece aqui, no cálculo e na ficha.
          </span>
          {uploadMut.isPending && <span className="text-[13px] font-semibold text-[var(--accent)]">Enviando…</span>}
        </button>
      )}
      {patternImage(pattern) ? (
        <div className="relative overflow-hidden rounded-[16px]">
          <img src={patternImage(pattern)!} alt={`Foto de ${pattern.name}`} className="h-52 w-full object-cover sm:h-64" />
          <div className="absolute top-3 left-3 flex gap-2">
            <StatusBadge status={pattern.status} />
            {pattern.origin === "biblioteca" && (
              <span className="rounded-full bg-[#12101acc] px-2.5 py-0.5 text-xs font-bold text-[var(--accent)] lg:text-sm">MODELO DEMONSTRATIVO</span>
            )}
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <StatusBadge status={pattern.status} />
          {pattern.origin === "biblioteca" && (
            <span className="rounded-full bg-[#b79cff22] px-2.5 py-0.5 text-xs font-bold text-[var(--accent)] lg:text-sm">MODELO DEMONSTRATIVO</span>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <GhostBtn onClick={() => fileRef.current?.click()} disabled={uploadMut.isPending}>
          <ImagePlus size={16} /> {pattern.imageUrl ? "Trocar foto" : "Enviar foto"}
        </GhostBtn>
        {pattern.imageUrl && (
          <GhostBtn onClick={() => removeImgMut.mutate()} disabled={removeImgMut.isPending}>
            <Eraser size={16} /> Remover foto
          </GhostBtn>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          aria-label="Enviar foto da peça"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) uploadMut.mutate(f);
            e.target.value = "";
          }}
        />
      </div>

      {pattern.description && <p className="mt-4 text-[15px] leading-relaxed text-[#ddd7ee]">{pattern.description}</p>}

      <div className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3 lg:text-base">
        {[
          ["Categoria", pattern.category],
          ["Construção", pattern.constructionType || "—"],
          ["Tecido", pattern.fabricType || "—"],
          ["Estampa", pattern.printDirection || "—"],
          ["Reforços", pattern.reinforcements || "—"],
          ["Unidade", pattern.unit],
          ["Receita", `v${pattern.version}`],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
            <span className="block text-[11px] font-bold tracking-wide text-[var(--dim)] uppercase">{k}</span>
            <span className="block font-semibold break-words [overflow-wrap:anywhere]">{v}</span>
          </div>
        ))}
      </div>

      <SectionTitle>Medidas finais da receita</SectionTitle>
      {recipe.params.length === 0 ? (
        <p className="text-sm text-[var(--dim)] lg:text-base">Nenhum parâmetro cadastrado.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {recipe.params.map((p) => (
            <span key={p.key} className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm lg:text-base">
              {p.label || p.key}: <strong>{fmt(p.value)} {pattern.unit}</strong>
            </span>
          ))}
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm lg:text-base">
            Margem de costura: <strong>{fmt(pattern.seamMargin)} {pattern.unit}</strong>
          </span>
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm lg:text-base">
            Margem de acabamento: <strong>{fmt(pattern.finishMargin)} {pattern.unit}</strong>
          </span>
        </div>
      )}

      <SectionTitle>Partes de corte (1 peça, medidas calculadas)</SectionTitle>
      <div className="space-y-2">
        {cutParts.map((cp, i) => (
          <div key={i} className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-bold">{cp.part.name}</span>
              <span className="text-sm text-[var(--dim)] lg:text-base">
                {cp.part.material || "—"} · {cp.part.qty}× por peça
              </span>
            </div>
            {cp.cutL !== null && cp.cutW !== null ? (
              <p className="mt-1 text-[15px]">
                Cortar <strong className="text-[var(--accent)]">{fmt(cp.cutL)} × {fmt(cp.cutW)} {pattern.unit}</strong>
                <span className="block text-xs text-[var(--dim)] lg:text-sm">
                  {cp.part.formulaL} = {fmt(cp.cutL)} · {cp.part.formulaW} = {fmt(cp.cutW)}
                  {cp.part.allowRotate ? " · pode girar no encaixe" : " · sentido do fio fixo"}
                </span>
              </p>
            ) : (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-[#ffd479] lg:text-base">
                <TriangleAlert size={15} /> {cp.errorL ?? cp.errorW}
              </p>
            )}
            {cp.part.notes && <p className="mt-1 text-xs text-[var(--dim)] lg:text-sm">{cp.part.notes}</p>}
          </div>
        ))}
        {recipe.parts.length === 0 && <p className="text-sm text-[var(--dim)] lg:text-base">Nenhuma parte cadastrada nesta receita.</p>}
      </div>

      <SectionTitle>Aviamentos por peça</SectionTitle>
      {recipe.supplies.length === 0 ? (
        <p className="text-sm text-[var(--dim)] lg:text-base">
          Nenhum material cadastrado: sem zíper, cursor, viés e o resto, o cálculo não sabe o gasto desta peça.
          Adicione na etapa Consumo do cálculo, na tela de nova peça ou editando a receita.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {recipe.supplies.map((s, i) => (
            <li key={i} className="flex justify-between gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm lg:text-base">
              <span className="min-w-0 flex-1 font-semibold break-words">
                {s.name}
                {s.where.trim() && <span className="block text-xs font-normal text-[var(--dim)] lg:text-sm">onde vai: {s.where}</span>}
              </span>
              <span className="shrink-0 text-right text-[var(--dim)]">
                {fmt(s.qtyPerUnit)} {s.unit}{s.roll ? ` · rolo/metro (+${fmt(s.safetyPct)}% segurança)` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}

      <SectionTitle>Instruções</SectionTitle>
      <p className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3 text-sm whitespace-pre-wrap text-[#ddd7ee] lg:text-base">
        {pattern.instructions.trim() ? pattern.instructions : "Sem instruções cadastradas nesta receita. Edite o molde para escrever o passo a passo."}
      </p>

      <SectionTitle>Validação</SectionTitle>
      <div className="flex flex-wrap gap-2">
        {pattern.status !== "testado" && pattern.status !== "validado" && (
          <GhostBtn onClick={() => statusMut.mutate("testado")} disabled={statusMut.isPending}>
            <Check size={16} /> Marcar como testado
          </GhostBtn>
        )}
        {pattern.status === "testado" && (
          <GhostBtn onClick={() => statusMut.mutate("validado")} disabled={statusMut.isPending}>
            <Check size={16} /> Marcar como validado
          </GhostBtn>
        )}
        {pattern.status !== "rascunho" && (
          <GhostBtn onClick={() => statusMut.mutate("rascunho")} disabled={statusMut.isPending}>
            Voltar para rascunho
          </GhostBtn>
        )}
      </div>
      <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">
        Marque como testado depois de costurar uma peça de amostra e conferir as medidas. Só marque como validado quando a receita estiver conferida e aprovada.
      </p>

      {recipe.history.length > 0 && (
        <>
          <SectionTitle>Histórico da receita</SectionTitle>
          <ul className="space-y-1 text-sm text-[var(--dim)] lg:text-base">
            {[...recipe.history].reverse().slice(0, 8).map((h, i) => (
              <li key={i}>
                v{h.version} · {new Date(h.at).toLocaleDateString("pt-BR")} — {h.note}
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-7 grid gap-2 sm:grid-cols-2">
        <PrimaryBtn onClick={() => go({ kind: "flow", id: pattern.id })}>
          <Calculator size={18} /> Calcular produção
        </PrimaryBtn>
        <PrimaryBtn onClick={() => go({ kind: "ficha", id: pattern.id })}>
          <FileText size={18} /> Ficha técnica e PDF
        </PrimaryBtn>
        <GhostBtn onClick={() => go({ kind: "editor", id: pattern.id })}>
          <Pencil size={16} /> Editar receita
        </GhostBtn>
        <GhostBtn onClick={() => dupMut.mutate()} disabled={dupMut.isPending}>
          <Copy size={16} /> Duplicar como meu molde
        </GhostBtn>
      </div>

      <div className="mt-6 border-t border-[var(--border)] pt-4">
        {confirmDelete ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[#ff9db1] lg:text-base">Excluir esta peça para sempre?</span>
            <GhostBtn onClick={() => delMut.mutate()} disabled={delMut.isPending}>
              <Trash2 size={16} /> Sim, excluir
            </GhostBtn>
            <GhostBtn onClick={() => setConfirmDelete(false)}>Cancelar</GhostBtn>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#ff9db1] lg:text-base">
            <Trash2 size={16} /> Excluir peça
          </button>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Nova peça (a foto vem primeiro)

function PhotoStart({
  go, back,
}: {
  go: (s: Screen) => void;
  back: () => void;
}) {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[0] ?? "Necessaires");
  const [picked, setPicked] = useState<Supply[]>([]);
  const [nameError, setNameError] = useState("");
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const createMut = useMutation({
    mutationFn: async () => {
      const base = emptyForm();
      const created = await api.createPattern({
        name: name.trim(),
        category,
        description: base.description,
        constructionType: base.constructionType,
        unit: base.unit,
        status: base.status,
        fabricType: base.fabricType,
        printDirection: base.printDirection,
        reinforcements: base.reinforcements,
        instructions: base.instructions,
        seamMargin: base.seamMargin,
        finishMargin: base.finishMargin,
        minutesPerUnit: base.minutesPerUnit,
        recipe: { ...base.recipe, supplies: picked },
      });
      if (file) {
        const { dataBase64, mimeType } = await fileToBase64(file);
        await api.uploadPatternImage({ id: created.id, dataBase64, mimeType });
      }
      return created.id;
    },
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ["patterns"] });
      go({ kind: "flow", id });
    },
    onError: (e) => setSaveError(e instanceof Error ? e.message : "Não deu certo. Tente de novo."),
  });

  const start = () => {
    setSaveError("");
    if (!name.trim()) {
      setNameError("Dê um nome à sua peça para continuar.");
      return;
    }
    setNameError("");
    createMut.mutate();
  };

  return (
    <div>
      <BackBar title="Calcular a minha peça" onBack={back} />
      <p className="mb-4 text-sm text-[var(--dim)] lg:text-base">
        Comece pela foto: é a sua peça, com a sua foto, que vai ser calculada — tecido, aviamentos e aproveitamento.
      </p>

      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="block w-full overflow-hidden rounded-[16px] text-left transition active:scale-[0.99]"
        aria-label="Enviar a foto da peça"
      >
        {preview ? (
          <span className="relative block">
            <img src={preview} alt="Foto da sua peça" className="h-56 w-full object-cover" />
            <span className="absolute right-3 bottom-3 rounded-full bg-[#12101acc] px-3 py-1.5 text-xs font-bold text-white lg:text-sm">
              Toque para trocar a foto
            </span>
          </span>
        ) : (
          <span className="flex flex-col items-center gap-2 border-2 border-dashed border-[var(--accent)] bg-[#b79cff14] px-4 py-10 text-center">
            <span className="grad-bg flex h-14 w-14 items-center justify-center rounded-full text-white">
              <Camera size={26} />
            </span>
            <span className="text-[17px] font-bold">Envie a foto da sua peça</span>
            <span className="text-[13px] text-[var(--dim)]">Da galeria ou da câmera · JPG, PNG ou WebP</span>
          </span>
        )}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        aria-label="Foto da peça"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setFile(f);
          e.target.value = "";
        }}
      />
      {!file && (
        <p className="mt-2 text-[13px] text-[var(--dim)]">
          Sem foto também dá para continuar — você pode enviar depois, na tela da peça.
        </p>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label="Nome da peça *">
          <input
            {...FIELDS.createPattern.name}
            aria-label="Nome da peça"
            className={inputCls}
            value={name}
            placeholder="Ex.: Necessaire da Ana"
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Categoria">
          <select
            {...FIELDS.createPattern.category}
            aria-label="Categoria da peça"
            className={inputCls}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </Field>
      </div>
      <div className="mt-1">
        <SectionTitle>O que esta peça gasta?</SectionTitle>
        <p className="mb-3 text-sm text-[var(--dim)] lg:text-base">
          Toque nos materiais que a peça usa — zíper, cursor, viés, elástico… — e ajuste quanto cada peça gasta.
          É com esta lista que o app calcula o gasto total de material.
        </p>
        {picked.length > 0 && (
          <div className="mb-3 space-y-2">
            {picked.map((s, i) => (
              <div key={i} className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <div className="flex items-center gap-2">
                  <input
                    {...FIELDS.createPattern.recipe.supplies.name}
                    aria-label={`Nome do material ${i + 1}`}
                    className={`${inputCls} flex-1 font-semibold`}
                    value={s.name}
                    placeholder="Nome do material"
                    onChange={(e) => setPicked((ps) => ps.map((p, j) => (j === i ? { ...p, name: e.target.value } : p)))}
                  />
                  <button
                    type="button"
                    aria-label={`Remover ${s.name || `material ${i + 1}`}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center text-[#ff9db1]"
                    onClick={() => setPicked((ps) => ps.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    {...FIELDS.createPattern.recipe.supplies.qtyPerUnit}
                    aria-label={`Quantidade de ${s.name || `material ${i + 1}`} por peça`}
                    className={`${inputCls} w-24 text-center`}
                    type="number"
                    step={1}
                    value={s.qtyPerUnit}
                    onChange={(e) => setPicked((ps) => ps.map((p, j) => (j === i ? { ...p, qtyPerUnit: Number(e.target.value) } : p)))}
                  />
                  <select
                    aria-label={`Unidade de ${s.name || `material ${i + 1}`}`}
                    className={`${inputCls} w-auto flex-1`}
                    value={s.unit}
                    onChange={(e) => setPicked((ps) => ps.map((p, j) => (j === i ? { ...p, unit: e.target.value } : p)))}
                  >
                    {SUPPLY_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                  <span className="text-sm text-[var(--dim)] lg:text-base">por peça</span>
                </div>
                <input
                  {...FIELDS.createPattern.recipe.supplies.where}
                  aria-label={`Onde vai ${s.name || `o material ${i + 1}`}`}
                  className={`${inputCls} mt-2`}
                  value={s.where}
                  placeholder="Onde vai? Ex.: em cima da tampa, embaixo, por dentro…"
                  onChange={(e) => setPicked((ps) => ps.map((p, j) => (j === i ? { ...p, where: e.target.value } : p)))}
                />
              </div>
            ))}
          </div>
        )}
        <SupplyQuickAdd supplies={picked} onAdd={(s) => setPicked((ps) => [...ps, s])} />
      </div>

      {nameError && <p className="mt-2 text-sm font-semibold text-[#ff9db1] lg:text-base">{nameError}</p>}
      {saveError && <p className="mt-2 text-sm font-semibold text-[#ff9db1] lg:text-base">{saveError}</p>}

      <div className="mt-5 grid gap-2 pb-2">
        <PrimaryBtn onClick={start} disabled={createMut.isPending}>
          <Calculator size={18} /> {createMut.isPending ? "Salvando…" : "Salvar e calcular o material"}
        </PrimaryBtn>
        <GhostBtn onClick={() => go({ kind: "editor", id: null })}>
          <Pencil size={16} /> Montar a receita completa no editor
        </GhostBtn>
      </div>
      <p className="text-xs text-[var(--dim)] lg:text-sm">
        A peça nasce com uma receita inicial de painéis (frente e costas). No cálculo e no editor você ajusta medidas,
        partes, margens e aviamentos até ficar do seu jeito.
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ Editor

type PatternForm = {
  name: string;
  category: string;
  description: string;
  constructionType: string;
  unit: string;
  status: "rascunho" | "testado" | "validado";
  fabricType: string;
  printDirection: string;
  reinforcements: string;
  instructions: string;
  seamMargin: number;
  finishMargin: number;
  minutesPerUnit: number | null;
  recipe: Recipe;
};

// ------------------------------------------------- Puxar molde do Estúdio
//
// A galeria é a mesma do Estúdio de Moldes ("Escolha um gabarito"): busca,
// botõezinhos de categoria e todos os moldes em cartões, com a miniatura e
// a medida. A galeria é só para ver e escolher — o clique puxa SÓ aquele
// gabarito, com todas as partes dele juntas, com as medidas certas do
// Estúdio (em mm) convertidas para cm. Nunca puxa todos os moldes de uma
// vez. O Costura já organiza o corte e calcula tudo para o lote quando a
// pessoa põe a quantidade — o cálculo por lote já existia, o novo aqui é
// só puxar.

/** Nota que o puxar do Estúdio grava nas partes: marca as partes que vieram de um molde. */
const NOTA_MOLDE = "Do Estúdio de Moldes";

/** Formato do Costura a partir do formato paramétrico do Estúdio. */
function formaCostura(part: TemplatePart): string {
  const base = (part.shape as { base?: string } | undefined)?.base;
  if (base === "trapezoid") return "trapezoidal";
  if (base === "rect") {
    return round2(part.w / 10) === round2(part.h / 10) ? "quadrada" : "retangular";
  }
  // Curva, círculo ou sem formato conhecido: entra no encaixe como estimativa.
  return "personalizado";
}

/**
 * Converte as partes de UM gabarito em partes de corte do Costura. O molde
 * já traz a medida real (mm → cm); a fórmula vira o número mesmo, para o
 * corte sair com a medida certa do molde. A pessoa só completa o material
 * de cada parte — Tactel, Nylon 600, Napa, EVA… — e salva a receita.
 */
function gabaritoParaPartes(t: Template): Part[] {
  const lista = Array.isArray(t.parts) ? t.parts : [];
  const partes: Part[] = [];
  const usados = new Set<string>();
  for (const p of lista) {
    const comp = round2(p.w / 10);
    const larg = round2(p.h / 10);
    if (!(comp > 0) || !(larg > 0)) continue;
    let nome = lista.length === 1 ? t.name : p.name;
    if (usados.has(nome.trim().toLowerCase())) {
      let n = 2;
      while (usados.has(`${nome} (${n})`.trim().toLowerCase())) n += 1;
      nome = `${nome} (${n})`;
    }
    usados.add(nome.trim().toLowerCase());
    // O formato de verdade viaja junto com a parte: o contorno exato do
    // gabarito (o `d` do Estúdio, em mm), para o plano de corte desenhar o
    // molde com o formato real — não um retângulo. Sem `d`, reconstrói do
    // formato paramétrico; sem nenhum dos dois, a parte fica sem contorno
    // e o plano desenha o retângulo da medida, como antes. O tamanho é o
    // exato do molde; o Costura não mede nada, só calcula o corte.
    const outlineD = p.d?.trim()
      ? p.d.trim()
      : p.shape
        ? buildShapePath(p.shape, p.w, p.h)
        : undefined;
    partes.push({
      name: nome,
      material: "",
      qty: 1,
      shape: formaCostura(p),
      formulaL: String(comp),
      formulaW: String(larg),
      allowRotate: true,
      notes: NOTA_MOLDE,
      // A marca do gabarito viaja junto com a parte: mesmo que o contorno
      // se perca ao salvar, dá para buscar o desenho de verdade de novo na
      // biblioteca do Estúdio ao abrir o cálculo, pelo id.
      templateId: t.id,
      templatePartId: p.id,
      ...(outlineD ? { outlineD, outlineVb: p.vb ?? [0, 0, p.w, p.h] } : {}),
    });
  }
  return partes;
}

/**
 * Converte as partes de VÁRIOS gabaritos (o "Enviar todos" de uma pasta,
 * ex.: todas as peças da Bolsa Baú) em partes de corte, com o nome sem
 * repetir entre gabaritos: se dois gabaritos têm parte com o mesmo nome,
 * o segundo vira "Nome (2)".
 */
function templatesParaPartes(templates: Template[]): Part[] {
  const partes: Part[] = [];
  const usados = new Set<string>();
  for (const t of templates) {
    for (const p of gabaritoParaPartes(t)) {
      let nome = p.name;
      if (usados.has(nome.trim().toLowerCase())) {
        let n = 2;
        while (usados.has(`${nome} (${n})`.trim().toLowerCase())) n += 1;
        nome = `${nome} (${n})`;
      }
      usados.add(nome.trim().toLowerCase());
      partes.push({ ...p, name: nome });
    }
  }
  return partes;
}

/**
 * Identidade de uma parte puxada do molde: nome + medidas. Dois gabaritos
 * com o mesmo nome (ex.: as duas PAREDE da casinha) são partes diferentes
 * quando a medida difere — só o nome igual não é duplicado.
 */
function chaveParteMolde(p: Part): string {
  return `${p.name.trim().toLowerCase()}|${p.formulaL}|${p.formulaW}`;
}

/**
 * Mesma parte do molde no painel? Acha a parte que o puxar está trazendo
 * de novo, para ajustar a quantidade dela em vez de ignorar ou duplicar
 * a linha:
 * 1) mesma origem no Estúdio (marca do gabarito e da parte dentro dele);
 * 2) mesmo nome e mesma medida — a definição de duplicado;
 * 3) partes salvas antes da marca: o nome pode ter ganho "(2)" no puxar
 * da pasta — mesmo nome base, mesma medida e mesma nota de molde.
 */
function mesmaParteMolde(existente: Part, nova: Part): boolean {
  if (nova.templateId && nova.templatePartId && existente.templateId && existente.templatePartId) {
    return existente.templateId === nova.templateId && existente.templatePartId === nova.templatePartId;
  }
  if (chaveParteMolde(existente) === chaveParteMolde(nova)) return true;
  return existente.notes.trim() === NOTA_MOLDE && nova.notes.trim() === NOTA_MOLDE
    && nomeBaseMolde(existente.name) === nomeBaseMolde(nova.name)
    && existente.formulaL === nova.formulaL && existente.formulaW === nova.formulaW;
}

export type ResultadoPuxar = {
  /** Linhas novas que entram no painel. */
  adicionadas: Part[];
  /** Índice no painel original -> parte com a quantidade ajustada e/ou o contorno curado. */
  atualizadas: Map<number, Part>;
  /** Partes que já estavam no painel com a mesma quantidade — nada mudou. */
  duplicadas: number;
  /** Partes que tiveram a quantidade ajustada: nome e a quantidade nova. */
  ajustadas: { nome: string; qty: number }[];
  /** Partes que ganharam o contorno de verdade de volta. */
  curadas: number;
  /** Partes novas que não couberam no limite de 60 por peça. */
  sobraram: number;
  /** Avisos para mostrar para a artesã. */
  avisos: string[];
};

/**
 * Puxar um molde para o painel, sem estado: decide o que entra, o que
 * ajusta e o que já estava lá. A quantidade da prévia é a quantidade por
 * peça que a parte tem que ter no painel:
 * - parte que ainda não está no painel entra com essa quantidade;
 * - parte que já está no painel fica com essa quantidade (é assim que a
 *   artesã duplica uma parte puxando de novo e marcando "Duplicar esta
 *   peça": 1× vira 2×). Puxar de novo com a mesma quantidade não muda
 *   nada e avisa — o "Enviar todos" sem querer não duplica tudo.
 * O limite do servidor é 60 partes por peça. Só grava na peça quando ela
 * apertar "Salvar estas partes na peça".
 */
function aplicarPuxarMolde(atual: Part[], novas: Part[], nomeMolde: string): ResultadoPuxar {
  const nomesUsados = new Set(atual.map((p) => p.name.trim().toLowerCase()));
  // Espelho do painel para achar as partes que já estão lá. As partes
  // novas deste puxar NÃO entram aqui: dois gabaritos iguais na mesma
  // pasta continuam entrando como duas linhas ("Nome" e "Nome (2)").
  const lista: Part[] = [...atual];
  const paraAdicionar: Part[] = [];
  const atualizadas = new Map<number, Part>();
  const ajustadas: { nome: string; qty: number }[] = [];
  let duplicadas = 0;
  let curadas = 0;
  for (const p of novas) {
    const idx = lista.findIndex((ex) => mesmaParteMolde(ex, p));
    if (idx >= 0) {
      const antiga = lista[idx];
      // Cura o contorno de partes que foram salvas sem ele (o servidor
      // tirava o outlineD ao salvar, antes da correção): puxar o molde de
      // novo devolve o desenho certo.
      let base = antiga;
      if (p.outlineD && !antiga.outlineD) {
        base = { ...antiga, outlineD: p.outlineD, outlineVb: p.outlineVb, templateId: p.templateId, templatePartId: p.templatePartId };
        curadas += 1;
      }
      if (base.qty !== p.qty) {
        const novaParte = { ...base, qty: p.qty };
        atualizadas.set(idx, novaParte);
        lista[idx] = novaParte;
        ajustadas.push({ nome: antiga.name, qty: p.qty });
      } else {
        duplicadas += 1;
        if (base !== antiga) atualizadas.set(idx, base);
        lista[idx] = base;
      }
      continue;
    }
    let nome = p.name;
    if (nomesUsados.has(nome.trim().toLowerCase())) {
      let n = 2;
      while (nomesUsados.has(`${nome} (${n})`.trim().toLowerCase())) n += 1;
      nome = `${nome} (${n})`;
    }
    nomesUsados.add(nome.trim().toLowerCase());
    paraAdicionar.push({ ...p, name: nome });
  }
  const espaco = Math.max(0, 60 - atual.length);
  const adicionadas = paraAdicionar.slice(0, espaco);
  const sobraram = paraAdicionar.length - adicionadas.length;
  const avisos: string[] = [];
  if (adicionadas.length > 0) {
    avisos.push(
      `O molde "${nomeMolde}" entrou no painel: ${adicionadas.length} ${adicionadas.length === 1 ? "parte" : "partes"} com as medidas certas. Confira o material de cada parte e salve na peça.`,
    );
  }
  if (ajustadas.length > 0) {
    avisos.push(
      `Quantidade ajustada no painel: ${ajustadas.map((a) => `${a.nome} agora ${a.qty}× por peça`).join("; ")}. Salve na peça para valer nos próximos cálculos.`,
    );
  }
  if (curadas > 0) {
    avisos.push(
      `O desenho de ${curadas} ${curadas === 1 ? "parte" : "partes"} voltou com o formato de verdade do molde — salve na peça para valer nos próximos cálculos.`,
    );
  }
  if (duplicadas > 0 && adicionadas.length === 0 && ajustadas.length === 0) {
    avisos.push("Todas as partes desse molde já estavam no painel — nada foi duplicado.");
  } else if (duplicadas > 0) {
    avisos.push(`${duplicadas} ${duplicadas === 1 ? "parte já estava" : "partes já estavam"} no painel e não ${duplicadas === 1 ? "entrou" : "entraram"} de novo.`);
  }
  if (sobraram > 0) {
    avisos.push(`Só couberam ${adicionadas.length} de ${paraAdicionar.length} partes (limite de 60 partes por peça).`);
  }
  return { adicionadas, atualizadas, duplicadas, ajustadas, curadas, sobraram, avisos };
}

/** Quantidade por peça que a artesã marcou para cada parte de molde, guardada por molde e por parte no navegador: é o padrão do puxar — a casinha inteira já vem com cada parede 2×, o telhado 1× e o fundo 1×, sem regra só para a casinha. */
const CHAVE_QTD_MOLDE = "wisemagic:costura:qtdMolde:v1";
function lerQtdMolde(): Record<string, number> {
  try {
    const raw = localStorage.getItem(CHAVE_QTD_MOLDE);
    const obj = raw ? (JSON.parse(raw) as unknown) : {};
    return obj && typeof obj === "object" ? (obj as Record<string, number>) : {};
  } catch {
    return {};
  }
}
function guardarQtdMolde(qtys: Record<string, number>): void {
  try {
    localStorage.setItem(CHAVE_QTD_MOLDE, JSON.stringify(qtys));
  } catch {
    // Sem armazenamento no navegador, o puxar segue com 1×.
  }
}
function chaveQtdMolde(p: Part): string | null {
  return p.templateId && p.templatePartId ? `${p.templateId}:${p.templatePartId}` : null;
}

function PuxarMoldePanel({
  onClose, onImport,
}: {
  onClose: () => void;
  onImport: (nomeMolde: string, partes: Part[]) => void;
}) {
  const [selecionado, setSelecionado] = useState<Template | null>(null);
  const [modoTodos, setModoTodos] = useState(false);
  const [todosInfo, setTodosInfo] = useState<{ cat: string; list: Template[]; allInCat: Template[] } | null>(null);
  const [qtys, setQtys] = useState<number[]>([]);

  // A galeria avisa qual pasta está aberta e quais moldes ela tem — só
  // atualiza quando a pasta ou a lista muda, para não entrar em loop.
  // O "Enviar todos" usa a pasta inteira (allInCat), não só o que a busca
  // está mostrando: se a pessoa digitou algo no "Buscar molde…", o botão
  // continua puxando todos os gabaritos da pasta.
  const handleListChange = useCallback((info: { cat: string; list: Template[]; allInCat: Template[] }) => {
    setTodosInfo((prev) => {
      const mesmoIds = prev !== null && prev.cat === info.cat && prev.allInCat.length === info.allInCat.length &&
        prev.allInCat.every((t, i) => t.id === info.allInCat[i].id);
      return mesmoIds ? prev : info;
    });
  }, []);

  const previewBase = useMemo(() => {
    if (modoTodos && todosInfo && todosInfo.allInCat.length > 0) return templatesParaPartes(todosInfo.allInCat);
    if (selecionado) return gabaritoParaPartes(selecionado);
    return [];
  }, [modoTodos, todosInfo, selecionado]);
  // O padrão do puxar já é a bolsa inteira: a quantidade que a artesã
  // marcou para cada parte deste molde fica guardada (por molde e por
  // parte) e já vem marcada na prévia — cada parede da casinha 2×, o
  // telhado 1× e o fundo 1×, sem regra só para a casinha. Sem nada
  // guardado ainda, começa com 1× e ela marca uma vez.
  const qtysPadrao = useMemo(() => {
    const mem = lerQtdMolde();
    return previewBase.map((p) => {
      const k = chaveQtdMolde(p);
      return k && (mem[k] ?? 1) > 1 ? 2 : 1;
    });
  }, [previewBase]);
  useEffect(() => setQtys(qtysPadrao), [qtysPadrao]);
  const preview = useMemo(
    () => previewBase.map((p, i) => ({ ...p, qty: qtys[i] ?? 1 })),
    [previewBase, qtys],
  );
  const nomeMolde = modoTodos && todosInfo ? todosInfo.cat : (selecionado?.name ?? "");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center">
      <div className="max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-[16px] border border-[var(--border)] bg-[#171423] p-4">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-lg text-[var(--text)]">Puxar molde do Estúdio</h3>
            <p className="mt-1 text-xs text-[var(--dim)] lg:text-sm">
              Escolha um gabarito — vêm todas as partes dele juntas, com as medidas certas, direto para o
              painel. Depois é só completar o material de cada parte e salvar na peça.
            </p>
          </div>
          <button type="button" aria-label="Fechar" onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text)]">
            <X size={19} />
          </button>
        </div>

        {todosInfo && todosInfo.cat !== "Todos" && todosInfo.allInCat.length > 0 && (
          <div className="mb-3">
            <button type="button"
              onClick={() => { setModoTodos(true); setSelecionado(null); }}
              className={`flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold lg:text-base ${modoTodos ? "grad-bg text-white" : "border border-[var(--border)] text-[var(--text)]"}`}>
              <Send size={17} /> {todosInfo.allInCat.length === 1
                ? "Enviar este molde"
                : `Enviar todos de ${todosInfo.cat} (${todosInfo.allInCat.length} moldes)`}
            </button>
            <p className="mt-1.5 text-xs text-[var(--dim)] lg:text-sm">
              {todosInfo.allInCat.length === 1
                ? `Vai puxar só este molde: ${todosInfo.allInCat[0].name}.`
                : `Vai puxar: ${todosInfo.allInCat.map((t) => t.name).join(" · ")}.`}
            </p>
          </div>
        )}

        <TemplateGrid
          onPick={(t) => { setModoTodos(false); setSelecionado(t); }}
          activeId={modoTodos ? undefined : selecionado?.id}
          onListChange={handleListChange}
        />

        {previewBase.length > 0 && (
          <div className="mt-4 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3">
            <p className="mb-2 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase lg:text-sm">
              {modoTodos && todosInfo
                ? (todosInfo.allInCat.length === 1
                  ? `Enviar este molde — ${preview.length} ${preview.length === 1 ? "parte" : "partes"}`
                  : `Enviar todos de ${todosInfo.cat} — ${preview.length} ${preview.length === 1 ? "parte" : "partes"}`)
                : `Vêm estas partes — ${preview.length} ${preview.length === 1 ? "parte" : "partes"}`}
            </p>
            <ul className="space-y-1">
              {preview.map((p, i) => (
                <li key={p.name} className="space-y-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--surface2)] px-3 py-2">
                  <span className="flex items-baseline justify-between gap-2 text-sm text-[var(--text)] lg:text-base">
                    <span className="min-w-0 truncate font-semibold">{p.name}</span>
                    <span className="shrink-0 font-semibold text-[var(--accent)]">
                      {fmt(Number(p.formulaL))} × {fmt(Number(p.formulaW))} cm
                    </span>
                  </span>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={(qtys[i] ?? 1) > 1}
                    aria-label={`Duplicar ${p.name}`}
                    onClick={() => setQtys((q) => q.map((v, j) => (j === i ? ((v ?? 1) > 1 ? 1 : 2) : v)))}
                    className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3 text-sm font-semibold transition active:scale-[0.97] lg:text-base ${(qtys[i] ?? 1) > 1 ? "grad-bg border-transparent text-white" : "border-[var(--border)] text-[var(--text)]"}`}
                  >
                    {(qtys[i] ?? 1) > 1 ? <Check size={16} /> : <span aria-hidden className="h-4 w-4 shrink-0 rounded-[4px] border-2 border-current opacity-60" />}
                    Duplicar esta peça {(qtys[i] ?? 1) > 1 ? "· 2×" : ""}
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">
              Marque "Duplicar esta peça" nas partes que a bolsa precisa em dobro. O que você marcar fica
              guardado para este molde e já vem marcado da próxima vez — dá para desmarcar quando quiser.
              Se a parte já estiver no painel, puxar de novo ajusta a quantidade dela.
            </p>
          </div>
        )}

        <div className="mt-4 flex gap-2">
          <PrimaryBtn className="flex-1" disabled={preview.length === 0}
            onClick={() => {
              if (!nomeMolde) return;
              // Guarda o que ela marcou para este molde: da próxima vez o
              // puxar já vem com a bolsa inteira (cada parede 2×, telhado
              // 1×, fundo 1×), sem ela precisar marcar de novo.
              const mem = lerQtdMolde();
              for (const p of preview) {
                const k = chaveQtdMolde(p);
                if (k) mem[k] = p.qty;
              }
              guardarQtdMolde(mem);
              onImport(nomeMolde, preview);
            }}>
            <Scissors size={17} /> Puxar as peças
          </PrimaryBtn>
          <GhostBtn onClick={onClose}>Cancelar</GhostBtn>
        </div>
      </div>
    </div>
  );
}

function emptyForm(): PatternForm {
  return {
    name: "",
    category: "Necessaires",
    description: "",
    constructionType: "",
    unit: "cm",
    status: "rascunho",
    fabricType: "",
    printDirection: "",
    reinforcements: "",
    instructions: "",
    seamMargin: 1,
    finishMargin: 0,
    minutesPerUnit: null,
    recipe: {
      params: [
        { key: "largura", label: "Largura final", value: 20 },
        { key: "altura", label: "Altura final", value: 15 },
        { key: "profundidade", label: "Profundidade final", value: 5 },
      ],
      parts: [
        {
          name: "Frente externa", material: "Tecido externo", qty: 1, shape: "retangular",
          formulaL: "largura + margemCostura * 2", formulaW: "altura + margemCostura * 2",
          allowRotate: false, notes: "",
        },
        {
          name: "Costas externas", material: "Tecido externo", qty: 1, shape: "retangular",
          formulaL: "largura + margemCostura * 2", formulaW: "altura + margemCostura * 2",
          allowRotate: false, notes: "",
        },
      ],
      supplies: [],
      history: [],
    },
  };
}

function formFromPattern(p: PatternRow): PatternForm {
  return {
    name: p.name,
    category: p.category,
    description: p.description,
    constructionType: p.constructionType,
    unit: p.unit,
    status: (["rascunho", "testado", "validado"].includes(p.status) ? p.status : "rascunho") as PatternForm["status"],
    fabricType: p.fabricType,
    printDirection: p.printDirection,
    reinforcements: p.reinforcements,
    instructions: p.instructions,
    seamMargin: p.seamMargin,
    finishMargin: p.finishMargin,
    minutesPerUnit: p.minutesPerUnit,
    recipe: parseRecipe(p.recipe),
  };
}

function Editor({
  pattern, go, back,
}: {
  pattern: PatternRow | null;
  go: (s: Screen) => void;
  back: () => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<PatternForm>(() => (pattern ? formFromPattern(pattern) : emptyForm()));
  const [note, setNote] = useState("");
  const [nameError, setNameError] = useState("");
  const [saveError, setSaveError] = useState("");
  const set = <K extends keyof PatternForm>(key: K, value: PatternForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const setRecipe = (recipe: Recipe) => setForm((f) => ({ ...f, recipe }));

  const vars = useMemo(
    () => buildVars(form.recipe.params, form.seamMargin, form.finishMargin),
    [form.recipe.params, form.seamMargin, form.finishMargin],
  );
  const previewParts = useMemo(() => computeCutParts(form.recipe.parts, vars), [form.recipe.parts, vars]);

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name,
        category: form.category,
        description: form.description,
        constructionType: form.constructionType,
        unit: form.unit,
        status: form.status,
        fabricType: form.fabricType,
        printDirection: form.printDirection,
        reinforcements: form.reinforcements,
        instructions: form.instructions,
        seamMargin: form.seamMargin,
        finishMargin: form.finishMargin,
        minutesPerUnit: form.minutesPerUnit,
        recipe: form.recipe,
      };
      if (pattern) {
        return await api.updatePattern({ id: pattern.id, note, ...payload }).then(() => pattern.id);
      }
      const created = await api.createPattern(payload);
      return created.id;
    },
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ["patterns"] });
      go({ kind: "detail", id });
    },
    onError: (e) => setSaveError(e instanceof Error ? e.message : "Erro ao salvar."),
  });

  const save = () => {
    setSaveError("");
    if (!form.name.trim()) {
      setNameError("Dê um nome ao molde para salvar.");
      return;
    }
    setNameError("");
    saveMut.mutate();
  };

  return (
    <div>
      <BackBar title={pattern ? `Editar: ${pattern.name}` : "Nova peça — receita completa"} onBack={back} />

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome do molde *">
          <input {...FIELDS.createPattern.name} aria-label="Nome do molde" className={inputCls} value={form.name}
            onChange={(e) => set("name", e.target.value)} placeholder="Ex.: Necessaire da Ana" />
        </Field>
        <Field label="Categoria">
          <select {...FIELDS.createPattern.category} aria-label="Categoria" className={inputCls} value={form.category}
            onChange={(e) => set("category", e.target.value)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            {!CATEGORIES.includes(form.category) && <option value={form.category}>{form.category}</option>}
          </select>
        </Field>
      </div>
      {nameError && <p className="mt-1 text-sm font-semibold text-[#ff9db1] lg:text-base">{nameError}</p>}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="Categoria personalizada (opcional)">
          <input {...FIELDS.createPattern.category} aria-label="Categoria personalizada" className={inputCls} value={CATEGORIES.includes(form.category) ? "" : form.category}
            placeholder="Ou escreva uma nova categoria"
            onChange={(e) => set("category", e.target.value || "Necessaires")} />
        </Field>
        <Field label="Tipo de construção">
          <input {...FIELDS.createPattern.constructionType} aria-label="Tipo de construção" className={inputCls} value={form.constructionType}
            placeholder="Ex.: Painéis com fundo separado"
            onChange={(e) => set("constructionType", e.target.value)} />
        </Field>
        <Field label="Descrição">
          <input {...FIELDS.createPattern.description} aria-label="Descrição" className={inputCls} value={form.description}
            onChange={(e) => set("description", e.target.value)} />
        </Field>
        <Field label="Tipo de tecido">
          <input {...FIELDS.createPattern.fabricType} aria-label="Tipo de tecido" className={inputCls} value={form.fabricType}
            placeholder="Ex.: Tricoline e forro de cetim"
            onChange={(e) => set("fabricType", e.target.value)} />
        </Field>
        <Field label="Direção da estampa">
          <input {...FIELDS.createPattern.printDirection} aria-label="Direção da estampa" className={inputCls} value={form.printDirection}
            placeholder="Ex.: Estampa na vertical"
            onChange={(e) => set("printDirection", e.target.value)} />
        </Field>
        <Field label="Reforços">
          <input {...FIELDS.createPattern.reinforcements} aria-label="Reforços" className={inputCls} value={form.reinforcements}
            placeholder="Ex.: Manta acrílica nos painéis"
            onChange={(e) => set("reinforcements", e.target.value)} />
        </Field>
        <Field label={`Margem de costura (${form.unit})`}>
          <input {...FIELDS.createPattern.seamMargin} aria-label="Margem de costura" className={inputCls} type="number" step={0.1}
            value={form.seamMargin} onChange={(e) => set("seamMargin", Number(e.target.value))} />
        </Field>
        <Field label={`Margem de acabamento (${form.unit})`}>
          <input {...FIELDS.createPattern.finishMargin} aria-label="Margem de acabamento" className={inputCls} type="number" step={0.1}
            value={form.finishMargin} onChange={(e) => set("finishMargin", Number(e.target.value))} />
        </Field>
        <Field label="Status de validação">
          <select aria-label="Status de validação" className={inputCls} value={form.status}
            onChange={(e) => set("status", e.target.value as PatternForm["status"])}>
            <option value="rascunho">Rascunho</option>
            <option value="testado">Testado</option>
            <option value="validado">Validado</option>
          </select>
        </Field>
      </div>

      <SectionTitle>Parâmetros de entrada (medidas finais)</SectionTitle>
      <p className="mb-2 text-xs text-[var(--dim)] lg:text-sm">
        A “chave” é o nome usado nas fórmulas (ex.: largura). As variáveis margemCostura e margemAcabamento já existem.
      </p>
      <div className="space-y-2">
        {form.recipe.params.map((p, i) => (
          <div key={i} className="grid grid-cols-2 items-end gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3 sm:grid-cols-[1fr_1fr_92px_44px] sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0">
            <Field label={i === 0 ? "Nome (rótulo)" : ""}>
              <input {...FIELDS.createPattern.recipe.params.label} aria-label={`Rótulo do parâmetro ${i + 1}`} className={inputCls} value={p.label}
                onChange={(e) => {
                  const params = [...form.recipe.params];
                  params[i] = { ...p, label: e.target.value };
                  setRecipe({ ...form.recipe, params });
                }} />
            </Field>
            <Field label={i === 0 ? "Chave na fórmula" : ""}>
              <input {...FIELDS.createPattern.recipe.params.key} aria-label={`Chave do parâmetro ${i + 1}`} className={`${inputCls} font-mono text-[13px]`} value={p.key}
                onChange={(e) => {
                  const params = [...form.recipe.params];
                  params[i] = { ...p, key: e.target.value.replace(/\s+/g, "") };
                  setRecipe({ ...form.recipe, params });
                }} />
            </Field>
            <Field label={i === 0 ? `Valor (${form.unit})` : ""}>
              <input {...FIELDS.createPattern.recipe.params.value} aria-label={`Valor do parâmetro ${i + 1}`} className={inputCls} type="number" step={0.5}
                value={p.value}
                onChange={(e) => {
                  const params = [...form.recipe.params];
                  params[i] = { ...p, value: Number(e.target.value) };
                  setRecipe({ ...form.recipe, params });
                }} />
            </Field>
            <button type="button" aria-label={`Remover parâmetro ${i + 1}`}
              className="flex h-11 w-11 items-center justify-center justify-self-end rounded-[10px] border border-[var(--border)] text-[#ff9db1] sm:justify-self-center"
              onClick={() => setRecipe({ ...form.recipe, params: form.recipe.params.filter((_, j) => j !== i) })}>
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>
      <GhostBtn className="mt-2" onClick={() =>
        setRecipe({ ...form.recipe, params: [...form.recipe.params, { key: `medida${form.recipe.params.length + 1}`, label: "Nova medida", value: 10 }] })}>
        <Plus size={16} /> Adicionar parâmetro
      </GhostBtn>

      <SectionTitle>Partes de corte</SectionTitle>
      <p className="mb-2 text-xs text-[var(--dim)] lg:text-sm">
        Cada parte tem fórmulas próprias de comprimento e largura. Exemplo da spec: largura + margemCostura * 2.
        Formatos com recortes ou curvas entram no encaixe como estimativa. Para puxar as partes prontas de um
        molde do Estúdio de Moldes, com as medidas certas, use o botão "Puxar molde do Estúdio" na etapa de
        Aproveitamento do cálculo.
      </p>
      <div className="space-y-3">
        {form.recipe.parts.map((part, i) => {
          const preview = previewParts[i];
          const upd = (patch: Partial<Part>) => {
            const parts = [...form.recipe.parts];
            parts[i] = { ...part, ...patch };
            setRecipe({ ...form.recipe, parts });
          };
          return (
            <div key={i} className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Nome da parte">
                  <input {...FIELDS.createPattern.recipe.parts.name} aria-label={`Nome da parte ${i + 1}`} className={inputCls} value={part.name}
                    onChange={(e) => upd({ name: e.target.value })} />
                </Field>
                <Field label="Material">
                  <input {...FIELDS.createPattern.recipe.parts.material} aria-label={`Material da parte ${i + 1}`} className={inputCls} value={part.material}
                    placeholder="Tecido externo, Forro, Manta…"
                    onChange={(e) => upd({ material: e.target.value })} />
                </Field>
                <Field label="Formato">
                  <select aria-label={`Formato da parte ${i + 1}`} className={inputCls} value={part.shape}
                    onChange={(e) => upd({ shape: e.target.value })}>
                    {SHAPES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Quantidade por peça">
                  <input {...FIELDS.createPattern.recipe.parts.qty} aria-label={`Quantidade da parte ${i + 1}`} className={inputCls} type="number" step={1}
                    value={part.qty} onChange={(e) => upd({ qty: Math.max(1, Math.round(Number(e.target.value) || 1)) })} />
                </Field>
                <Field label="Fórmula do comprimento">
                  <input {...FIELDS.createPattern.recipe.parts.formulaL} aria-label={`Fórmula do comprimento da parte ${i + 1}`} className={`${inputCls} font-mono text-[13px]`}
                    value={part.formulaL} onChange={(e) => upd({ formulaL: e.target.value })} />
                </Field>
                <Field label="Fórmula da largura">
                  <input {...FIELDS.createPattern.recipe.parts.formulaW} aria-label={`Fórmula da largura da parte ${i + 1}`} className={`${inputCls} font-mono text-[13px]`}
                    value={part.formulaW} onChange={(e) => upd({ formulaW: e.target.value })} />
                </Field>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm lg:text-base">
                  <input type="checkbox" className="h-5 w-5 accent-[#b79cff]" checked={part.allowRotate}
                    onChange={(e) => upd({ allowRotate: e.target.checked })} />
                  Pode girar no encaixe
                </label>
                {preview && preview.cutL !== null && preview.cutW !== null ? (
                  <span className="text-sm text-[var(--ok)] lg:text-base">
                    Corte calculado: {fmt(preview.cutL)} × {fmt(preview.cutW)} {form.unit}
                  </span>
                ) : (
                  <span className="text-sm text-[#ffd479] lg:text-base">{preview?.errorL ?? preview?.errorW ?? "Confira as fórmulas."}</span>
                )}
                <button type="button" aria-label={`Remover parte ${i + 1}`}
                  className="ml-auto inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-[#ff9db1] lg:text-base"
                  onClick={() => setRecipe({ ...form.recipe, parts: form.recipe.parts.filter((_, j) => j !== i) })}>
                  <Trash2 size={15} /> Remover
                </button>
              </div>
              <Field label="Observações da parte">
                <input {...FIELDS.createPattern.recipe.parts.notes} aria-label={`Observações da parte ${i + 1}`} className={inputCls} value={part.notes}
                  onChange={(e) => upd({ notes: e.target.value })} />
              </Field>
            </div>
          );
        })}
      </div>
      <GhostBtn className="mt-2" onClick={() =>
        setRecipe({
          ...form.recipe,
          parts: [...form.recipe.parts, {
            name: "Nova parte", material: "Tecido externo", qty: 1, shape: "retangular",
            formulaL: "largura + margemCostura * 2", formulaW: "altura + margemCostura * 2",
            allowRotate: false, notes: "",
          }],
        })}>
        <Plus size={16} /> Adicionar parte
      </GhostBtn>

      <SectionTitle>Aviamentos (consumo por peça)</SectionTitle>
      <div className="space-y-2">
        {form.recipe.supplies.map((s, i) => {
          const upd = (patch: Partial<Supply>) => {
            const supplies = [...form.recipe.supplies];
            supplies[i] = { ...s, ...patch };
            setRecipe({ ...form.recipe, supplies });
          };
          return (
            <div key={i} className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Aviamento">
                  <input {...FIELDS.createPattern.recipe.supplies.name} aria-label={`Nome do aviamento ${i + 1}`} className={inputCls} value={s.name}
                    placeholder="Zíper, Cursor, Viés…"
                    onChange={(e) => upd({ name: e.target.value })} />
                </Field>
                <Field label="Unidade">
                  <select aria-label={`Unidade do aviamento ${i + 1}`} className={inputCls} value={s.unit}
                    onChange={(e) => upd({ unit: e.target.value })}>
                    {SUPPLY_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </Field>
                <Field label={`Consumo por peça (${s.unit})`}>
                  <input {...FIELDS.createPattern.recipe.supplies.qtyPerUnit} aria-label={`Consumo do aviamento ${i + 1}`} className={inputCls} type="number" step={1}
                    value={s.qtyPerUnit} onChange={(e) => upd({ qtyPerUnit: Number(e.target.value) })} />
                </Field>
                <Field label="Margem de segurança (%)">
                  <input {...FIELDS.createPattern.recipe.supplies.safetyPct} aria-label={`Margem de segurança do aviamento ${i + 1}`} className={inputCls} type="number" step={1}
                    value={s.safetyPct} onChange={(e) => upd({ safetyPct: Number(e.target.value) })} />
                </Field>
              </div>
              <div className="mt-2">
                <Field label="Onde vai (local de aplicação)">
                  <input {...FIELDS.createPattern.recipe.supplies.where} aria-label={`Onde vai o aviamento ${i + 1}`} className={inputCls} value={s.where}
                    placeholder="Ex.: em cima da tampa, embaixo, por dentro de toda a bolsa…"
                    onChange={(e) => upd({ where: e.target.value })} />
                </Field>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm lg:text-base">
                  <input type="checkbox" className="h-5 w-5 accent-[#b79cff]" checked={s.roll}
                    onChange={(e) => upd({ roll: e.target.checked })} />
                  Vendido em rolo/metro (aplica a margem de segurança)
                </label>
                <button type="button" aria-label={`Remover aviamento ${i + 1}`}
                  className="ml-auto inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-[#ff9db1] lg:text-base"
                  onClick={() => setRecipe({ ...form.recipe, supplies: form.recipe.supplies.filter((_, j) => j !== i) })}>
                  <Trash2 size={15} /> Remover
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3">
        <SupplyQuickAdd
          supplies={form.recipe.supplies}
          onAdd={(s) => setRecipe({ ...form.recipe, supplies: [...form.recipe.supplies, s] })}
        />
      </div>
      <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">
        É esta lista que o cálculo usa para somar quanto de cada material a peça gasta no total: zíper, cursor, viés, elástico e tudo o mais que entrar aqui.
      </p>

      <SectionTitle>Instruções de montagem</SectionTitle>
      <textarea {...FIELDS.createPattern.instructions} aria-label="Instruções de montagem" className={`${inputCls} min-h-[110px]`} value={form.instructions}
        placeholder="Passo a passo da costura…"
        onChange={(e) => set("instructions", e.target.value)} />

      {pattern && (
        <div className="mt-4">
          <Field label="O que mudou nesta versão? (vai para o histórico)">
            <input {...FIELDS.updatePattern.note} aria-label="Nota da versão" className={inputCls} value={note}
              placeholder="Ex.: Ajustei a fórmula do fundo"
              onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      )}

      {saveError && <p className="mt-3 text-sm font-semibold text-[#ff9db1] lg:text-base">{saveError}</p>}
      <div className="mt-5 flex flex-wrap gap-2 pb-2">
        <PrimaryBtn onClick={save} disabled={saveMut.isPending}>
          <Check size={18} /> {pattern ? `Salvar receita (v${pattern.version + 1})` : "Salvar molde"}
        </PrimaryBtn>
        <GhostBtn onClick={back}>Cancelar</GhostBtn>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Guided flow

const FLOW_STEPS = [
  "Escolher modelo", "Medidas finais", "Construção", "Partes de corte",
  "Quantidade", "Consumo", "Aproveitamento", "Estoque", "Lista de compras", "Ficha técnica",
];

type FabricNest = { material: string; nest: NestResult };

function groupNests(cutParts: CutPart[], qty: number, fabricWidth: number, gap: number, availableLength: number | null): FabricNest[] {
  const byMaterial = new Map<string, CutPart[]>();
  for (const cp of cutParts) {
    const key = cp.part.material || "Material";
    const arr = byMaterial.get(key) ?? [];
    arr.push(cp);
    byMaterial.set(key, arr);
  }
  const result: FabricNest[] = [];
  for (const [material, cps] of byMaterial) {
    result.push({ material, nest: nestPieces(expandPieces(cps, qty), fabricWidth, gap, availableLength) });
  }
  return result;
}

/**
 * Nome sem o sufixo " (2)", " (3)"... que o puxar põe quando o nome repete
 * (ex.: as duas PAREDE da casinha). Serve para achar o gabarito da parte
 * salva, mesmo com o sufixo.
 */
function nomeBaseMolde(nome: string): string {
  return nome.trim().toLowerCase().replace(/\s*\(\d+\)\s*$/, "");
}

/**
 * Contorno de verdade de uma parte do gabarito (o `d` exato, em mm). Sem
 * `d`, reconstrói do formato paramétrico — a mesma regra do puxar.
 */
function contornoDeGabarito(p: TemplatePart): { outlineD: string; outlineVb: [number, number, number, number] } | undefined {
  const d = p.d?.trim() ? p.d.trim() : p.shape ? buildShapePath(p.shape, p.w, p.h) : undefined;
  if (!d) return undefined;
  return { outlineD: d, outlineVb: p.vb ?? [0, 0, p.w, p.h] };
}

/**
 * Acha o contorno de verdade de uma parte do molde dentro dos gabaritos,
 * pelo nome e pelas medidas (fórmulas com o número mesmo, em cm). O nome
 * pode ser o nome do gabarito ou o nome da parte dentro dele.
 */
function acharPorNomeMedida(parte: Part, templates: Template[]): { outlineD: string; outlineVb: [number, number, number, number] } | undefined {
  const comp = Number(parte.formulaL);
  const larg = Number(parte.formulaW);
  if (!(comp > 0) || !(larg > 0)) return undefined;
  const nome = nomeBaseMolde(parte.name);
  for (const t of templates) {
    const nomeTemplate = nomeBaseMolde(t.name);
    for (const p of Array.isArray(t.parts) ? t.parts : []) {
      if (nomeBaseMolde(p.name) !== nome && nomeTemplate !== nome) continue;
      if (Math.abs(p.w / 10 - comp) > 0.1 || Math.abs(p.h / 10 - larg) > 0.1) continue;
      const c = contornoDeGabarito(p);
      if (c) return c;
    }
  }
  return undefined;
}

/**
 * Devolve o contorno de verdade de uma parte puxada do Estúdio que foi
 * salva sem ele — sem a artesã precisar puxar de novo:
 * 1) pelo id do gabarito marcado na hora de puxar (partes puxadas depois
 *    desta correção) — acha o gabarito e a parte exata dentro dele;
 * 2) partes salvas antes da marca: só as que vieram do Estúdio (nota
 *    "Do Estúdio de Moldes") procuram na biblioteca, pelo nome e pelas
 *    medidas — as duas PAREDE da casinha têm o mesmo nome, mas medidas
 *    diferentes, então cada uma acha o seu desenho.
 * Parte digitada à mão não tem contorno — fica como está, sem inventar nada.
 */
function resolverContornoMolde(parte: Part, templates: Template[]): { outlineD: string; outlineVb: [number, number, number, number] } | undefined {
  if (parte.outlineD || templates.length === 0) return undefined;
  if (parte.templateId) {
    const t = templates.find((x) => x.id === parte.templateId);
    if (t) {
      const p = parte.templatePartId
        ? (Array.isArray(t.parts) ? t.parts : []).find((x) => x.id === parte.templatePartId)
        : undefined;
      if (p) return contornoDeGabarito(p);
      return acharPorNomeMedida(parte, [t]);
    }
    return undefined;
  }
  if (parte.notes.trim() !== NOTA_MOLDE) return undefined;
  return acharPorNomeMedida(parte, templates);
}

/**
 * Devolve as partes com o contorno de verdade resolvido na abertura do
 * cálculo — só para o desenho; a receita salva não muda sozinha. Parte
 * que já tem contorno não é tocada.
 */
function partesComContorno(parts: Part[], templates: Template[]): Part[] {
  if (templates.length === 0) return parts;
  let mudou = false;
  const out = parts.map((p) => {
    if (p.outlineD) return p;
    const c = resolverContornoMolde(p, templates);
    if (!c) return p;
    mudou = true;
    return { ...p, outlineD: c.outlineD, outlineVb: c.outlineVb };
  });
  return mudou ? out : parts;
}

/**
 * Partes que entram no desenho do plano de corte: só os moldes de verdade
 * (partes puxadas do Estúdio, com o contorno — ou marcadas como molde pela
 * nota, quando o desenho do gabarito não foi achado na biblioteca). As
 * partes digitadas à mão (ex.: "Painel em Tactel") não entram no desenho
 * — o plano mostra só os moldes. Quando a peça não tem nenhum molde
 * puxado, desenha tudo como antes (retângulos), para a receita digitada à
 * mão não ficar sem desenho.
 * O gasto de cada material continua calculado separado (lista de compras /
 * consumo) — só o desenho muda.
 */
function moldCutParts(cutParts: CutPart[]): CutPart[] {
  const comMolde = cutParts.filter((cp) => cp.part.outlineD || cp.part.notes.trim() === NOTA_MOLDE);
  return comMolde.length > 0 ? comMolde : cutParts;
}

/**
 * Medidas das partes que ficam FORA do desenho do plano (ex.: os painéis
 * 125 × 38 cm), para aparecerem só escritas no resumo — sem quadrado.
 * Quando a peça não tem nenhum molde puxado, o desenho mostra tudo e
 * não há nada fora: devolve vazio.
 */
function partesForaDoPlano(cutParts: CutPart[]): { name: string; w: number; h: number; perUnit: number }[] {
  const comMolde = cutParts.filter((cp) => cp.part.outlineD || cp.part.notes.trim() === NOTA_MOLDE);
  if (comMolde.length === 0) return [];
  const fora: { name: string; w: number; h: number; perUnit: number }[] = [];
  for (const cp of cutParts) {
    if (cp.part.outlineD || cp.part.notes.trim() === NOTA_MOLDE) continue;
    if (cp.cutL === null || cp.cutW === null) continue;
    fora.push({ name: cp.part.name, w: cp.cutL, h: cp.cutW, perUnit: cp.part.qty });
  }
  return fora;
}

function GuidedFlow({
  pattern, stock, go, back, userEmail,
}: {
  pattern: PatternRow;
  stock: StockRow[];
  go: (s: Screen) => void;
  back: () => void;
  /** E-mail da conta logada: a entrega para o Precifiq só entra nos dados desta conta. */
  userEmail?: string;
}) {
  const queryClient = useQueryClient();
  const recipe = useMemo(() => parseRecipe(pattern.recipe), [pattern.recipe]);
  const [step, setStep] = useState(0);
  const flowFileRef = useRef<HTMLInputElement>(null);
  const flowUploadMut = useMutation({
    mutationFn: async (file: File) => {
      const { dataBase64, mimeType } = await fileToBase64(file);
      return await api.uploadPatternImage({ id: pattern.id, dataBase64, mimeType });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["patterns"] }),
  });
  const [paramValues, setParamValues] = useState<Record<string, number>>(() =>
    Object.fromEntries(recipe.params.map((p) => [p.key, p.value])),
  );
  const [seam, setSeam] = useState(pattern.seamMargin);
  const [finish, setFinish] = useState(pattern.finishMargin);
  const [construction, setConstruction] = useState(pattern.constructionType);
  const [parts, setParts] = useState<Part[]>(recipe.parts);
  const [flowSupplies, setFlowSupplies] = useState<Supply[]>(recipe.supplies);
  const [suppliesError, setSuppliesError] = useState("");
  const [qty, setQty] = useState(1);
  const [fabricWidth, setFabricWidth] = useState(140);
  const [gap, setGap] = useState(0);
  const [available, setAvailable] = useState("");
  const [repeatMaterials, setRepeatMaterials] = useState<string[]>([]);
  const [excludedParts, setExcludedParts] = useState<Set<number>>(new Set());
  const [puxarAberto, setPuxarAberto] = useState(false);
  const [msgMolde, setMsgMolde] = useState("");
  const [partsError, setPartsError] = useState("");

  // A biblioteca do Estúdio carrega junto com o cálculo: as partes do molde
  // salvas sem o contorno buscam o desenho de verdade no gabarito, sem a
  // artesã precisar puxar de novo. Sem servidor, a lista vem vazia e o
  // plano desenha como antes.
  const templates = useLibrary((s) => s.templates);
  const carregarBiblioteca = useLibrary((s) => s.load);
  useEffect(() => { void carregarBiblioteca(); }, [carregarBiblioteca]);

  const params = useMemo(
    () => recipe.params.map((p) => ({ ...p, value: paramValues[p.key] ?? p.value })),
    [recipe.params, paramValues],
  );
  const vars = useMemo(() => buildVars(params, seam, finish), [params, seam, finish]);
  const cutParts = useMemo(() => computeCutParts(partesComContorno(parts, templates), vars), [parts, templates, vars]);
  const suppliesCalc = useMemo(() => computeSupplies(flowSupplies, qty), [flowSupplies, qty]);
  const suppliesDirty = JSON.stringify(flowSupplies) !== JSON.stringify(recipe.supplies);
  const saveSuppliesMut = useMutation({
    mutationFn: async () => await api.updatePattern({
      id: pattern.id,
      note: "Materiais (aviamentos) ajustados na etapa de consumo do cálculo.",
      name: pattern.name,
      category: pattern.category,
      description: pattern.description,
      constructionType: pattern.constructionType,
      unit: pattern.unit,
      status: (["rascunho", "testado", "validado"].includes(pattern.status)
        ? pattern.status
        : "rascunho") as "rascunho" | "testado" | "validado",
      fabricType: pattern.fabricType,
      printDirection: pattern.printDirection,
      reinforcements: pattern.reinforcements,
      instructions: pattern.instructions,
      seamMargin: pattern.seamMargin,
      finishMargin: pattern.finishMargin,
      minutesPerUnit: pattern.minutesPerUnit,
      recipe: { params: recipe.params, parts: recipe.parts, supplies: flowSupplies, history: recipe.history },
    }),
    onSuccess: () => {
      setSuppliesError("");
      queryClient.invalidateQueries({ queryKey: ["patterns"] });
    },
    onError: (e) => setSuppliesError(e instanceof Error ? e.message : "Não deu certo. Tente de novo."),
  });
  const partsDirty = JSON.stringify(parts) !== JSON.stringify(recipe.parts);
  const savePartsMut = useMutation({
    mutationFn: async () => await api.updatePattern({
      id: pattern.id,
      note: "Partes puxadas do Estúdio de Moldes na etapa de aproveitamento do cálculo.",
      name: pattern.name,
      category: pattern.category,
      description: pattern.description,
      constructionType: pattern.constructionType,
      unit: pattern.unit,
      status: (["rascunho", "testado", "validado"].includes(pattern.status)
        ? pattern.status
        : "rascunho") as "rascunho" | "testado" | "validado",
      fabricType: pattern.fabricType,
      printDirection: pattern.printDirection,
      reinforcements: pattern.reinforcements,
      instructions: pattern.instructions,
      seamMargin: pattern.seamMargin,
      finishMargin: pattern.finishMargin,
      minutesPerUnit: pattern.minutesPerUnit,
      recipe: { params: recipe.params, parts, supplies: flowSupplies, history: recipe.history },
    }),
    onSuccess: () => {
      setPartsError("");
      setMsgMolde("Partes salvas na peça — já valem para os próximos cálculos.");
      queryClient.invalidateQueries({ queryKey: ["patterns"] });
    },
    onError: (e) => setPartsError(e instanceof Error ? e.message : "Não deu certo. Tente de novo."),
  });

  // Puxar um molde do Estúdio para o cálculo: vêm todas as partes dele
  // juntas, com as medidas certas do molde. A quantidade da prévia é a
  // quantidade por peça que a parte tem que ter no painel — é assim que a
  // casinha inteira vem (cada parede 2×, telhado 1×, fundo 1×) e o lote
  // multiplica a casinha inteira. Parte que já estiver no painel fica com
  // a quantidade da prévia; puxar de novo com a mesma quantidade não muda
  // nada e avisa — o "Enviar todos" sem querer não duplica tudo. O limite
  // do servidor é 60 partes por peça. Só grava na peça quando ela apertar
  // "Salvar estas partes na peça".
  const importarMoldeCalc = (nomeMolde: string, novas: Part[]) => {
    const r = aplicarPuxarMolde(parts, novas, nomeMolde);
    if (r.adicionadas.length > 0) setParts((ps) => [...ps, ...r.adicionadas]);
    if (r.atualizadas.size > 0) setParts((ps) => ps.map((antiga, i) => r.atualizadas.get(i) ?? antiga));
    setMsgMolde(r.avisos.join(" "));
    setPuxarAberto(false);
  };

  const availableNum = available.trim() === "" ? null : Number(available);
  const activeCutParts = useMemo(
    () => cutParts.filter((_, i) => !excludedParts.has(i)),
    [cutParts, excludedParts],
  );
  const repeatCandidates = useMemo(() => {
    const set = new Set<string>(["Tecido", "Tactel", "Nylon 600", "Napa", "EVA"]);
    for (const cp of cutParts) if (cp.part.material.trim()) set.add(cp.part.material.trim());
    return [...set];
  }, [cutParts]);
  const nests = useMemo(() => {
    if (repeatMaterials.length > 0) {
      return repeatMaterials.map((material) => ({
        material,
        nest: nestPieces(expandPieces(activeCutParts, qty), fabricWidth, gap, availableNum),
      }));
    }
    return groupNests(activeCutParts, qty, fabricWidth, gap, availableNum);
  }, [activeCutParts, repeatMaterials, qty, fabricWidth, gap, availableNum]);
  // Um só desenho com todos os moldes juntos: o encaixe ignora o material
  // e junta todas as partes num único painel. O gasto de cada material
  // continua calculado separado (lista de compras / consumo).
  const singleNest = useMemo(
    () => nestPieces(expandPieces(moldCutParts(activeCutParts), qty), fabricWidth, gap, availableNum),
    [activeCutParts, qty, fabricWidth, gap, availableNum],
  );
  // Medidas das partes que ficam fora do desenho (ex.: o painel 125 × 38
  // cm): aparecem só escritas no resumo do plano, sem quadrado.
  const medidasForaPlano = useMemo(() => partesForaDoPlano(activeCutParts), [activeCutParts]);
  const hasErrors = cutParts.some((cp) => cp.cutL === null || cp.cutW === null);

  const shopping = useMemo(() => {
    const rows: { name: string; need: number; have: number; missing: number; unit: string }[] = [];
    for (const sc of suppliesCalc) {
      const have = stockCover(stock, sc.supply.name, sc.supply.unit);
      rows.push({
        name: sc.supply.name, need: sc.purchase, have,
        missing: round2(Math.max(0, sc.purchase - have)), unit: sc.supply.unit,
      });
    }
    for (const fn of nests) {
      if (!fn.nest.ok) continue;
      const have = stockCover(stock, fn.material, pattern.unit);
      rows.push({
        name: `${fn.material} (tecido)`, need: fn.nest.usedLength, have,
        missing: round2(Math.max(0, fn.nest.usedLength - have)), unit: pattern.unit,
      });
    }
    return rows;
  }, [suppliesCalc, nests, stock, pattern.unit]);

  // Lista de materiais do lote para o Precifiq Artes: aviamentos com o
  // gasto total (por peça × quantidade de peças) mais o tecido de cada
  // encaixe (comprimento já multiplicado pelo lote). A sublimação vai junto
  // se estiver na lista de materiais da peça — nada é inventado aqui.
  const materiaisParaPrecifiq = useMemo(() => {
    const itens = new Map<string, { nome: string; quantidade: number; unidade: string }>();
    const somar = (nome: string, quantidade: number, unidade: string) => {
      const chave = `${nome.trim().toLowerCase()}|${unidade}`;
      const atual = itens.get(chave);
      if (atual) atual.quantidade = round2(atual.quantidade + quantidade);
      else itens.set(chave, { nome: nome.trim(), quantidade: round2(quantidade), unidade });
    };
    for (const sc of suppliesCalc) somar(sc.supply.name, sc.technical, sc.supply.unit);
    for (const fn of nests) {
      if (fn.nest.ok) somar(`${fn.material} (tecido)`, fn.nest.usedLength, pattern.unit);
    }
    return [...itens.values()].filter((m) => m.quantidade > 0);
  }, [suppliesCalc, nests, pattern.unit]);

  // Manda os materiais do lote para o Precifiq Artes e abre ele: o Precifiq
  // lê a entrega ao abrir e cria o produto com os materiais, para a pessoa
  // só colocar o preço de cada material e precificar.
  const enviarParaPrecifiq = () => {
    if (materiaisParaPrecifiq.length === 0) return;
    const payload: ImportacaoDoCostura = {
      origem: "magic-costura",
      produtoNome: `${pattern.name} — ${qty} peça(s)`,
      quantidadePecas: qty,
      email: userEmail,
      criadoEm: new Date().toISOString(),
      materiais: materiaisParaPrecifiq,
    };
    try {
      window.localStorage.setItem(PRECIFIQ_IMPORT_KEY, JSON.stringify(payload));
    } catch {
      return;
    }
    window.dispatchEvent(new CustomEvent("wisemagic_open_tool", { detail: "Precifique Artes" }));
  };

  const savePlanMut = useMutation({
    mutationFn: async () => {
      const deductions = [
        ...suppliesCalc.map((sc) => ({ name: sc.supply.name, unit: sc.supply.unit, qty: sc.technical })),
        ...nests.filter((fn) => fn.nest.ok).map((fn) => ({ name: fn.material, unit: pattern.unit, qty: fn.nest.usedLength })),
      ];
      const lines = [
        ...suppliesCalc.map((sc) => `${sc.supply.name}: comprar ${fmt(sc.purchase)} ${sc.supply.unit} (técnico ${fmt(sc.technical)})`),
        ...nests.map((fn) => fn.nest.ok
          ? `${fn.material}: ${fmt(fn.nest.usedLength)} ${pattern.unit} de comprimento (aproveitamento ${fmt(fn.nest.utilizationPct)}%)`
          : `${fn.material}: encaixe não foi possível`),
      ];
      return await api.savePlan({
        name: `${pattern.name} — ${qty} peça(s)`,
        items: JSON.stringify([{ patternId: pattern.id, patternName: pattern.name, qty }]),
        snapshot: JSON.stringify({
          lines,
          deductions,
          totalMinutes: pattern.minutesPerUnit ? pattern.minutesPerUnit * qty : null,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      go({ kind: "production" });
    },
  });

  const fichaData = {
    patternName: pattern.name,
    category: pattern.category,
    version: pattern.version,
    status: pattern.status,
    constructionType: construction,
    unit: pattern.unit,
    finalMeasures: params.map((p) => ({ label: p.label || p.key, value: p.value })),
    seamMargin: seam,
    finishMargin: finish,
    qty,
    cutParts,
    supplies: suppliesCalc,
    fabricSummary: nests.filter((fn) => fn.nest.ok).map((fn) => ({
      material: fn.material, width: fabricWidth, length: fn.nest.usedLength,
      utilization: fn.nest.utilizationPct, isEstimate: fn.nest.isEstimate,
    })),
    instructions: pattern.instructions,
  };

  return (
    <div>
      <BackBar title={`Calcular: ${pattern.name}`} onBack={back} />
      <div className="mb-1 flex items-center justify-between text-xs font-semibold text-[var(--dim)] lg:text-sm">
        <span>Etapa {step + 1} de 10 — {FLOW_STEPS[step]}</span>
        <span>{Math.round(((step + 1) / 10) * 100)}%</span>
      </div>
      <div className="mb-5 h-2 overflow-hidden rounded-full bg-[var(--surface2)]">
        <div className="grad-bg h-full rounded-full transition-all" style={{ width: `${((step + 1) / 10) * 100}%` }} />
      </div>

      {step === 0 && (
        <div>
          {patternImage(pattern) ? (
            <img src={patternImage(pattern)!} alt={`Foto de ${pattern.name}`} className="h-44 w-full rounded-[14px] object-cover" />
          ) : (
            <button
              type="button"
              onClick={() => flowFileRef.current?.click()}
              disabled={flowUploadMut.isPending}
              className="flex w-full flex-col items-center gap-2 rounded-[14px] border-2 border-dashed border-[var(--accent)] bg-[#b79cff14] px-4 py-6 text-center transition active:scale-[0.99] disabled:opacity-50"
            >
              <span className="grad-bg flex h-12 w-12 items-center justify-center rounded-full text-white">
                <Camera size={23} />
              </span>
              <span className="text-[16px] font-bold">Envie a foto da peça que vai ser calculada</span>
              <span className="max-w-[280px] text-[13px] text-[var(--dim)]">
                A sua foto fica no lugar do desenho: é ela que identifica a peça neste cálculo.
              </span>
              {flowUploadMut.isPending && <span className="text-[13px] font-semibold text-[var(--accent)]">Enviando…</span>}
            </button>
          )}
          <input
            ref={flowFileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            aria-label="Enviar foto da peça"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) flowUploadMut.mutate(f);
              e.target.value = "";
            }}
          />
          <h3 className="font-display mt-3 text-xl">{pattern.name}</h3>
          <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">{pattern.category} · receita v{pattern.version} · status: {pattern.status}</p>
          {pattern.origin === "biblioteca" && (
            <p className="mt-3 flex gap-2 rounded-[12px] border border-[#ffd47955] bg-[#ffd47914] p-3 text-sm text-[#ffd479] lg:text-base">
              <TriangleAlert size={17} className="shrink-0" />
              Modelo demonstrativo: as fórmulas ainda não foram validadas. Costure uma peça de teste e confira as medidas antes de produzir em quantidade.
            </p>
          )}
          <p className="mt-3 text-sm text-[#ddd7ee] lg:text-base">{pattern.description}</p>
        </div>
      )}

      {step === 1 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {recipe.params.map((p) => (
            <NumInput key={p.key} label={`${p.label || p.key} (${pattern.unit})`} step={0.5}
              value={paramValues[p.key] ?? p.value}
              onChange={(v) => setParamValues((s) => ({ ...s, [p.key]: v }))} />
          ))}
          <NumInput label={`Margem de costura (${pattern.unit})`} step={0.1} value={seam} onChange={setSeam} />
          <NumInput label={`Margem de acabamento (${pattern.unit})`} step={0.1} value={finish} onChange={setFinish} />
          <p className="text-xs text-[var(--dim)] sm:col-span-2 lg:text-sm">
            As margens só entram no corte se as fórmulas da receita as usarem (variável margemCostura). Nada é somado automaticamente por fora da fórmula.
          </p>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <Field label="Tipo de construção desta produção">
            <input aria-label="Tipo de construção" className={inputCls} value={construction}
              onChange={(e) => setConstruction(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-2 text-sm lg:text-base">
            {[["Tecido", pattern.fabricType || "—"], ["Estampa", pattern.printDirection || "—"], ["Reforços", pattern.reinforcements || "—"]].map(([k, v]) => (
              <div key={k} className="min-w-0 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <span className="block text-[11px] font-bold tracking-wide text-[var(--dim)] uppercase">{k}</span>
                <span className="block font-semibold break-words [overflow-wrap:anywhere]">{v}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-[var(--dim)] lg:text-sm">Para mudar tecido, estampa ou reforços de forma permanente, edite a receita do molde.</p>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-2">
          {cutParts.map((cp, i) => (
            <div key={i} className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 flex-1 font-bold break-words">{cp.part.name}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <button type="button" aria-label={`Diminuir quantidade de ${cp.part.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] text-lg"
                    onClick={() => setParts((ps) => ps.map((p, j) => (j === i ? { ...p, qty: Math.max(1, p.qty - 1) } : p)))}>
                    −
                  </button>
                  <span className="min-w-[52px] text-center text-sm font-semibold lg:text-base">{cp.part.qty}× / peça</span>
                  <button type="button" aria-label={`Aumentar quantidade de ${cp.part.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] text-lg"
                    onClick={() => setParts((ps) => ps.map((p, j) => (j === i ? { ...p, qty: p.qty + 1 } : p)))}>
                    +
                  </button>
                </span>
              </div>
              {cp.cutL !== null && cp.cutW !== null ? (
                <p className="mt-1 text-sm lg:text-base">
                  Cortar <strong className="text-[var(--accent)]">{fmt(cp.cutL)} × {fmt(cp.cutW)} {pattern.unit}</strong>
                  <span className="block text-xs text-[var(--dim)] lg:text-sm">
                    {cp.part.formulaL} = {fmt(cp.cutL)} · {cp.part.formulaW} = {fmt(cp.cutW)} · material: {cp.part.material || "—"}
                    {cp.part.allowRotate ? " · pode girar" : " · fio fixo"}
                  </span>
                </p>
              ) : (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-[#ffd479] lg:text-base">
                  <TriangleAlert size={15} /> {cp.errorL ?? cp.errorW}
                </p>
              )}
            </div>
          ))}
          {hasErrors && (
            <p className="text-sm text-[#ffd479] lg:text-base">Há partes com erro de fórmula. Corrija na receita (Editar receita) ou ajuste as medidas da etapa 2.</p>
          )}
        </div>
      )}

      {step === 4 && (
        <div className="mx-auto max-w-[280px] text-center">
          <p className="mb-3 text-sm text-[var(--dim)] lg:text-base">Quantas peças desta produção?</p>
          <div className="flex items-center justify-center gap-4">
            <button type="button" aria-label="Diminuir quantidade de peças"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] text-2xl"
              onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
            <input aria-label="Quantidade de peças" type="number" min={1} step={1}
              className={`${inputCls} w-24 text-center text-xl font-bold`}
              value={qty} onChange={(e) => setQty(Math.max(1, Math.round(Number(e.target.value) || 1)))} />
            <button type="button" aria-label="Aumentar quantidade de peças"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] text-2xl"
              onClick={() => setQty((q) => q + 1)}>+</button>
          </div>
          <p className="mt-4 text-sm text-[var(--dim)] lg:text-base">
            Total de partes a cortar: {parts.reduce((acc, p) => acc + p.qty, 0) * qty}
          </p>
        </div>
      )}

      {step === 5 && (
        <div>
          {suppliesCalc.length > 0 && (
            <div className="mb-3 rounded-[14px] border border-[var(--accent)] bg-[#b79cff14] p-3">
              <p className="text-xs font-bold tracking-wide text-[var(--dim)] uppercase lg:text-sm">
                Material total para {qty} peça(s)
              </p>
              <ul className="mt-1.5 space-y-1 text-sm lg:text-base">
                {suppliesCalc.map((sc, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 flex-1 font-semibold break-words">
                      {sc.supply.name}
                      {sc.supply.where.trim() && (
                        <span className="block text-xs font-normal text-[var(--dim)] lg:text-sm">onde vai: {sc.supply.where}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-right">
                      <strong className="text-[var(--accent)]">{fmt(sc.purchase)} {sc.supply.unit}</strong>
                      <span className="text-[var(--dim)]"> · gasto {fmt(sc.technical)} {sc.supply.unit}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">
                Some a isso o tecido da etapa de aproveitamento: é todo o material que esta produção gasta.
              </p>
            </div>
          )}
          <div className="space-y-2">
            {suppliesCalc.map((sc, i) => (
              <div key={i} className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3 text-sm lg:text-base">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">{sc.supply.name}</span>
                  <button
                    type="button"
                    aria-label={`Remover ${sc.supply.name}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center text-[#ff9db1]"
                    onClick={() => setFlowSupplies((ss) => ss.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className="text-[var(--dim)]">Cada peça gasta</span>
                  <input
                    {...FIELDS.updatePattern.recipe.supplies.qtyPerUnit}
                    aria-label={`Consumo de ${sc.supply.name} por peça`}
                    className={`${inputCls} w-24 text-center`}
                    type="number"
                    step={1}
                    value={sc.supply.qtyPerUnit}
                    onChange={(e) => setFlowSupplies((ss) => ss.map((s, j) => (j === i ? { ...s, qtyPerUnit: Number(e.target.value) } : s)))}
                  />
                  <select
                    aria-label={`Unidade de ${sc.supply.name}`}
                    className={`${inputCls} w-auto`}
                    value={sc.supply.unit}
                    onChange={(e) => setFlowSupplies((ss) => ss.map((s, j) => (j === i ? { ...s, unit: e.target.value } : s)))}
                  >
                    {SUPPLY_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                  <span className="text-[var(--dim)]">× {qty} peça(s)</span>
                </div>
                <input
                  {...FIELDS.updatePattern.recipe.supplies.where}
                  aria-label={`Onde vai ${sc.supply.name}`}
                  className={`${inputCls} mt-2`}
                  value={sc.supply.where}
                  placeholder="Onde vai? Ex.: só em cima da tampa…"
                  onChange={(e) => setFlowSupplies((ss) => ss.map((s, j) => (j === i ? { ...s, where: e.target.value } : s)))}
                />
                <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                  <div className="min-w-0"><span className="block text-[11px] font-bold text-[var(--dim)] uppercase">Técnico</span><strong className="block break-words [overflow-wrap:anywhere]">{fmt(sc.technical)} {sc.supply.unit}</strong></div>
                  <div className="min-w-0"><span className="block text-[11px] font-bold text-[var(--dim)] uppercase">Perda est.</span><strong className="block break-words [overflow-wrap:anywhere]">{fmt(sc.loss)} {sc.supply.unit}</strong></div>
                  <div className="min-w-0"><span className="block text-[11px] font-bold text-[var(--dim)] uppercase">Comprar</span><strong className="block text-[var(--accent)] break-words [overflow-wrap:anywhere]">{fmt(sc.purchase)} {sc.supply.unit}</strong></div>
                </div>
                {(() => {
                  const have = stockCover(stock, sc.supply.name, sc.supply.unit);
                  const left = round2(have - sc.purchase);
                  return (
                    <p className="mt-1.5 text-xs text-[var(--dim)] lg:text-sm">
                      Estoque: {fmt(have)} {sc.supply.unit} · {left >= 0 ? `sobra prevista de ${fmt(left)} ${sc.supply.unit}` : `faltam ${fmt(-left)} ${sc.supply.unit}`}
                    </p>
                  );
                })()}
              </div>
            ))}
            {suppliesCalc.length === 0 && (
              <p className="rounded-[12px] border-2 border-dashed border-[var(--border)] p-3 text-sm text-[var(--dim)] lg:text-base">
                Esta peça ainda não tem nenhum material cadastrado, por isso o cálculo não sabe o gasto dela.
                Toque nos materiais abaixo — zíper, cursor, viés, elástico… — e informe quanto cada peça gasta,
                que o app soma o total de todo o material para você.
              </p>
            )}
          </div>
          <div className="mt-4">
            <SupplyQuickAdd supplies={flowSupplies} onAdd={(s) => setFlowSupplies((ss) => [...ss, s])} />
          </div>
          {suppliesError && <p className="mt-2 text-sm font-semibold text-[#ff9db1] lg:text-base">{suppliesError}</p>}
          {suppliesDirty && (
            <div className="mt-4">
              <PrimaryBtn onClick={() => saveSuppliesMut.mutate()} disabled={saveSuppliesMut.isPending}>
                <Check size={17} /> {saveSuppliesMut.isPending ? "Salvando…" : "Salvar estes materiais na peça"}
              </PrimaryBtn>
              <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">
                Os totais acima já valem neste cálculo. Salvando, a peça guarda esta lista de materiais para as próximas vezes.
              </p>
            </div>
          )}
          <p className="mt-3 text-xs text-[var(--dim)] lg:text-sm">
            Consumo técnico = consumo por peça × quantidade de peças: é o gasto total do lote. A perda estimada só se aplica a materiais de rolo/metro, com a margem de segurança da receita.
            Aqui é só quantidade de material — preço não entra neste cálculo.
          </p>
        </div>
      )}

      {step === 6 && (
        <div>
          <div className="grid gap-3 sm:grid-cols-3">
            <NumInput label={`Largura útil do tecido (${pattern.unit})`} step={1} value={fabricWidth} onChange={setFabricWidth} />
            <NumInput label={`Espaço entre peças (${pattern.unit})`} step={0.5} value={gap} onChange={setGap} />
            <Field label={`Comprimento disponível (${pattern.unit}, opcional)`}>
              <input aria-label="Comprimento disponível" className={inputCls} type="number" min={0} step={1}
                value={available} onChange={(e) => setAvailable(e.target.value)} placeholder="Sem limite" />
            </Field>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-label="Usar painel de 50 por 70"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--accent)] bg-[#b79cff14] px-3.5 text-sm font-semibold transition active:scale-[0.97] lg:text-base"
              onClick={() => { setFabricWidth(50); setAvailable("70"); }}
            >
              Painel 50 × 70 {pattern.unit}
            </button>
            <span className="text-xs text-[var(--dim)] lg:text-sm">Trabalha com painel de sublimação? Um toque põe largura 50 e comprimento 70 — o encaixe recalcula sozinho.</span>
          </div>

          <div className="mt-4">
            <p className="mb-1 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase lg:text-sm">Repetir as partes nestes materiais</p>
            <p className="mb-2 text-xs text-[var(--dim)] lg:text-sm">
              Marcando os materiais, o MESMO conjunto de partes é cortado em cada um deles — por exemplo tecido, nylon 600 e napa —
              e o app calcula sozinho o gasto de cada material, por peça e pelo lote.
            </p>
            <div className="flex flex-wrap gap-2">
              {repeatCandidates.map((m) => {
                const on = repeatMaterials.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    aria-label={`Repetir partes em ${m}`}
                    onClick={() => setRepeatMaterials((ms) => (on ? ms.filter((x) => x !== m) : [...ms, m]))}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition active:scale-[0.97] lg:text-base ${on ? "grad-bg border-transparent text-white" : "border-[var(--border)] text-[var(--dim)]"}`}
                  >
                    {on && <Check size={14} />} {m}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase lg:text-sm">Partes que entram no painel</p>
            <PrimaryBtn className="mb-2" onClick={() => { setMsgMolde(""); setPuxarAberto(true); }}>
              <Scissors size={17} /> Puxar molde do Estúdio
            </PrimaryBtn>
            <p className="mb-2 text-xs text-[var(--dim)] lg:text-sm">
              Puxe um molde do Estúdio de Moldes para o painel: escolha um gabarito e vêm todas as partes dele
              juntas, com as medidas certas. As partes entram no cálculo na hora.
            </p>
            {msgMolde && (
              <p className="mb-2 rounded-[10px] border border-[var(--accent)] bg-[#b79cff14] p-3 text-sm text-[var(--text)] lg:text-base">
                {msgMolde}
              </p>
            )}
            {partsDirty && (
              <div className="mb-2">
                <PrimaryBtn onClick={() => savePartsMut.mutate()} disabled={savePartsMut.isPending}>
                  <Check size={17} /> {savePartsMut.isPending ? "Salvando…" : "Salvar estas partes na peça"}
                </PrimaryBtn>
                <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">
                  Salvando, a peça guarda estas partes para os próximos cálculos.
                </p>
              </div>
            )}
            {partsError && <p className="mb-2 text-sm font-semibold text-[#ff9db1] lg:text-base">{partsError}</p>}
            {puxarAberto && <PuxarMoldePanel onClose={() => setPuxarAberto(false)} onImport={importarMoldeCalc} />}
            <div className="space-y-1.5">
              {cutParts.map((cp, i) => (
                <label key={i} className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm lg:text-base">
                  <input
                    type="checkbox"
                    className="h-5 w-5 shrink-0 accent-[#b79cff]"
                    aria-label={`Incluir ${cp.part.name} no painel`}
                    checked={!excludedParts.has(i)}
                    onChange={(e) => setExcludedParts((prev) => {
                      const next = new Set(prev);
                      if (e.target.checked) next.delete(i); else next.add(i);
                      return next;
                    })}
                  />
                  <span className="flex-1 font-semibold">{cp.part.name}</span>
                  <span className="text-[var(--dim)]">
                    {cp.cutL !== null && cp.cutW !== null ? `${fmt(cp.cutL)} × ${fmt(cp.cutW)} ${pattern.unit} · ${cp.part.qty}×/peça` : "erro na fórmula"}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div className="mt-4 space-y-5">
            {activeCutParts.length === 0 ? (
              <p className="text-sm text-[var(--dim)] lg:text-base">Sem partes calculadas para encaixar.</p>
            ) : singleNest.ok ? (
              <div>
                <NestSvg nest={singleNest} fabricWidth={fabricWidth} unit={pattern.unit} pieceName={pattern.name} qty={qty} medidasFora={medidasForaPlano} />
                <div className="mt-2 flex flex-wrap gap-2 text-sm lg:text-base">
                  <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1">Comprimento: <strong>{fmt(singleNest.usedLength)} {pattern.unit}</strong></span>
                  <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1">Aproveitamento: <strong>{fmt(singleNest.utilizationPct)}%</strong></span>
                  <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1">Peças: <strong>{singleNest.placed.length}</strong></span>
                </div>
                {singleNest.isEstimate && (
                  <p className="mt-2 flex gap-1.5 text-sm text-[#ffd479] lg:text-base"><TriangleAlert size={16} className="shrink-0" /> Estimativa: há partes com recortes, curvas ou formato não retangular — o comprimento real pode variar.</p>
                )}
                {singleNest.exceedsAvailable && (
                  <p className="mt-2 flex gap-1.5 text-sm text-[#ff9db1] lg:text-base"><TriangleAlert size={16} className="shrink-0" /> O comprimento necessário ({fmt(singleNest.usedLength)} {pattern.unit}) passa do disponível ({available}).</p>
                )}
              </div>
            ) : (
              <p className="flex gap-1.5 rounded-[12px] border border-[#ff9db155] bg-[#ff9db114] p-3 text-sm text-[#ff9db1] lg:text-base">
                <TriangleAlert size={16} className="shrink-0" /> {singleNest.reason ?? "Não foi possível encaixar."}
              </p>
            )}
          </div>
          <p className="mt-3 text-xs text-[var(--dim)] lg:text-sm">
            Encaixe bidimensional por faixas: todas as peças juntas num só desenho, respeita o sentido do fio e só gira as peças que a receita permite girar.
            Com materiais marcados acima, o mesmo conjunto de partes é cortado em cada um deles — o gasto de cada material continua calculado separado, por peça e pelo lote, sem conta na mão.
          </p>
        </div>
      )}

      {step === 7 && (
        <div className="space-y-2">
          {shopping.map((r, i) => (
            <div key={i} className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm lg:text-base">
              <span className="min-w-0 flex-1 font-semibold break-words">{r.name}</span>
              <span className="text-right text-[var(--dim)]">
                precisa <strong className="text-[var(--text)]">{fmt(r.need)} {r.unit}</strong> · tem <strong className="text-[var(--text)]">{fmt(r.have)}</strong>
                <span className={`block font-bold ${r.missing > 0 ? "text-[#ff9db1]" : "text-[var(--ok)]"}`}>
                  {r.missing > 0 ? `falta ${fmt(r.missing)} ${r.unit}` : "coberto pelo estoque"}
                </span>
              </span>
            </div>
          ))}
          {shopping.length === 0 && <p className="text-sm text-[var(--dim)] lg:text-base">Nada para comparar: cadastre aviamentos na receita ou itens no estoque.</p>}
          <p className="text-xs text-[var(--dim)] lg:text-sm">O estoque não é descontado aqui — só quando a produção é confirmada no Planejador.</p>
        </div>
      )}

      {step === 8 && (
        <div>
          {shopping.filter((r) => r.missing > 0).length === 0 ? (
            <p className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 text-center text-sm lg:text-base">
              <Check size={18} className="mr-1 inline text-[var(--ok)]" /> O estoque cobre tudo desta produção. Nada para comprar.
            </p>
          ) : (
            <ul className="space-y-2">
              {shopping.filter((r) => r.missing > 0).map((r, i) => (
                <li key={i} className="flex justify-between rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm lg:text-base">
                  <span className="min-w-0 flex-1 font-semibold break-words">{r.name}</span>
                  <strong className="text-[var(--accent2)]">{fmt(r.missing)} {r.unit}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {step === 9 && (
        <div>
          <div className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-4">
            <h4 className="font-display text-lg">{pattern.name} — {qty} peça(s)</h4>
            <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">
              {cutParts.filter((cp) => cp.cutL !== null).length} tipos de parte · {suppliesCalc.length} aviamentos ·{" "}
              {nests.filter((fn) => fn.nest.ok).length} tecido(s) encaixado(s)
            </p>
            <ul className="mt-3 space-y-1 text-sm lg:text-base">
              {cutParts.map((cp, i) => (
                <li key={i}>
                  {cp.part.name}: {cp.cutL !== null ? `${fmt(cp.cutL ?? 0)} × ${fmt(cp.cutW ?? 0)} ${pattern.unit} × ${cp.part.qty * qty}` : "erro na fórmula"}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <PrimaryBtn onClick={() => downloadFichaPdf(fichaData)}>
              <FileText size={18} /> Baixar ficha em PDF
            </PrimaryBtn>
            <GhostBtn onClick={() => savePlanMut.mutate()} disabled={savePlanMut.isPending}>
              <ListChecks size={17} /> Salvar no Planejador
            </GhostBtn>
            <PrimaryBtn onClick={enviarParaPrecifiq} disabled={materiaisParaPrecifiq.length === 0} className="sm:col-span-2">
              <Tag size={18} /> Precificar no Precifiq Artes
            </PrimaryBtn>
          </div>
          {materiaisParaPrecifiq.length === 0 && (
            <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">
              Sem materiais para precificar: cadastre os materiais na etapa Consumo para mandar para o Precifiq.
            </p>
          )}
        </div>
      )}

      <div className="mt-7 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4 pb-2">
        <GhostBtn onClick={() => (step === 0 ? back() : setStep(step - 1))}>
          <ArrowLeft size={16} /> {step === 0 ? "Minhas peças" : "Voltar"}
        </GhostBtn>
        {step < 9 ? (
          <PrimaryBtn onClick={() => setStep(step + 1)}>
            Continuar <ArrowRight size={17} />
          </PrimaryBtn>
        ) : (
          <GhostBtn onClick={back}>Concluir</GhostBtn>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Ficha

function Ficha({
  pattern, stock, go, back,
}: {
  pattern: PatternRow;
  stock: StockRow[];
  go: (s: Screen) => void;
  back: () => void;
}) {
  const recipe = useMemo(() => parseRecipe(pattern.recipe), [pattern.recipe]);
  const [qty, setQty] = useState(1);
  const [fabricWidth, setFabricWidth] = useState(140);
  const vars = useMemo(() => buildVars(recipe.params, pattern.seamMargin, pattern.finishMargin), [recipe, pattern]);
  // A biblioteca do Estúdio carrega junto com a ficha, pelo mesmo motivo
  // do cálculo: o desenho de verdade do molde volta sem puxar de novo.
  const templates = useLibrary((s) => s.templates);
  const carregarBiblioteca = useLibrary((s) => s.load);
  useEffect(() => { void carregarBiblioteca(); }, [carregarBiblioteca]);
  const cutParts = useMemo(() => computeCutParts(partesComContorno(recipe.parts, templates), vars), [recipe, templates, vars]);
  const suppliesCalc = useMemo(() => computeSupplies(recipe.supplies, qty), [recipe.supplies, qty]);
  const nests = useMemo(() => groupNests(cutParts, qty, fabricWidth, 0, null), [cutParts, qty, fabricWidth]);
  // Um só desenho com todos os moldes juntos (o gasto de cada material
  // continua calculado separado em "Consumo de tecido").
  const singleNest = useMemo(() => nestPieces(expandPieces(moldCutParts(cutParts), qty), fabricWidth, 0, null), [cutParts, qty, fabricWidth]);
  // Medidas das partes que ficam fora do desenho (ex.: o painel 125 × 38
  // cm): aparecem só escritas no resumo do plano, sem quadrado.
  const medidasForaPlano = useMemo(() => partesForaDoPlano(cutParts), [cutParts]);

  const fichaData = {
    patternName: pattern.name,
    category: pattern.category,
    version: pattern.version,
    status: pattern.status,
    constructionType: pattern.constructionType,
    unit: pattern.unit,
    finalMeasures: recipe.params.map((p) => ({ label: p.label || p.key, value: p.value })),
    seamMargin: pattern.seamMargin,
    finishMargin: pattern.finishMargin,
    qty,
    cutParts,
    supplies: suppliesCalc,
    fabricSummary: nests.filter((fn) => fn.nest.ok).map((fn) => ({
      material: fn.material, width: fabricWidth, length: fn.nest.usedLength,
      utilization: fn.nest.utilizationPct, isEstimate: fn.nest.isEstimate,
    })),
    instructions: pattern.instructions,
  };

  return (
    <div>
      <BackBar title={`Ficha técnica — ${pattern.name}`} onBack={back} />
      <div className="grid gap-3 sm:grid-cols-2">
        <NumInput label="Quantidade de peças" value={qty} step={1} min={1} onChange={(v) => setQty(Math.max(1, Math.round(v)))} />
        <NumInput label={`Largura útil do tecido (${pattern.unit})`} value={fabricWidth} step={1} min={1} onChange={setFabricWidth} />
      </div>

      <div className="mt-4 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4">
        {patternImage(pattern) && (
          <img src={patternImage(pattern)!} alt={`Foto de ${pattern.name}`} className="h-40 w-full rounded-[12px] object-cover" />
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <h3 className="font-display text-xl">{pattern.name}</h3>
          <StatusBadge status={pattern.status} />
          <span className="text-sm text-[var(--dim)] lg:text-base">receita v{pattern.version}</span>
        </div>

        <SectionTitle>Medidas finais</SectionTitle>
        <div className="flex flex-wrap gap-2">
          {recipe.params.map((p) => (
            <span key={p.key} className="rounded-full bg-[var(--surface2)] px-3 py-1.5 text-sm lg:text-base">
              {p.label || p.key}: <strong>{fmt(p.value)} {pattern.unit}</strong>
            </span>
          ))}
          <span className="rounded-full bg-[var(--surface2)] px-3 py-1.5 text-sm lg:text-base">
            Margens: costura {fmt(pattern.seamMargin)} · acabamento {fmt(pattern.finishMargin)} {pattern.unit}
          </span>
        </div>

        <SectionTitle>Desenho e medidas das partes</SectionTitle>
        {singleNest.ok ? (
          <NestSvg nest={singleNest} fabricWidth={fabricWidth} unit={pattern.unit} pieceName={pattern.name} qty={qty} medidasFora={medidasForaPlano} />
        ) : (
          <p className="text-sm text-[#ff9db1] lg:text-base">{singleNest.reason}</p>
        )}

        <SectionTitle>Consumo de tecido</SectionTitle>
        {nests.map((fn) => (
          <div key={fn.material} className="mb-3">
            <p className="mb-1.5 text-sm font-bold lg:text-base">{fn.material}</p>
            {fn.nest.ok ? (
              <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">
                Comprimento estimado {fmt(fn.nest.usedLength)} {pattern.unit} · aproveitamento {fmt(fn.nest.utilizationPct)}%
                {fn.nest.isEstimate ? " · estimativa (partes com recortes/curvas)" : ""}
                {(() => {
                  const have = stockCover(stock, fn.material, pattern.unit);
                  return have > 0 ? ` · estoque: ${fmt(have)} ${pattern.unit}` : "";
                })()}
              </p>
            ) : (
              <p className="text-sm text-[#ff9db1] lg:text-base">{fn.nest.reason}</p>
            )}
          </div>
        ))}

        <SectionTitle>Materiais e aviamentos</SectionTitle>
        <ul className="space-y-1.5 text-sm lg:text-base">
          {suppliesCalc.map((sc, i) => (
            <li key={i} className="flex justify-between gap-2 rounded-[10px] bg-[var(--surface2)] px-3 py-2">
              <span className="min-w-0 flex-1 font-semibold break-words">
                {sc.supply.name}
                {sc.supply.where.trim() && <span className="block text-xs font-normal text-[var(--dim)] lg:text-sm">onde vai: {sc.supply.where}</span>}
              </span>
              <span className="shrink-0 text-right">{fmt(sc.purchase)} {sc.supply.unit}{sc.supply.roll ? " (c/ segurança)" : ""}</span>
            </li>
          ))}
          {suppliesCalc.length === 0 && <li className="text-[var(--dim)]">Nenhum aviamento cadastrado.</li>}
        </ul>

        <SectionTitle>Instruções</SectionTitle>
        <p className="text-sm whitespace-pre-wrap text-[#ddd7ee] lg:text-base">
          {pattern.instructions.trim() ? pattern.instructions : "Sem instruções cadastradas na receita."}
        </p>
      </div>

      <div className="mt-4 grid gap-2 pb-2 sm:grid-cols-2">
        <PrimaryBtn onClick={() => downloadFichaPdf(fichaData)}>
          <FileText size={18} /> Baixar PDF da ficha
        </PrimaryBtn>
        <GhostBtn onClick={() => go({ kind: "flow", id: pattern.id })}>
          <Calculator size={17} /> Abrir cálculo completo
        </GhostBtn>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Production

type PlanSnapshot = {
  lines?: string[];
  deductions?: { name: string; unit: string; qty: number }[];
  totalMinutes?: number | null;
};

function parseSnapshot(json: string): PlanSnapshot {
  try {
    return JSON.parse(json) as PlanSnapshot;
  } catch {
    return {};
  }
}

function parsePlanItems(json: string): { patternId: number; patternName: string; qty: number }[] {
  try {
    const raw = JSON.parse(json) as { patternId: number; patternName: string; qty: number }[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function Production({
  patterns, stock, plans, go,
}: {
  patterns: PatternRow[];
  stock: StockRow[];
  plans: PlanRow[];
  go: (s: Screen) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [items, setItems] = useState<{ patternId: number; qty: number }[]>([]);
  const [pickId, setPickId] = useState<number | "">("");
  const [fabricWidth, setFabricWidth] = useState(140);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const consolidated = useMemo(() => {
    const supplyMap = new Map<string, { name: string; unit: string; technical: number; purchase: number }>();
    const fabricMap = new Map<string, { name: string; unit: string; length: number }>();
    let minutes = 0;
    let minutesMissing = false;
    for (const item of items) {
      const pattern = patterns.find((p) => p.id === item.patternId);
      if (!pattern) continue;
      const recipe = parseRecipe(pattern.recipe);
      for (const sc of computeSupplies(recipe.supplies, item.qty)) {
        const key = `${sc.supply.name}|${sc.supply.unit}`;
        const cur = supplyMap.get(key) ?? { name: sc.supply.name, unit: sc.supply.unit, technical: 0, purchase: 0 };
        cur.technical = round2(cur.technical + sc.technical);
        cur.purchase = round2(cur.purchase + sc.purchase);
        supplyMap.set(key, cur);
      }
      const vars = buildVars(recipe.params, pattern.seamMargin, pattern.finishMargin);
      const cps = computeCutParts(recipe.parts, vars);
      for (const fn of groupNests(cps, item.qty, fabricWidth, 0, null)) {
        if (!fn.nest.ok) continue;
        const key = `${fn.material}|${pattern.unit}`;
        const cur = fabricMap.get(key) ?? { name: fn.material, unit: pattern.unit, length: 0 };
        cur.length = round2(cur.length + fn.nest.usedLength);
        fabricMap.set(key, cur);
      }
      if (pattern.minutesPerUnit) minutes += pattern.minutesPerUnit * item.qty;
      else minutesMissing = true;
    }
    const rows = [
      ...[...supplyMap.values()].map((r) => ({ name: r.name, unit: r.unit, need: r.purchase, technical: r.technical })),
      ...[...fabricMap.values()].map((r) => ({ name: `${r.name} (tecido)`, unit: r.unit, need: r.length, technical: r.length })),
    ].map((r) => {
      const have = stockCover(stock, r.name.replace(" (tecido)", ""), r.unit);
      return { ...r, have, missing: round2(Math.max(0, r.need - have)) };
    });
    return { rows, minutes, minutesMissing };
  }, [items, patterns, stock, fabricWidth]);

  const saveMut = useMutation({
    mutationFn: async () => {
      const planItems = items
        .map((it) => {
          const pattern = patterns.find((p) => p.id === it.patternId);
          return pattern ? { patternId: pattern.id, patternName: pattern.name, qty: it.qty } : null;
        })
        .filter((x): x is { patternId: number; patternName: string; qty: number } => x !== null);
      const lines = consolidated.rows.map(
        (r) => `${r.name}: precisa ${fmt(r.need)} ${r.unit} · estoque ${fmt(r.have)} · ${r.missing > 0 ? `comprar ${fmt(r.missing)} ${r.unit}` : "coberto"}`,
      );
      const deductions = consolidated.rows.map((r) => ({
        name: r.name.replace(" (tecido)", ""), unit: r.unit, qty: r.technical,
      }));
      return await api.savePlan({
        name: name.trim() || "Produção sem nome",
        items: JSON.stringify(planItems),
        snapshot: JSON.stringify({
          lines,
          deductions,
          totalMinutes: consolidated.minutesMissing ? null : consolidated.minutes,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      setItems([]);
      setName("");
    },
  });

  const confirmMut = useMutation({
    mutationFn: async (id: number) => await api.confirmPlan({ id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      queryClient.invalidateQueries({ queryKey: ["stock"] });
      setConfirmingId(null);
    },
  });
  const deleteMut = useMutation({
    mutationFn: async (id: number) => await api.deletePlan({ id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      setDeletingId(null);
    },
  });

  return (
    <div>
      <h2 className="font-display text-[26px]">Planejador de <span className="grad-text">produção</span></h2>
      <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">
        Junte vários modelos numa produção só: o consumo é consolidado, comparado com o estoque e vira lista de compras.
        O estoque só é descontado quando você confirma a produção.
      </p>

      <SectionTitle>Nova produção</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome da produção">
          <input {...FIELDS.savePlan.name} aria-label="Nome da produção" className={inputCls} value={name}
            placeholder="Ex.: Encomenda da semana"
            onChange={(e) => setName(e.target.value)} />
        </Field>
        <NumInput label={`Largura do tecido p/ encaixe (${"cm"})`} value={fabricWidth} step={1} min={1} onChange={setFabricWidth} />
      </div>

      <div className="mt-3 flex gap-2">
        <select aria-label="Escolher modelo para adicionar" className={`${inputCls} flex-1`} value={pickId}
          onChange={(e) => setPickId(e.target.value === "" ? "" : Number(e.target.value))}>
          <option value="">Escolher modelo…</option>
          {patterns.map((p) => (
            <option key={p.id} value={p.id}>{p.name} ({p.category})</option>
          ))}
        </select>
        <PrimaryBtn
          disabled={pickId === ""}
          onClick={() => {
            if (pickId === "") return;
            setItems((its) => {
              const existing = its.find((i) => i.patternId === pickId);
              if (existing) return its.map((i) => (i.patternId === pickId ? { ...i, qty: i.qty + 1 } : i));
              return [...its, { patternId: pickId, qty: 1 }];
            });
            setPickId("");
          }}
        >
          Adicionar
        </PrimaryBtn>
      </div>

      <div className="mt-3 space-y-2">
        {items.map((item) => {
          const pattern = patterns.find((p) => p.id === item.patternId);
          if (!pattern) return null;
          return (
            <div key={item.patternId} className="flex items-center gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3">
              {patternImage(pattern) && (
                <img src={patternImage(pattern)!} alt="" className="h-11 w-11 rounded-[8px] object-cover" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{pattern.name}</span>
                <button type="button" className="text-xs font-semibold text-[var(--accent)] lg:text-sm"
                  onClick={() => go({ kind: "detail", id: pattern.id })}>
                  Ver molde
                </button>
              </span>
              <span className="flex items-center gap-2">
                <button type="button" aria-label={`Diminuir ${pattern.name}`}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] text-lg"
                  onClick={() => setItems((its) => its.map((i) => (i.patternId === item.patternId ? { ...i, qty: Math.max(1, i.qty - 1) } : i)))}>−</button>
                <span className="min-w-[30px] text-center font-bold">{item.qty}</span>
                <button type="button" aria-label={`Aumentar ${pattern.name}`}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] text-lg"
                  onClick={() => setItems((its) => its.map((i) => (i.patternId === item.patternId ? { ...i, qty: i.qty + 1 } : i)))}>+</button>
                <button type="button" aria-label={`Remover ${pattern.name}`}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] text-[#ff9db1]"
                  onClick={() => setItems((its) => its.filter((i) => i.patternId !== item.patternId))}>
                  <X size={16} />
                </button>
              </span>
            </div>
          );
        })}
        {items.length === 0 && (
          <p className="rounded-[12px] border border-dashed border-[var(--border)] p-4 text-center text-sm text-[var(--dim)] lg:text-base">
            Nenhum modelo na produção ainda. Escolha um modelo acima para começar — ex.: 20 necessaires, 15 estojos, 30 bolsinhas.
          </p>
        )}
      </div>

      {items.length > 0 && (
        <>
          <SectionTitle>Consumo consolidado × estoque</SectionTitle>
          <div className="space-y-2">
            {consolidated.rows.map((r, i) => (
              <div key={i} className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm lg:text-base">
                <span className="min-w-0 flex-1 font-semibold break-words">{r.name}</span>
                <span className="text-right text-[var(--dim)]">
                  precisa <strong className="text-[var(--text)]">{fmt(r.need)} {r.unit}</strong> · estoque <strong className="text-[var(--text)]">{fmt(r.have)}</strong>
                  <span className={`block font-bold ${r.missing > 0 ? "text-[#ff9db1]" : "text-[var(--ok)]"}`}>
                    {r.missing > 0 ? `comprar ${fmt(r.missing)} ${r.unit}` : "coberto"}
                  </span>
                </span>
              </div>
            ))}
            {consolidated.rows.length === 0 && <p className="text-sm text-[var(--dim)] lg:text-base">Sem consumo calculado para estes itens.</p>}
          </div>
          <PrimaryBtn className="mt-3" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
            <ListChecks size={18} /> Salvar produção
          </PrimaryBtn>
        </>
      )}

      <SectionTitle>Produções salvas</SectionTitle>
      <div className="space-y-3 pb-2">
        {plans.length === 0 && <p className="text-sm text-[var(--dim)] lg:text-base">Nenhuma produção salva ainda.</p>}
        {plans.map((plan) => {
          const planItems = parsePlanItems(plan.items);
          const snap = parseSnapshot(plan.snapshot);
          return (
            <div key={plan.id} className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-lg">{plan.name}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold lg:text-sm ${plan.status === "confirmado" ? "bg-[#1d4d33] text-[#7be0a3]" : "bg-[#35304d] text-[#c9c2dd]"}`}>
                  {plan.status === "confirmado" ? "Confirmada" : "Planejada"}
                </span>
                <span className="text-xs text-[var(--dim)] lg:text-sm">{new Date(plan.createdAt).toLocaleDateString("pt-BR")}</span>
              </div>
              <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">
                {planItems.map((it) => `${it.qty}× ${it.patternName}`).join(" · ")}
              </p>
              {snap.lines && snap.lines.length > 0 && (
                <ul className="mt-2 space-y-0.5 text-[13px] text-[#ddd7ee]">
                  {snap.lines.map((l, i) => <li key={i}>• {l}</li>)}
                </ul>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {plan.status !== "confirmado" && confirmingId !== plan.id && (
                  <GhostBtn onClick={() => setConfirmingId(plan.id)}>
                    <Play size={15} /> Confirmar produção
                  </GhostBtn>
                )}
                {confirmingId === plan.id && (
                  <>
                    <span className="w-full text-sm font-semibold text-[#ffd479] lg:text-base">Confirmar desconta o consumo do estoque. Continuar?</span>
                    <GhostBtn onClick={() => confirmMut.mutate(plan.id)} disabled={confirmMut.isPending}>
                      <Check size={15} /> Sim, confirmar e baixar estoque
                    </GhostBtn>
                    <GhostBtn onClick={() => setConfirmingId(null)}>Cancelar</GhostBtn>
                  </>
                )}
                {deletingId === plan.id ? (
                  <>
                    <GhostBtn onClick={() => deleteMut.mutate(plan.id)} disabled={deleteMut.isPending}>
                      <Trash2 size={15} /> Sim, excluir
                    </GhostBtn>
                    <GhostBtn onClick={() => setDeletingId(null)}>Cancelar</GhostBtn>
                  </>
                ) : (
                  <GhostBtn onClick={() => setDeletingId(plan.id)}>
                    <Trash2 size={15} /> Excluir
                  </GhostBtn>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Stock

function StockScreen({ stock }: { stock: StockRow[] }) {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("un");
  const [quantity, setQuantity] = useState(0);
  const [nameError, setNameError] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["stock"] });
  const saveMut = useMutation({
    mutationFn: async () => await api.saveStockItem({ id: editingId, name: name.trim(), unit, quantity }),
    onSuccess: () => {
      invalidate();
      setEditingId(null);
      setName("");
      setQuantity(0);
      setUnit("un");
    },
  });
  const delMut = useMutation({
    mutationFn: async (id: number) => await api.deleteStockItem({ id }),
    onSuccess: () => {
      invalidate();
      setDeletingId(null);
    },
  });

  return (
    <div>
      <h2 className="font-display text-[26px]">Estoque do <span className="grad-text">ateliê</span></h2>
      <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">
        Cadastre o que você tem: tecidos (pelo nome do material da receita, ex.: “Tecido externo”), zíper, cursores, viés…
        O nome precisa ser igual ao da receita para o cálculo comparar.
      </p>

      <div className="mt-4 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-4">
        <h3 className="font-display text-lg">{editingId ? "Editar item" : "Adicionar item"}</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label="Material / aviamento">
            <input {...FIELDS.saveStockItem.name} aria-label="Nome do item de estoque" className={inputCls} value={name}
              placeholder="Ex.: Zíper, Tecido externo"
              onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Unidade">
            <select aria-label="Unidade do item" className={inputCls} value={unit} onChange={(e) => setUnit(e.target.value)}>
              {SUPPLY_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </Field>
          <Field label="Quantidade em estoque">
            <input {...FIELDS.saveStockItem.quantity} aria-label="Quantidade em estoque" className={inputCls} type="number" step={1}
              value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
          </Field>
        </div>
        {nameError && <p className="mt-2 text-sm font-semibold text-[#ff9db1] lg:text-base">{nameError}</p>}
        <div className="mt-3 flex gap-2">
          <PrimaryBtn
            disabled={saveMut.isPending}
            onClick={() => {
              if (!name.trim()) {
                setNameError("Escreva o nome do material para salvar.");
                return;
              }
              setNameError("");
              saveMut.mutate();
            }}
          >
            <Check size={17} /> {editingId ? "Salvar alteração" : "Adicionar ao estoque"}
          </PrimaryBtn>
          {editingId && (
            <GhostBtn onClick={() => { setEditingId(null); setName(""); setQuantity(0); setUnit("un"); }}>
              Cancelar edição
            </GhostBtn>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-2 pb-2">
        {stock.length === 0 && (
          <p className="rounded-[12px] border border-dashed border-[var(--border)] p-4 text-center text-sm text-[var(--dim)] lg:text-base">
            Estoque vazio. Adicione os materiais que você já tem no ateliê.
          </p>
        )}
        {stock.map((s) => (
          <div key={s.id} className="flex items-center gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
            <Package size={18} className="shrink-0 text-[var(--accent)]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{s.name}</span>
              <span className="text-xs text-[var(--dim)] lg:text-sm">unidade: {s.unit}</span>
            </span>
            <strong className="text-lg">{fmt(s.quantity)} <span className="text-sm text-[var(--dim)] lg:text-base">{s.unit}</span></strong>
            <button type="button" aria-label={`Editar ${s.name}`}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)]"
              onClick={() => { setEditingId(s.id); setName(s.name); setUnit(s.unit); setQuantity(s.quantity); }}>
              <Pencil size={16} />
            </button>
            {deletingId === s.id ? (
              <button type="button" aria-label={`Confirmar exclusão de ${s.name}`}
                className="flex h-11 items-center rounded-full bg-[#5d2233] px-3 text-sm font-bold text-[#ff9db1] lg:text-base"
                onClick={() => delMut.mutate(s.id)}>
                Excluir?
              </button>
            ) : (
              <button type="button" aria-label={`Excluir ${s.name}`}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] text-[#ff9db1]"
                onClick={() => setDeletingId(s.id)}>
                <Trash2 size={16} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ App

function AppInner({ userEmail }: { userEmail?: string }) {
  const [screen, setScreen] = useState<Screen>({ kind: "home" });

  const patternsQuery = useQuery({ queryKey: ["patterns"], queryFn: () => api.listPatterns({}) });
  const stockQuery = useQuery({ queryKey: ["stock"], queryFn: () => api.listStock({}) });
  const plansQuery = useQuery({ queryKey: ["plans"], queryFn: () => api.listPlans({}) });

  const patterns = patternsQuery.data?.patterns ?? [];
  const stock = stockQuery.data?.items ?? [];
  const plans = plansQuery.data?.plans ?? [];

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

  // Peça de teste real que a Artes pediu para deixar cadastrada ("deixa aí
  // pra eu ver"): a bolsinha casinha Casa da Princesa, com as medidas que
  // ela passou. A action é idempotente — se a peça já existe, nada muda, e
  // a marca no aparelho evita recadastrar se ela excluir a peça.
  const queryClient = useQueryClient();
  const seedTriedRef = useRef(false);
  useEffect(() => {
    if (seedTriedRef.current || patternsQuery.isPending) return;
    seedTriedRef.current = true;
    const casa = patterns.find((p) => isCasaPrincesa(p));
    if (casa) {
      // A peça já existe: garante o viés de gorgurão de 3,50 m que faltava.
      // A action só altera a peça se o viés ainda não estiver certo.
      const recipe = parseRecipe(casa.recipe);
      const vies = recipe.supplies.find((s) => s.name.trim().toLowerCase().includes("gorgur"));
      if (vies && vies.qtyPerUnit === 3.5 && vies.unit === "m") return;
      api
        .seedCasaPrincesa({})
        .then(() => {
          queryClient.invalidateQueries({ queryKey: ["patterns"] });
        })
        .catch(() => {
          // se falhar, o viés pode ser adicionado editando a receita
        });
      return;
    }
    let done = false;
    try {
      done = window.localStorage.getItem("casa-princesa-seed-v1") === "1";
    } catch {
      done = false;
    }
    if (done) return;
    api
      .seedCasaPrincesa({})
      .then(() => {
        try {
          window.localStorage.setItem("casa-princesa-seed-v1", "1");
        } catch {
          // sem armazenamento local, a action continua idempotente
        }
        queryClient.invalidateQueries({ queryKey: ["patterns"] });
      })
      .catch(() => {
        // se falhar, a peça pode ser cadastrada pela tela de nova peça
      });
  }, [patterns, patternsQuery.isPending, queryClient]);

  // Grava a foto real da casinha (a que a Artes enviou) no armazenamento da
  // peça, para ela ficar na lista, no detalhe e na ficha como foto da peça.
  const photoTriedRef = useRef(false);
  useEffect(() => {
    if (photoTriedRef.current) return;
    const target = patterns.find((p) => isCasaPrincesa(p) && !p.imageUrl);
    if (!target) return;
    photoTriedRef.current = true;
    (async () => {
      try {
        const resp = await fetch(casaPrincesaFoto);
        const blob = await resp.blob();
        const file = new File([blob], "casa-da-princesa.jpg", { type: "image/jpeg" });
        const { dataBase64, mimeType } = await fileToBase64(file);
        await api.uploadPatternImage({ id: target.id, dataBase64, mimeType });
        queryClient.invalidateQueries({ queryKey: ["patterns"] });
      } catch {
        // a foto embutida continua aparecendo na lista, no detalhe e na ficha
      }
    })();
  }, [patterns, queryClient]);

  const go = (s: Screen) => setScreen(s);
  const home = () => setScreen({ kind: "home" });
  const currentPattern = "id" in screen && screen.id !== null
    ? patterns.find((p) => p.id === screen.id) ?? null
    : null;

  const tabFor = (s: Screen): string =>
    s.kind === "production" ? "production" : s.kind === "stock" ? "stock" : "home";
  const activeTab = tabFor(screen);

  const tabs = [
    { key: "home", label: "Minhas peças", icon: BookOpen, target: { kind: "home" } as Screen },
    { key: "production", label: "Produção", icon: ListChecks, target: { kind: "production" } as Screen },
    { key: "stock", label: "Estoque", icon: Package, target: { kind: "stock" } as Screen },
  ];

  return (
    <div className="costura-app min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      {/* No computador o app usa a tela toda (até 1600 px); no celular continua
          igual, ocupando a largura cheia e empilhado. */}
      <main className="mx-auto w-full max-w-3xl px-4 pt-4 pb-28 md:max-w-5xl lg:max-w-[1600px]">
        <header className="mb-4 flex items-center gap-2.5">
          <span className="grad-bg flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] text-white">
            <Scissors size={20} />
          </span>
          <div className="shrink-0">
            <h1 className="font-display text-[22px] leading-none whitespace-nowrap">
              Magic <span className="grad-text">Costura</span>
            </h1>
            <p className="text-xs whitespace-nowrap text-[var(--dim)] lg:text-sm">Cálculo de material</p>
          </div>
          <button
            type="button"
            onClick={() => go({ kind: "nova" })}
            className="grad-bg ml-auto inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-bold whitespace-nowrap text-white lg:text-base"
          >
            <Camera size={16} /> Nova peça
          </button>
        </header>

        {patternsQuery.isPending ? (
          <p className="py-16 text-center text-sm text-[var(--dim)] lg:text-base">Carregando suas peças…</p>
        ) : patternsQuery.isError ? (
          <div className="py-16 text-center">
            <p className="text-sm text-[#ff9db1] lg:text-base">Não foi possível carregar os moldes.</p>
            <GhostBtn className="mt-3" onClick={() => patternsQuery.refetch()}>Tentar de novo</GhostBtn>
          </div>
        ) : (
          <>
            {screen.kind === "home" && <Home patterns={patterns} go={go} />}
            {screen.kind === "nova" && <PhotoStart go={go} back={home} />}
            {screen.kind === "detail" && currentPattern && (
              <Detail pattern={currentPattern} go={go} back={home} />
            )}
            {screen.kind === "detail" && !currentPattern && (
              <p className="py-10 text-center text-sm text-[var(--dim)] lg:text-base">Esta peça não está mais cadastrada.</p>
            )}
            {screen.kind === "editor" && (
              <Editor
                pattern={screen.id !== null ? currentPattern : null}
                go={go}
                back={() => (screen.id !== null && currentPattern ? go({ kind: "detail", id: screen.id }) : home())}
              />
            )}
            {screen.kind === "flow" && currentPattern && (
              <GuidedFlow pattern={currentPattern} stock={stock} go={go} back={() => go({ kind: "detail", id: currentPattern.id })} userEmail={userEmail} />
            )}
            {screen.kind === "ficha" && currentPattern && (
              <Ficha pattern={currentPattern} stock={stock} go={go} back={() => go({ kind: "detail", id: currentPattern.id })} />
            )}
            {screen.kind === "production" && (
              <Production patterns={patterns} stock={stock} plans={plans} go={go} />
            )}
            {screen.kind === "stock" && <StockScreen stock={stock} />}
          </>
        )}
      </main>

      <nav className="fixed right-0 bottom-0 left-0 z-20 border-t border-[var(--border)] bg-[#171423f2] pb-safe backdrop-blur">
        <div className="mx-auto flex max-w-3xl md:max-w-5xl lg:max-w-[1600px]">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => go(t.target)}
                className={`flex min-h-[58px] flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                  active ? "text-[var(--accent)]" : "text-[var(--dim)]"
                }`}
              >
                <Icon size={21} />
                {t.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => go({ kind: "nova" })}
            className="flex min-h-[58px] flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-[var(--dim)] lg:text-sm"
          >
            <Camera size={21} />
            Nova peça
          </button>
        </div>
      </nav>
    </div>
  );
}


export function App({ onClose, userEmail }: { onClose?: () => void; userEmail?: string }) {
  // Quando o aplicativo abre a partir de um botão da WiseMagic, o App passa
  // onClose e esta barra aparece no topo para voltar à plataforma. No uso
  // isolado (sem onClose) o aplicativo abre exatamente como no espaço.
  return (
    <QueryClientProvider client={queryClient}>
      {onClose ? (
        <div className="costura-app sticky top-0 z-50 flex items-center gap-3 border-b border-white/10 bg-black/95 px-3 py-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-white hover:bg-white/10 lg:text-base"
          >
            ← Voltar
          </button>
          <span className="text-xs font-bold uppercase tracking-wider text-white/60 lg:text-sm">
            WiseMagic
          </span>
        </div>
      ) : null}
      <AppInner userEmail={userEmail} />
    </QueryClientProvider>
  );
}
