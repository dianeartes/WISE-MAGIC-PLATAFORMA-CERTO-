export function uid(prefix = ""): string {
  const rnd =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return prefix ? `${prefix}_${rnd}` : rnd;
}

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const fmtCm = (mm: number, digits = 1) =>
  `${(mm / 10).toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits })} cm`;

export const fmtNum = (n: number, digits = 1) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: digits });
