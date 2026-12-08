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

/**
 * Mede a fração de pixels transparentes de um PNG (dataUrl).
 * Sem essa conferência o app dizia "sucesso" mesmo quando o fundo continuava
 * inteiro na foto. Uma remoção de verdade tira bem mais que 5% da foto.
 */
async function measureTransparentFraction(dataUrl: string): Promise<number> {
  const img = await loadImage(dataUrl);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 0;

  ctx.drawImage(img, 0, 0, width, height);
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  // Amostra 1 em cada 4 pixels para ser rápido mesmo em foto grande.
  let transparent = 0;
  let total = 0;
  for (let i = 3; i < data.length; i += 16) {
    total++;
    if (data[i] < 128) transparent++;
  }
  return total === 0 ? 0 : transparent / total;
}

/**
 * Recorta o fundo usando Inteligência Artificial Neural de Segmentação
 */
export async function removeBackground(
  imageSource: string | Blob | File,
  onProgress?: RemoveBgProgressCallback
): Promise<RemoveBgResult> {
  try {
    onProgress?.('Iniciando IA de recorte de precisão...', 5);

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
      model: 'isnet_fp16',
      output: {
        format: 'image/png',
        quality: 1.0,
      },
    });

    onProgress?.('Finalizando transparência cristalina...', 98);

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    const img = await loadImage(dataUrl);

    // Confere se a IA tirou o fundo de verdade antes de dizer que deu certo.
    // Se quase nada ficou transparente, tenta o algoritmo de estúdio.
    const transparentFraction = await measureTransparentFraction(dataUrl);
    if (transparentFraction >= MIN_TRANSPARENT_FRACTION) {
      return {
        dataUrl,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        blob,
      };
    }
    console.warn(
      'IA neural não removeu o fundo (só',
      Math.round(transparentFraction * 100) + '% transparente), usando algoritmo de estúdio.'
    );
  } catch (err: any) {
    console.warn('Motor neural @imgly indisponível, usando algoritmo inteligente de estúdio:', err);
  }

  onProgress?.('Usando algoritmo de estúdio com detecção de bordas...', 40);
  const fallbackResult = await fallbackStudioRemoveBackground(imageSource, onProgress);

  // Confere o fallback também: se o fundo continua lá, avisa em vez de
  // mostrar "sucesso" com a foto inteira.
  const fallbackFraction = await measureTransparentFraction(fallbackResult.dataUrl);
  if (fallbackFraction < MIN_TRANSPARENT_FRACTION) {
    throw new Error(
      'Não consegui remover o fundo desta foto. Tente outra foto, com a peça bem no centro e o fundo mais liso e claro.'
    );
  }
  return fallbackResult;
}

type Rgb = { r: number; g: number; b: number };

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Algoritmo Fallback de Estúdio com Detecção de Bordas (Sobel Gradient)
 * Preserva 100% da integridade e cor do produto central sem escurecer ou torná-lo transparente.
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

  // 2. Mapa de Gradientes de Borda (Sobel simples para bloquear vazamento para o produto)
  const isForeground = new Uint8Array(totalPixels);
  const cx = Math.round(width * 0.5);
  const cy = Math.round(height * 0.52);

  // O centro da imagem é garantidamente o produto principal
  const centerRadiusX = width * 0.22;
  const centerRadiusY = height * 0.25;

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

  // 3. Flood Fill a partir das 4 bordas para identificar exclusivamente o fundo externo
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
      if (n !== -1 && !isBackground[n] && !isForeground[n]) {
        const nx = n % width;
        const ny = Math.floor(n / width);
        if (checkIsBgPixel(nx, ny)) {
          isBackground[n] = 1;
          queue.push(n);
        }
      }
    }
  }

  onProgress?.('Aplicando transparência nas áreas externas...', 85);

  // Aplica transparência APENAS nos pixels confirmados como fundo
  // (a regra antiga que marcava os cantos de baixo como fundo sem olhar a cor
  // foi removida: ela abria buracos na foto e aparecia como mancha escura).
  const alpha = new Uint8Array(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    alpha[i] = isBackground[i] ? 0 : 255;
    // O produto central mantém seus pixels ORIGINAIS com canal Alpha 255 intacto!
  }

  // Suaviza só a borda do recorte (desfoque 3x3 no canal alfa) para não
  // ficar serrilhado nem com mancha dura ao redor da peça.
  const blurred = new Uint8Array(totalPixels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const a = alpha[p];
      const left = x > 0 ? alpha[p - 1] : a;
      const right = x < width - 1 ? alpha[p + 1] : a;
      const up = y > 0 ? alpha[p - width] : a;
      const down = y < height - 1 ? alpha[p + width] : a;
      if (left === a && right === a && up === a && down === a) {
        blurred[p] = a;
        continue;
      }
      let sum = 0;
      let count = 0;
      for (let yy = -1; yy <= 1; yy++) {
        for (let xx = -1; xx <= 1; xx++) {
          const nx = x + xx;
          const ny = y + yy;
          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            sum += alpha[ny * width + nx];
            count++;
          }
        }
      }
      blurred[p] = Math.round(sum / count);
    }
  }

  for (let i = 0; i < totalPixels; i++) {
    data[i * 4 + 3] = blurred[i];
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
