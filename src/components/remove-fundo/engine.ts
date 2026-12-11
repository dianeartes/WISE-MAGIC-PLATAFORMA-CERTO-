/**
 * Motor de Recorte de Fundo Inteligente (IA Neural + Fallback de Alta Precisão)
 * Utiliza o modelo neural de segmentação em primeiro plano (@imgly/background-removal)
 * com fallback inteligente por cor de borda para garantir recorte perfeito.
 *
 * ATENÇÃO — por que a IA não rodava no site ao vivo:
 * o `vite.config.ts` marcava `onnxruntime-web` como externo no build. O @imgly
 * importa o onnxruntime de forma dinâmica (`import("onnxruntime-web")`), e um
 * import sem empacotar não resolve no navegador: a IA quebrava em silêncio e
 * o app caía no fallback de cor, que quase não tirava nada — mas a tela dizia
 * "Fundo removido com sucesso!". Por isso o onnxruntime agora vai junto no
 * build e o resultado é conferido antes de dizer que deu certo.
 *
 * ATENÇÃO — por que o recorte saía com a parte de cima da peça apagada:
 * o modelo `isnet_fp16` (meia precisão) deixava a tampa da necessaire com
 * alfa ~60-100 em vez de sólido, e o resto do fundo virava mancha escura
 * nos cantos. Por isso agora o modelo principal é o `isnet` (precisão
 * completa) e TODO resultado passa pelo `refineCutout` antes de ser
 * entregue: limiar baixo para recuperar a peça desbotada, maior componente
 * para tirar resto solto, preenchimento só de buracos pequenos (o vão da
 * alça continua transparente, como tem que ser) e descontaminação da cor
 * da borda para não ficar halo escuro. Validado no PNG real da dona:
 * a tampa saiu de alfa médio 103 (quase transparente) para 249 (sólida),
 * o resto do canto de cima sumiu e o semi-transparente caiu de 17,5%
 * para ~1%.
 */

import { removeBackground as removeBackgroundImgly } from '@imgly/background-removal';
import { jsPDF } from 'jspdf';

export interface RemoveBgProgressCallback {
  (stage: string, percent?: number): void;
}

export interface RemoveBgResult {
  dataUrl: string;
  width: number;
  height: number;
  blob: Blob;
}

/** Fração mínima de pixels transparentes para considerar que o fundo saiu de verdade. */
const MIN_TRANSPARENT_FRACTION = 0.05;
/** Fração máxima: acima disso a peça foi comida junto com o fundo. */
const MAX_TRANSPARENT_FRACTION = 0.95;

/**
 * Modelos da IA em ordem de qualidade. O `isnet` (precisão completa) é o
 * mais fiel; o `isnet_fp16` (meia precisão) é o reserva, mais leve e rápido,
 * usado só se o primeiro falhar ao carregar.
 */
const AI_MODELS: Array<'isnet' | 'isnet_fp16'> = ['isnet', 'isnet_fp16'];

/**
 * Converte qualquer fonte de imagem para Image() carregada
 */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível carregar a imagem.'));
    img.src = src;
  });
}

/** Estatísticas do recorte depois do refinamento, usadas para validar o resultado. */
export interface RefineStats {
  /** Fração de pixels transparentes (alfa < 128) no resultado final. */
  transparentFraction: number;
  /** Fração do primeiro plano que pertence ao maior componente (a peça). */
  foregroundShare: number;
}

/**
 * Refina a máscara de um recorte (da IA ou do fallback) para padrão de
 * qualidade de aplicativo profissional de remover fundo:
 *
 * 1. Limiar baixo (alfa >= 30): recupera partes da peça que a IA deixou
 *    desbotadas — a tampa da necessaire saía com alfa ~60-100 e parecia
 *    transparente; com limiar 30 ela volta a ser parte da peça.
 * 2. Maior componente: descarta manchas soltas desconectadas da peça
 *    (resto escuro nos cantos, poeira do fundo).
 * 3. Preenche só buracos pequenos e fechados dentro da peça (pontinhos
 *    brancos na tampa). Buraco grande NÃO é preenchido: o vão da alça
 *    continua transparente, como tem que ser.
 * 4. Interior sólido (alfa 255) e suavização 3x3 só na borda, para a
 *    borda ficar suave sem serrilhar.
 * 5. Descontaminação da cor da borda: pixel semi-transparente herda a cor
 *    do pixel opaco mais próximo, para não ficar halo escuro ao redor
 *    da peça.
 *
 * Edita `data` no lugar e devolve as estatísticas do resultado.
 */
export function refineCutout(data: Uint8ClampedArray, width: number, height: number): RefineStats {
  const total = width * height;
  const index = (x: number, y: number): number => y * width + x;

  // 1. Máscara binária com limiar baixo.
  const fg = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    fg[i] = data[i * 4 + 3] >= 30 ? 1 : 0;
  }

  // 2. Componentes conectados (8 vizinhos). Fica só o maior e os pedaços
  //    grandes o bastante para serem parte da peça (ex.: alça solta).
  const labels = new Int32Array(total).fill(-1);
  const sizes: number[] = [];
  let componentId = 0;
  const stack: number[] = [];
  for (let start = 0; start < total; start++) {
    if (!fg[start] || labels[start] >= 0) continue;
    let size = 0;
    stack.length = 0;
    stack.push(start);
    labels[start] = componentId;
    while (stack.length > 0) {
      const p = stack.pop() as number;
      size++;
      const x = p % width;
      const y = Math.floor(p / width);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const np = index(nx, ny);
          if (fg[np] && labels[np] < 0) {
            labels[np] = componentId;
            stack.push(np);
          }
        }
      }
    }
    sizes.push(size);
    componentId++;
  }

  const largest = sizes.length > 0 ? Math.max(...sizes) : 0;
  const minKeep = Math.max(50, Math.round(largest * 0.01));
  const keep = new Set<number>();
  sizes.forEach((size, id) => {
    if (size >= minKeep) keep.add(id);
  });
  for (let i = 0; i < total; i++) {
    fg[i] = keep.has(labels[i]) ? 1 : 0;
  }

  // 3. Preenche só buracos pequenos e fechados dentro da peça.
  //    Buraco grande (vão da alça, fundo entre peças) continua transparente.
  const maxHole = Math.max(700, Math.round(total * 0.005));
  const reached = new Uint8Array(total);
  const queue: number[] = [];
  let head = 0;
  const seedBorder = (p: number): void => {
    if (!fg[p] && !reached[p]) {
      reached[p] = 1;
      queue.push(p);
    }
  };
  for (let x = 0; x < width; x++) {
    seedBorder(index(x, 0));
    seedBorder(index(x, height - 1));
  }
  for (let y = 0; y < height; y++) {
    seedBorder(index(0, y));
    seedBorder(index(width - 1, y));
  }
  while (head < queue.length) {
    const p = queue[head++];
    const x = p % width;
    const y = Math.floor(p / width);
    const neighbors = [
      x > 0 ? p - 1 : -1,
      x < width - 1 ? p + 1 : -1,
      y > 0 ? p - width : -1,
      y < height - 1 ? p + width : -1,
    ];
    for (const n of neighbors) {
      if (n !== -1 && !fg[n] && !reached[n]) {
        reached[n] = 1;
        queue.push(n);
      }
    }
  }
  // Rotula cada região fechada e preenche só as pequenas.
  const holeLabels = new Int32Array(total).fill(-1);
  let holeId = 0;
  for (let start = 0; start < total; start++) {
    if (fg[start] || reached[start] || holeLabels[start] >= 0) continue;
    const points: number[] = [];
    stack.length = 0;
    stack.push(start);
    holeLabels[start] = holeId;
    while (stack.length > 0) {
      const p = stack.pop() as number;
      points.push(p);
      const x = p % width;
      const y = Math.floor(p / width);
      const neighbors = [
        x > 0 ? p - 1 : -1,
        x < width - 1 ? p + 1 : -1,
        y > 0 ? p - width : -1,
        y < height - 1 ? p + width : -1,
      ];
      for (const n of neighbors) {
        if (n !== -1 && !fg[n] && !reached[n] && holeLabels[n] < 0) {
          holeLabels[n] = holeId;
          stack.push(n);
        }
      }
    }
    if (points.length <= maxHole) {
      for (const p of points) fg[p] = 1;
    }
    holeId++;
  }

  // 4. Alfa final: interior sólido, suavização 3x3 só na borda.
  const alpha = new Uint8Array(total);
  for (let i = 0; i < total; i++) alpha[i] = fg[i] ? 255 : 0;
  const feathered = new Uint8Array(alpha);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = index(x, y);
      const a = alpha[p];
      const left = x > 0 ? alpha[p - 1] : a;
      const right = x < width - 1 ? alpha[p + 1] : a;
      const up = y > 0 ? alpha[p - width] : a;
      const down = y < height - 1 ? alpha[p + width] : a;
      if (left === a && right === a && up === a && down === a) continue;
      let sum = 0;
      let count = 0;
      for (let yy = -1; yy <= 1; yy++) {
        for (let xx = -1; xx <= 1; xx++) {
          const nx = x + xx;
          const ny = y + yy;
          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            sum += alpha[index(nx, ny)];
            count++;
          }
        }
      }
      feathered[p] = Math.round(sum / count);
    }
  }

  // 5. Descontaminação da cor da borda: todo pixel semi-transparente herda
  //    a cor do pixel opaco mais próximo (até 5 px), para a borda não
  //    carregar a cor escura do fundo antigo.
  const dist = new Int32Array(total).fill(-1);
  const colorQueue: number[] = [];
  let colorHead = 0;
  for (let i = 0; i < total; i++) {
    if (feathered[i] >= 250) {
      dist[i] = 0;
      colorQueue.push(i);
    }
  }
  while (colorHead < colorQueue.length) {
    const p = colorQueue[colorHead++];
    if (dist[p] >= 5) continue;
    const x = p % width;
    const y = Math.floor(p / width);
    const neighbors = [
      x > 0 ? p - 1 : -1,
      x < width - 1 ? p + 1 : -1,
      y > 0 ? p - width : -1,
      y < height - 1 ? p + width : -1,
    ];
    for (const n of neighbors) {
      if (n !== -1 && dist[n] < 0) {
        dist[n] = dist[p] + 1;
        data[n * 4] = data[p * 4];
        data[n * 4 + 1] = data[p * 4 + 1];
        data[n * 4 + 2] = data[p * 4 + 2];
        colorQueue.push(n);
      }
    }
  }

  let transparent = 0;
  let foreground = 0;
  for (let i = 0; i < total; i++) {
    data[i * 4 + 3] = feathered[i];
    if (feathered[i] < 128) transparent++;
    if (fg[i]) foreground++;
  }

  return {
    transparentFraction: total === 0 ? 0 : transparent / total,
    foregroundShare: foreground === 0 ? 0 : largest / foreground,
  };
}

/** Um resultado refinado é válido quando tirou fundo de verdade sem comer a peça. */
export function isValidCutout(stats: RefineStats): boolean {
  return (
    stats.transparentFraction >= MIN_TRANSPARENT_FRACTION &&
    stats.transparentFraction <= MAX_TRANSPARENT_FRACTION &&
    stats.foregroundShare >= 0.5
  );
}

/** Limiar mínimo do branco-suave para resgatar um pixel (abaixo disso é ruído do fundo). */
const RESCUE_MIN_ALPHA = 50;
/** O fundo tem que ser claro e uniforme para o resgate valer a pena. */
const RESCUE_MIN_BG_LUM = 200;
const RESCUE_BORDER_MAX_DIST = 40;
const RESCUE_BORDER_MIN_FRAC = 0.9;
/**
 * Branco fechado por contorno (sinal 3) só volta quando o total de branco
 * fechado na foto tem pelo menos metade da área da máscara da IA: o vão
 * da alça de uma bolsa é branco fechado por contorno também, mas é fundo
 * (buraco na silhueta), não desenho — a barba e o cabelo do Papai Noel
 * são desenho. Medido: barba+cabelo 2,4x a máscara, vão da alça 0,09x,
 * pétalas brancas da menina 0,06x. O limiar 0,5x fica 5x acima do vão e
 * 5x abaixo da barba. Não é por componente: o branco da barba é
 * fragmentado (bigode, boca e rosto cortam o branco em 15 pedaços),
 * então componente pequeno não quer dizer buraco.
 */
const RESCUE_MIN_RATIO = 0.5;

export interface RescueStats {
  /** Fração de pixels transparentes depois do resgate. */
  transparentFraction: number;
  /** Quantos pixels o resgate trouxe de volta. */
  rescuedPixels: number;
}

/** Dilata uma máscara binária por `radius` px (passadas 3x3). */
function dilateMask(mask: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  let cur = mask;
  for (let pass = 0; pass < radius; pass++) {
    const next = new Uint8Array(cur.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        if (cur[p]) {
          next[p] = 1;
          continue;
        }
        let hit = 0;
        for (let dy = -1; dy <= 1 && !hit; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < width && ny >= 0 && ny < height && cur[ny * width + nx]) {
              hit = 1;
              break;
            }
          }
        }
        next[p] = hit;
      }
    }
    cur = next;
  }
  return cur;
}

/**
 * Resgate de detalhes claros — "tirar só o branco do fundo e deixar as
 * sombras". A IA (ISNet) classifica como fundo as partes claras da peça e
 * o recorte sai roído: sombrinha de renda some, balde prateado some,
 * flores brancas são comidas, cestinha fica cortada. Medido no modelo
 * real: sombrinha e balde com alfa médio 2-3 (100% abaixo do limiar),
 * vestido e cabelo com alfa 235-250 (intactos). O algoritmo de estúdio
 * (flood fill por cor) não tem esse defeito — ele mantém a peça inteira
 * num fundo branco — então o resgate usa ele como segundo sinal:
 *
 * 1. Partes sólidas da peça (máscara do algoritmo de estúdio, com alfa
 *    255 e a cor original): sombrinha, balde, cestinha e flores voltam
 *    inteiras, com a cor original — sem descontaminação, para o lilás
 *    claro continuar lilás claro e não virar roxo escuro.
 * 2. Branco-suave (color-to-alpha contra a cor de fundo): sombras e
 *    aguadas voltam com transparência parcial e a cor original.
 * 3. Branco fechado por contorno: pixel da cor do fundo que o
 *    preenchimento a partir da borda não alcançou porque o contorno
 *    escuro barrou — é desenho, não fundo. É o que faltava para a barba
 *    e o cabelo brancos do Papai Noel: branco puro tem color-to-alpha
 *    zero, então os sinais 1 e 2 nunca o traziam de volta. Usa a máscara
 *    de estúdio SEM o núcleo artificial (o núcleo marcaria fundo do meio
 *    da foto como peça). Mas o vão da alça de uma bolsa é branco fechado
 *    por contorno também, e é fundo (buraco), não desenho — então o
 *    sinal 3 só vale para componente grande em relação à peça (pelo
 *    menos metade da área da máscara da IA; ver RESCUE_MIN_RATIO).
 *
 * Só vale para foto com fundo claro e uniforme (bordas quase todas da
 * mesma cor clara); com fundo complexo o resgate é pulado e vale só a IA.
 * Só entram componentes que encostam na máscara atual, para não trazer
 * de volta resto do fundo. Nunca remove nada: só soma alfa.
 *
 * Edita `data` no lugar (só o canal alfa) e devolve as estatísticas do
 * resultado, ou null quando o resgate não se aplica.
 */
export function rescuePaleDetails(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): RescueStats | null {
  const total = width * height;
  const index = (x: number, y: number): number => y * width + x;

  // 0. Guarda: fundo claro e uniforme, senão o resgate não é confiável.
  const border: Rgb[] = [];
  for (let x = 0; x < width; x += 4) {
    border.push({
      r: data[index(x, 0) * 4],
      g: data[index(x, 0) * 4 + 1],
      b: data[index(x, 0) * 4 + 2],
    });
    border.push({
      r: data[index(x, height - 1) * 4],
      g: data[index(x, height - 1) * 4 + 1],
      b: data[index(x, height - 1) * 4 + 2],
    });
  }
  for (let y = 0; y < height; y += 4) {
    border.push({
      r: data[index(0, y) * 4],
      g: data[index(0, y) * 4 + 1],
      b: data[index(0, y) * 4 + 2],
    });
    border.push({
      r: data[index(width - 1, y) * 4],
      g: data[index(width - 1, y) * 4 + 1],
      b: data[index(width - 1, y) * 4 + 2],
    });
  }
  if (border.length === 0) return null;
  const bg: Rgb = {
    r: median(border.map((p) => p.r)),
    g: median(border.map((p) => p.g)),
    b: median(border.map((p) => p.b)),
  };
  const bgLum = 0.299 * bg.r + 0.587 * bg.g + 0.114 * bg.b;
  if (bgLum < RESCUE_MIN_BG_LUM) return null;
  let near = 0;
  for (const p of border) {
    const dr = p.r - bg.r;
    const dg = p.g - bg.g;
    const db = p.b - bg.b;
    if (Math.sqrt(dr * dr + dg * dg + db * db) <= RESCUE_BORDER_MAX_DIST) near++;
  }
  if (near / border.length < RESCUE_BORDER_MIN_FRAC) return null;

  // 1. Máscara do algoritmo de estúdio + branco-suave (color-to-alpha)
  //    + branco fechado por contorno (sinal 3).
  const studio = studioForegroundMask(data, width, height);
  const enclosed = studioForegroundMask(data, width, height, { useCore: false });
  const rescue = new Uint8Array(total);
  // Pixel resgatado só pelo sinal 3 (branco fechado por contorno), para a
  // regra de tamanho do passo 2b não tocar nos sinais 1 e 2.
  const signal3 = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    // Color-to-alpha contra a cor de fundo: o canal mais escuro manda.
    let w = 0;
    if (r < bg.r && bg.r > 0) w = Math.max(w, ((bg.r - r) / bg.r) * 255);
    if (g < bg.g && bg.g > 0) w = Math.max(w, ((bg.g - g) / bg.g) * 255);
    if (b < bg.b && bg.b > 0) w = Math.max(w, ((bg.b - b) / bg.b) * 255);
    if (w >= RESCUE_MIN_ALPHA) {
      rescue[i] = studio[i] ? 255 : Math.round(w);
    } else if (enclosed[i]) {
      // Branco fechado por contorno (barba/cabelo do Papai Noel): da cor
      // do fundo, mas o preenchimento a partir da borda não chegou aqui
      // porque o contorno escuro barrou — é desenho, não fundo. O
      // color-to-alpha dá zero para branco puro, por isso o sinal 3 existe.
      const dr = r - bg.r;
      const dg = g - bg.g;
      const db = b - bg.b;
      if (Math.sqrt(dr * dr + dg * dg + db * db) <= RESCUE_BORDER_MAX_DIST) {
        rescue[i] = 255;
        signal3[i] = 1;
      }
    }
  }

  // 2. Só entram componentes que encostam na máscara atual (dilatada 2 px).
  const mask = new Uint8Array(total);
  for (let i = 0; i < total; i++) mask[i] = data[i * 4 + 3] >= 30 ? 1 : 0;
  const dilated = dilateMask(mask, width, height, 2);
  const labels = new Int32Array(total).fill(-1);
  const sizes: number[] = [];
  let componentId = 0;
  const stack: number[] = [];
  for (let start = 0; start < total; start++) {
    if (!rescue[start] || labels[start] >= 0) continue;
    let size = 0;
    stack.length = 0;
    stack.push(start);
    labels[start] = componentId;
    while (stack.length > 0) {
      const p = stack.pop() as number;
      size++;
      const x = p % width;
      const y = Math.floor(p / width);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const np = index(nx, ny);
          if (rescue[np] && labels[np] < 0) {
            labels[np] = componentId;
            stack.push(np);
          }
        }
      }
    }
    sizes.push(size);
    componentId++;
  }
  const keep = new Set<number>();
  const touched = new Uint8Array(componentId);
  for (let i = 0; i < total; i++) {
    if (labels[i] >= 0 && dilated[i]) touched[labels[i]] = 1;
  }
  for (let id = 0; id < componentId; id++) {
    if (touched[id]) keep.add(id);
  }

  // 2b. Branco fechado por contorno (sinal 3) só volta quando é um
  // traço grande do desenho: o vão da alça de uma bolsa é branco fechado
  // por contorno também, mas é fundo (buraco), não desenho. Não dá para
  // decidir por componente: o branco da barba do Papai Noel é
  // fragmentado em vários pedaços (bigode, boca e rosto cortam o branco
  // em 15 componentes de 2,5 mil a 25 mil px), então componente pequeno
  // não quer dizer buraco. A decisão é pelo total: o branco fechado da
  // barba+cabelo soma 2,4x a área da máscara da IA; o do vão da alça
  // soma 0,09x; o das pétalas brancas da menina, 0,06x. Com o limiar em
  // 0,5x, a barba volta e o vão continua transparente; as pétalas
  // voltam ao comportamento do PR #85 (suaves), que é a base.
  let aiArea = 0;
  let totalS3 = 0;
  for (let i = 0; i < total; i++) {
    aiArea += mask[i];
    totalS3 += signal3[i];
  }
  const dropS3 = new Uint8Array(total);
  if (totalS3 < RESCUE_MIN_RATIO * aiArea) {
    for (let i = 0; i < total; i++) dropS3[i] = signal3[i];
  }

  // 3. Soma o resgate no alfa e suaviza a borda 3x3 (mesma regra do refineCutout).
  const alpha = new Uint8Array(total);
  let rescuedPixels = 0;
  for (let i = 0; i < total; i++) {
    const add = keep.has(labels[i]) && !dropS3[i] ? rescue[i] : 0;
    const a = Math.max(data[i * 4 + 3], add);
    alpha[i] = a;
    if (a > data[i * 4 + 3]) rescuedPixels++;
  }
  if (rescuedPixels === 0) return null;
  const feathered = new Uint8Array(alpha);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = index(x, y);
      const a = alpha[p];
      const left = x > 0 ? alpha[p - 1] : a;
      const right = x < width - 1 ? alpha[p + 1] : a;
      const up = y > 0 ? alpha[p - width] : a;
      const down = y < height - 1 ? alpha[p + width] : a;
      if (left === a && right === a && up === a && down === a) continue;
      let sum = 0;
      let count = 0;
      for (let yy = -1; yy <= 1; yy++) {
        for (let xx = -1; xx <= 1; xx++) {
          const nx = x + xx;
          const ny = y + yy;
          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            sum += alpha[index(nx, ny)];
            count++;
          }
        }
      }
      feathered[p] = Math.round(sum / count);
    }
  }

  let transparent = 0;
  for (let i = 0; i < total; i++) {
    data[i * 4 + 3] = feathered[i];
    if (feathered[i] < 128) transparent++;
  }
  return {
    transparentFraction: total === 0 ? 0 : transparent / total,
    rescuedPixels,
  };
}

/**
 * Aplica o resgate de detalhes claros num recorte já validado. Se o
 * resgate deixar o resultado inválido, desfaz e mantém o recorte da IA.
 */
export function applyPaleRescue(imgData: ImageData, width: number, height: number, stats: RefineStats): void {
  const totalPx = width * height;
  const savedAlpha = new Uint8Array(totalPx);
  for (let i = 0; i < totalPx; i++) savedAlpha[i] = imgData.data[i * 4 + 3];
  const rescue = rescuePaleDetails(imgData.data, width, height);
  if (!rescue) return;
  if (
    !isValidCutout({
      transparentFraction: rescue.transparentFraction,
      foregroundShare: stats.foregroundShare,
    })
  ) {
    for (let i = 0; i < totalPx; i++) imgData.data[i * 4 + 3] = savedAlpha[i];
    return;
  }
  console.info(`Resgate de detalhes claros: ${rescue.rescuedPixels} px trazidos de volta.`);
}

/** Transforma um ImageData refinado em dataUrl + blob para entregar ao app. */
async function imageDataToResult(
  imgData: ImageData,
  width: number,
  height: number
): Promise<RemoveBgResult> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Falha ao inicializar canvas.');
  ctx.putImageData(imgData, 0, 0);
  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob((b) => resolve(b || new Blob()), 'image/png');
  });
  return { dataUrl, width, height, blob };
}

/** Carrega um PNG (dataUrl) num canvas e devolve o ImageData para refinar. */
async function dataUrlToImageData(dataUrl: string): Promise<{ imgData: ImageData; width: number; height: number }> {
  const img = await loadImage(dataUrl);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Falha ao inicializar canvas.');
  ctx.drawImage(img, 0, 0, width, height);
  return { imgData: ctx.getImageData(0, 0, width, height), width, height };
}

/**
 * Garante que a imagem de entrada tenha fundo opaco antes do recorte.
 *
 * Por que isso existe: apertar "Remover fundo" de novo numa imagem que
 * já foi recortada (ou enviar um PNG transparente, como o do Photoroom)
 * quebrava o resgate de detalhes claros — e a barba do Papai Noel sumia
 * de novo. Causa medida: o resgate decide pelo fundo lendo a cor da
 * borda da foto, e numa imagem transparente a borda é preta
 * transparente (RGB 0, luminância 0), então a guarda de "fundo claro e
 * uniforme" barrava tudo e o resgate nunca rodava (reproduzido com o
 * modelo real: IoU 0,189 contra o Photoroom, barba com alfa médio 1,0).
 * Compondo a imagem sobre branco antes da IA, a foto volta a ser uma
 * foto de fundo branco — o mesmo caso que já funciona (IoU 0,979) — e o
 * recorte de novo passa a funcionar. Imagem sem transparência nenhuma
 * volta exatamente como entrou (sem recompressão nem mudança de cor).
 * URL remota (http/https) volta como está: não dá para carregar aqui
 * sem CORS, e a biblioteca baixa ela mesma.
 */
export async function ensureOpaqueWhiteBackground(
  imageSource: string | Blob | File,
): Promise<string | Blob> {
  if (typeof imageSource === 'string' && /^https?:\/\//i.test(imageSource)) {
    return imageSource;
  }
  let dataUrl: string;
  if (typeof imageSource === 'string') {
    dataUrl = imageSource;
  } else {
    dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(imageSource);
    });
  }
  const img = await loadImage(dataUrl);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return imageSource;
  ctx.drawImage(img, 0, 0, width, height);
  const imgData = ctx.getImageData(0, 0, width, height);
  let hasTransparency = false;
  for (let i = 3; i < imgData.data.length; i += 4) {
    if (imgData.data[i] < 255) {
      hasTransparency = true;
      break;
    }
  }
  if (!hasTransparency) return imageSource;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  );
  return blob ?? imageSource;
}

/**
 * Recorta o fundo usando Inteligência Artificial Neural de Segmentação.
 * A IA identifica a peça e tira TODO o fundo ao redor dela — branco, sofá,
 * parede, planta, qualquer fundo — não é remoção por cor.
 */
export async function removeBackground(
  imageSource: string | Blob | File,
  onProgress?: RemoveBgProgressCallback
): Promise<RemoveBgResult> {
  onProgress?.('Iniciando IA de recorte de precisão...', 5);

  // Entrada com transparência (recorte já feito, PNG do Photoroom):
  // compõe sobre branco antes da IA, senão o resgate de detalhes claros
  // não roda e a barba branca some de novo. Sem transparência, volta
  // como entrou e nada muda.
  imageSource = await ensureOpaqueWhiteBackground(imageSource);

  // Tenta o modelo de precisão completa primeiro; se ele falhar ao carregar,
  // cai para o modelo leve antes de desistir da IA.
  for (const model of AI_MODELS) {
    try {
      // Executa a IA neural no navegador (suporta pessoas, produtos, bolsas, canecas, tecidos)
      const blob = await removeBackgroundImgly(imageSource, {
        progress: (key: string, current: number, total: number) => {
          const pct = total > 0 ? Math.min(99, Math.round((current / total) * 100)) : 50;
          if (key.includes('fetch') || key.includes('download')) {
            onProgress?.(`Carregando modelo neural (${pct}%)...`, pct);
          } else if (key.includes('compute') || key.includes('inference')) {
            onProgress?.(`Detectando silhueta do produto (${pct}%)...`, pct);
          } else {
            onProgress?.(`Isolando fundo transparente (${pct}%)...`, pct);
          }
        },
        model,
        output: {
          format: 'image/png',
          quality: 1.0,
        },
      });

      onProgress?.('Refinando o recorte da peça...', 96);

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      const { imgData, width, height } = await dataUrlToImageData(dataUrl);
      const stats = refineCutout(imgData.data, width, height);

      // Confere o recorte refinado antes de dizer que deu certo.
      if (isValidCutout(stats)) {
        // Traz de volta as partes claras que a IA comeu (sombrinha, balde,
        // flores): só soma alfa, nunca tira; se invalidar, desfaz sozinho.
        applyPaleRescue(imgData, width, height, stats);
        return imageDataToResult(imgData, width, height);
      }
      console.warn(
        'IA neural (' + model + ') devolveu recorte inválido (transparente: ' +
          Math.round(stats.transparentFraction * 100) + '%), tentando próximo passo.'
      );
    } catch (err: unknown) {
      console.warn('Modelo neural ' + model + ' falhou, tentando próximo passo:', err);
    }
  }

  // A IA não conseguiu: usa o algoritmo de estúdio como último recurso.
  // Ele só funciona bem com fundo liso; com fundo complexo ele pode não
  // tirar tudo — nesse caso o app avisa em vez de mostrar "sucesso" falso.
  onProgress?.('Usando algoritmo de estúdio com detecção de bordas...', 40);
  const fallbackResult = await fallbackStudioRemoveBackground(imageSource, onProgress);
  const fallbackStats = await dataUrlToImageData(fallbackResult.dataUrl).then(
    ({ imgData, width, height }) => {
      const stats = refineCutout(imgData.data, width, height);
      return { stats, imgData, width, height };
    }
  );
  if (!isValidCutout(fallbackStats.stats)) {
    throw new Error(
      'Não consegui remover o fundo desta foto. Tente outra foto, com a peça bem no centro e o fundo mais liso e claro.'
    );
  }
  // Mesmo resgate do caminho da IA: traz de volta sombras e partes claras.
  applyPaleRescue(fallbackStats.imgData, fallbackStats.width, fallbackStats.height, fallbackStats.stats);
  return imageDataToResult(fallbackStats.imgData, fallbackStats.width, fallbackStats.height);
}

type Rgb = { r: number; g: number; b: number };

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Máscara de primeiro plano do algoritmo de estúdio (cor de borda + Sobel):
 * flood fill a partir das 4 bordas, sem atravessar contorno forte nem o
 * núcleo do produto. Devolve 1 para pixel da peça e 0 para fundo. É a
 * mesma máscara que o fallback usava; extraída para o resgate de detalhes
 * claros reutilizar como segundo sinal (ela mantém a peça inteira num
 * fundo branco, onde a IA come as partes claras).
 *
 * Com `options.useCore === false` o núcleo artificial do centro é
 * ignorado: aí a máscara diz só o que o contorno fechou de verdade — é o
 * que o resgate de branco fechado usa (barba do Papai Noel), porque o
 * núcleo marcaria fundo do meio da foto como peça.
 */
export function studioForegroundMask(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options?: { useCore?: boolean },
): Uint8Array {
  const totalPixels = width * height;

  // 1. Cor de fundo de referência: mediana dos pixels das 4 bordas.
  //    Antes só olhava a faixa de cima — foto com parede clara em cima e
  //    mesa bege embaixo não era reconhecida e o fundo ficava inteiro.
  const edgeMedians = (getPixel: (i: number) => Rgb, count: number): Rgb => {
    const rs: number[] = [];
    const gs: number[] = [];
    const bs: number[] = [];
    for (let i = 0; i < count; i++) {
      const { r, g, b } = getPixel(i);
      rs.push(r);
      gs.push(g);
      bs.push(b);
    }
    return { r: median(rs), g: median(gs), b: median(bs) };
  };

  const refColors: Rgb[] = [
    // topo
    edgeMedians((i) => {
      const x = Math.min(width - 1, i * 4);
      const idx = (0 * width + x) * 4;
      return { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
    }, Math.ceil(width / 4)),
    // base
    edgeMedians((i) => {
      const x = Math.min(width - 1, i * 4);
      const idx = ((height - 1) * width + x) * 4;
      return { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
    }, Math.ceil(width / 4)),
    // esquerda
    edgeMedians((i) => {
      const y = Math.min(height - 1, i * 4);
      const idx = (y * width + 0) * 4;
      return { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
    }, Math.ceil(height / 4)),
    // direita
    edgeMedians((i) => {
      const y = Math.min(height - 1, i * 4);
      const idx = (y * width + (width - 1)) * 4;
      return { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
    }, Math.ceil(height / 4)),
  ];

  // Um pixel é fundo quando é parecido com alguma borda ou é branco/claro.
  const isBgColor = (r: number, g: number, b: number): boolean => {
    for (const ref of refColors) {
      const dr = r - ref.r;
      const dg = g - ref.g;
      const db = b - ref.b;
      if (Math.sqrt(dr * dr + dg * dg + db * db) < 85) return true;
    }
    // Parede branca/clara de estúdio, mesmo que a borda tenha outra cor.
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum > 225 && Math.max(r, g, b) - Math.min(r, g, b) < 25) return true;
    return false;
  };

  // 2. Gradiente de borda (Sobel de verdade): o preenchimento não atravessa
  //    o contorno da peça, mesmo que a cor da peça seja parecida com a do
  //    fundo — era isso que comia o topo da bolsa (viés claro parecido com
  //    a parede clara). O comentário antigo dizia "Sobel", mas o código
  //    nunca calculava o gradiente.
  const lum = new Float32Array(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    lum[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }
  const SOBEL_LIMIT = 45;
  const isEdge = new Uint8Array(totalPixels);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      const gx =
        -lum[p - width - 1] - 2 * lum[p - 1] - lum[p + width - 1] +
        lum[p - width + 1] + 2 * lum[p + 1] + lum[p + width + 1];
      const gy =
        -lum[p - width - 1] - 2 * lum[p - width] - lum[p - width + 1] +
        lum[p + width - 1] + 2 * lum[p + width] + lum[p + width + 1];
      if (Math.sqrt(gx * gx + gy * gy) > SOBEL_LIMIT) isEdge[p] = 1;
    }
  }

  // Núcleo do produto: garantido como primeiro plano. Maior que antes para
  // cobrir a peça inteira, do topo até embaixo (antes o topo ficava fora
  // do núcleo e o preenchimento comia a tampa da bolsa).
  const isForeground = new Uint8Array(totalPixels);
  const cx = Math.round(width * 0.5);
  const cy = Math.round(height * 0.52);
  const centerRadiusX = width * 0.3;
  const centerRadiusY = height * 0.32;

  // Sem o núcleo (useCore === false) o centro não é barreira: só o
  // contorno de verdade segura o preenchimento.
  if (options?.useCore !== false) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        const dx = (x - cx) / centerRadiusX;
        const dy = (y - cy) / centerRadiusY;
        if (dx * dx + dy * dy <= 1.0) {
          // Núcleo do produto: NUNCA remover nem escurecer!
          isForeground[p] = 1;
        }
      }
    }
  }

  // 3. Flood Fill a partir das 4 bordas para identificar exclusivamente o fundo externo.
  //    Não atravessa pixel de borda forte (Sobel) nem o núcleo do produto.
  const isBackground = new Uint8Array(totalPixels);
  const queue: number[] = [];

  const checkIsBgPixel = (x: number, y: number): boolean => {
    const idx = (y * width + x) * 4;
    return isBgColor(data[idx], data[idx + 1], data[idx + 2]);
  };

  // Enfileira topo
  for (let x = 0; x < width; x++) {
    if (checkIsBgPixel(x, 0)) {
      isBackground[x] = 1;
      queue.push(x);
    }
    const btmP = (height - 1) * width + x;
    if (checkIsBgPixel(x, height - 1)) {
      isBackground[btmP] = 1;
      queue.push(btmP);
    }
  }

  // Laterais
  for (let y = 1; y < height - 1; y++) {
    const leftP = y * width;
    const rightP = y * width + (width - 1);
    if (checkIsBgPixel(0, y)) {
      isBackground[leftP] = 1;
      queue.push(leftP);
    }
    if (checkIsBgPixel(width - 1, y)) {
      isBackground[rightP] = 1;
      queue.push(rightP);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const p = queue[head++];
    const x = p % width;
    const y = Math.floor(p / width);

    const neighbors = [
      x > 0 ? p - 1 : -1,
      x < width - 1 ? p + 1 : -1,
      y > 0 ? p - width : -1,
      y < height - 1 ? p + width : -1,
    ];

    for (const n of neighbors) {
      if (n !== -1 && !isBackground[n] && !isForeground[n] && !isEdge[n]) {
        const nx = n % width;
        const ny = Math.floor(n / width);
        if (checkIsBgPixel(nx, ny)) {
          isBackground[n] = 1;
          queue.push(n);
        }
      }
    }
  }

  const fg = new Uint8Array(totalPixels);
  for (let i = 0; i < totalPixels; i++) fg[i] = isBackground[i] ? 0 : 1;
  return fg;
}

/**
 * Algoritmo Fallback de Estúdio com Detecção de Bordas (Sobel de verdade).
 * Último recurso, só quando a IA não roda: remove fundo liso por cor, com
 * barreira de gradiente para o preenchimento não atravessar a borda da peça
 * e comer o topo dela. Não serve para fundo complexo (sofá, parede com
 * objetos, plantas) — esse é trabalho da IA.
 */
async function fallbackStudioRemoveBackground(
  imageSource: string | Blob | File,
  onProgress?: RemoveBgProgressCallback
): Promise<RemoveBgResult> {
  let srcUrl: string;
  if (typeof imageSource === 'string') {
    srcUrl = imageSource;
  } else {
    srcUrl = await new Promise<string>((res) => {
      const reader = new FileReader();
      reader.onload = (e) => res(e.target?.result as string);
      reader.readAsDataURL(imageSource);
    });
  }

  const img = await loadImage(srcUrl);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Falha ao inicializar canvas.');

  ctx.drawImage(img, 0, 0, width, height);
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const totalPixels = width * height;

  onProgress?.('Detectando contornos e fundo de estúdio...', 60);

  const fgMask = studioForegroundMask(data, width, height);

  onProgress?.('Aplicando transparência nas áreas externas...', 85);

  // Aplica transparência APENAS nos pixels confirmados como fundo
  // (a regra antiga que marcava os cantos de baixo como fundo sem olhar a cor
  // foi removida: ela abria buracos na foto e aparecia como mancha escura).
  // O acabamento final (suavização da borda e limpeza de resto) é o mesmo
  // `refineCutout` do caminho da IA — o desfoque 3x3 antigo foi removido,
  // porque ele deixava a borda com halo escuro.
  for (let i = 0; i < totalPixels; i++) {
    data[i * 4 + 3] = fgMask[i] ? 255 : 0;
  }

  ctx.putImageData(imgData, 0, 0);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob((b) => resolve(b || new Blob()), 'image/png');
  });

  return {
    dataUrl,
    width,
    height,
    blob,
  };
}

/**
 * Cria um PDF em alta resolução contendo a imagem recortada
 */
export async function exportCutoutToPdf(
  dataUrl: string,
  width: number,
  height: number,
  title: string = 'Recorte Transparente'
): Promise<Blob> {
  const isLandscape = width > height;
  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = isLandscape ? 297 : 210;
  const pageHeight = isLandscape ? 210 : 297;
  const margin = 15;

  const maxW = pageWidth - margin * 2;
  const maxH = pageHeight - margin * 2 - 20;

  let imgW = maxW;
  let imgH = (height / width) * imgW;

  if (imgH > maxH) {
    imgH = maxH;
    imgW = (width / height) * imgH;
  }

  const posX = (pageWidth - imgW) / 2;
  const posY = margin + 10 + (maxH - imgH) / 2;

  // Cabeçalho discreto
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(30, 15, 50);
  doc.text(title, pageWidth / 2, margin + 4, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(120, 120, 140);
  doc.text('Wise Magic • Recorte com fundo transparente para artesanato e sublimação', pageWidth / 2, margin + 8.5, { align: 'center' });

  // Insere imagem PNG com transparência preservada
  doc.addImage(dataUrl, 'PNG', posX, posY, imgW, imgH, undefined, 'FAST');

  // Rodapé
  doc.setFontSize(8);
  doc.setTextColor(160, 160, 175);
  doc.text('Wise Magic - Plataforma Mágica', pageWidth / 2, pageHeight - 8, { align: 'center' });

  return doc.output('blob');
}
