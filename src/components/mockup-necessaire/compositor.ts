// Motor de Composição e Renderização Automática de Mockups para Bolsas, Necessaires e Estojos
// -----------------------------------------------------------------------------------------
// Implementa o Sistema de Segmentação Visual em 5 Máscaras Independentes (Seção 4):
// 1. Área de tecido estampável (fabricMask): Cobre uniformemente 100% da área de tecido (painel frontal e laterais).
// 2. Zíper (zipperMask): Trilho, dentes e puxador com controle independente de cor.
// 3. Alças (strapMask): Alças aéreas, argolas, arcos e fitas com controle independente de cor.
// 4. Ferragens e acessórios (hardwareMask): Botões de pressão, rebites, argolas metálicas e placas preservadas.
// 5. Fundo da fotografia (backgroundMask): Parede de estúdio, mesa de apoio e chão 100% preservados originais.

export interface RenderMockupOptions {
  baseImageUrl: string;
  patternImageUrl?: string | null;
  zipperColor: string; // Hex color e.g. '#000000'
  strapColor: string; // Hex color e.g. '#452B1E'
  patternScale?: number; // default 1.0
  patternOpacity?: number; // default 0.95
}

// Carrega imagem HTMLImageElement de forma assíncrona e segura
export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // Somente define crossOrigin para URLs remotas HTTP/HTTPS (NUNCA para data: ou blob:)
    if (url.startsWith('http://') || url.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = (err) => {
      console.error('Falha ao carregar imagem para o mockup:', err);
      reject(new Error('Falha ao carregar imagem'));
    };
    img.src = url;
  });
}

// Converte Hex para RGB
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let c = hex.replace('#', '');
  if (c.length === 3) {
    c = c.split('').map((char) => char + char).join('');
  }
  const num = parseInt(c, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

/**
 * Sistema de Segmentação Visual em 5 Máscaras Independentes
 */
function applySmartAdaptiveMockup(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  patternImg: HTMLImageElement,
  zipperColor: string,
  strapColor: string,
  patternScale: number = 1.0,
  patternOpacity: number = 0.95
) {
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const totalPixels = width * height;

  const zRgb = hexToRgb(zipperColor);
  const sRgb = hexToRgb(strapColor);

  // -----------------------------------------------------------------
  // 1. IDENTIFICAÇÃO DO FUNDO DA FOTOGRAFIA (MÁSCARA 5: backgroundMask)
  // -----------------------------------------------------------------
  // Amostra cantos superiores para capturar a parede de estúdio / céu / fundo
  let bgR = 0, bgG = 0, bgB = 0, bgCount = 0;
  for (let x = 0; x < width; x += Math.max(1, Math.round(width / 35))) {
    for (let y = 0; y < Math.round(height * 0.12); y += 3) {
      if (x < width * 0.20 || x > width * 0.80 || y < height * 0.08) {
        const idx = (y * width + x) * 4;
        bgR += data[idx];
        bgG += data[idx + 1];
        bgB += data[idx + 2];
        bgCount++;
      }
    }
  }
  bgR = Math.round(bgR / Math.max(1, bgCount));
  bgG = Math.round(bgG / Math.max(1, bgCount));
  bgB = Math.round(bgB / Math.max(1, bgCount));
  const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;

  // Função para verificar se um pixel é Fundo (Parede, céu, cortina)
  function isWall(r: number, g: number, b: number, lum: number, y: number): boolean {
    const dist = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
    if (dist < 42) return true;

    // Parede clara com leve vinheta
    if (bgLum > 180 && lum > 195) {
      if (Math.abs(r - bgR) < 32 && Math.abs(g - bgG) < 32 && Math.abs(b - bgB) < 32) {
        return true;
      }
    }

    // Céu azul ao ar livre
    if ((b > r + 15 && b > g) || (b > 155 && lum > 140 && b > r * 1.08)) return true;

    // Cortina ou sombra escura do estúdio no topo
    if (y < height * 0.32 && lum < 45) return true;

    return false;
  }

  // -----------------------------------------------------------------
  // 2. DETECÇÃO DA BASE DE APOIO (Mesa de madeira / Chão)
  // -----------------------------------------------------------------
  // Determina onde o produto termina na parte inferior (bagBottomY)
  const cx = Math.round(width * 0.50);
  let bagBottomY = Math.round(height * 0.81);

  for (let y = Math.round(height * 0.68); y <= Math.round(height * 0.88); y++) {
    const idx = (y * width + cx) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    // Sombra de contato escura onde a peça toca a mesa OU transição para madeira
    const isContactShadow = lum < 115 && y > height * 0.72;
    const isWoodTable = (r - b > 72 && r > 165 && y > height * 0.75);

    if (isContactShadow || isWoodTable) {
      bagBottomY = y - 1;
      break;
    }
  }

  // -----------------------------------------------------------------
  // 3. ABERTURA SUPERIOR DO CORPO DA PEÇA (bagRimY)
  // -----------------------------------------------------------------
  let bagRimY = Math.round(height * 0.36);
  let hasUpperHandles = false;

  for (let y = Math.round(height * 0.10); y <= Math.round(height * 0.55); y += 2) {
    let continuousWidth = 0;
    let maxContinuous = 0;
    let fgCount = 0;

    for (let x = Math.round(width * 0.10); x <= Math.round(width * 0.90); x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      if (!isWall(r, g, b, lum, y)) {
        fgCount++;
        continuousWidth++;
        if (continuousWidth > maxContinuous) maxContinuous = continuousWidth;
      } else {
        continuousWidth = 0;
      }
    }

    if (fgCount > width * 0.05 && y < bagRimY) {
      hasUpperHandles = true;
    }

    // Abertura sólida do corpo da bolsa:
    if (maxContinuous > width * 0.36) {
      bagRimY = y;
      break;
    }
  }

  // -----------------------------------------------------------------
  // 4. RASTREAMENTO COMPLETO DA SILHUETA DO PRODUTO (xLeft e xRight)
  // -----------------------------------------------------------------
  // Rastreia da linha central cx para as extremidades até a parede de fundo
  // Cobre toda a extensão frontal E as abas laterais (sem cortes prematuros)
  const xLeftRow = new Int32Array(height).fill(-1);
  const xRightRow = new Int32Array(height).fill(-1);

  for (let y = bagRimY; y <= bagBottomY; y++) {
    let left = cx;
    for (let x = cx; x >= 0; x--) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      if (isWall(r, g, b, lum, y)) {
        left = x + 1;
        break;
      }
    }

    let right = cx;
    for (let x = cx; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      if (isWall(r, g, b, lum, y)) {
        right = x - 1;
        break;
      }
    }

    xLeftRow[y] = left;
    xRightRow[y] = right;
  }

  // -----------------------------------------------------------------
  // 5. CRIAÇÃO DAS 5 MÁSCARAS INDEPENDENTES (SEÇÃO 4 DO DOCUMENTO)
  // -----------------------------------------------------------------
  const fabricMask = new Float32Array(totalPixels);     // 1. Tecido estampável
  const zipperMask = new Uint8Array(totalPixels);       // 2. Zíper
  const strapMask = new Uint8Array(totalPixels);        // 3. Alças
  const hardwareMask = new Uint8Array(totalPixels);     // 4. Ferragens e acessórios
  const backgroundMask = new Uint8Array(totalPixels);   // 5. Fundo da fotografia

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pIdx = y * width + x;
      const idx = pIdx * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      // 5. MÁSCARA DE FUNDO (PAREDE / MESA / CHÃO)
      if (isWall(r, g, b, lum, y) || y > bagBottomY) {
        backgroundMask[pIdx] = 1;
        continue;
      }

      // 3. MÁSCARA DE ALÇAS (Argola redonda, alça de ombro aérea ou aba de fixação)
      if (y < bagRimY) {
        strapMask[pIdx] = 1;
        continue;
      }

      // Botão removido conforme solicitado pelo usuário:
      // A estampa preenche uniformemente a superfície lisa de tecido da peça sem cortes artificiais.

      // Brilho especular de metais (cursor, rebites, argolas douradas ou prateadas)
      const isMetallicHardware = (
        (lum > 228 && Math.abs(r - g) < 10 && Math.abs(g - b) < 10) || // Metal cromado
        (lum > 200 && r > 185 && g > 155 && b < 120) // Metal latão/dourado
      );
      if (isMetallicHardware && y <= bagRimY + Math.round(height * 0.06)) {
        hardwareMask[pIdx] = 1;
        continue;
      }

      // 2. MÁSCARA DE ZÍPER (Trilho superior e dentes)
      const isTopZipperSeam = (y >= bagRimY - 3 && y <= bagRimY + Math.round(height * 0.035));
      if (isTopZipperSeam && lum < 65) {
        zipperMask[pIdx] = 1;
        continue;
      }

      // 1. MÁSCARA DE TECIDO ESTAMPÁVEL
      // Cobre toda a área de tecido da peça de forma uniforme
      const xL = xLeftRow[y];
      const xR = xRightRow[y];

      if (xL !== -1 && xR !== -1 && x >= xL + 1 && x <= xR - 1) {
        fabricMask[pIdx] = 1.0;
      }
    }
  }

  // -----------------------------------------------------------------
  // 6. APLICAÇÃO DE COR NA MÁSCARA DE ALÇAS (strapMask)
  // -----------------------------------------------------------------
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pIdx = y * width + x;
      if (strapMask[pIdx] === 1) {
        const idx = pIdx * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const normLum = lum / 255;

        if (strapColor.toLowerCase() === '#000000' || strapColor.toLowerCase() === '#111111') {
          const shine = Math.max(0, (lum - 165) / 90) * 55;
          data[idx] = Math.min(255, Math.round(25 * normLum + shine));
          data[idx + 1] = Math.min(255, Math.round(25 * normLum + shine));
          data[idx + 2] = Math.min(255, Math.round(25 * normLum + shine));
        } else {
          const factor = normLum * 1.45 + 0.18;
          const shine = Math.max(0, (lum - 160) / 95) * 50;
          data[idx] = Math.min(255, Math.round(sRgb.r * factor + shine));
          data[idx + 1] = Math.min(255, Math.round(sRgb.g * factor + shine));
          data[idx + 2] = Math.min(255, Math.round(sRgb.b * factor + shine));
        }
      }
    }
  }

  // -----------------------------------------------------------------
  // 7. APLICAÇÃO DE COR NA MÁSCARA DE ZÍPER (zipperMask)
  // -----------------------------------------------------------------
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pIdx = y * width + x;
      if (zipperMask[pIdx] === 1) {
        const idx = pIdx * 4;
        const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        const normLum = lum / 255;
        const shine = Math.max(0, (lum - 170) / 85) * 60;

        if (zipperColor.toLowerCase() === '#000000' || zipperColor.toLowerCase() === '#111111') {
          data[idx] = Math.min(255, Math.round(18 * normLum + shine));
          data[idx + 1] = Math.min(255, Math.round(18 * normLum + shine));
          data[idx + 2] = Math.min(255, Math.round(18 * normLum + shine));
        } else {
          const factor = normLum * 1.35 + 0.15;
          data[idx] = Math.min(255, Math.round(zRgb.r * factor + shine));
          data[idx + 1] = Math.min(255, Math.round(zRgb.g * factor + shine));
          data[idx + 2] = Math.min(255, Math.round(zRgb.b * factor + shine));
        }
      }
    }
  }

  // -----------------------------------------------------------------
  // 8. SUAVIZAÇÃO DA MÁSCARA DE TECIDO PARA ENCAIXE ORGÂNICO E COSTURA
  // -----------------------------------------------------------------
  const smoothMask = new Float32Array(totalPixels);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      smoothMask[i] = (
        fabricMask[i - width - 1] + fabricMask[i - width] * 2 + fabricMask[i - width + 1] +
        fabricMask[i - 1] * 2 + fabricMask[i] * 4 + fabricMask[i + 1] * 2 +
        fabricMask[i + width - 1] + fabricMask[i + width] * 2 + fabricMask[i + width + 1]
      ) / 16;
    }
  }

  // -----------------------------------------------------------------
  // 9. PREPARAÇÃO DA ESTAMPA LADRILHADA PROPORCIONAL
  // -----------------------------------------------------------------
  const pTileWidth = Math.max(50, Math.round(patternImg.naturalWidth * 0.35 * patternScale));
  const pTileHeight = Math.max(50, Math.round(patternImg.naturalHeight * 0.35 * patternScale));
  const pCanvas = document.createElement('canvas');
  pCanvas.width = pTileWidth;
  pCanvas.height = pTileHeight;
  const pCtx = pCanvas.getContext('2d');
  if (!pCtx) return;
  pCtx.drawImage(patternImg, 0, 0, pTileWidth, pTileHeight);
  const patData = pCtx.getImageData(0, 0, pTileWidth, pTileHeight).data;

  // -----------------------------------------------------------------
  // 10. SUBLIMAÇÃO FOTORREALISTA EXCLUSIVA NA MÁSCARA DE TECIDO
  // -----------------------------------------------------------------
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const mIdx = y * width + x;
      const weight = smoothMask[mIdx];
      if (weight <= 0.03) continue;

      const idx = mIdx * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      const px = ((x % pTileWidth) + pTileWidth) % pTileWidth;
      const py = ((y % pTileHeight) + pTileHeight) % pTileHeight;
      const pIdx = (py * pTileWidth + px) * 4;

      const pr = patData[pIdx];
      const pg = patData[pIdx + 1];
      const pb = patData[pIdx + 2];
      const pa = (patData[pIdx + 3] / 255) * patternOpacity * weight;

      // Modulação de luz e sombra (3D volume)
      const normLum = lum / 255;
      const shadowCurve = Math.pow(normLum, 0.88);

      const targetR = Math.min(255, pr * shadowCurve * 1.04);
      const targetG = Math.min(255, pg * shadowCurve * 1.04);
      const targetB = Math.min(255, pb * shadowCurve * 1.04);

      // Brilho especular sutil para relevo de tecido real
      const sheen = Math.max(0, (lum - 175) / 80) * 20;

      data[idx] = Math.round(r * (1 - pa) + (targetR + sheen) * pa);
      data[idx + 1] = Math.round(g * (1 - pa) + (targetG + sheen) * pa);
      data[idx + 2] = Math.round(b * (1 - pa) + (targetB + sheen) * pa);
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Renderiza o mockup fotográfico em alta definição para qualquer produto
 */
export async function renderMockupCanvas(options: RenderMockupOptions): Promise<string> {
  const {
    baseImageUrl,
    patternImageUrl,
    zipperColor,
    strapColor,
    patternScale = 1.0,
    patternOpacity = 0.95,
  } = options;

  if (!baseImageUrl) throw new Error('Foto do produto não fornecida.');

  const baseImg = await loadImage(baseImageUrl);
  let patternImg: HTMLImageElement | null = null;
  if (patternImageUrl) {
    try {
      patternImg = await loadImage(patternImageUrl);
    } catch (err) {
      console.warn('Não foi possível carregar imagem da estampa:', err);
    }
  }

  const width = baseImg.naturalWidth || 800;
  const height = baseImg.naturalHeight || 600;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Não foi possível obter contexto 2D');

  // Desenha a foto original da peça com fidelidade total
  ctx.drawImage(baseImg, 0, 0, width, height);

  // Aplica o sistema de segmentação em 5 máscaras e sublimação na peça
  if (patternImg) {
    applySmartAdaptiveMockup(
      ctx,
      width,
      height,
      patternImg,
      zipperColor,
      strapColor,
      patternScale,
      patternOpacity
    );
  }

  return canvas.toDataURL('image/png', 0.95);
}

// Dispara download do Data URL no navegador
export function downloadImage(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
