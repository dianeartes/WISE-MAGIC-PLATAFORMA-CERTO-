import type { ShapeBase, ShapeSpec, Template, TemplatePart } from "./types";
import { uid } from "./id";

const f = (n: number) => +n.toFixed(2);
type P = [number, number];

function poly(pts: P[]): string {
  return "M" + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(" L") + " Z";
}

/** Build a left/right symmetric polygon from its right-side profile (top → bottom). */
function symmetric(w: number, right: P[]): string {
  const left = right.map(([x, y]) => [w - x, y] as P).reverse();
  return poly([...right, ...left]);
}

function notchProfile(
  w: number,
  h: number,
  nw: number,
  nh: number,
  centers: number[],
  inset = 0,
): P[] {
  const pts: P[] = [[w - inset, 0]];
  for (const c of centers) {
    const y1 = c * h - nh / 2;
    const y2 = c * h + nh / 2;
    pts.push([w - inset, y1], [w - inset - nw, y1], [w - inset - nw, y2], [w - inset, y2]);
  }
  pts.push([w - inset, h]);
  return pts;
}

const num = (p: ShapeSpec["params"], k: string, d: number) => {
  const v = p?.[k];
  return typeof v === "number" ? v : d;
};
const arr = (p: ShapeSpec["params"], k: string, d: number[]) => {
  const v = p?.[k];
  return Array.isArray(v) ? v : d;
};

/** Generates an SVG path (in mm, origin top-left) for a parametric shape. */
export function buildShapePath(spec: ShapeSpec, w: number, h: number): string {
  const p = spec.params;
  switch (spec.base) {
    case "rect":
      return poly([
        [0, 0],
        [w, 0],
        [w, h],
        [0, h],
      ]);
    case "circle": {
      // Círculo verdadeiro quando largura = altura; editar lados separadamente
      // permite, opcionalmente, transformar o mesmo molde num oval.
      const rx = f(w / 2);
      const ry = f(h / 2);
      return `M${rx} 0 A${rx} ${ry} 0 1 1 ${rx} ${f(h)} A${rx} ${ry} 0 1 1 ${rx} 0 Z`;
    }
    case "rounded": {
      const r = Math.min(num(p, "r", 0.08) * Math.min(w, h), w / 2, h / 2);
      return `M${r} 0 L${f(w - r)} 0 A${f(r)} ${f(r)} 0 0 1 ${f(w)} ${f(r)} L${f(w)} ${f(h - r)} A${f(r)} ${f(r)} 0 0 1 ${f(w - r)} ${f(h)} L${f(r)} ${f(h)} A${f(r)} ${f(r)} 0 0 1 0 ${f(h - r)} L0 ${f(r)} A${f(r)} ${f(r)} 0 0 1 ${f(r)} 0 Z`;
    }
    case "notched": {
      const nw = num(p, "nw", 0.12) * w;
      const nh = num(p, "nh", 0.12) * h;
      return symmetric(w, notchProfile(w, h, nw, nh, arr(p, "centers", [0.28, 0.72])));
    }
    case "taperNotch": {
      const t = num(p, "taper", 0.05) * w;
      const nw = num(p, "nw", 0.09) * w;
      const nh = num(p, "nh", 0.12) * h;
      const y1 = h / 2 - nh / 2;
      const y2 = h / 2 + nh / 2;
      return symmetric(w, [
        [w, 0],
        [w - t, y1],
        [w - t - nw, y1],
        [w - t - nw, y2],
        [w - t, y2],
        [w, h],
      ]);
    }
    case "pillNotch": {
      const cap = Math.min(num(p, "cap", 0.24) * h, h / 2 - 1);
      const nw = num(p, "nw", 0.12) * w;
      const nh = num(p, "nh", 0.1) * h;
      const y1 = f(h / 2 - nh / 2);
      const y2 = f(h / 2 + nh / 2);
      const rx = f(w / 2);
      return `M0 ${f(cap)} A${rx} ${f(cap)} 0 0 1 ${f(w)} ${f(cap)} L${f(w)} ${y1} L${f(w - nw)} ${y1} L${f(w - nw)} ${y2} L${f(w)} ${y2} L${f(w)} ${f(h - cap)} A${rx} ${f(cap)} 0 0 1 0 ${f(h - cap)} L0 ${y2} L${f(nw)} ${y2} L${f(nw)} ${y1} L0 ${y1} Z`;
    }
    case "stadium": {
      if (h >= w) {
        const r = w / 2;
        return `M0 ${f(r)} A${f(r)} ${f(r)} 0 0 1 ${f(w)} ${f(r)} L${f(w)} ${f(h - r)} A${f(r)} ${f(r)} 0 0 1 0 ${f(h - r)} Z`;
      }
      const r = h / 2;
      return `M${f(r)} 0 L${f(w - r)} 0 A${f(r)} ${f(r)} 0 0 1 ${f(w - r)} ${f(h)} L${f(r)} ${f(h)} A${f(r)} ${f(r)} 0 0 1 ${f(r)} 0 Z`;
    }
    case "uShape": {
      const r = Math.min(num(p, "r", 0.35) * w, h * 0.9);
      const t = num(p, "taper", 0.02) * w;
      return `M0 0 L${f(w)} 0 L${f(w - t)} ${f(h - r)} C${f(w - t)} ${f(h - r * 0.2)} ${f(w - t - r * 0.25)} ${f(h)} ${f(w - t - r)} ${f(h)} L${f(t + r)} ${f(h)} C${f(t + r * 0.25)} ${f(h)} ${f(t)} ${f(h - r * 0.2)} ${f(t)} ${f(h - r)} Z`;
    }
    case "flap": {
      const it = num(p, "insetTop", 0.12) * w;
      const ht = num(p, "topH", 0.45) * h;
      const s = num(p, "step", 0.06) * w;
      return symmetric(w, [
        [w - it, 0],
        [w, ht],
        [w - s, ht + h * 0.04],
        [w - s, h],
      ]);
    }
    case "trapezoid": {
      const it = num(p, "insetTop", 0.15) * w;
      return poly([
        [it, 0],
        [w - it, 0],
        [w, h],
        [0, h],
      ]);
    }
    case "halfMoon":
      return `M0 0 L${f(w)} 0 A${f(w / 2)} ${f(h)} 0 0 1 0 0 Z`;
    case "arch": {
      const ry = Math.min(w / 2, h);
      return `M0 ${f(h)} L0 ${f(ry)} A${f(w / 2)} ${f(ry)} 0 0 1 ${f(w)} ${f(ry)} L${f(w)} ${f(h)} Z`;
    }
    case "roundTop": {
      const r = Math.min(w / 2, h) * num(p, "r", 0.5) * 2;
      const rr = Math.min(r, w / 2, h);
      return `M0 ${f(h)} L0 ${f(rr)} A${f(rr)} ${f(rr)} 0 0 1 ${f(rr)} 0 L${f(w - rr)} 0 A${f(rr)} ${f(rr)} 0 0 1 ${f(w)} ${f(rr)} L${f(w)} ${f(h)} Z`;
    }
    case "roundBottom": {
      const r = Math.min(w / 2, h) * num(p, "r", 0.5) * 2;
      const rr = Math.min(r, w / 2, h);
      return `M0 0 L${f(w)} 0 L${f(w)} ${f(h - rr)} A${f(rr)} ${f(rr)} 0 0 1 ${f(w - rr)} ${f(h)} L${f(rr)} ${f(h)} A${f(rr)} ${f(rr)} 0 0 1 0 ${f(h - rr)} Z`;
    }
  }
}

export function makePart(name: string, shape: ShapeSpec, w: number, h: number): TemplatePart {
  return {
    id: uid("part"),
    name,
    shape,
    d: buildShapePath(shape, w, h),
    vb: [0, 0, w, h],
    w,
    h,
    x: 0,
    y: 0,
  };
}

/** Lays template parts out in a row with a fixed gap. Never changes part sizes. */
export function layoutParts(parts: TemplatePart[], gap = 20): TemplatePart[] {
  let x = 0;
  return parts.map((p) => {
    const out = { ...p, x, y: 0 };
    x += p.w + gap;
    return out;
  });
}

/** Changes a part's real size. Parametric shapes are rebuilt (not stretched). */
export function resizePart(part: TemplatePart, w: number, h: number): TemplatePart {
  if (part.shape) {
    return { ...part, w, h, d: buildShapePath(part.shape, w, h), vb: [0, 0, w, h] };
  }
  return { ...part, w, h };
}

export function artboardSize(t: Template): { w: number; h: number } {
  let w = 0;
  let h = 0;
  for (const p of t.parts) {
    w = Math.max(w, p.x + p.w);
    h = Math.max(h, p.y + p.h);
  }
  return { w, h };
}

export const TEMPLATE_CATEGORIES = [
  "Necessaires",
  "Porta-moedas",
  "Porta-celulares",
  "Canecas",
  "Almofadas",
  "Estojos",
  "Estojo Duplo",
  "Maletinhas",
  "Frasqueiras",
  "Bolsa Baú",
  "Porta-sombrinhas",
  "Tapa-olhos",
  "Bolsas & Mochilas",
  "Personalizados",
  "Papelaria Criativa",
] as const;

/**
 * Contornos vetoriais originais dos PDFs CorelDRAW enviados pela Diane.
 * Unidades: milímetros. Curvas Bézier e vértices preservados, sem redesenho.
 * A caixa é a do próprio traçado, não a dimensão da folha de papel.
 */
const OFFICIAL: { key: string; name: string; category: (typeof TEMPLATE_CATEGORIES)[number]; w: number; h: number; d: string; guideD?: string }[] = [
  {
    key: "necessaire",
    name: "Necessaire",
    category: "Necessaires",
    w: 290,
    h: 200,
    d: "M12 0 H278 L290 180 H270 V200 H20 V180 H0 L12 0 Z",
  },
  // O desenho não é redesenhado ou proporcionalizado: Béziers e marcações
  // são convertidos de pontos PDF para milímetros, preservando o tamanho.
  {
    key: "frasqueira-a3",
    name: "Frasqueira · Molde A3",
    category: "Frasqueiras",
    w: 284.04,
    h: 410.5932,
    d: "M76.0475 21.0841 L56.0988 20.6125 L56.5353 58.4319 L0.1514 58.4319 L0 155.1329 L57.4641 154.7219 L57.4641 253.7164 L0.8133 254.7984 L1.2778 353.793 L59.3214 354.3339 L58.3929 410.5932 L225.5587 410.0523 L225.0944 353.2521 L282.6738 353.793 L283.6025 253.1756 L226.0232 252.6345 L225.0944 155.2627 L284.04 154.1495 L283.3614 58.4168 L225.0944 58.607 L225.1677 20.3055 L203.5828 20.4973 L204.1682 84.3593 L203.704 132.5042 L203.704 167.1254 C204.2679 184.666 194.8502 191.5074 180.022 192.5502 L99.2684 191.5258 C86.3731 194.5464 75.5957 182.0029 76.7894 155.9812 L76.0475 21.0841 Z",
    guideD: "M75.2458 0.542 L77.2037 172.7771 C81.9352 186.3 87.2019 192.4612 95.1475 191.9617 L180.9435 192.0546 C194.5965 191.03 204.2128 184.4286 203.704 165.2559 L203.6987 0 L75.2458 0.542 Z",
  },
  // Fonte: ALMOFADA CORÇÃO .pdf — contorno original do CorelDRAW, A3 deitada.
  // 360,2566 × 280,4160 mm. Não é o quadrado de uma almofada de brinde.
  {
    key: "almofada-coracao",
    name: "Almofada Coração",
    category: "Almofadas",
    w: 360.2566,
    h: 280.416,
    d: "M180.8399 39.0188 C185.2652 33.8032 189.6906 28.5877 194.9852 24.0834 C200.2797 19.579 206.4436 15.7858 212.3704 12.3088 C218.2971 8.8318 223.9868 5.6708 230.8619 3.6721 C237.7369 1.6733 245.7974 0.8366 253.3837 0.4183 C260.9699 0 268.082 0 276.3795 1.6037 C284.677 3.2073 294.1598 6.4147 303.5882 11.1614 C313.0166 15.908 322.3906 22.194 329.5027 28.753 C336.6148 35.3119 341.4651 42.1438 345.7078 50.7753 C349.9505 59.4068 353.5856 69.838 355.9092 78.8467 C358.2327 87.8554 359.2446 95.4416 359.7506 102.0006 C360.2566 108.5596 360.2566 114.0912 358.9729 122.859 C357.6892 131.6269 355.1218 143.6309 347.9823 157.3411 C340.8427 171.0514 329.1309 186.4678 316.0795 198.4041 C303.0281 210.3405 288.637 218.7968 276.2259 226.5019 C263.8148 234.2071 253.3836 241.1612 241.5301 247.8782 C229.6765 254.5952 216.4006 261.0752 205.9299 266.4586 C195.4592 271.8421 187.7937 276.129 180.1283 280.416 C163.9286 272.3359 147.7288 264.2558 128.7237 253.8148 C109.7186 243.3739 87.9081 230.572 70.9971 218.7184 C54.086 206.8649 42.0744 195.9597 32.9867 186.4768 C23.8989 176.994 17.7351 168.9336 13.3888 160.9522 C9.0425 152.9708 6.5137 145.0685 4.5852 137.3241 C2.6567 129.5798 1.3283 121.9936 0.6642 113.6961 C0 105.3986 0 96.3899 1.2964 88.1714 C2.5927 79.953 5.1854 72.5248 8.0728 65.2505 C10.9601 57.9762 14.142 50.8557 19.5157 43.5065 C24.8893 36.1573 32.4545 28.5794 40.1884 22.4987 C47.9222 16.418 55.8245 11.8347 64.4142 8.3345 C73.0039 4.8342 82.2808 2.4171 92.1588 1.7059 C102.0367 0.9947 112.5157 1.9893 120.9161 3.672 C129.3165 5.3547 135.6384 7.7254 142.1974 10.6493 C148.7563 13.5731 155.5524 17.0502 162.0323 21.8707 C168.5122 26.6911 174.6761 32.8549 180.8399 39.0188 Z",
  },
  // Fonte: estojo1.pdf
  {
    key: "estojo-1",
    name: "Estojo 1",
    category: "Estojos",
    w: 290.284,
    h: 200.4118,
    d: "M0.2843 0 L290.284 0.4122 L290.209 52.9077 L240.206 52.8324 L240.079 145.34 L290.078 145.411 L290 200.412 L0 200 L0.0783 145 L50.0909 145.063 L50.2177 52.5653 L0.2097 52.4959 L0.2843 0 Z",
  },
  // Fonte: necessarie slin.pdf
  {
    key: "necessaire-slim",
    name: "Necessaire Slim",
    category: "Necessaires",
    w: 219.3572,
    h: 133.1459,
    d: "M0 0 L0.0098 84.3916 C2.357 110.502 17.5697 129.774 52.4431 132.716 C72.5641 131.979 91.5344 133.146 109.267 133.076 C126.973 133.006 144.655 133.046 163.534 132.21 C198.482 130.344 214.21 113.874 217.361 87.8487 L219.357 1.0376 C145.684 1.339 73.6662 0.918 0 0 Z",
  },
  // Fonte: necessarie trapezio a3.pdf
  {
    key: "necessaire-trapezio-a3",
    name: "Necessaire Trapézio A3",
    category: "Necessaires",
    w: 271.3899,
    h: 406.114,
    d: "M0.5328 0.1416 L271.007 0 L271.084 57.0667 C250.387 52.2803 230.036 48.856 215.741 49.42 L239.213 140.652 L270.679 145.994 C270.613 184.297 270.919 221.814 270.985 260.12 L239.519 265.462 L216.046 356.694 C230.341 357.258 250.692 353.834 271.39 349.047 L271.313 406.114 L0.8385 405.972 L1.0697 348.056 C18.4545 353.657 36.7333 355.995 55.6425 356.033 L32.2797 265.462 L0.668 259.389 C0.306 221.273 0 184.885 0.3624 146.725 L31.9741 140.652 L55.3369 50.0808 C36.4277 50.1187 18.1489 52.4569 0.7641 58.0579 L0.5328 0.1416 Z",
  },
  // Fonte: necesser .pdf
  {
    key: "necesser",
    name: "Necesser",
    category: "Necessaires",
    w: 252.5059,
    h: 199.6883,
    d: "M25.8853 34.1877 C89.2151 0 156.216 2.9368 226.02 34.1983 L251.398 151.287 C252.506 159.374 250.512 166.698 247.077 173.669 L226.17 167.77 L232.631 190.47 C224.892 196.029 215.685 199.688 203.191 199.089 L37.771 199.351 C31.2549 197.555 25.135 194.837 19.4162 191.184 L25.8766 168.485 L4.7305 174.451 C1.0515 164.127 0 155.639 1.1461 148.687 L25.8853 34.1877 Z",
  },
  // Fonte: necesser box a3 .pdf
  {
    key: "necesser-box-a3",
    name: "Necesser Box A3",
    category: "Necessaires",
    w: 261.9227,
    h: 312.0662,
    d: "M1.4938 0 L261.923 1.6941 L261.224 41.795 L221.224 41.5623 L219.868 115.572 L260.787 116.794 C261.075 186.233 261.169 132.826 261.065 196.84 L221.065 196.608 L220.662 271.834 L260.628 271.839 L260.429 312.066 L0 310.372 L0.6991 270.271 L40.6985 270.504 L42.0551 196.494 L1.1354 195.273 C0.8817 133.969 0.7618 174.224 0.858 115.226 L40.8573 115.459 L41.2601 40.232 L1.2942 40.2272 L1.4938 0 Z",
  },
  // Fonte: porta moedas .pdf
  {
    key: "porta-moedas",
    name: "Porta-moedas",
    category: "Porta-moedas",
    w: 140,
    h: 107.528,
    d: "M18.7527 24.2295 C55.3511 0 88.7977 3.8214 120.31 24.8582 L140 87.1871 L120.43 87.6321 L120.423 107.528 L18.7312 107.312 L18.9117 87.5682 L0 87.5694 L18.7527 24.2295 Z",
  },
  // Fonte: NECESSER BOX PEQUENA .pdf
  {
    key: "necesser-box-pequena",
    name: "Necesser Box Pequena",
    category: "Necessaires",
    w: 160,
    h: 229.9999,
    d: "M0.8647 0.0172 L160 0 L160 38.6037 L137.118 38.6961 L137.461 77.218 L159.304 77.218 L159.127 152.667 L136.587 152.667 L136.119 191.768 L158.867 191.773 L158.867 230 L0 229.995 L0 191.391 L22.3035 191.131 L22.6908 152.726 L0.1513 152.726 L0.8213 76.3951 L23.3606 76.395 L23.8372 38.0391 L0.8213 37.7914 L0.8647 0.0172 Z",
  },
  // Fonte: NECESSER SIMPLES MENOR .pdf
  {
    key: "necesser-simples-menor",
    name: "Necesser Simples Menor",
    category: "Necessaires",
    w: 145.0564,
    h: 200.2018,
    d: "M134.869 200.202 L9.868 200 L0 117.485 L15.0086 112.507 L15.0512 87.5096 L0.0566 82.4835 L10.1905 0 L135.19 0.2021 L145.056 82.7213 L130.048 87.694 L130.008 112.695 L145 117.721 L134.869 200.202 Z",
  },
  // Fonte: NECESSER TRAPESIO MENOR.pdf
  {
    key: "necesser-trapezio-menor",
    name: "Necesser Trapézio Menor",
    category: "Necessaires",
    w: 160,
    h: 240.1864,
    d: "M0.115 0 L159.958 0.1991 L160 35.2208 C149.066 33.2308 141.379 30.7147 127.388 30.7147 L141.213 84.4334 L159.937 92.6945 L159.625 151.274 L141.045 159.409 C137.196 178.247 132.135 195.232 126.972 213.176 C139.146 212.561 149.215 211.383 159.986 208.515 L159.731 240.186 L0.2442 240.131 L0.312 208.352 C12.5349 211.371 22.9306 212.699 33.0018 212.811 C27.0203 194.927 23.6915 176.668 19.0364 158.597 L0 150.148 L0.6237 92.5068 L19.1921 84.4334 L32.9231 31.111 C19.6108 31.5179 10.7151 32.3108 0.7796 35.8049 L0.115 0 Z",
  },
  // Fonte: PORTA MOEDA OVAL .pdf
  {
    key: "porta-moeda-oval",
    name: "Porta-moedas Oval",
    category: "Porta-moedas",
    w: 161.2026,
    h: 300.9889,
    d: "M160.222 94.6776 L160.634 122.815 L140.585 122.74 L140.288 144.617 L140.459 166.007 L161.065 165.792 L161.203 191.888 C154.978 300.989 5.738 294.423 0.7132 192.621 L0.5503 167.399 L20.8819 167.464 L20.7112 146.075 L20.2989 124.197 L0.2279 124.749 L0 98.5218 C3.4779 0 157.75 1.2495 160.222 94.6776 Z",
  },
  // Fonte: PORTA MOEDAS QUADRADO .pdf
  {
    key: "porta-moedas-quadrado",
    name: "Porta-moedas Quadrado",
    category: "Porta-moedas",
    w: 140.2082,
    h: 200.237,
    d: "M0 0 L140.208 0 L140.208 200.237 L0 200.237 Z",
  },
  // Fonte: PORTA MOEDAS REDONDO .pdf
  {
    key: "porta-moedas-redondo",
    name: "Porta-moedas Redondo",
    category: "Porta-moedas",
    w: 150.3835,
    h: 131.6568,
    d: "M140.175 1.703 L149.183 93.5059 C150.383 117.54 137.23 129.612 112.044 131.657 L34.6041 131.657 C10.0577 126.145 0.3577 111.184 0 90.2793 L8.7909 0 L140.175 1.703 Z",
  },
  // Fonte: PORTA MOEDAS REDONDO 2 .pdf
  {
    key: "porta-moedas-redondo-2",
    name: "Porta-moedas Redondo 2",
    category: "Porta-moedas",
    w: 156.1436,
    h: 122.8361,
    d: "M116.119 118.194 L116.119 118.194 C90.9602 122.836 65.1842 122.836 40.0251 118.194 L40.0251 118.194 C31.291 116.582 23.5243 112.571 17.3097 106.921 C5.3792 96.0766 0 79.6135 2.715 63.5868 L13.4849 0 L142.659 0 L153.429 63.5868 C156.144 79.6135 150.764 96.0766 138.835 106.921 C132.619 112.571 124.853 116.582 116.119 118.194 Z",
  },
  // Fonte: BOX A4 .pdf — contorno vetorial fiel ao PDF (unidades em mm).
  {
    key: "box-a4",
    name: "Box A4",
    category: "Necessaires",
    w: 199.6549,
    h: 287.2916,
    d: "M0.0789 0 L199.6549 0 L199.6549 48.327 L169.0784 48.6916 L168.8552 99.1529 L199.6395 98.991 L199.6549 187.7983 L168.9589 188.0427 L168.889 239.9886 L199.6549 239.9886 L199.6549 287.2916 L0.0789 287.2916 L0.0789 239.9985 L32.1987 239.8945 L31.9908 187.825 L0.0789 187.8249 L0.1401 98.7778 L31.9919 99.0898 L32.0768 48.6686 L0 48.5898 L0.0789 0 Z",
  },
  // Fonte: ESTOJO KIPLIN.pdf — contorno vetorial fiel ao PDF (unidades em mm).
  {
    key: "estojo-kiplin",
    name: "Estojo Kiplin",
    category: "Estojos",
    w: 170.118,
    h: 230.0958,
    d: "M129.3851 230.0651 L40.4163 229.9427 C18.1426 229.912 0 212.4997 0.0293 191.1813 L0.2393 38.6808 C0.2687 17.3624 18.4592 0 40.7329 0.0307 L129.7017 0.1531 C151.9754 0.1838 170.118 17.5961 170.0887 38.9145 L169.8787 191.415 C169.8493 212.7334 151.6588 230.0958 129.3851 230.0651 Z",
  },
  // Fonte: ESTOJO PARA LÁPIS.pdf — contorno vetorial fiel ao PDF (unidades em mm).
  {
    key: "estojo-para-lapis",
    name: "Estojo para Lápis",
    category: "Estojos",
    w: 160.9983,
    h: 292.3072,
    d: "M131.8817 0.0733 L27.7172 0.573 C12.4397 0.6464 0 13.2061 0.0733 28.4835 L1.2062 264.5899 C1.2795 279.8674 13.839 292.3072 29.1165 292.2339 L133.2809 291.7342 C148.5584 291.6608 160.9983 279.1011 160.9249 263.8237 L159.7922 27.7173 C159.7187 12.4398 147.1592 0 131.8817 0.0733 Z",
  },
  // Fonte: NECESSARIE  SIMPLES PEQUENA.pdf — contorno vetorial fiel ao PDF (unidades em mm).
  {
    key: "necessaire-simples-pequena",
    name: "Necessaire Simples Pequena",
    category: "Necessaires",
    w: 196.0812,
    h: 138.9612,
    d: "M19.5187 0 L175.697 0.2819 L196.0812 112.3951 L169.2098 112.1361 L169.4458 138.9612 L26.058 138.9612 L25.9053 112.0667 L0 112.4754 L19.5187 0 Z",
  },
  // Fonte: NECESSERIE BOX 2.pdf — contorno vetorial fiel ao PDF (unidades em mm).
  {
    key: "necessaire-box-2",
    name: "Necessaire Box 2",
    category: "Necessaires",
    w: 273.5924,
    h: 359.3875,
    d: "M0.9024 0.1848 L273.0285 0 L273.5924 39.5343 L212.4593 38.2039 L212.8005 140.8443 L273.1237 140.1272 L272.8884 219.5876 L213.5281 218.5663 L213.4216 320.9817 L273.0254 321.3748 L272.5766 359.3875 L1.5513 358.654 L1.0265 321.2426 L60.2804 320.9324 L60.3544 218.57 L0.8035 219.807 L0 139.3572 L60.8821 140.1246 L60.3092 39.0606 L1.4214 39.5001 L0.9024 0.1848 Z",
  },
  // Fonte: NECESSERIE SIMPLES 1 .pdf — contorno vetorial fiel ao PDF (unidades em mm).
  {
    key: "necessaire-simples-1",
    name: "Necessaire Simples 1",
    category: "Necessaires",
    w: 283.9761,
    h: 201.2515,
    d: "M28.2682 0 L254.4545 0.4083 L283.9761 162.777 L245.0594 162.4018 L245.4012 201.2515 L37.7389 201.2515 L37.5176 162.3014 L0 162.8932 L28.2682 0 Z",
  },
  // Fonte: NECESSERIE SIMPLES 2 .pdf — contorno vetorial fiel ao PDF (unidades em mm).
  {
    key: "necessaire-simples-2",
    name: "Necessaire Simples 2",
    category: "Necessaires",
    w: 210.2115,
    h: 250.1472,
    d: "M20.6417 125.3723 L20.4302 125.3723 L20.4302 105.3547 L0 105.3547 L12.568 0 C70.8938 0 139.1062 0 197.432 0 L210 105.3547 L189.5698 105.3547 L189.5698 124.7749 L189.7813 124.7749 L189.7813 144.7925 L210.2115 144.7925 L197.6435 250.1472 C139.3177 250.1472 71.1053 250.1472 12.7795 250.1472 L0.2115 144.7925 L20.6417 144.7925 L20.6417 125.3723 Z",
  },
  // Fonte: NECESSERIE SIMPLES pdf.pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "necessaire-simples-pdf",
    name: "Necessaire Simples PDF",
    category: "Necessaires",
    w: 279.868,
    h: 185.3898,
    d: "M245.991 185.39 L33.302 184.003 L33.5165 151.105 L0 139.69 L34.4905 0 L247.202 1.3872 L279.868 141.515 L246.205 152.492 L245.991 185.39 Z",
  },
  // Fonte: PORTA MOEDAS 2.pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "porta-moedas-2",
    name: "Porta-moedas 2",
    category: "Porta-moedas",
    w: 144.9976,
    h: 270.007,
    d: "M115.007 159.998 L115.007 135.003 L115.007 110.009 L144.998 110.009 L144.998 28.9672 C130.608 9.43 96.1833 0 72.4981 0 C48.8266 0 14.3753 9.4319 0 28.9676 L0 110.009 L29.9887 110.009 L29.9887 135.003 L29.9887 159.998 L0 159.998 L0 241.039 C14.3753 260.575 48.8266 270.007 72.4981 270.007 C96.1833 270.007 130.608 260.577 144.998 241.04 L144.998 159.998 L115.007 159.998 Z",
  },
  // Fonte: BOX PORTA MOEDAS .pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "box-porta-moedas",
    name: "Box Porta-moedas",
    category: "Porta-moedas",
    w: 206.2685,
    h: 290.6574,
    d: "M0.4977 0.058 L206.068 0 L206.117 35.317 L164.903 35.2081 L164.774 109.338 L206.268 109.287 L206.161 182.541 L164.854 182.512 L164.854 256.146 L206.108 255.894 L206.068 290.657 L0 289.606 L0.3602 255.639 L43.249 255.968 L43.5244 182.459 L0.509 181.858 L0.4708 109.061 L43.2132 109.282 L43.1527 35.0583 L0.484 35.2499 L0.4977 0.058 Z",
  },
  // Fonte: ESTOJO PARA LAPIS .pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "estojo-para-lapis-a3",
    name: "Estojo para Lápis A3",
    category: "Estojos",
    w: 260.4333,
    h: 200.149,
    d: "M0.0956 0 L259.726 0.5052 L260.433 25.5245 L235.287 25.1738 L235.263 75.9737 L259.856 75.9856 L259.666 125.431 L234.859 125.419 L235.215 175.838 L260.192 175.85 L259.633 200.149 L0 200.025 L0.0119 175.006 L24.7767 175.399 L24.8006 125.699 L0.2053 124.926 L0.0639 76.5194 L25.3874 76.8746 L25.6105 25.4122 L0.253 25.0614 L0.0956 0 Z",
  },
  // Fonte: ESTOJO PARA LAPIS 2.pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "estojo-para-lapis-2",
    name: "Estojo para Lápis 2",
    category: "Estojos",
    w: 289.9049,
    h: 150.9303,
    d: "M34.8222 102.625 L34.7541 150.186 L254.991 150.93 L255.097 103.239 L289.905 90.5888 L264.5 22.5036 C258.621 6.1195 248.694 1.4857 235.367 0.8199 L54.5368 0.3294 C39.6264 0 32.3273 7.1664 27.3895 18.0764 L0 90.1645 L34.8222 102.625 Z",
  },
  // Fonte: ESTOJO PARA LAPIS 4 .pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "estojo-para-lapis-4",
    name: "Estojo para Lápis 4",
    category: "Estojos",
    w: 259.7274,
    h: 200.5615,
    d: "M244.063 112.947 L244.074 100.431 L244.085 87.9142 L259.66 87.9347 L259.727 12.8365 L244.153 12.8161 L244.165 0.2997 L15.7435 0 L15.7322 12.5164 L0.1582 12.496 L0.0904 87.5941 L15.6644 87.6146 L15.6531 100.131 L15.6418 112.647 L0.0678 112.627 L0 187.725 L15.574 187.745 L15.5627 200.262 L243.984 200.561 L243.995 188.045 L259.569 188.065 L259.637 112.967 L244.063 112.947 Z",
  },
  // Fonte: ESTOJO PRA LAPIS 3 .pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "estojo-para-lapis-3",
    name: "Estojo para Lápis 3",
    category: "Estojos",
    w: 250.1522,
    h: 160.2394,
    d: "M235.065 90.2394 L235.076 80.2394 L235.087 70.2394 L250.087 70.2557 L250.152 10.2558 L235.152 10.2395 L235.163 0.2395 L15.1631 0 L15.1522 10 L0.1524 9.9837 L0.0871 69.9837 L15.0869 70 L15.0761 80 L15.0652 90 L0.0653 89.9837 L0 149.984 L14.9999 150 L14.989 160 L234.989 160.239 L235 150.239 L250 150.256 L250.065 90.2557 L235.065 90.2394 Z",
  },
  // Fonte: NECESSARIE SIMPLES MENOR .pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "necessaire-simples-menor-2",
    name: "Necessaire Simples Menor 2",
    category: "Necessaires",
    w: 228.7601,
    h: 150.9448,
    d: "M201.192 150.945 L27.3429 150.401 L27.427 123.511 L0 114.274 L27.8038 0 L201.671 0.5436 L228.76 114.989 L201.276 124.055 L201.192 150.945 Z",
  },
  // Fonte: NECESSER BOX 2 A3.pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "necesser-box-2-a3",
    name: "Necesser Box 2 A3",
    category: "Necessaires",
    w: 297.5801,
    h: 375.0119,
    d: "M0.4086 0 L297.432 1.6033 L297.143 50.9047 L249.159 51.3573 L249.356 135.601 L297.171 136.942 C297.307 169.786 297.253 194.991 297.184 237.33 L249.41 237.885 L248.958 322.109 L297.58 322.502 L296.959 375.012 L0.6532 372.722 L0.1185 320.103 L47.4686 320.62 L47.9405 237.723 L0.1358 237.911 C0 205.067 0.1967 177.526 0.2657 135.187 L47.9985 135.447 L48.4496 51.223 L0.8468 51.2176 L0.4086 0 Z",
  },
  // Fonte: NECESSER BOX A3 (1).pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "necesser-box-a3-1",
    name: "Necesser Box A3 (1)",
    category: "Necessaires",
    w: 283.9296,
    h: 395.2944,
    d: "M0.5094 0 L283.9 0 L283.9 57.0094 L232.954 57.0112 L232.994 145.48 L283.391 145.497 L283.421 249.936 L232.984 249.936 L232.984 338.283 L283.93 338.285 L283.93 395.294 L0.5388 395.294 L0.5388 338.285 L50.2713 338.283 L50.1681 249.936 L0.0299 249.936 L0 145.473 L50.2417 145.48 L50.2417 57.0112 L0.5094 57.0094 L0.5094 0 Z",
  },
  // Fonte: NECESSER BOX A3 3.pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "necesser-box-a3-3",
    name: "Necesser Box A3 3",
    category: "Necessaires",
    w: 372.3739,
    h: 482.195,
    d: "M0 0 L371.686 0 L371.686 60.813 L306.119 61.6378 L306.119 179.555 L371.686 179.555 C371.686 220.608 372.374 259.89 372.374 300.946 L306.807 301.771 L306.807 419.688 L372.374 419.688 L372.374 482.195 L0.6876 482.195 L0.6876 419.678 L66.4152 419.788 L64.7875 302.183 L0.6876 302.183 C0.6876 260.729 0 221.029 0 179.545 L65.7276 179.655 L64.0999 62.05 L0 62.05 L0 0 Z",
  },
  // Fonte: NECESSER BOX A3 METADE.pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "necesser-box-a3-metade",
    name: "Necesser Box A3 Metade",
    category: "Necessaires",
    w: 371.6863,
    h: 242.0619,
    d: "M0 0 L371.686 0 L371.686 60.813 L306.119 61.6377 L306.119 179.555 L371.686 179.555 L371.686 242.062 L0 242.062 L0 179.545 L65.7276 179.655 L64.0999 62.05 L0 62.05 L0 0 Z",
  },
  // Fonte: mochila menor .pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "mochila-menor-a4",
    name: "Mochila Menor (A4)",
    category: "Bolsas & Mochilas",
    w: 211.1582,
    h: 250.4193,
    d: "M77.9928 0.4195 C96.4304 0.4195 114.718 0 133.165 0 C183.4 0 201.604 52.6894 202.624 72.1238 L209.809 208.961 C211.158 234.655 208.774 250 185.723 250 C158.935 250 131.806 250.419 105.225 250.419 L25.4355 250.419 C2.3842 250.419 0 235.074 1.3491 209.381 L8.534 72.5433 C9.5544 53.1089 27.7577 0.4195 77.9928 0.4195 Z",
  },
  // Fonte: meia lua .pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "meia-lua",
    name: "Meia-lua",
    category: "Bolsas & Mochilas",
    w: 246.482,
    h: 175.0945,
    d: "M52.5624 172.584 C0 175.095 14.2136 116.882 17.3374 80.7683 C28.2334 32.9907 55.7965 0.139 123.054 2.8337 L123.054 2.833 C190.585 0 218.228 32.8879 229.145 80.7548 C232.268 116.868 246.482 175.081 193.92 172.571 L52.5624 172.584 Z",
  },
  // Fonte: mochila a3.pdf — contorno vetorial original do PDF, unidades em mm.
  {
    key: "mochila-a3",
    name: "Mochila A3",
    category: "Bolsas & Mochilas",
    w: 293.9132,
    h: 360,
    d: "M137.458 0 L156.454 0 C232.057 0 293.913 63.5447 293.913 141.211 L293.913 309.219 C293.913 337.149 271.669 360 244.481 360 L50.5312 360 C22.739 360 0 336.64 0 308.089 L0 141.21 C0 63.5446 61.8563 0 137.458 0 Z",
  },
  // Fonte: CORPO BOLSA BAÚ.pdf — preserva o desenho original em mm.
  {
    key: "bolsa-bau-corpo",
    name: "Corpo Bolsa Baú",
    category: "Bolsa Baú",
    w: 230,
    h: 150,
    d: "M230 0 L0 0 L0 150 L35.5163 150 L35.5163 37.0855 L55.5163 37.0855 L55.5163 150 L175.64 150 L175.64 37.0855 L195.64 37.0855 L195.64 150 L230 150 L230 0 Z",
    guideD: "M35.5163 37.0855 L55.5163 37.0855 L55.5163 150.8 L35.5163 150.8 Z M175.64 37.0855 L195.64 37.0855 L195.64 150.8 L175.64 150.8 Z",
  },
  // Fonte: FUNDO BOLSA BAÚ .pdf — preserva o desenho original em mm.
  {
    key: "bolsa-bau-fundo",
    name: "Fundo Bolsa Baú",
    category: "Bolsa Baú",
    w: 230,
    h: 180,
    d: "M0 0 L230 0 L230 180 L0 180 Z",
  },
  // Fonte: LATERAIS BOLSA BAÚ .pdf — preserva o desenho original em mm.
  {
    key: "bolsa-bau-laterais",
    name: "Laterais Bolsa Baú",
    category: "Bolsa Baú",
    w: 139.9999,
    h: 139.9999,
    d: "M70 0 L70 0 C108.5 0 140 31.4999 140 69.9999 L140 125 C140 133.25 133.25 140 125 140 L14.9999 140 C6.7498 140 0 133.25 0 125 L0 69.9999 C0 31.4999 31.4999 0 70 0 Z",
  },
  // Fonte: MALETINHA MEDIA PESONALIZADA .pdf — preserva o desenho original em mm.
  {
    key: "maletinha-media-personalizada",
    name: "Maletinha Média Personalizada",
    category: "Maletinhas",
    w: 334.4201,
    h: 425.8274,
    d: "M164.737 423.538 L0 421.599 L0.5018 302.04 L44.3073 302.392 L44.9236 234.125 L0.7014 233.84 L1.8148 94.3328 L46.168 94.7764 L46.8041 27.2295 L2.8044 26.6352 L2.7033 0 L167.855 1.0545 L167.856 0.977 L334.42 4.3041 L333.617 30.9274 L289.617 30.3619 L288.473 97.9021 L332.822 98.6275 L330.259 238.116 L286.044 237.235 L284.861 305.494 L328.661 306.298 L326.012 425.827 L164.738 423.475 L164.737 423.538 Z",
  },
  // Fonte: MALETINHA PEQUNA A3 .pdf — preserva o desenho original em mm.
  {
    key: "maletinha-pequena-a3",
    name: "Maletinha Pequena A3",
    category: "Maletinhas",
    w: 294.3074,
    h: 375.4377,
    d: "M149.604 374.874 L3.4476 375.438 L2.235 269.377 L41.0973 269.082 L40.6975 208.517 L1.4664 208.878 L0.5198 85.113 L39.8692 84.8916 L39.4969 24.9657 L0.459 25.0486 L0 1.4233 L146.511 0.0689 L146.511 0 L294.307 0.6419 L293.964 24.2691 L254.926 24.3775 L254.848 84.3046 L294.198 84.3332 L293.858 208.101 L254.625 207.933 L254.523 268.498 L293.386 268.604 L292.693 374.669 L149.603 374.818 L149.604 374.874 Z",
  },
  // Fonte: MALETINHA PERSONALIZADA G .pdf — preserva o desenho original em mm.
  {
    key: "maletinha-personalizada-g",
    name: "Maletinha Personalizada G",
    category: "Maletinhas",
    w: 344.3966,
    h: 492.1479,
    d: "M173.993 491.878 L2.9616 492.148 L1.8469 352.983 L47.3239 352.72 L47.0297 273.253 L1.121 273.6 L0.3683 111.206 L46.415 111.042 L46.1513 32.4129 L0.4694 32.3962 L0 1.3963 L171.449 0.0902 L171.449 0 L344.397 1.3175 L343.927 32.3174 L298.245 32.3341 L297.982 110.964 L344.028 111.128 L343.276 273.521 L297.367 273.175 L297.073 352.641 L342.55 352.904 L341.435 492.069 L173.993 491.805 L173.993 491.878 Z",
  },
  // Fonte: MALETINHA PERSONALIZADA GG.pdf — preserva o desenho original em mm.
  {
    key: "maletinha-personalizada-gg",
    name: "Maletinha Personalizada GG",
    category: "Maletinhas",
    w: 398.8463,
    h: 571.6654,
    d: "M201.502 571.352 L3.4299 571.665 L2.1389 410.015 L54.8059 409.71 L54.4652 317.403 L1.2983 317.806 L0.4265 129.174 L53.7533 128.984 L53.4478 37.65 L0.5436 37.6305 L0 1.6219 L198.556 0.1048 L198.556 0 L398.846 1.5304 L398.303 37.539 L345.399 37.5584 L345.093 128.892 L398.42 129.083 L397.548 317.714 L344.381 317.312 L344.04 409.618 L396.707 409.924 L395.416 571.574 L201.502 571.267 L201.502 571.352 Z",
  },
  // Fonte: NECESSER SIMPLES INTEIRA .pdf — preserva o desenho original em mm.
  {
    key: "necesser-simples-inteira",
    name: "Necessaire Simples Inteira",
    category: "Necessaires",
    w: 262.8521,
    h: 423.8828,
    d: "M0 0 L262.721 0 L253.504 176.972 L225.026 177.313 C225.026 200.505 225.157 223.374 225.157 246.57 L253.635 246.911 L262.852 423.883 L0.1311 423.883 L13.2146 247.197 L43.3129 246.57 C43.7384 222.758 43.6073 201.127 43.1818 177.313 L13.0835 176.686 L0 0 Z",
  },
  // Fonte: NECESSERIE SIMPLES METADE .pdf — preserva o desenho original em mm.
  {
    key: "necesser-simples-metade",
    name: "Necessaire Simples Metade",
    category: "Necessaires",
    w: 262.721,
    h: 212.547,
    d: "M0 0 L262.721 0 L253.504 176.972 L225.026 177.313 L225.026 212.428 L43.8113 212.547 L43.1818 177.313 L13.0835 176.686 L0 0 Z",
  },
  // Fonte: NECESSERIE SLIM 2 .pdf — preserva o desenho original em mm.
  {
    key: "necessaire-slim-2",
    name: "Necessaire Slim 2",
    category: "Necessaires",
    w: 274.5662,
    h: 170.6938,
    d: "M11.8526 0.7311 L261.852 0 L272.202 119.97 C274.566 147.368 249.849 170.036 222.349 170.116 L52.3496 170.613 C24.8499 170.694 0 148.171 2.2036 120.76 L11.8526 0.7311 Z",
  },
  // Fonte: NECESSERIE TOP.pdf — preserva o desenho original em mm.
  {
    key: "necessaire-top",
    name: "Necessaire Top",
    category: "Necessaires",
    w: 289.8987,
    h: 198.2046,
    d: "M35.2274 0 L254.76 0 L289.899 151.193 L254.598 161.04 L254.286 198.205 L34.7533 198.205 L34.2791 161.15 L0 148.822 L35.2274 0 Z",
  },
  // Fonte: PORTA SOMBRINHA INTEIRA.pdf — preserva o desenho original em mm.
  {
    key: "porta-sombrinha-inteira",
    name: "Porta-sombrinha Inteira",
    category: "Porta-sombrinhas",
    w: 307.5468,
    h: 259.0885,
    d: "M0.1222 24.3157 L22.4554 24.4777 L22.4554 0 L284.017 0 L284.349 24.4786 L307.547 24.6275 L307.547 105.095 L284.052 105.294 L284.161 130.202 L283.914 130.202 L284.226 153.25 L307.425 153.398 L307.425 233.866 L283.93 234.065 L284.039 258.973 L22.2324 259.089 L22.1449 233.553 L0 233.536 L0 153.087 L22.3332 153.249 L22.3332 128.771 L22.3493 128.771 L22.2671 104.782 L0.1222 104.765 L0.1222 24.3157 Z",
  },
  // Fonte: PORTA SOMBRINHA.pdf — preserva o desenho original em mm.
  {
    key: "porta-sombrinha",
    name: "Porta-sombrinha",
    category: "Porta-sombrinhas",
    w: 307.4246,
    h: 130.3176,
    d: "M0 24.3157 L22.3332 24.4777 L22.3332 0 L283.895 0 L284.226 24.4786 L307.425 24.6275 L307.425 105.095 L283.93 105.294 L284.039 130.202 L22.2324 130.318 L22.1449 104.782 L0 104.765 L0 24.3157 Z",
  },
  // Fonte: BOLSA A3 .pdf — contorno original em milímetros.
  {
    key: "bolsa-a3",
    name: "Bolsa A3",
    category: "Bolsas & Mochilas",
    w: 328.6839,
    h: 279.9307,
    d: "M164.37 0 L164.342 0.0004 L164.314 0 L164.314 0.0008 C141.052 0.3804 117.796 0.7601 102.295 1.0797 C86.7819 1.3994 79.0359 1.659 72.9204 2.0997 C66.8049 2.5403 62.3197 3.1623 57.6536 4.7663 C52.9874 6.3705 48.1401 8.9568 43.5556 12.537 C38.9711 16.1172 34.6493 20.6913 31.1371 25.904 C27.6248 31.1169 24.922 36.9686 22.1292 46.9109 C19.3363 56.8531 16.4533 70.886 12.5991 104.379 C8.7448 137.872 3.9192 190.825 1.9596 219.537 C0 248.249 0.9063 252.719 2.3741 256.554 C3.8418 260.388 5.871 263.586 8.4792 266.441 C11.0874 269.296 14.2747 271.807 17.9933 273.712 C21.7119 275.617 25.9619 276.917 50.4466 277.853 C74.921 278.788 119.614 279.359 164.314 279.93 L164.314 279.931 L164.342 279.93 L164.37 279.931 L164.37 279.93 C209.07 279.359 253.763 278.788 278.237 277.853 C302.722 276.917 306.972 275.617 310.691 273.712 C314.409 271.807 317.596 269.296 320.205 266.441 C322.813 263.586 324.842 260.388 326.31 256.554 C327.778 252.719 328.684 248.249 326.724 219.537 C324.765 190.825 319.939 137.872 316.085 104.379 C312.231 70.886 309.348 56.8531 306.555 46.9109 C303.762 36.9686 301.059 31.1169 297.547 25.904 C294.035 20.6913 289.713 16.1172 285.128 12.537 C280.544 8.9568 275.697 6.3705 271.03 4.7663 C266.364 3.1623 261.879 2.5403 255.763 2.0997 C249.648 1.659 241.902 1.3994 226.389 1.0797 C210.888 0.7601 187.632 0.3804 164.37 0.0008 L164.37 0 Z",
  },
  // Fonte: BOLSA AFRICANA A3.pdf — contorno original em milímetros.
  {
    key: "bolsa-africana-a3",
    name: "Bolsa Africana A3",
    category: "Bolsas & Mochilas",
    w: 380.1785,
    h: 267.7217,
    d: "M105.898 267.695 C59.9318 263.947 25.9093 237.517 30.8423 174.51 C36.4443 128.537 57.3485 88.0255 94.5579 53.3341 C56.4843 53.9141 24.741 58.3879 0 67.169 L1.5625 0 L378.616 0.0271 L380.178 67.1961 C355.438 58.415 323.694 53.9412 285.621 53.3612 C322.83 88.0527 343.734 128.564 349.336 174.537 C354.269 237.544 320.247 263.974 274.28 267.722 L105.898 267.695 Z",
  },
  // Fonte: BOLSA AFRICANA A4.pdf — contorno original em milímetros.
  {
    key: "bolsa-africana-a4",
    name: "Bolsa Africana A4",
    category: "Bolsas & Mochilas",
    w: 283.2511,
    h: 199.4654,
    d: "M78.8993 199.445 C44.652 196.653 19.3037 176.961 22.979 130.018 C27.1527 95.766 42.7274 65.5833 70.4501 39.7364 C42.0835 40.1686 18.4332 43.5018 0 50.0441 L1.1641 0 L282.087 0.0202 L283.251 50.0643 C264.818 43.5219 241.168 40.1888 212.801 39.7566 C240.524 65.6034 256.098 95.7862 260.272 130.038 C263.947 176.982 238.599 196.673 204.352 199.465 L78.8993 199.445 Z",
  },
  // Fonte: ESTOJO DUPLO .pdf — contorno original em milímetros.
  {
    key: "estojo-duplo-corpo",
    name: "Estojo Duplo",
    category: "Estojo Duplo",
    w: 280.3418,
    h: 170.5635,
    d: "M0 0.5639 L279.999 0 L280.08 39.9925 L240.08 40.073 L240.211 105.074 L280.211 104.993 L280.342 170 L0.3423 170.564 L0.2114 105.564 L40.2113 105.483 L40.0804 40.4801 L0.0805 40.5607 L0 0.5639 Z",
  },
  // Fonte: MOCHILINHA DE FESTA .pdf — contorno original em milímetros.
  {
    key: "mochilinha-de-festa",
    name: "Mochilinha de Festa",
    category: "Bolsas & Mochilas",
    w: 199.9999,
    h: 240,
    d: "M100 0 L100 0 C155 0 200 45.0001 200 100 L200 215.074 C200 228.783 188.783 240 175.074 240 L24.9296 240 C11.2183 240 0 228.782 0 215.07 L0 100 C0 45.0001 45 0 100 0 Z",
  },
  // Fonte: NECESSARIE BOX TOP2.pdf — contorno original em milímetros.
  {
    key: "necessaire-box-top-2",
    name: "Necessaire Box Top 2",
    category: "Necessaires",
    w: 289.5817,
    h: 154.8027,
    d: "M0 0 L289.582 0 L289.582 43.8702 L249.701 43.8702 L249.701 110.441 L289.582 110.441 L289.582 154.803 L0 154.803 L0 111.157 L37.7233 111.157 L37.7233 44.5869 L0 44.5869 L0 0 Z",
  },
  // Fonte: NECESSARIE QUADRADA .pdf — contorno original em milímetros.
  {
    key: "necessaire-quadrada",
    name: "Necessaire Quadrada",
    category: "Necessaires",
    w: 260.35,
    h: 160.3386,
    d: "M230.35 0 L30 0 C13.5 0 0 13.5 0 29.9999 L0 130.338 C0 146.839 13.5 160.339 30 160.339 L230.35 160.339 C246.85 160.339 260.35 146.839 260.35 130.338 L260.35 29.9999 C260.35 13.5 246.85 0 230.35 0 Z",
  },
  // Fonte: NECESSARIE SIMPLES INTEIRA .pdf — contorno original em milímetros.
  {
    key: "necessaire-simples-inteira-2",
    name: "Necessaire Simples Inteira 2",
    category: "Necessaires",
    w: 203.2871,
    h: 273.7769,
    d: "M182.821 115.457 L183.086 138.936 C183.025 145.054 182.67 152.011 182.67 158.32 L203.287 158.32 C203.287 160.116 201.457 170.291 201.077 172.81 C200.866 174.207 200.749 174.965 200.55 176.407 C200.247 178.612 199.704 180.591 199.336 183.645 L195.096 210.332 C194.972 211.073 194.945 211.48 194.834 212.131 C194.621 213.368 194.542 214.614 194.305 215.932 L192.188 229.69 C192.01 230.952 191.905 232.124 191.73 233.355 L189.041 249.635 C188.268 253.453 186.915 265.113 186.148 267.978 L185.35 273.571 L94.6337 273.777 C81.7993 273.777 69.4402 273.571 56.4916 273.571 C43.6401 273.571 30.7886 273.571 17.9372 273.571 L14.6216 252.352 C13.89 248.761 12.6601 238.668 11.9779 236.234 L8.947 215.967 C8.8368 215.267 8.8904 214.781 8.7461 214.106 C7.731 209.36 6.9268 200.679 5.8791 196.136 C5.8532 196.023 5.7087 195.493 5.6903 195.368 L2.1487 173.077 C1.8296 170.987 0.0488 160.507 0 158.32 L19.9989 158.32 C21.2032 158.32 20.4082 155.097 20.4111 152.753 C20.4138 150.554 20.4065 148.355 20.4115 146.155 L19.9989 115.457 L0 115.457 C0.0488 113.27 1.8296 102.79 2.1487 100.7 L5.6903 78.4093 C5.7087 78.2837 5.8532 77.7536 5.8791 77.6416 C6.9268 73.0977 7.731 64.4167 8.7461 59.671 C8.8904 58.9963 8.8368 58.5096 8.947 57.8101 L11.9779 37.5434 C12.6601 35.1088 13.89 25.0164 14.6216 21.4253 L17.9372 0.2062 C30.7886 0.2062 43.6401 0.2062 56.4916 0.2062 C69.4402 0.2062 81.7993 0 94.6337 0 L185.35 0.2062 L186.148 5.7991 C186.915 8.6639 188.268 20.3239 189.041 24.1424 L191.73 40.4216 C191.905 41.6531 192.01 42.8249 192.188 44.087 L194.305 57.8453 C194.542 59.1629 194.621 60.4088 194.834 61.6463 C194.945 62.2968 194.972 62.7044 195.096 63.445 L199.336 90.1314 C199.704 93.1857 200.247 95.1647 200.55 97.3702 C200.749 98.8124 200.866 99.5697 201.077 100.967 C201.457 103.486 203.287 113.661 203.287 115.457 L182.67 115.457 Z",
  },
  // Fonte: TAPA OLHO GRANDE .pdf — contorno original em milímetros.
  {
    key: "tapa-olho-grande",
    name: "Tapa-olho Grande",
    category: "Tapa-olhos",
    w: 224.6839,
    h: 114.9605,
    d: "M64.1163 0.2698 L158.7 1.2518 C186.536 1.5409 211.407 15.6026 219.752 43.0541 C224.684 59.2769 221.473 75.6002 213.584 87.2718 C207.655 96.0423 198.761 101.69 190.486 105.449 C177.348 111.418 164.487 109.82 153.72 105.544 C146.062 102.504 139.326 98.1685 131.994 95.2368 C120.775 90.7502 105.163 90.4308 93.7829 94.0252 C89.3271 95.4326 84.9191 97.3039 80.4613 99.2654 C75.53 101.435 71.5442 103.414 67.9682 105.001 C45.5188 114.96 20.0426 102.57 8.4045 82.4224 C0.9012 69.4328 0 48.4683 6.0498 34.7844 C15.6536 13.062 38.1274 0 64.1163 0.2698 Z",
  },
  // Fonte: TAPA OLHO MENOR.pdf — contorno original em milímetros.
  {
    key: "tapa-olho-menor",
    name: "Tapa-olho Menor",
    category: "Tapa-olhos",
    w: 194.0205,
    h: 114.9605,
    d: "M55.3662 0.2698 L137.042 1.2518 C161.078 1.5409 182.556 15.6026 189.762 43.0541 C194.02 59.2769 191.248 75.6002 184.435 87.2718 C179.316 96.0423 171.635 101.69 164.49 105.449 C153.144 111.418 142.039 109.82 132.741 105.544 C126.129 102.504 120.311 98.1685 113.981 95.2368 C104.293 90.7502 90.8109 90.4308 80.984 94.0252 C77.1363 95.4326 73.3299 97.3039 69.4805 99.2654 C65.2222 101.435 61.7803 103.414 58.6924 105.001 C39.3066 114.96 17.3073 102.57 7.2575 82.4224 C0.7782 69.4328 0 48.4683 5.2242 34.7844 C13.5173 13.062 32.924 0 55.3662 0.2698 Z",
  },
  // Fonte: TIRA DO ESTOJO DUPLO .pdf — contorno original em milímetros.
  {
    key: "estojo-duplo-tira",
    name: "Tira do Estojo Duplo",
    category: "Estojo Duplo",
    w: 280.0801,
    h: 40.5638,
    d: "M0 0.5639 L280 0 L280.08 39.9999 L0.0805 40.5638 L0 0.5639 Z",
  },
  // Fonte: TRAPEZIO GRANDE .pdf — contorno original em milímetros.
  {
    key: "necessaire-trapezio-grande",
    name: "Necessaire Trapézio Grande",
    category: "Necessaires",
    w: 278.6538,
    h: 372.7829,
    d: "M0.3222 0.5129 C93.1051 0.2279 185.334 0 278.12 0.2851 L278.12 43.9078 L227.221 30.2222 L243.006 134.147 L278.442 143.556 C278.229 172.493 278.44 200.062 278.654 229 L243.218 238.408 L227.432 342.333 L278.332 328.647 L278.332 372.27 C185.549 372.555 93.32 372.783 0.5334 372.498 L0.5334 328.875 L51.4327 342.561 L35.6477 238.636 L0.2112 229.227 C0.425 200.29 0.2137 172.721 0 143.783 L35.4362 134.375 L51.2215 30.45 L0.3222 44.1356 L0.3222 0.5129 Z",
  },
  // Fonte: MOCHILA SACO -1.pdf — retângulo original do CorelDRAW em A3.
  // 289,5178 × 350 mm. Não confundir as medidas do traçado com as da folha A3.
  {
    key: "mochila-saco",
    name: "Mochila Saco",
    category: "Bolsas & Mochilas",
    w: 289.5178,
    h: 350,
    d: "M0 0 L289.5178 0 L289.5178 350 L0 350 Z",
  },
  // Gabaritos de ARTE para sublimação (sem margem de costura).
  // Referências: Cricut Mug Press (12/15 oz, limites de impressão) e
  // produtos para brindes 20×20, 20×30, 30×30, 30×40, 40×40 cm.
  // Cada cliente deve confirmar a área sublimável do item comprado.
  {
    key: "caneca-325ml-arte",
    name: "Caneca 325 ml · Arte 21 × 9,5 cm",
    category: "Canecas",
    w: 210,
    h: 95,
    d: "M0 0 L210 0 L210 95 L0 95 Z",
  },
  {
    key: "caneca-444ml-arte",
    name: "Caneca Grande 444 ml · Arte 22 × 10,5 cm",
    category: "Canecas",
    w: 220,
    h: 105,
    d: "M0 0 L220 0 L220 105 L0 105 Z",
  },
  {
    key: "almofada-brinde-quadrada-20",
    name: "Almofada Brinde Quadrada · Arte 20 × 20 cm",
    category: "Almofadas",
    w: 200,
    h: 200,
    d: "M0 0 L200 0 L200 200 L0 200 Z",
  },
  {
    key: "almofada-quadrada-30",
    name: "Almofada Quadrada · Arte 30 × 30 cm",
    category: "Almofadas",
    w: 300,
    h: 300,
    d: "M0 0 L300 0 L300 300 L0 300 Z",
  },
  {
    key: "almofada-quadrada-40",
    name: "Almofada Quadrada · Arte 40 × 40 cm",
    category: "Almofadas",
    w: 400,
    h: 400,
    d: "M0 0 L400 0 L400 400 L0 400 Z",
  },
  {
    key: "almofada-brinde-retangular-20x30",
    name: "Almofada Brinde Retangular · Arte 30 × 20 cm",
    category: "Almofadas",
    w: 300,
    h: 200,
    d: "M0 0 L300 0 L300 200 L0 200 Z",
  },
  {
    key: "almofada-retangular-30x40",
    name: "Almofada Retangular · Arte 40 × 30 cm",
    category: "Almofadas",
    w: 400,
    h: 300,
    d: "M0 0 L400 0 L400 300 L0 300 Z",
  },
];

/** Frente e costas vieram de dois PDFs diferentes, mas são um só projeto. */
const BOLSA_CORACAO_D = "M166.8551 0 C166.8004 0 166.7461 0.0004 166.6917 0.0011 C166.642 0.0004 166.5922 0 166.5422 0 C153.301 0 140.5908 4.0856 129.9933 11.4237 C121.975 16.9761 111.3286 16.9761 103.3103 11.4237 C92.7128 4.0856 80.0022 0 66.7611 0 C66.711 0 66.6612 0.0004 66.6111 0.0011 C66.5558 0.0004 66.5021 0 66.4482 0 C49.445 0 33.2444 6.9487 20.8305 19.5665 C14.9507 25.5426 10.2161 32.4824 6.7578 40.1941 C3.2099 48.1059 1.1744 56.4649 0.7077 65.0389 C0 78.0475 1.2132 87.6403 4.7643 97.1148 C8.5767 107.2868 15.1592 117.3643 26.107 129.7898 C44.0059 150.1042 68.6834 170.5314 99.4541 190.5043 C104.599 193.8437 110.4685 195.6086 116.428 195.6086 C116.5024 195.6086 116.5772 195.6086 116.6516 195.6079 C116.7264 195.6086 116.8012 195.6086 116.8756 195.6086 C122.8348 195.6086 128.7043 193.8437 133.8492 190.5043 C164.6202 170.5314 189.2977 150.1042 207.1963 129.7898 C218.144 117.3643 224.7265 107.2868 228.539 97.1148 C232.09 87.6403 233.3032 78.0475 232.5956 65.0389 C232.1292 56.4649 230.0937 48.1059 226.5454 40.1941 C223.0871 32.4824 218.3525 25.5422 212.4731 19.5665 C200.0592 6.9487 183.8583 0 166.8551 0 Z";

/** Somente a frente possui as duas marcações internas do molde original. */
const BOLSA_CORACAO_FRENTE_GUIAS = "M162.2772 41.7712 L184.2772 41.7712 L184.2772 71.7711 L162.2772 71.7711 Z M49.0261 41.7712 L71.026 41.7712 L71.026 71.7711 L49.0261 71.7711 Z";

/** Estes projetos são pares independentes: frente e verso recebem artes separadas. */
export function isTwoSidedTemplate(t: Pick<Template, "id" | "parts">): boolean {
  return t.parts.length === 2 && (
    t.id.startsWith("builtin:porta-canetas-") || [
      "builtin:porta-celular",
      "builtin:bolsa-coracao",
      "builtin:bolsa-redonda-infantil",
      "builtin:caixa-duas-folhas",
    ].includes(t.id)
  );
}

/** Furo vazado real: subtraído do recorte no Canvas e impresso como linha de corte. */
function tagHole(cx: number, cy: number, r = 2.2): string {
  return ` M${f(cx + r)} ${f(cy)} A${f(r)} ${f(r)} 0 1 0 ${f(cx - r)} ${f(cy)} A${f(r)} ${f(r)} 0 1 0 ${f(cx + r)} ${f(cy)} Z`;
}

/** Borda ondulada com 18 lóbulos arredondados, sem serrilhados pontudos. */
function scallopedTagPath(size = 65, lobes = 18): string {
  const c = size / 2;
  const valley = size * 0.425;
  const control = size * 0.54;
  const a0 = -Math.PI / 2;
  const step = (Math.PI * 2) / lobes;
  const point = (r: number, a: number) => `${f(c + r * Math.cos(a))} ${f(c + r * Math.sin(a))}`;
  let path = `M${point(valley, a0)}`;
  for (let i = 0; i < lobes; i++) {
    path += ` Q${point(control, a0 + (i + 0.5) * step)} ${point(valley, a0 + (i + 1) * step)}`;
  }
  return path + " Z";
}

/**
 * Nove etiquetas redesenhadas dos exemplos enviados pela Diane em 30/10/2026.
 * As imagens não têm régua: medidas abaixo são INICIAIS e podem ser alteradas
 * pelo usuário. Os formatos e furos são vetoriais, não imagens rasterizadas.
 */
const TAG_SHAPES = [
  {
    number: 1, name: "Tag 1 · Oval",
    w: 50, h: 75,
    d: "M25 0 C39 0 50 12 50 26 L50 48 C50 64 40 75 25 75 C10 75 0 64 0 48 L0 26 C0 12 11 0 25 0 Z" + tagHole(25, 10),
  },
  {
    number: 2, name: "Tag 2 · Moldura clássica",
    w: 55, h: 75,
    d: "M27.5 0 C34 0 36 4 36 8 L41 8 C44 8 45 10 45 13 C45 16 48 16 50 16 C53 16 55 18 55 21 L55 71 Q55 75 51 75 L4 75 Q0 75 0 71 L0 21 C0 18 2 16 5 16 C7 16 10 16 10 13 C10 10 11 8 14 8 L19 8 C19 4 21 0 27.5 0 Z" + tagHole(27.5, 10),
  },
  {
    number: 3, name: "Tag 3 · Arco",
    w: 50, h: 75,
    d: "M0 75 L0 25 C0 11 11 0 25 0 C39 0 50 11 50 25 L50 75 Z" + tagHole(25, 10),
  },
  {
    number: 4, name: "Tag 4 · Ornamental",
    w: 50, h: 80,
    d: "M8 80 C3 80 2 77 2 73 L2 22 C2 18 5 15 10 15 C10 10 12 7 18 7 L19 7 C20 2 22 0 25 0 C28 0 30 2 31 7 L34 7 C40 7 42 10 42 15 C47 15 48 18 48 22 L48 73 C48 77 47 80 42 80 Z" + tagHole(25, 10),
  },
  {
    number: 5, name: "Tag 5 · Bandeirola",
    w: 50, h: 80,
    d: "M25 0 L50 14 L50 66 L25 80 L0 66 L0 14 Z" + tagHole(25, 10),
  },
  {
    number: 6, name: "Tag 6 · Flor escalopada",
    w: 65, h: 65,
    d: scallopedTagPath(65) + tagHole(32.5, 11),
  },
  {
    number: 7, name: "Tag 7 · Argola arredondada",
    w: 50, h: 80,
    d: "M25 0 C31 0 35 4 35 10 C45 10 50 15 50 25 L50 67 C50 75 45 80 37 80 L13 80 C5 80 0 75 0 67 L0 25 C0 15 5 10 15 10 C15 4 19 0 25 0 Z" + tagHole(25, 10, 3),
  },
  {
    number: 8, name: "Tag 8 · Cantos chanfrados",
    w: 50, h: 80,
    d: "M12 0 L38 0 L50 16 L50 80 L0 80 L0 16 Z" + tagHole(25, 9),
  },
  {
    number: 9, name: "Tag 9 · Aba com furo",
    w: 50, h: 80,
    d: "M25 0 C32 0 35 4 35 9 L39 9 C43 9 44 12 44 15 C49 16 50 19 50 23 L50 80 L0 80 L0 23 C0 19 1 16 6 15 C6 12 7 9 11 9 L15 9 C15 4 18 0 25 0 Z" + tagHole(25, 10),
  },
] as const;

export function builtinTemplates(): Template[] {
  const originals: Template[] = OFFICIAL.map((o) => {
    const body: TemplatePart = {
      id: `${o.key}-peca`,
      name: o.key === "frasqueira-a3" ? "Corpo da Frasqueira" : "Peça única",
      d: o.d,
      guideD: o.key === "frasqueira-a3" ? undefined : o.guideD,
      vb: [0, 0, o.w, o.h],
      w: o.w,
      h: o.h,
      x: 0,
      y: 0,
    };
    // A tampa é o segundo traçado FECHADO do PDF original, e não uma mera
    // linha de guia. Seu papel digital fica recortado dentro deste contorno,
    // independentemente do papel aplicado ao corpo da frasqueira.
    const parts: TemplatePart[] = o.key === "frasqueira-a3" ? [
      body,
      {
        id: "frasqueira-a3-tampa",
        name: "Tampa da Frasqueira",
        d: o.guideD,
        vb: [75.2458, 0, 128.967, 192.4612],
        x: 75.2458,
        y: 0,
        w: 128.967,
        h: 192.4612,
      },
    ] : [body];
    return {
      id: `builtin:${o.key}`,
      name: o.name,
      category: o.category,
      builtin: true,
      parts,
    };
  });
  // Fonte: PORTA CELULAR .pdf (CorelDRAW 2024, A4 deitada).
  // Dois contornos Bézier extraídos do PDF em escala real, sem redesenhar.
  // Cada lado é uma peça e recebe seu próprio papel digital (Frente / Verso).
  const portaCelular: Template = {
    id: "builtin:porta-celular",
    name: "Porta Celular",
    category: "Porta-celulares",
    builtin: true,
    parts: [
      {
        id: "porta-celular-frente",
        name: "Frente",
        d: "M29.9897 0.012 L115.5194 0 L115.6733 203.4624 L0.1436 203.4786 L0.0125 30.0161 C0 13.5162 13.4897 0.0143 29.9897 0.012 Z",
        vb: [0, 0, 115.6733, 203.4786],
        w: 115.6733,
        h: 203.4786,
        x: 0,
        y: 0,
      },
      {
        id: "porta-celular-verso",
        name: "Verso",
        d: "M85.6836 0.012 L0.1539 0 L0 203.4624 L115.5297 203.4786 L115.6608 30.0161 C115.6733 13.5162 102.1836 0.0143 85.6836 0.012 Z",
        vb: [0, 0, 115.6733, 203.4786],
        w: 115.6733,
        h: 203.4786,
        x: 120.8138,
        y: 0.1607,
      },
    ],
  };
  // Fonte: BOLSA CORAÇÃO FRENTE .pdf e BOLSA CORAÇÃO COSTAS .pdf.
  // Na biblioteca são DOIS cartões, cada um com a própria arte. Os projetos
  // antigos com id "builtin:bolsa-coracao" continuam compatíveis ao abrir.
  const bolsaCoracao: Template[] = [
    {
      id: "builtin:bolsa-coracao-frente",
      name: "Bolsa Coração · Frente",
      category: "Bolsas & Mochilas",
      builtin: true,
      parts: [{
        id: "bolsa-coracao-frente",
        name: "Frente",
        d: BOLSA_CORACAO_D,
        guideD: BOLSA_CORACAO_FRENTE_GUIAS,
        vb: [0, 0, 233.3032, 195.6086],
        w: 233.3032,
        h: 195.6086,
        x: 0,
        y: 0,
      }],
    },
    {
      id: "builtin:bolsa-coracao-costas",
      name: "Bolsa Coração · Costas",
      category: "Bolsas & Mochilas",
      builtin: true,
      parts: [{
        id: "bolsa-coracao-costas",
        name: "Costas",
        d: BOLSA_CORACAO_D,
        vb: [0, 0, 233.3032, 195.6086],
        w: 233.3032,
        h: 195.6086,
        x: 0,
        y: 0,
      }],
    },
  ];
  // Novo molde paramétrico: duas opções independentes, diâmetro inicial 20 cm.
  const roundShape: ShapeSpec = { base: "circle" };
  const bolsaRedonda: Template[] = [
    {
      id: "builtin:bolsa-redonda-infantil-frente",
      name: "Bolsa Redonda Infantil · Frente (20 cm)",
      category: "Bolsas & Mochilas",
      builtin: true,
      parts: [{ id: "bolsa-redonda-frente", name: "Frente", shape: roundShape, d: buildShapePath(roundShape, 200, 200), vb: [0, 0, 200, 200], w: 200, h: 200, x: 0, y: 0 }],
    },
    {
      id: "builtin:bolsa-redonda-infantil-costas",
      name: "Bolsa Redonda Infantil · Costas (20 cm)",
      category: "Bolsas & Mochilas",
      builtin: true,
      parts: [{ id: "bolsa-redonda-costas", name: "Costas", shape: roundShape, d: buildShapePath(roundShape, 200, 200), vb: [0, 0, 200, 200], w: 200, h: 200, x: 0, y: 0 }],
    },
  ];
  const tags: Template[] = TAG_SHAPES.map((tag) => ({
    id: `builtin:tag-${String(tag.number).padStart(2, "0")}`,
    name: tag.name,
    category: "Papelaria Criativa",
    builtin: true,
    parts: [{
      id: `tag-${String(tag.number).padStart(2, "0")}-peca`,
      name: "Etiqueta com furo",
      d: tag.d,
      vb: [0, 0, tag.w, tag.h],
      w: tag.w,
      h: tag.h,
      x: 0,
      y: 0,
    }],
  }));
  // Referências: image(20261030-035541).png e image(20261030-035643).png.
  // São fotos SEM régua ou cotas: 26 cm de largura é apenas a dimensão inicial
  // EDITÁVEL no Studio. As proporções de recorte/dobra seguem os desenhos.
  // Não são medidas de produto montado ou tamanho confirmado de impressão.
  const sacolaComAlca: Template = {
    id: "builtin:sacola-papel-com-alca",
    name: "Sacolinha de Papel · Com Alça (ajustável)",
    category: "Papelaria Criativa",
    builtin: true,
    parts: [{
      id: "sacola-com-alca-peca",
      name: "Corpo, abas e furos da alça",
      w: 260,
      h: 154,
      vb: [0, 0, 260, 154],
      x: 0,
      y: 0,
      // Contorno único de corte. Os oito furos são vazados reais.
      d: poly([
        [0, 0], [249, 0], [249, 14], [260, 20], [260, 122],
        [249, 122], [249, 154], [208, 154], [207, 122],
        [195, 154], [139, 154], [125, 122], [125, 154],
        [83, 154], [83, 122], [69, 154], [13, 154],
        [0, 122],
      ]) + [24, 58, 149, 183].flatMap((x) => [8.5, 24.5].map((y) => tagHole(x, y, 2.2))).join(""),
      // Dobra: linhas separadas do corte; não alteram a área da arte.
      guideD: "M0 15 L249 15 M0 122 L260 122 M83 0 L83 122 M104 0 L104 122 M125 0 L125 122 M208 0 L208 122 M229 0 L229 122 M249 0 L249 154",
    }],
  };
  // Referências enviadas por Diane: caixa para caneta montada de 20 × 7 × 4,5 cm.
  // As fotos fornecem a proporção dos dois arquivos e suas linhas de dobra,
  // mas não cotas completas das abas. As medidas das abas são aproximações
  // vetoriais editáveis. O vão branco da tampa é um recorte real (subpath de
  // sentido inverso), para a estampa não invadir a janela transparente.
  const tampaD = "M0 0 H100 V230 H0 Z M26 27 V203 H74 V27 Z";
  const painelVazadoD = "M0 0 H160 V290 H0 Z M45 45 V245 H115 V45 Z";
  const portaCanetas = (versao: "tampa-berco" | "encaixe"): Template => {
    const parts: TemplatePart[] = versao === "tampa-berco" ? [
      {
        id: "porta-canetas-tampa",
        name: "Tampa com janela vazada",
        d: tampaD,
        guideD: "M15 0 V230 M85 0 V230 M0 15 H100 M0 215 H100",
        vb: [0, 0, 100, 230], w: 100, h: 230, x: 0, y: 0,
      },
      {
        id: "porta-canetas-berco",
        name: "Berço / corpo da caixa",
        d: "M0 0 H88 V216 H0 Z",
        guideD: "M9 0 V216 M79 0 V216 M0 8 H88 M0 208 H88 M19 121 H49 M19 168 H49",
        vb: [0, 0, 88, 216], w: 88, h: 216, x: 113, y: 7,
      },
    ] : [
      {
        id: "porta-canetas-moldura",
        name: "Estrutura de encaixe com janela vazada",
        d: painelVazadoD,
        guideD: "M45 0 V45 M115 0 V45 M45 245 V290 M115 245 V290 M0 45 H45 M115 45 H160 M0 245 H45 M115 245 H160",
        vb: [0, 0, 160, 290], w: 160, h: 290, x: 0, y: 0,
      },
      {
        id: "porta-canetas-tira",
        name: "Tira lateral de encaixe",
        d: "M0 0 H30 V245 H0 Z",
        guideD: "M0 74 H30 M0 188 H30",
        vb: [0, 0, 30, 245], w: 30, h: 245, x: 169, y: 22,
      },
    ];
    return {
      id: `builtin:porta-canetas-${versao}`,
      name: `Caixa Porta-Canetas · ${versao === "tampa-berco" ? "Tampa e Berço" : "Encaixe e Tira"}`,
      category: "Papelaria Criativa",
      builtin: true,
      parts,
    };
  };

  // Caixa de presente com visor inspirada na referência natalina da Diane.
  // A fotografia não traz cotas reais: estes são tamanhos INICIAIS sugeridos,
  // em milímetros, com planificação, aba de cola, fechamento e vincos.
  // O molde abre SEM NENHUMA ESTAMPA: o recorte do visor é um vazio verdadeiro.
  const caixaComVisor = (
    versao: "classica" | "arco" | "alta",
    altura: number,
    largura: number,
    profundidade: number,
  ): Template => {
    const d = profundidade;
    const g = Math.max(9, d * 0.35); // aba de colagem lateral
    const x1 = g + d; // início da frente
    const x2 = x1 + largura; // fim da frente
    const x3 = x2 + d; // fim da segunda lateral
    const x4 = x3 + largura; // fim das costas
    const y1 = d * 1.35; // dobra superior do corpo
    const y2 = y1 + altura; // dobra inferior do corpo
    const dust = d * 0.7; // abas menores das laterais
    const top: P[] = [
      [0, y1 + 2.5], [g, y1],
      [g + 2, y1 - dust], [x1 - 2, y1 - dust], [x1, y1],
      [x1 + 2.5, y1 - d * 0.75], [x1 + 4, 0],
      [x2 - 4, 0], [x2 - 2.5, y1 - d * 0.75], [x2, y1],
      [x2 + 2, y1 - dust], [x3 - 2, y1 - dust], [x3, y1],
      [x4, y1], [x4, y2],
    ];
    const bottom: P[] = [
      [x3, y2], [x3 - 2, y2 + dust], [x2 + 2, y2 + dust], [x2, y2],
      [x2 - 2.5, y2 + d * 0.75], [x2 - 4, y2 + y1],
      [x1 + 4, y2 + y1], [x1 + 2.5, y2 + d * 0.75], [x1, y2],
      [x1 - 2, y2 + dust], [g + 2, y2 + dust], [g, y2],
      [0, y2 - 2.5],
    ];
    const wx = x1 + largura * 0.175;
    const wy = y1 + altura * 0.18;
    const ww = largura * 0.65;
    const wh = altura * 0.64;
    const r = Math.min(6, ww * 0.16);
    // Caminho interno de sentido CONTRÁRIO ao externo: corte vazado real,
    // não uma moldura branca que pudesse receber tinta na exportação.
    const janelaRetangular = ` M${f(wx)} ${f(wy)} V${f(wy + wh)} H${f(wx + ww)} V${f(wy)} Z`;
    const janelaArco = ` M${f(wx)} ${f(wy + ww / 2)} V${f(wy + wh)} H${f(wx + ww)} V${f(wy + ww / 2)} A${f(ww / 2)} ${f(ww / 2)} 0 0 0 ${f(wx)} ${f(wy + ww / 2)} Z`;
    const janelaArredondada = [
      ` M${f(wx + r)} ${f(wy)}`,
      `A${f(r)} ${f(r)} 0 0 0 ${f(wx)} ${f(wy + r)}`,
      `V${f(wy + wh - r)}`,
      `A${f(r)} ${f(r)} 0 0 0 ${f(wx + r)} ${f(wy + wh)}`,
      `H${f(wx + ww - r)}`,
      `A${f(r)} ${f(r)} 0 0 0 ${f(wx + ww)} ${f(wy + wh - r)}`,
      `V${f(wy + r)}`,
      `A${f(r)} ${f(r)} 0 0 0 ${f(wx + ww - r)} ${f(wy)}`,
      "Z",
    ].join(" ");
    const janela = versao === "arco" ? janelaArco : versao === "alta" ? janelaArredondada : janelaRetangular;
    const guia = [
      ...[g, x1, x2, x3].map((x) => `M${f(x)} ${f(y1)} V${f(y2)}`),
      `M${f(g)} ${f(y1)} H${f(x3)}`,
      `M${f(g)} ${f(y2)} H${f(x3)}`,
      `M${f(x1 + 2.5)} ${f(y1 - d * 0.75)} H${f(x2 - 2.5)}`,
      `M${f(x1 + 2.5)} ${f(y2 + d * 0.75)} H${f(x2 - 2.5)}`,
    ].join(" ");
    const nome = versao === "classica" ? "Clássica · Visor Retangular"
      : versao === "arco" ? "Visor em Arco" : "Alta · Visor Arredondado";
    return {
      id: `builtin:caixa-presente-visor-${versao}`,
      name: `Caixa Presente · ${nome} (${f(altura / 10)} × ${f(largura / 10)} × ${f(d / 10)} cm)`,
      category: "Papelaria Criativa",
      builtin: true,
      parts: [{
        id: `caixa-presente-${versao}-planificacao`,
        name: "Caixa, vincos, abas e janela vazada",
        d: poly([...top, ...bottom]) + janela,
        guideD: guia,
        vb: [0, 0, x4, y2 + y1],
        w: x4,
        h: y2 + y1,
        x: 0,
        y: 0,
      }],
    };
  };
  // Contornos vetoriais medidos nos PDFs A4 paisagem da Diane, exportados
  // pelo CorelDRAW: "caixinha tampa.pdf" (20 x 19 cm) e
  // "caixinha base.pdf" (22 x 17,5 cm). Coordenadas em mm, curvas Bézier
  // da tampa preservadas. Cada planificação pertence a UMA folha A4.
  // A rosa da tampa recebe Papel 2; toda a área amarela recebe Papel 1;
  // abas brancas são deixadas sem impressão.
  const caixaDuasFolhas: Template = {
    id: "builtin:caixa-duas-folhas",
    name: "Caixinha de Papel · Tampa e Base (2 folhas A4)",
    category: "Papelaria Criativa",
    builtin: true,
    parts: [
      {
        id: "caixa-duas-folhas-frente",
        name: "Folha 1 · Tampa · Papel 2 no painel rosa",
        d: [
          "M40.01 0 H160.02 L195.02 2.79 V46.35 L160.04 50",
          "C181.03 48.98 197.91 57.30 200.04 87.78 L199.92 149.99",
          "L195.08 149.99 L195.02 187.19 L160.02 190.12",
          "L160.01 190 L112.62 190.14",
          "C111.49 176.44 89.56 175.92 87.62 190.01",
          "L40.01 190 L5.01 187.09 L4.98 150.02 L40 150",
          "L0.07 150.03 L0 87.78 C2.13 57.30 19 48.98 40 50",
          "L5.01 46.35 V2.79 Z",
        ].join(" "),
        guideD: "M40.01 0 V190 M160.02 0 V190 M40.01 50 H160.02 M40.01 150 H160.02",
        vb: [0, 0, 200.04, 190.14], w: 200.04, h: 190.14, x: 48.48, y: 9.93,
      },
      {
        id: "caixa-duas-folhas-verso",
        name: "Folha 2 · Base · Papel 1 nas partes amarelas",
        d: [
          "M50.01 0 H170.05 L205.05 2.83 V46.39 L170.02 49.96",
          "L220.01 50.01 V150.06 H170.01 L164.78 175.06",
          "H54.79 L50.01 150.06 H0 V50.01 L50.01 49.96",
          "L14.97 46.39 V2.83 Z",
        ].join(" "),
        guideD: "M50.01 0 V150.06 M170.02 0 V150.06 M50.01 49.96 H170.02 M50.01 150.06 H170.01",
        vb: [0, 0, 220.01, 175.06], w: 220.01, h: 175.06, x: 345.50, y: 17.47,
      },
    ],
  };
  // Duas opções AUTÔNOMAS no catálogo. Um clique deve carregar apenas uma
  // planificação, nunca tampa e base juntas. O modelo combinado anterior
  // permanece disponível internamente para projetos já salvos.
  const caixinhaTampa: Template = {
    id: "builtin:caixinha-papel-tampa",
    name: "Caixinha de Papel · Tampa (A4)",
    category: "Papelaria Criativa",
    builtin: true,
    parts: [{
      ...caixaDuasFolhas.parts[0]!,
      id: "caixinha-papel-tampa-a4",
      name: "Tampa · 20 × 19 cm · painel central para Papel 2",
      x: 0,
      y: 0,
    }],
  };
  const caixinhaBase: Template = {
    id: "builtin:caixinha-papel-base",
    name: "Caixinha de Papel · Base (A4)",
    category: "Papelaria Criativa",
    builtin: true,
    parts: [{
      ...caixaDuasFolhas.parts[1]!,
      id: "caixinha-papel-base-a4",
      name: "Base · 22 × 17,5 cm · fundo com Papel 1",
      x: 0,
      y: 0,
    }],
  };
  return [
    ...originals, portaCelular, ...bolsaCoracao, ...bolsaRedonda,
    ...tags, sacolaComAlca,
    portaCanetas("tampa-berco"), portaCanetas("encaixe"),
    caixaComVisor("classica", 180, 60, 30),
    caixaComVisor("arco", 180, 60, 30),
    caixaComVisor("alta", 220, 70, 35),
    caixaDuasFolhas, caixinhaTampa, caixinhaBase,
  ];
}

/** The central pink panel in the original vector PDF of the lid (Paper 2). */
export function caixaDuasFolhasPainel(template: Template):
  { x: number; y: number; w: number; h: number } | null {
  if (template.id !== "builtin:caixa-duas-folhas" && template.id !== "builtin:caixinha-papel-tampa") return null;
  const p = template.parts[0];
  if (!p) return null;
  return {
    x: p.x + p.w * 40.01 / 200.04,
    y: p.y + p.h * 50 / 190.14,
    w: p.w * 120.03 / 200.04,
    h: p.h * 100 / 190.14,
  };
}

/** Unprinted joining tabs on both sheets, matching the reference layout. */
export function caixaDuasFolhasAbasBrancas(template: Template):
  { points: [number, number][] }[] {
  const id = template.id;
  const oldCombined = id === "builtin:caixa-duas-folhas";
  const separateLid = id === "builtin:caixinha-papel-tampa";
  const separateBase = id === "builtin:caixinha-papel-base";
  if (!oldCombined && !separateLid && !separateBase) return [];
  const areas: { points: [number, number][] }[] = [];
  const add = (i: number, coords: [number, number][], kind: "tampa" | "base") => {
    const p = template.parts[i];
    if (!p) return;
    const nativeW = kind === "tampa" ? 200.04 : 220.01;
    const nativeH = kind === "tampa" ? 190.14 : 175.06;
    areas.push({
      points: coords.map(([x, y]) => [p.x + x * p.w / nativeW, p.y + y * p.h / nativeH]),
    });
  };
  // Polígonos vetoriais das sete abas brancas dos PDFs, sem retângulos
  // aproximados que pintariam por cima das curvas da tampa.
  if (oldCombined || separateLid) {
    add(0, [[40.01, 0.01], [40.05, 49.91], [5.01, 46.35], [5.01, 2.79]], "tampa");
    add(0, [[160.02, 0.01], [159.99, 49.91], [195.02, 46.35], [195.02, 2.79]], "tampa");
    add(0, [[40.01, 150.02], [40.01, 190.02], [5.01, 187.09], [4.98, 150.02]], "tampa");
    add(0, [[160.02, 150.12], [160.02, 190.12], [195.02, 187.19], [195.08, 149.99]], "tampa");
  }
  // Base: apenas duas abas superiores e o trapezoide inferior são brancos.
  if (oldCombined || separateBase) {
    const index = oldCombined ? 1 : 0;
    add(index, [[49.97, 0.05], [50.01, 49.96], [14.97, 46.39], [14.97, 2.83]], "base");
    add(index, [[170.05, 0.05], [170.02, 49.96], [205.05, 46.39], [205.05, 2.83]], "base");
    add(index, [[50.01, 150.06], [170.01, 150.06], [164.78, 175.06], [54.79, 175.06]], "base");
  }
  return areas;
}

/**
 * Physical glue and closing-flap zones, shared by old saved projects and new
 * projects so that plain-color flaps survive project reopens and mold resizing.
 * These are rectangles BEFORE the real outline/window clip is applied.
 */
export function caixaPresenteFlapZones(template: Template):
  { x: number; y: number; w: number; h: number; top: number; bottom: number; glue: number } | null {
  if (!template.id.startsWith("builtin:caixa-presente-visor-")) return null;
  const part = template.parts[0];
  if (!part) return null;
  const alta = template.id === "builtin:caixa-presente-visor-alta";
  const depth = alta ? 35 : 30;
  const height = alta ? 220 : 180;
  const width = alta ? 70 : 60;
  const glue = Math.max(9, depth * 0.35);
  const top = depth * 1.35;
  const originalW = glue + depth * 2 + width * 2;
  const originalH = height + top * 2;
  return {
    x: part.x, y: part.y, w: part.w, h: part.h,
    top: top * part.h / originalH,
    bottom: top * part.h / originalH,
    glue: glue * part.w / originalW,
  };
}

/** Shapes offered by the visual mold creator. */
export const CREATOR_BASES: { base: ShapeBase; label: string; params?: ShapeSpec["params"] }[] = [
  { base: "arch", label: "Espelho mochila" },
  { base: "halfMoon", label: "Bolsa meia-lua" },
  { base: "taperNotch", label: "Necessaire box", params: { taper: 0.06, nw: 0.1, nh: 0.13 } },
  {
    base: "notched",
    label: "Box com cantos",
    params: { nw: 0.12, nh: 0.11, centers: [0.27, 0.73] },
  },
  { base: "trapezoid", label: "Trapézio" },
  { base: "stadium", label: "Pílula / Oval" },
  { base: "circle", label: "Círculo / Bolsa redonda" },
  { base: "uShape", label: "Fundo redondo", params: { r: 0.3, taper: 0.02 } },
  { base: "rounded", label: "Cantos arredondados" },
  { base: "rect", label: "Retangular" },
];

export function createCustomTemplate(
  name: string,
  category: string,
  base: ShapeBase,
  wMm: number,
  hMm: number,
  params?: ShapeSpec["params"],
): Template {
  return {
    id: uid("tpl"),
    name,
    category,
    createdAt: Date.now(),
    parts: layoutParts([makePart("Peça única", params ? { base, params } : { base }, wMm, hMm)]),
  };
}

export function cloneTemplate(t: Template, name?: string): Template {
  return {
    ...structuredClone(t),
    id: uid("tpl"),
    builtin: false,
    name: name ?? `${t.name} (cópia)`,
    createdAt: Date.now(),
  };
}

