// Motor de cálculos do Magic Costura — funções puras, independentes da
// interface (spec, seção 12). Avalia fórmulas parametrizadas das receitas,
// calcula consumo de aviamentos e faz o encaixe 2D das partes no tecido.

export type Part = {
  name: string;
  material: string;
  qty: number;
  shape: string;
  formulaL: string;
  formulaW: string;
  allowRotate: boolean;
  notes: string;
  /**
   * Contorno de verdade do molde, vindo do Estúdio de Moldes (o `d` exato
   * do gabarito, em mm, sem redesenho). Só existe quando a parte foi
   * puxada de um molde; parte digitada à mão não tem — aí o plano de corte
   * desenha o retângulo da medida, como antes. O tamanho continua sendo o
   * exato do molde (fórmulas com o número mesmo); o Costura só calcula o
   * corte, não mede nada.
   */
  outlineD?: string;
  /** viewBox [x, y, w, h] do `outlineD`, em mm. */
  outlineVb?: [number, number, number, number];
  /**
   * Id do gabarito do Estúdio de onde a parte foi puxada (e id da parte
   * dentro do gabarito). Marca a parte como molde mesmo sem o contorno
   * salvo — ao abrir o cálculo, o contorno de verdade é buscado de novo na
   * biblioteca do Estúdio por este id. Parte digitada à mão não tem.
   */
  templateId?: string;
  templatePartId?: string;
};

export type Param = { key: string; label: string; value: number };

export type Supply = {
  name: string;
  qtyPerUnit: number;
  unit: string;
  roll: boolean;
  safetyPct: number;
  /** Local de aplicação na peça (ex.: "em cima da tampa", "por dentro"). */
  where: string;
};

export type Recipe = {
  params: Param[];
  parts: Part[];
  supplies: Supply[];
  history: { version: number; at: string; note: string }[];
};

export const EMPTY_RECIPE: Recipe = { params: [], parts: [], supplies: [], history: [] };

export function parseRecipe(json: string): Recipe {
  try {
    const raw = JSON.parse(json) as Partial<Recipe>;
    return {
      params: Array.isArray(raw.params) ? raw.params : [],
      parts: Array.isArray(raw.parts) ? raw.parts : [],
      supplies: Array.isArray(raw.supplies)
        ? raw.supplies.map((s) => ({
            name: s.name ?? "",
            qtyPerUnit: s.qtyPerUnit ?? 0,
            unit: s.unit ?? "un",
            roll: s.roll ?? false,
            safetyPct: s.safetyPct ?? 0,
            where: s.where ?? "",
          }))
        : [],
      history: Array.isArray(raw.history) ? raw.history : [],
    };
  } catch {
    return EMPTY_RECIPE;
  }
}

// ------------------------------------------------------------ FÓRMULAS

type Token =
  | { kind: "num"; value: number }
  | { kind: "ident"; name: string }
  | { kind: "op"; op: string };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i] ?? "";
    if (ch === " " || ch === "\t") {
      i += 1;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(expr[i + 1] ?? ""))) {
      let j = i;
      let text = "";
      while (j < expr.length && /[0-9.,]/.test(expr[j] ?? "")) {
        text += expr[j] === "," ? "." : expr[j];
        j += 1;
      }
      tokens.push({ kind: "num", value: Number(text) });
      i = j;
      continue;
    }
    if (/[A-Za-z_À-ÿ]/.test(ch)) {
      let j = i;
      let name = "";
      while (j < expr.length && /[A-Za-z0-9_À-ÿ]/.test(expr[j] ?? "")) {
        name += expr[j];
        j += 1;
      }
      tokens.push({ kind: "ident", name });
      i = j;
      continue;
    }
    if ("+-*/()".includes(ch)) {
      tokens.push({ kind: "op", op: ch });
      i += 1;
      continue;
    }
    throw new Error(`Caractere não reconhecido na fórmula: "${ch}"`);
  }
  return tokens;
}

export type EvalResult = { ok: true; value: number } | { ok: false; error: string };

/** Avalia uma fórmula aritmética (+ - * / e parênteses) com variáveis nomeadas. */
export function evalFormula(expr: string, vars: Record<string, number>): EvalResult {
  const trimmed = expr.trim();
  if (!trimmed) return { ok: false, error: "Fórmula vazia." };
  try {
    const tokens = tokenize(trimmed);
    let pos = 0;

    function peek(): Token | undefined {
      return tokens[pos];
    }
    function next(): Token | undefined {
      const t = tokens[pos];
      pos += 1;
      return t;
    }
    function parseExpr(): number {
      let value = parseTerm();
      for (;;) {
        const t = peek();
        if (t && t.kind === "op" && (t.op === "+" || t.op === "-")) {
          next();
          const rhs = parseTerm();
          value = t.op === "+" ? value + rhs : value - rhs;
        } else {
          return value;
        }
      }
    }
    function parseTerm(): number {
      let value = parseFactor();
      for (;;) {
        const t = peek();
        if (t && t.kind === "op" && (t.op === "*" || t.op === "/")) {
          next();
          const rhs = parseFactor();
          if (t.op === "/" && rhs === 0) throw new Error("Divisão por zero na fórmula.");
          value = t.op === "*" ? value * rhs : value / rhs;
        } else {
          return value;
        }
      }
    }
    function parseFactor(): number {
      const t = next();
      if (!t) throw new Error("Fórmula incompleta.");
      if (t.kind === "num") return t.value;
      if (t.kind === "ident") {
        const v = vars[t.name];
        if (v === undefined) throw new Error(`Variável desconhecida: "${t.name}".`);
        return v;
      }
      if (t.kind === "op" && t.op === "(") {
        const v = parseExpr();
        const close = next();
        if (!close || close.kind !== "op" || close.op !== ")") throw new Error("Parêntese não fechado na fórmula.");
        return v;
      }
      if (t.kind === "op" && t.op === "-") return -parseFactor();
      if (t.kind === "op" && t.op === "+") return parseFactor();
      throw new Error("Fórmula inválida.");
    }

    const value = parseExpr();
    if (pos < tokens.length) throw new Error("Fórmula inválida: sobraram símbolos no final.");
    if (!Number.isFinite(value)) return { ok: false, error: "Resultado inválido (não é um número finito)." };
    if (value < 0) return { ok: false, error: `Resultado negativo (${fmt(value)}). Confira as medidas e as margens.` };
    if (value === 0) return { ok: false, error: "Resultado zero. Confira as medidas e as margens." };
    return { ok: true, value };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Erro na fórmula." };
  }
}

/** Variáveis disponíveis para as fórmulas de um molde. */
export function buildVars(params: Param[], seamMargin: number, finishMargin: number): Record<string, number> {
  const vars: Record<string, number> = {
    margemCostura: seamMargin,
    margemAcabamento: finishMargin,
  };
  for (const p of params) vars[p.key] = p.value;
  return vars;
}

export type CutPart = {
  part: Part;
  cutL: number | null;
  cutW: number | null;
  errorL: string | null;
  errorW: string | null;
};

/** Calcula as medidas de corte de cada parte a partir das fórmulas. */
export function computeCutParts(parts: Part[], vars: Record<string, number>): CutPart[] {
  return parts.map((part) => {
    const l = part.formulaL.trim() ? evalFormula(part.formulaL, vars) : ({ ok: false, error: "Sem fórmula de comprimento." } as EvalResult);
    const w = part.formulaW.trim() ? evalFormula(part.formulaW, vars) : ({ ok: false, error: "Sem fórmula de largura." } as EvalResult);
    return {
      part,
      cutL: l.ok ? round2(l.value) : null,
      cutW: w.ok ? round2(w.value) : null,
      errorL: l.ok ? null : l.error,
      errorW: w.ok ? null : w.error,
    };
  });
}

// ------------------------------------------------------------ CONSUMO

export type SupplyCalc = {
  supply: Supply;
  technical: number; // consumo técnico total
  loss: number; // perda estimada (margem de segurança)
  purchase: number; // quantidade de compra sugerida
};

export function computeSupplies(supplies: Supply[], qty: number): SupplyCalc[] {
  return supplies.map((supply) => {
    const technical = supply.qtyPerUnit * qty;
    const loss = supply.roll ? (technical * supply.safetyPct) / 100 : 0;
    return { supply, technical: round2(technical), loss: round2(loss), purchase: round2(technical + loss) };
  });
}

// ------------------------------------------------------------ ENCAIXE 2D

export type NestPiece = {
  name: string;
  material: string;
  w: number; // ao longo da largura do tecido
  h: number; // ao longo do comprimento do tecido
  rotated: boolean;
  /** Contorno de verdade do molde (em mm, no seu viewBox), quando a parte veio de um gabarito. */
  outlineD?: string;
  outlineVb?: [number, number, number, number];
  /** Quantidade desta parte em cada peça pronta (para o selo "2×" e o resumo do plano). */
  perUnit: number;
};

export type PlacedPiece = NestPiece & { x: number; y: number };

export type NestResult = {
  ok: boolean;
  reason?: string;
  placed: PlacedPiece[];
  usedLength: number;
  utilizationPct: number;
  isEstimate: boolean;
  exceedsAvailable: boolean;
};

type Rect = { w: number; h: number; allowRotate: boolean; name: string; material: string; shape: string; outlineD?: string; outlineVb?: [number, number, number, number]; perUnit: number };

/** viewBox [x, y, w, h] de um contorno de molde, em mm. */
export type OutlineBox = [number, number, number, number];

const n4 = (v: number) => String(Math.round(v * 10000) / 10000);

/**
 * Monta o transform SVG que encaixa o contorno de verdade do molde (em mm,
 * no seu viewBox) dentro da caixa onde a peça foi colocada no tecido (em
 * cm). Sem girar, escala direto; girada, gira 90° no sentido horário e
 * escala para a caixa — igual ao renderizador do Estúdio, que escala o
 * traçado original para a caixa da parte. No caso normal o viewBox é a
 * caixa da própria parte, então a escala é a mesma nos dois sentidos
 * (0,1 cm por mm) e o molde não deforma. Devolve null quando não há
 * contorno ou o viewBox é inválido.
 */
export function moldOutlineTransform(
  x: number,
  y: number,
  w: number,
  h: number,
  rotated: boolean,
  vb: OutlineBox | undefined,
): string | null {
  if (!vb) return null;
  const [vx, vy, vw, vh] = vb;
  if (!(vw > 0) || !(vh > 0)) return null;
  if (rotated) {
    return `translate(${n4(x)} ${n4(y)}) scale(${n4(w / vh)} ${n4(h / vw)}) translate(${n4(vh)} 0) rotate(90) translate(${n4(-vx)} ${n4(-vy)})`;
  }
  return `translate(${n4(x)} ${n4(y)}) scale(${n4(w / vw)} ${n4(h / vh)}) translate(${n4(-vx)} ${n4(-vy)})`;
}

/**
 * Encaixe por prateleiras (shelf packing): ordena as peças da maior para a
 * menor altura, respeita a rotação permitida de cada peça e o sentido do
 * fio (peças sem permissão de rotação mantêm comprimento × largura).
 */
export function nestPieces(
  pieces: Rect[],
  fabricWidth: number,
  gap: number,
  availableLength: number | null,
): NestResult {
  const isEstimate = pieces.some((p) => p.shape !== "retangular" && p.shape !== "quadrada");
  if (fabricWidth <= 0) {
    return { ok: false, reason: "Informe a largura útil do tecido.", placed: [], usedLength: 0, utilizationPct: 0, isEstimate, exceedsAvailable: false };
  }
  const sorted = [...pieces].sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h));
  const placed: PlacedPiece[] = [];
  let shelfY = 0;
  let shelfH = 0;
  let cursorX = 0;

  for (const piece of sorted) {
    const orientations: { w: number; h: number; rotated: boolean }[] = [
      { w: piece.w, h: piece.h, rotated: false },
    ];
    if (piece.allowRotate && piece.w !== piece.h) {
      orientations.push({ w: piece.h, h: piece.w, rotated: true });
    }
    // Tenta encaixar na prateleira atual; senão abre uma nova.
    let done = false;
    for (const o of orientations) {
      if (o.w > fabricWidth) continue;
      if (cursorX + o.w <= fabricWidth && (shelfH === 0 || o.h <= shelfH + 1e-9 || cursorX === 0)) {
        placed.push({ name: piece.name, material: piece.material, w: o.w, h: o.h, rotated: o.rotated, outlineD: piece.outlineD, outlineVb: piece.outlineVb, perUnit: piece.perUnit, x: cursorX, y: shelfY });
        cursorX += o.w + gap;
        shelfH = Math.max(shelfH, o.h);
        done = true;
        break;
      }
    }
    if (!done) {
      // Nova prateleira: escolhe a orientação que cabe na largura.
      const fitting = orientations.filter((o) => o.w <= fabricWidth);
      if (fitting.length === 0) {
        return {
          ok: false,
          reason: `A peça "${piece.name}" (${fmt(piece.w)} × ${fmt(piece.h)}) é mais larga que a largura útil do tecido (${fmt(fabricWidth)}).`,
          placed,
          usedLength: round2(shelfY + shelfH),
          utilizationPct: 0,
          isEstimate,
          exceedsAvailable: false,
        };
      }
      const o = fitting[0] as { w: number; h: number; rotated: boolean };
      shelfY += shelfH + (shelfH > 0 ? gap : 0);
      placed.push({ name: piece.name, material: piece.material, w: o.w, h: o.h, rotated: o.rotated, outlineD: piece.outlineD, outlineVb: piece.outlineVb, perUnit: piece.perUnit, x: 0, y: shelfY });
      cursorX = o.w + gap;
      shelfH = o.h;
    }
  }

  const usedLength = round2(shelfY + shelfH);
  const areaPieces = placed.reduce((acc, p) => acc + p.w * p.h, 0);
  const areaFabric = fabricWidth * usedLength;
  const utilizationPct = areaFabric > 0 ? round2((areaPieces / areaFabric) * 100) : 0;
  return {
    ok: true,
    placed,
    usedLength,
    utilizationPct,
    isEstimate,
    exceedsAvailable: availableLength !== null && usedLength > availableLength,
  };
}

// ------------------------------------------------------------ HELPERS

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function fmt(n: number): string {
  const r = round2(n);
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(".", ",");
}

/** Expande as partes calculadas em peças individuais para o encaixe. Repete cada molde até completar a quantidade escolhida (10, 30 ou qualquer outra) — o contorno de verdade viaja junto com a parte. */
export function expandPieces(cutParts: CutPart[], productionQty: number): Rect[] {
  const rects: Rect[] = [];
  for (const cp of cutParts) {
    if (cp.cutL === null || cp.cutW === null) continue;
    const total = cp.part.qty * productionQty;
    for (let i = 0; i < total; i += 1) {
      rects.push({
        name: cp.part.name,
        material: cp.part.material,
        w: cp.cutL,
        h: cp.cutW,
        allowRotate: cp.part.allowRotate,
        shape: cp.part.shape,
        outlineD: cp.part.outlineD,
        outlineVb: cp.part.outlineVb,
        perUnit: cp.part.qty,
      });
    }
  }
  return rects;
}
