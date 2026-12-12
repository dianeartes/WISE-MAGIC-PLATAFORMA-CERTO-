import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { MugColors } from "@/lib/mug/models";
import { porcelainWrapLayout } from "@/lib/mug/wrap-layout";

export type ProductKind = "porcelana" | "garrafa" | "squeeze" | "copo";
export type PosterFormat = "feed" | "story";
export type PosterScene = "claro" | "lilas" | "escuro";
export type PreviewHandle = {
  capture: (format: PosterFormat) => string;
  reset: () => void;
  // Espera as fotos da caneca de porcelana terminarem de carregar
  // (ou falharem) antes de salvar, para a foto nunca sair com o
  // desenho de reserva no lugar da foto real.
  ensurePhotoReady: () => Promise<void>;
  record: (options: {
    format: PosterFormat;
    soundtrack: boolean;
    narration?: Blob;
    onProgress: (progress: number) => void;
  }) => Promise<Blob>;
};

type Props = {
  artUrl: string;
  kind: ProductKind;
  colors: MugColors;
  printWidthCm: number;
  printHeightCm: number;
  bodyHeightCm: number;
  diameterCm: number;
  two: boolean;
  spinning: boolean;
  scene: PosterScene;
  backgroundUrl?: string;
};

type ThreeLib = typeof import("three");
type ThreeWorld = {
  three: ThreeLib;
  renderer: import("three").WebGLRenderer;
  scene: import("three").Scene;
  camera: import("three").PerspectiveCamera;
  controls: import("three/addons/controls/OrbitControls.js").OrbitControls;
  mugs: import("three").Group[];
  ceramic: Array<{ body: import("three").MeshPhysicalMaterial; handle: import("three").MeshPhysicalMaterial; interior: import("three").MeshPhysicalMaterial; rim: import("three").MeshPhysicalMaterial }>;
  texture?: import("three").Texture;
  environment?: import("three").Texture;
  disposeEnv?: () => void;
};

// A arte fica de frente para a câmera nos outros produtos: no cilindro
// do Three.js o centro da arte está em UV u=0.75 (-X); girar o grupo
// em +90° põe a arte de frente (+Z) e a alça atrás.
const FRONT_ROTATION = Math.PI / 2;

// Posição de descanso da caneca de porcelana: a arte dá a volta
// inteira e a alça (+X) fica do lado, à direita, visível — como na
// foto de referência da Artes. Nada de giro: com a caneca parada a
// alça não pode sumir atrás do corpo, e a foto salva (capture) usa
// a mesma posição. Com duas canecas, a da esquerda mostra o verso
// (alça à esquerda) e a da direita mostra a frente com a arte (alça
// à direita) — as alças ficam para fora, como na foto das duas canecas.
const REST_ROTATION_SINGLE = 0;
const REST_ROTATION_TWO = [Math.PI, 0] as const;

// Posição de descanso de cada caneca no mockup (ao abrir, ao reiniciar
// e na foto salva): a de porcelana fica de frente com a alça do lado,
// visível; os outros produtos mantêm o giro de antes.
function restRotation(kind: ProductKind, two: boolean, i: number) {
  if (kind !== "porcelana") return two ? (i === 0 ? FRONT_ROTATION : FRONT_ROTATION + Math.PI) : FRONT_ROTATION;
  return two ? REST_ROTATION_TWO[i]! : REST_ROTATION_SINGLE;
}

// Distância da câmera na tela: em painel estreito (celular) ou com
// duas canecas, a distância de antes cortava a alça nas bordas do
// painel. A câmera afasta o bastante para o conjunto corpo+alça
// caber inteiro na largura; em painel largo, nada muda.
function previewCameraZ(kind: ProductKind, two: boolean, aspect: number) {
  const tall = kind !== "porcelana";
  const base = two ? 7.6 : tall ? 7.0 : 5.6;
  const halfWidth = two ? (tall ? 3.35 : 3.75) : tall ? 1.7 : 2.15;
  const needed = halfWidth / (Math.tan(Math.PI / 10) * Math.max(0.4, aspect));
  return Math.min(12, Math.max(base, needed));
}

type FallbackWorld = {
  canvas: HTMLCanvasElement;
  angle: number;
  zoom: number;
  draw: () => void;
  drawInto: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
};

// Fotos reais da caneca de porcelana da Artes, sem marca d'água,
// usadas como base da reserva 2D no lugar do desenho: a caneca
// aparece como foto de verdade, com a arte dando a volta inteira.
// Os retângulos da arte são frações da foto, medidos na foto original.
import { MUG_PHOTO_SINGLE_DATA_URL, MUG_PHOTO_TWO_DATA_URL } from "./mug-photos";
const MUG_PHOTO_SINGLE = MUG_PHOTO_SINGLE_DATA_URL;
const MUG_PHOTO_TWO = MUG_PHOTO_TWO_DATA_URL;
// Frente do corpo na foto de uma caneca só (alça à direita).
const PHOTO_SINGLE_ART = { x: 0.074, y: 0.13, w: 0.586, h: 0.76 };
// Frente do corpo da caneca da direita na foto das duas canecas
// (a da direita mostra a frente com a arte; a da esquerda, o verso).
const PHOTO_TWO_ART = { x: 0.541, y: 0.17, w: 0.265, h: 0.43 };
// Verso do corpo da caneca da esquerda na foto das duas canecas
// (a da esquerda mostra o verso, com a alça à esquerda): com a arte
// dando a volta inteira, o verso também tem arte.
const PHOTO_TWO_ART_LEFT = { x: 0.18, y: 0.23, w: 0.294, h: 0.52 };

// Zoom da arte só na caneca de porcelana: a volta inteira do PR #115
// espalhou a textura pela circunferência e os motivos encolheram
// (a flor do cacto caiu de ~12,6% para ~7,9% da largura do corpo).
// Com 1,6× os motivos voltam ao tamanho de antes, grande e visível,
// e a arte continua dando a volta inteira — só o meio da textura é
// ampliado, a faixa e a folguinha da alça não mudam. Não mexe no
// PDF/PNG de impressão, que usa a arte do editor direto.
// O zoom é IGUAL nos dois eixos (largura e altura): ampliar só a
// largura, como antes, esticava os motivos na horizontal e a arte
// ficava deformada na caneca, diferente do editor.
const PORCELAIN_ART_ZOOM = 1.6;

// Desenha a arte dando a volta no corpo da caneca, com o mapeamento
// cilíndrico: cada coluna da tela é um ângulo do cilindro e só é
// pintada quando cai dentro da área da arte na textura. A arte cobre
// a volta inteira — frente e verso — e só fica branca a folguinha da
// alça, onde a arte passa atrás dela. Quando a caneca gira, tem arte
// dos dois lados, nunca um lado branco vazio.
function drawArtOnFront(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  art: HTMLImageElement | null,
  angle: number,
  printWidthCm: number,
  diameterCm: number,
  printHeightCm: number,
  bodyHeightCm: number,
) {
  if (!art?.complete || !art.naturalWidth) return;
  const wrap = porcelainWrapLayout(printWidthCm, diameterCm);
  // A arte cobre a caneca TODA, de cima a baixo, sem faixinha branca.
  // Para não esticar os motivos, a escala continua a mesma do zoom
  // igual nos dois eixos: o que cresce é o recorte vertical amostrado
  // da arte (mostra um pouco mais da arte em cima e embaixo), nunca a
  // altura de cada motivo. Se a arte de impressão for baixa demais
  // para alcançar o corpo inteiro nesse recorte, o zoom sobe igual
  // nos dois eixos até cobrir — preencher cortando, sem deformar.
  const safePrintHeightCm = Math.max(1, printHeightCm);
  const safeBodyHeightCm = Math.max(1, bodyHeightCm);
  const coverZoom = Math.max(PORCELAIN_ART_ZOOM, safeBodyHeightCm / safePrintHeightCm);
  const srcH = art.naturalHeight * safeBodyHeightCm / (coverZoom * safePrintHeightCm);
  const srcY = (art.naturalHeight - srcH) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let px = 0; px < w; px += 1.4) {
    const nx = Math.max(-1, Math.min(1, ((px + 0.7) / w) * 2 - 1));
    const theta = Math.asin(nx);
    // A arte dá a volta inteira, com a emenda atrás da alça (u=0.25):
    // o meio da tela mostra o meio da faixa da arte, e girando a
    // caneca a arte continua dos dois lados — só a folguinha da alça
    // fica branca, onde a arte passa atrás dela.
    const uTex = (((theta - angle) / (2 * Math.PI)) % 1 + 1) % 1;
    // A faixa da arte cruza a costura da textura: normaliza para o
    // intervalo [startU, startU+1) antes de comparar, senão uma parte
    // da arte some.
    const uWrapped = uTex < wrap.startU ? uTex + 1 : uTex;
    if (uWrapped > wrap.startU + wrap.coverage) continue;
    // Arte grande de novo: amostra só o meio da textura, ampliado
    // (o motivo fica 1,6× maior na caneca, como antes da volta inteira).
    const f = (uWrapped - wrap.startU) / wrap.coverage;
    // Compensação da foto: o corpo na foto é mais estreito em
    // relação à altura do que a caneca real (diâmetro/altura), o
    // que comprimia os motivos na horizontal. O zoom horizontal da
    // foto é um pouco maior para o motivo sair redondo, sem deformar.
    const zoomX = coverZoom * (h / w) * (diameterCm / safeBodyHeightCm);
    const fZoom = 0.5 + (f - 0.5) / zoomX;
    const sx = Math.min(art.naturalWidth - 2, Math.floor(fZoom * (art.naturalWidth - 2)));
    ctx.drawImage(art, sx, srcY, 2, srcH, x + px, y, 2.2, h);
  }
  ctx.restore();
  // Volume do cilindro por cima da arte: escurece um pouco as bordas
  // para a arte parecer impressa na porcelana, não colada por cima.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  // Volume bem suave: sombra forte nas bordas e luz no meio mudavam
  // a cor da arte em relação ao editor. Só um toque de cilindro,
  // sem lavar nem escurecer as cores.
  const volume = ctx.createLinearGradient(x, 0, x + w, 0);
  volume.addColorStop(0, "#140a191a");
  volume.addColorStop(0.12, "#ffffff03");
  volume.addColorStop(0.5, "#ffffff06");
  volume.addColorStop(0.88, "#140a1903");
  volume.addColorStop(1, "#140a191f");
  ctx.fillStyle = volume;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

// Caneca de porcelana com a foto real de base: desenha a foto e aplica
// a arte dando a volta no corpo. A alça já vem na foto, branca e sólida.
function paintPhotoMug(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: { art: HTMLImageElement | null; angle: number; zoom: number; two: boolean; printWidthCm: number; diameterCm: number; printHeightCm: number; bodyHeightCm: number },
  photo: HTMLImageElement,
) {
  const { art, angle, zoom, two, printWidthCm, diameterCm, printHeightCm, bodyHeightCm } = opts;
  const aspect = photo.naturalWidth / photo.naturalHeight;
  let pw: number, ph: number;
  if (two) {
    pw = Math.min(w * 0.96, h * 1.5) * zoom;
    ph = pw / aspect;
    // A foto das duas canecas tem as alças nas bordas: nunca deixar a
    // largura passar da área, senão a alça sai cortada na foto salva.
    if (pw > w * 0.96) { pw = w * 0.96; ph = pw / aspect; }
    if (ph > h * 0.92) { ph = h * 0.92; pw = ph * aspect; }
  } else {
    ph = Math.min(h * 0.86, w * 0.86) * zoom;
    pw = ph * aspect;
    if (pw > w * 0.96) { pw = w * 0.96; ph = pw / aspect; }
  }
  const px = (w - pw) / 2, py = (h - ph) / 2;
  // Sombra de contato suave embaixo da caneca (o recorte tirou a sombra do chão).
  const shadows = two
    ? [{ cx: 0.29, cy: 0.745, rx: 0.15, ry: 0.02 }, { cx: 0.735, cy: 0.635, rx: 0.15, ry: 0.02 }]
    : [{ cx: 0.357, cy: 0.925, rx: 0.33, ry: 0.028 }];
  for (const s of shadows) {
    ctx.save();
    ctx.translate(px + s.cx * pw, py + s.cy * ph);
    ctx.scale(1, s.ry / s.rx);
    const contact = ctx.createRadialGradient(0, 0, 4, 0, 0, s.rx * pw);
    contact.addColorStop(0, "#2c1f332e");
    contact.addColorStop(0.6, "#2c1f3314");
    contact.addColorStop(1, "#2c1f3300");
    ctx.fillStyle = contact;
    ctx.beginPath();
    ctx.arc(0, 0, s.rx * pw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.drawImage(photo, px, py, pw, ph);
  if (two) {
    // A caneca da esquerda mostra o verso: com a arte dando a volta
    // inteira, o verso também tem arte — desenha com o ângulo do verso
    // (angle + π), e a da direita mostra a frente com a arte.
    drawArtOnFront(ctx, px + PHOTO_TWO_ART_LEFT.x * pw, py + PHOTO_TWO_ART_LEFT.y * ph, PHOTO_TWO_ART_LEFT.w * pw, PHOTO_TWO_ART_LEFT.h * ph, art, angle + Math.PI, printWidthCm, diameterCm, printHeightCm, bodyHeightCm);
  }
  const rect = two ? PHOTO_TWO_ART : PHOTO_SINGLE_ART;
  drawArtOnFront(ctx, px + rect.x * pw, py + rect.y * ph, rect.w * pw, rect.h * ph, art, angle, printWidthCm, diameterCm, printHeightCm, bodyHeightCm);
}

// Retângulo com cantos arredondados sem depender de ctx.roundRect
// (navegador antigo também abre a reserva 2D).
function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

// Desenho 2D da caneca/produto com a arte, usado quando o WebGL não está
// disponível neste dispositivo (a visualização 3D não abre e o painel
// ficava em branco). A arte fica de frente; a alça fica na lateral e nunca
// cobre o centro da arte. Arraste para girar, como na versão 3D.
// (Exportada para o teste de render em node-canvas.)
export function paintFallbackProduct(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: { kind: ProductKind; colors: MugColors; art: HTMLImageElement | null; angle: number; zoom: number; two: boolean; photo: HTMLImageElement | null; photoTwo: HTMLImageElement | null; printWidthCm: number; diameterCm: number; printHeightCm: number; bodyHeightCm: number },
) {
  const { kind, colors, art, two } = opts;
  // Caneca de porcelana: a foto real é a base. Se a foto ainda não
  // carregou, cai no desenho de antes (nunca deixa o painel em branco).
  if (kind === "porcelana") {
    const photo = two ? opts.photoTwo : opts.photo;
    if (photo?.complete && photo.naturalWidth) {
      paintPhotoMug(ctx, w, h, { art, angle: opts.angle, zoom: opts.zoom, two, printWidthCm: opts.printWidthCm, diameterCm: opts.diameterCm, printHeightCm: opts.printHeightCm, bodyHeightCm: opts.bodyHeightCm }, photo);
      return;
    }
  }
  const tall = kind !== "porcelana";
  const count = two ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const angle = opts.angle + (two && i === 1 ? Math.PI : 0);
    // Alça para fora, como na foto de referência: uma caneca só, alça à
    // direita; duas canecas, alças para fora (esquerda na primeira, direita
    // na segunda). A alça nunca cobre a arte: é desenhada atrás do corpo,
    // presa na borda, com o arco para fora — igual à caneca de porcelana
    // da foto, nunca por cima da frente da caneca.
    const handleSide = two ? (i === 0 ? -1 : 1) : 1;
    const cx = two ? w * (i === 0 ? 0.27 : 0.73) : w * 0.5;
    const cy = h * 0.5;
    // Com duas canecas o fator é 0,54 (não 0,58): com 0,58 a borda de
    // fora das alças passava da largura da área e saía cortada.
    const base = Math.min(w / 440, h / 390) * opts.zoom * (two ? 0.54 : 1);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(base, base * (tall ? 1.32 : 1));
    // Sombra de contato no chão, suave nas bordas.
    ctx.save();
    ctx.translate(0, 157);
    ctx.scale(1, 21 / 140);
    const contact = ctx.createRadialGradient(0, 0, 8, 0, 0, 140);
    contact.addColorStop(0, "#2c1f3338");
    contact.addColorStop(0.6, "#2c1f331c");
    contact.addColorStop(1, "#2c1f3300");
    ctx.fillStyle = contact;
    ctx.beginPath();
    ctx.arc(0, 0, 140, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const drawHandle = () => {
      ctx.save();
      ctx.scale(handleSide * Math.cos(opts.angle), 1);
      // Alça de porcelana de verdade: arco circular suave, sem cantos.
      // O desenho antigo era uma curva com um trecho quase reto na
      // borda de fora e as pontas cortadas na diagonal — parecia um
      // anel fino quebrado. O arco redondo (centro 80, raio 95) tem a
      // mesma curva da alça da foto. Ele vai até ±1,65 rad para as
      // pontas (x≈72, y≈±95) ficarem bem DENTRO do corpo (meia-
      // largura 108): o corpo, desenhado depois, cobre as pontas e
      // os braços entram visivelmente nele, como alça soldada —
      // com ±1,45 rad as pontas paravam rente à borda e o corpo
      // cortava os braços num corte vertical chapado (alça cortada).
      ctx.beginPath();
      ctx.arc(80, 0, 95, -1.65, 1.65);
      // Contorno suave para a alça se destacar do fundo claro.
      ctx.lineWidth = 35;
      ctx.strokeStyle = "#3c324426";
      ctx.lineCap = "round";
      ctx.stroke();
      const handleShade = ctx.createLinearGradient(80, -110, 195, 110);
      handleShade.addColorStop(0, "#ffffff");
      handleShade.addColorStop(0.45, "#e3e3e3");
      handleShade.addColorStop(1, "#8f8f8f");
      ctx.lineWidth = 31;
      ctx.strokeStyle = handleShade;
      ctx.stroke();
      // Sombra suave nos encaixes, onde os braços entram no corpo:
      // dá o volume da solda, igual à sombra da alça na foto real.
      // Redesenha o arco por cima com o degradê — usar source-atop
      // vazava um retângulo claro sobre o fundo na foto salva,
      // porque lá o fundo do pôster já está pintado (opaco).
      ctx.lineWidth = 31;
      for (const jointY of [-91, 91]) {
        const joint = ctx.createRadialGradient(102, jointY, 4, 102, jointY, 38);
        joint.addColorStop(0, "#3c324447");
        joint.addColorStop(1, "#3c324400");
        ctx.strokeStyle = joint;
        ctx.beginPath();
        ctx.arc(80, 0, 95, -1.65, 1.65);
        ctx.stroke();
      }
      // Brilho da porcelana na alça, redesenhando o arco por cima.
      const handleGloss = ctx.createLinearGradient(80, -110, 195, 110);
      handleGloss.addColorStop(0, "#ffffff99");
      handleGloss.addColorStop(0.35, "#ffffff26");
      handleGloss.addColorStop(1, "#ffffff00");
      ctx.strokeStyle = handleGloss;
      ctx.beginPath();
      ctx.arc(80, 0, 95, -1.65, 1.65);
      ctx.stroke();
      ctx.restore();
    };
    // A alça é sempre desenhada atrás do corpo: a frente da caneca (e a
    // arte) nunca fica embaixo dela.
    if (kind === "porcelana") drawHandle();
    // Corpo com a arte enrolada (a arte fica de frente quando angle = 0).
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-108, -113);
    ctx.lineTo(108, -113);
    ctx.lineTo(103, 113);
    ctx.bezierCurveTo(101, 150, -102, 150, -103, 113);
    ctx.closePath();
    ctx.clip();
    if (kind === "porcelana") {
      // Porcelana branca com o volume do cilindro: clara no meio, sombra
      // suave nas bordas — igual à caneca da foto de referência.
      const bodyShade = ctx.createLinearGradient(-108, 0, 108, 0);
      bodyShade.addColorStop(0, "#c6c6c6");
      bodyShade.addColorStop(0.07, "#f4f4f4");
      bodyShade.addColorStop(0.22, "#ffffff");
      bodyShade.addColorStop(0.45, "#fdfdfd");
      bodyShade.addColorStop(0.68, "#f1f1f1");
      bodyShade.addColorStop(0.88, "#d8d8d8");
      bodyShade.addColorStop(1, "#bcbcbc");
      ctx.fillStyle = bodyShade;
    } else {
      ctx.fillStyle = colors.body;
    }
    ctx.fillRect(-110, -117, 220, 275);
    if (art?.complete && art.naturalWidth) {
      // A arte cobre o corpo TODO da porcelana, de cima a baixo, sem
      // faixinha branca. A escala dos motivos não muda: o recorte
      // vertical amostrado da arte cresce na mesma proporção do corpo
      // (mostra mais arte em cima e embaixo), em vez de esticar cada
      // motivo. Se a arte de impressão for baixa demais para alcançar
      // o corpo inteiro, o zoom sobe igual nos dois eixos até cobrir.
      // Nos outros produtos a faixa continua como antes.
      const safePrintHeightCm = Math.max(1, opts.printHeightCm);
      const safeBodyHeightCm = Math.max(1, opts.bodyHeightCm);
      const coverZoom = kind === "porcelana"
        ? Math.max(PORCELAIN_ART_ZOOM, safeBodyHeightCm / safePrintHeightCm * (266 / 261))
        : 1;
      const bandH = kind === "porcelana" ? 266 : 261;
      const bandY = -116;
      const srcH = kind === "porcelana"
        ? art.naturalHeight * safeBodyHeightCm / (coverZoom * safePrintHeightCm) * (bandH / 261)
        : art.naturalHeight;
      const srcY = kind === "porcelana" ? (art.naturalHeight - srcH) / 2 : 0;
      for (let x = -105; x < 106; x += 1.4) {
        const theta = Math.asin(Math.max(-1, Math.min(1, x / 106)));
        const u = ((0.5 + (theta - angle) / (2 * Math.PI)) % 1 + 1) % 1;
        // Arte grande de novo na porcelana: amostra o meio da textura,
        // ampliado no mesmo zoom do caminho da foto, acima.
        const uZoom = kind === "porcelana" ? 0.5 + (u - 0.5) / coverZoom : u;
        const sx = Math.min(art.naturalWidth - 2, Math.floor(uZoom * (art.naturalWidth - 2)));
        ctx.drawImage(art, sx, srcY, 2, srcH, x, bandY, 2.2, bandH);
      }
    }
    if (kind === "porcelana") {
      // Volume do cilindro por cima da arte: bordas escurecem, meio clareia.
      // Volume bem suave: sombra/brilho fortes mudavam a cor da
      // arte em relação ao editor. Só um toque de cilindro.
      const volume = ctx.createLinearGradient(-108, 0, 108, 0);
      volume.addColorStop(0, "#140a191f");
      volume.addColorStop(0.1, "#ffffff05");
      volume.addColorStop(0.3, "#ffffff08");
      volume.addColorStop(0.55, "#ffffff02");
      volume.addColorStop(0.8, "#140a1905");
      volume.addColorStop(1, "#140a1926");
      ctx.fillStyle = volume;
      ctx.fillRect(-110, -116, 220, 270);
      // Sombra suave no pé da caneca.
      const baseShade = ctx.createLinearGradient(0, 90, 0, 152);
      baseShade.addColorStop(0, "#00000000");
      baseShade.addColorStop(1, "#1c10200f");
      ctx.fillStyle = baseShade;
      ctx.fillRect(-110, 90, 220, 62);
      // Brilho da porcelana de verdade: faixa de luz larga e suave à
      // esquerda do meio, como na foto de referência, sem apagar a arte.
      const gloss = ctx.createLinearGradient(-78, 0, 18, 0);
      gloss.addColorStop(0, "#ffffff00");
      gloss.addColorStop(0.5, "#ffffff38");
      gloss.addColorStop(1, "#ffffff00");
      ctx.fillStyle = gloss;
      ctx.fillRect(-78, -116, 96, 270);
      // Núcleo do brilho: faixa fina e forte no meio da luz.
      const core = ctx.createLinearGradient(-46, 0, -18, 0);
      core.addColorStop(0, "#ffffff00");
      core.addColorStop(0.5, "#ffffff59");
      core.addColorStop(1, "#ffffff00");
      ctx.fillStyle = core;
      ctx.fillRect(-46, -116, 28, 270);
      // Luz suave na borda direita.
      const edge = ctx.createLinearGradient(78, 0, 108, 0);
      edge.addColorStop(0, "#ffffff00");
      edge.addColorStop(1, "#ffffff17");
      ctx.fillStyle = edge;
      ctx.fillRect(78, -116, 30, 270);
    } else {
      const shade = ctx.createLinearGradient(-108, 0, 108, 0);
      shade.addColorStop(0, "#16101b55");
      shade.addColorStop(0.23, "#ffffff08");
      shade.addColorStop(0.5, "#ffffff40");
      shade.addColorStop(0.8, "#ffffff00");
      shade.addColorStop(1, "#19101c66");
      ctx.fillStyle = shade;
      ctx.fillRect(-110, -116, 220, 270);
      // Brilho da porcelana: faixa de luz suave na diagonal, sem apagar a arte.
      const gloss = ctx.createLinearGradient(-108, -116, 40, 150);
      gloss.addColorStop(0, "#ffffff2e");
      gloss.addColorStop(0.45, "#ffffff10");
      gloss.addColorStop(1, "#ffffff00");
      ctx.fillStyle = gloss;
      ctx.fillRect(-110, -116, 220, 270);
    }
    ctx.restore();
    if (kind === "porcelana") {
      // Boca da caneca: borda clara com o interior em degradê — a parede
      // interna de trás na sombra, o fundo claro na frente, como na foto.
      const rimGrad = ctx.createLinearGradient(0, -138, 0, -90);
      rimGrad.addColorStop(0, "#ffffff");
      rimGrad.addColorStop(1, "#e9e9e9");
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.ellipse(0, -114, 108, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      const inGrad = ctx.createLinearGradient(0, -130, 0, -102);
      inGrad.addColorStop(0, "#b3b3b3");
      inGrad.addColorStop(1, "#e4e4e4");
      ctx.fillStyle = inGrad;
      ctx.beginPath();
      ctx.ellipse(0, -116, 95, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffffb3";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, -115, 105, 21, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#00000014";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -112, 106, 23, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (kind === "copo") {
      ctx.fillStyle = colors.rim;
      ctx.beginPath();
      ctx.ellipse(0, -114, 108, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colors.interior;
      ctx.beginPath();
      ctx.ellipse(0, -116, 95, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff9a";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.ellipse(0, -115, 105, 21, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === "garrafa") {
      ctx.fillStyle = colors.handle;
      rr(ctx, -52, -142, 104, 34, 10);
      ctx.fill();
      ctx.fillRect(-30, -112, 60, 8);
    } else {
      // Squeeze: tampa colorida com bico.
      ctx.fillStyle = colors.handle;
      rr(ctx, -92, -142, 184, 34, 12);
      ctx.fill();
      rr(ctx, 28, -152, 34, 16, 6);
      ctx.fill();
    }
    ctx.restore();
  }
}

function createMug(THREE: ThreeLib, kind: ProductKind, colors: MugColors) {
  const group = new THREE.Group();
  // Glazed porcelain finish: neutral white ceramic with a tighter, cleaner
  // specular highlight and stronger environment reflections. Keep this
  // material exclusive to the porcelain mug so bottle/squeeze finishes stay unchanged.
  const porcelain = (color: string) => new THREE.MeshPhysicalMaterial({
    color,
    // High-gloss glazed ceramic: a smooth surface with crisp studio reflections.
    roughness: 0.055,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.012,
    envMapIntensity: 2.8,
    ior: 1.52,
    side: THREE.DoubleSide,
  });
  const gloss = (color: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.7, ior: 1.5, side: THREE.DoubleSide });
  // A alça da porcelana é o mesmo material do corpo, mas com menos
  // reflexo do ambiente e um pouco mais de rugosidade: com o brilho
  // cheio ela estourava para branco puro no fundo claro e virava um
  // fantasma sem contorno. Assim ela aparece branca e sólida, com
  // sombra cinza — o corpo continua bem brilhoso.
  const porcelainHandle = (color: string) => new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.12,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.2,
    ior: 1.52,
    side: THREE.DoubleSide,
  });
  const materials = kind === "porcelana"
    ? { body: porcelain("#ffffff"), handle: porcelainHandle(colors.handle), interior: porcelain(colors.interior), rim: porcelain(colors.rim) }
    : { body: gloss("#ffffff"), handle: gloss(colors.handle), interior: gloss(colors.interior), rim: gloss(colors.rim) };
  const mesh = (geometry: import("three").BufferGeometry, material: import("three").Material, y=0) => { const m = new THREE.Mesh(geometry, material);m.position.y=y;group.add(m);return m; };
  if (kind === "porcelana") {
    // Straight, tall 325 ml porcelain silhouette inspired by the supplied photo.
    // The top transitions smoothly into the interior: no protruding torus/rim.
    mesh(new THREE.CylinderGeometry(1.025, .98, 2.78, 128, 12, true), materials.body);
    const upperLip = new THREE.LatheGeometry([
      new THREE.Vector2(1.025, 1.37),
      new THREE.Vector2(1.025, 1.39),
      new THREE.Vector2(1.016, 1.414),
      new THREE.Vector2(.990, 1.429),
      new THREE.Vector2(.961, 1.429),
      new THREE.Vector2(.937, 1.415),
      new THREE.Vector2(.930, 1.39),
    ], 128);
    mesh(upperLip, materials.rim);
    mesh(new THREE.CylinderGeometry(.930, .915, .36, 128, 1, true), materials.interior, 1.21);
    const inside=mesh(new THREE.CircleGeometry(.915,128),materials.interior,1.03);inside.rotation.x=-Math.PI/2;
    // Slightly rounded porcelain foot, with no contrasting bottom stripe.
    mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0, -1.455),
      new THREE.Vector2(.895, -1.455),
      new THREE.Vector2(.946, -1.443),
      new THREE.Vector2(.975, -1.416),
      new THREE.Vector2(.98, -1.39),
    ],128),materials.rim);
    // Rounded porcelain handle with the fuller thickness of the reference mug.
    const handlePath=new THREE.CatmullRomCurve3([
      new THREE.Vector3(.995,1.06,0),new THREE.Vector3(1.31,1.04,0),
      new THREE.Vector3(1.72,.73,0),new THREE.Vector3(1.91,.18,0),
      new THREE.Vector3(1.87,-.33,0),new THREE.Vector3(1.61,-.83,0),
      new THREE.Vector3(1.27,-.98,0),new THREE.Vector3(.985,-.88,0),
    ],false,"centripetal");
    mesh(new THREE.TubeGeometry(handlePath,120,.132,28,false),materials.handle);
  } else if (kind === "copo") {
    mesh(new THREE.CylinderGeometry(1.01,.86,2.9,120,1,true),materials.body);
    const rim=mesh(new THREE.TorusGeometry(1.01,.075,24,120),materials.rim,1.47);rim.rotation.x=Math.PI/2;
    const inside=mesh(new THREE.CircleGeometry(.97,120),materials.interior,1.45);inside.rotation.x=-Math.PI/2;
    mesh(new THREE.CylinderGeometry(.86,.86,.10,120),materials.rim,-1.49);
    // A narrow decorative band gives the large tumbler a recognizable silhouette.
    const band=mesh(new THREE.TorusGeometry(.99,.042,12,120),materials.rim,1.42);band.rotation.x=Math.PI/2;
  } else if (kind === "garrafa") {
    // Taller uninterrupted printable body, with softly rounded shoulders
    // instead of the former sharp funnel-shaped transition.
    mesh(new THREE.CylinderGeometry(.92,.95,2.94,128,4,true),materials.body,-.15);
    mesh(new THREE.LatheGeometry([
      new THREE.Vector2(.92,1.31),new THREE.Vector2(.92,1.35),
      new THREE.Vector2(.90,1.41),new THREE.Vector2(.85,1.48),
      new THREE.Vector2(.76,1.57),new THREE.Vector2(.64,1.64),
      new THREE.Vector2(.58,1.69),
    ],128),materials.interior);
    mesh(new THREE.CylinderGeometry(.58,.58,.21,128),materials.rim,1.79);
    mesh(new THREE.CylinderGeometry(.70,.67,.24,128),materials.handle,2.00);
    mesh(new THREE.CylinderGeometry(.52,.52,.24,128),materials.handle,2.23);
    const capTop=mesh(new THREE.CircleGeometry(.52,100),materials.handle,2.35);capTop.rotation.x=-Math.PI/2;
    // Compact cap strap, close to the body like the white bottle reference.
    const loop=new THREE.CatmullRomCurve3([
      new THREE.Vector3(-.63,2.04,0),new THREE.Vector3(-.99,2.18,0),
      new THREE.Vector3(-1.39,2.00,0),new THREE.Vector3(-1.52,1.68,0),
      new THREE.Vector3(-1.36,1.49,0),new THREE.Vector3(-1.04,1.57,0),
      new THREE.Vector3(-.69,1.79,0),
    ]);
    mesh(new THREE.TubeGeometry(loop,100,.085,18,false),materials.handle);
    mesh(new THREE.CylinderGeometry(.95,.95,.055,128),materials.rim,-1.65);
  } else {
    // Sublimation squeeze: an uninterrupted white cylinder and a closed,
    // fully pink flip-top lid, not a white tray with a straw and a carry loop.
    mesh(new THREE.CylinderGeometry(.90,.88,3.05,120,1,true),materials.body,-.03);
    const base=mesh(new THREE.CircleGeometry(.88,120),materials.rim,-1.555);
    base.rotation.x=Math.PI/2;
    mesh(new THREE.LatheGeometry([
      new THREE.Vector2(.91,1.46),
      new THREE.Vector2(.975,1.485),
      new THREE.Vector2(1,1.53),
      new THREE.Vector2(1.005,1.68),
      new THREE.Vector2(.99,1.78),
      new THREE.Vector2(.94,1.86),
      new THREE.Vector2(.82,1.93),
      new THREE.Vector2(.66,1.965),
      new THREE.Vector2(0,1.965),
    ],120),materials.handle);
    // Short drinking spout with its small hinged flip cover.
    mesh(new THREE.CylinderGeometry(.105,.15,.18,48),materials.handle,2.045).position.x=.45;
    const flap=mesh(new THREE.SphereGeometry(.20,32,16),materials.handle,2.035);
    flap.position.x=-.36;flap.scale.set(1.15,.23,.80);
  }
  // Soft contact shadow: the product should appear grounded like a studio photograph.
  const shadowCanvas=document.createElement("canvas");shadowCanvas.width=128;shadowCanvas.height=128;
  const shadowCtx=shadowCanvas.getContext("2d");
  if(shadowCtx){
    const halo=shadowCtx.createRadialGradient(64,64,8,64,64,62);
    halo.addColorStop(0,"rgba(37,23,40,.31)");halo.addColorStop(.38,"rgba(45,31,51,.19)");halo.addColorStop(1,"rgba(45,31,51,0)");
    shadowCtx.fillStyle=halo;shadowCtx.fillRect(0,0,128,128);
    const shadowMap=new THREE.CanvasTexture(shadowCanvas);
    const shadowMaterial=new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,side:THREE.DoubleSide});
    const lowest=kind==="porcelana"?-1.38:kind==="squeeze"||kind==="garrafa"?-1.67:-1.55;
    const shadow=mesh(new THREE.PlaneGeometry(3.5,2.6),shadowMaterial,lowest);
    shadow.rotation.x=-Math.PI/2;
    group.userData["shadowMap"]=shadowMap;group.userData["shadowMaterial"]=shadowMaterial;
  }
  return { group, materials };
}

function paintPoster(ctx: CanvasRenderingContext2D, width: number, height: number, scene: PosterScene, background?: HTMLImageElement | null) {
  if (background?.complete && background.naturalWidth && background.naturalHeight) {
    // Cover the whole frame without stretching an uploaded/AI-generated photo.
    const scale=Math.max(width/background.naturalWidth,height/background.naturalHeight);
    const cropWidth=width/scale,cropHeight=height/scale;
    ctx.drawImage(background,(background.naturalWidth-cropWidth)/2,(background.naturalHeight-cropHeight)/2,cropWidth,cropHeight,0,0,width,height);
    return;
  }
  const palette = scene === "escuro" ? ["#140d20", "#32203e", "#1c1127"] : scene === "lilas" ? ["#f8e8f7", "#d5b9ea", "#f4dbe9"] : ["#ffffff", "#f4edf5", "#e2d7eb"];
  const gradient=ctx.createLinearGradient(0,0,width,height);
  gradient.addColorStop(0,palette[0]!);gradient.addColorStop(.58,palette[1]!);gradient.addColorStop(1,palette[2]!);
  ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
  const glow=ctx.createRadialGradient(width*.5,height*.43,20,width*.5,height*.48,width*.63);
  glow.addColorStop(0,scene==="escuro"?"#b58ee433":"#ffffffb9");glow.addColorStop(1,"#ffffff00");
  ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
}

function streamMime() {
  if (typeof MediaRecorder === "undefined") return "";
  return ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(type=>MediaRecorder.isTypeSupported(type)) ?? "";
}

export const GlossyProductPreview = forwardRef<PreviewHandle, Props>(function GlossyProductPreview(props, ref) {
  const hostRef=useRef<HTMLDivElement>(null);
  const worldRef=useRef<ThreeWorld|null>(null);
  const fallbackRef=useRef<FallbackWorld|null>(null);
  const artImageRef=useRef<HTMLImageElement|null>(null);
  // Fotos reais da caneca de porcelana para a reserva 2D (o WebGL não
  // abre no aparelho da Artes, então é a foto que ela vê no mockup).
  const photoImageRef=useRef<HTMLImageElement|null>(null);
  const photoTwoImageRef=useRef<HTMLImageElement|null>(null);
  // Promessa que resolve quando as duas fotos da caneca terminam de
  // carregar (ou falham): o "Baixar foto" espera por ela, para a foto
  // salva nunca sair com o desenho de reserva no lugar da foto real.
  const photoReadyRef=useRef<Promise<void>|null>(null);
  const propsRef=useRef(props);propsRef.current=props;
  const backgroundImageRef=useRef<HTMLImageElement|null>(null);
  const recordingRef=useRef(false);
  const loadingRef=useRef(0);

  const withPoster = (format: PosterFormat, width: number, render: (ctx:CanvasRenderingContext2D,w:number,h:number)=>void) => {
    const canvas=document.createElement("canvas");canvas.width=width;canvas.height=format==="story"?Math.round(width*16/9):width;
    const ctx=canvas.getContext("2d");if(!ctx)return canvas;
    paintPoster(ctx,canvas.width,canvas.height,propsRef.current.scene,backgroundImageRef.current);
    render(ctx,canvas.width,canvas.height);
    return canvas;
  };

  const drawThree = (ctx:CanvasRenderingContext2D,w:number,h:number) => {
    const world=worldRef.current;if(!world)return;
    world.renderer.render(world.scene,world.camera);
    // Leave breathing room around the porcelain; centered for feed and story.
    const cover=Math.min(w*.94,h*.75),x=(w-cover)/2,y=(h-cover)/2+(h> w?h*.035:0);
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality="high";
    ctx.drawImage(world.renderer.domElement,x,y,cover,cover);
  };

  useImperativeHandle(ref,()=>({
    async ensurePhotoReady() {
      // Só a porcelana usa foto: os outros produtos não esperam nada.
      if(propsRef.current.kind!=="porcelana")return;
      const ready=photoReadyRef.current;
      if(!ready)return;
      // Espera a foto real carregar de verdade, sem teto de tempo:
      // a foto é um PNG embutido de ~265 KB, tem que carregar. O
      // teto antigo de 3 s deixava o "Baixar foto" salvar o desenho
      // de reserva — com a alça cortada — quando a foto demorava
      // mais que isso no aparelho. Se a foto falhar mesmo depois de
      // tentar de novo, a promessa resolve e salva com o desenho
      // (que agora tem a alça inteira).
      await ready;
    },
    capture(format) {
      const world=worldRef.current;
      if(!world){
        // Sem WebGL, a foto sai do desenho 2D de reserva.
        const fb=fallbackRef.current;
        if(!fb)return "";
        if(propsRef.current.backgroundUrl&&!backgroundImageRef.current)throw Error("Aguarde o cenário terminar de carregar.");
        const poster=withPoster(format,2400,(ctx,w,h)=>fb.drawInto(ctx,w,h));
        return poster.toDataURL("image/png");
      }
      if(propsRef.current.backgroundUrl&&!backgroundImageRef.current)throw Error("Aguarde o cenário terminar de carregar.");
      // Export a real high-resolution render instead of enlarging the small
      // interactive preview. Fixed pixel ratio prevents huge DPR*size buffers.
      const width=2400,prevSize=new world.three.Vector2();world.renderer.getSize(prevSize);
      const prevPixelRatio=world.renderer.getPixelRatio();
      const prevAspect=world.camera.aspect;
      const oldPosition=world.camera.position.clone();
      const oldTarget=world.controls.target.clone();
      const oldAngles=world.mugs.map(mug=>mug.rotation.y);
      const oldPositions=world.mugs.map(mug=>mug.position.clone());
      try {
        const {kind,two}=propsRef.current;
        const tall=kind!=="porcelana";
        world.controls.target.set(0,0,0);
        // Enquadramento da foto salva: a alça de porcelana vai até
        // x≈2,04, mas a captura é quadrada e com a câmera da tela
        // (z=5,6) a meia-largura visível é só 1,82 — a alça saía
        // CORTADA reta na foto baixada, mesmo aparecendo inteira na
        // tela (painel mais largo). Aqui a caneca é deslocada para a
        // esquerda para o conjunto corpo+alça ficar centrado e caber
        // inteiro, com margem, sem encolher a caneca.
        if(!two) {
          world.mugs.forEach((mug)=>{
            mug.position.set(tall?0:-0.51,0,0);
            mug.rotation.y=restRotation(kind,false,0); // Posição de descanso: alça do lado, visível, como quando para
          });
          world.camera.position.set(0, tall?0.95:0.38, tall?7.0:5.05);
        } else {
          world.mugs.forEach((mug,i)=>{
            mug.position.set(i===0?(tall?-1.45:-1.2):(tall?1.45:1.2), 0, i===0?0.15:-0.15);
            mug.rotation.y=restRotation(kind,true,i); // Foto salva na mesma posição de descanso: alças para fora, como quando para
          });
          // Duas canecas com as alças para fora são bem largas: a
          // câmera afasta para as duas alças caberem inteiras.
          world.camera.position.set(0, tall?1.05:0.45, tall?9.4:9.9);
        }
        world.controls.update();
        world.renderer.setPixelRatio(1);
        world.renderer.setSize(width,width,false);world.camera.aspect=1;world.camera.updateProjectionMatrix();
        const poster=withPoster(format,width,drawThree);
        return poster.toDataURL("image/png");
      } finally {
        world.mugs.forEach((mug,i)=>{
          mug.rotation.y=oldAngles[i]!;
          if(oldPositions[i])mug.position.copy(oldPositions[i]!);
        });
        world.camera.position.copy(oldPosition);
        world.controls.target.copy(oldTarget);
        world.renderer.setPixelRatio(prevPixelRatio);
        world.renderer.setSize(prevSize.x,prevSize.y,false);
        world.camera.aspect=prevAspect;world.camera.updateProjectionMatrix();
        world.controls.update();
      }
    },
    reset() {
      const w=worldRef.current;
      if(w){
        w.controls.target.set(0,0,0);
        w.mugs.forEach((g,i)=>{
          g.position.set(propsRef.current.two?(i===0?-1.75:1.75):0, 0, propsRef.current.two?(i===0?0.15:-0.15):0);
          g.rotation.y=restRotation(propsRef.current.kind,propsRef.current.two,i);
        });
        const tall=propsRef.current.kind!=="porcelana";
        const aspect=(hostRef.current?.clientWidth??600)/Math.max(1,hostRef.current?.clientHeight??350);
        w.camera.position.set(0, tall?1.05:0.38, previewCameraZ(propsRef.current.kind,propsRef.current.two,aspect));
        w.controls.update();
        return;
      }
      const fb=fallbackRef.current;
      if(fb){fb.angle=0;fb.draw();}
    },
    async record({format,soundtrack,narration,onProgress}) {
      const world=worldRef.current;
      if(!world){
        if(fallbackRef.current)throw Error("O vídeo 360° precisa da visualização 3D. Ative a aceleração de hardware do navegador e abra o mockup de novo.");
        throw Error("Aguarde a caneca carregar.");
      }
      if(propsRef.current.backgroundUrl&&!backgroundImageRef.current)throw Error("Aguarde o cenário terminar de carregar.");
      if(recordingRef.current)throw Error("Já existe uma gravação em andamento.");
      const mime=streamMime();if(!mime)throw Error("Este navegador não permite gravar vídeo. Tente abrir no Chrome ou Edge.");
      recordingRef.current=true;
      const duration=8000;
      const priorSize=new world.three.Vector2();world.renderer.getSize(priorSize);
      const prevAspect=world.camera.aspect;
      const oldAngles=world.mugs.map(g=>g.rotation.y);
      const oldCameraPosition=world.camera.position.clone();
      const oldTarget=world.controls.target.clone();
      let soundContext:AudioContext|null=null;
      let soundSource:AudioBufferSourceNode|null=null;
      let musicNodes:OscillatorNode[]=[];
      let raf=0;
      try{
        world.renderer.setSize(900,900,false);world.camera.aspect=1;world.camera.updateProjectionMatrix();
        // O vídeo é quadrado e a caneca gira: a câmera afasta para a
        // alça caber inteira durante o giro todo (com a câmera da
        // tela ela saía cortada, igual à foto baixada).
        const {kind:recordKind,two:recordTwo}=propsRef.current;
        const recordTall=recordKind!=="porcelana";
        world.controls.target.set(0,0,0);
        world.camera.position.set(0,recordTall?1.05:0.42,recordTwo?(recordTall?10.4:11.7):(recordTall?7.0:6.7));
        world.controls.update();
        const poster=withPoster(format,1080,()=>{});
        const context=poster.getContext("2d");if(!context)throw Error("Não foi possível criar o vídeo.");
        const media=poster.captureStream(30);
        if((narration||soundtrack)&&typeof AudioContext!=="undefined") {
          soundContext=new AudioContext();await soundContext.resume();
          const destination=soundContext.createMediaStreamDestination();
          if(narration) {
            const buffer=await soundContext.decodeAudioData(await narration.arrayBuffer());
            soundSource=soundContext.createBufferSource();soundSource.buffer=buffer;
            const gain=soundContext.createGain();gain.gain.value=1;soundSource.connect(gain).connect(destination);
          }
          if(soundtrack) {
            // Original short chime: light arpeggio plus soft harmony, synthesized locally.
            const notes=[523.25,659.25,783.99,659.25,587.33,698.46,880,783.99,659.25,783.99,987.77,880,783.99,659.25,587.33,523.25];
            const firstBeat=soundContext.currentTime+.08;
            notes.forEach((frequency,i)=>{
              const osc=soundContext!.createOscillator(),volume=soundContext!.createGain();
              const when=firstBeat+i*.49;
              osc.type="sine";osc.frequency.value=frequency;
              volume.gain.setValueAtTime(0,when);
              volume.gain.linearRampToValueAtTime(.023,when+.035);
              volume.gain.exponentialRampToValueAtTime(.0001,when+.44);
              osc.connect(volume).connect(destination);musicNodes.push(osc);
              osc.start(when);osc.stop(when+.46);
            });
          }
          destination.stream.getAudioTracks().forEach(track=>media.addTrack(track));
        }
        const recorder=new MediaRecorder(media,{mimeType:mime,videoBitsPerSecond:4_200_000});
        const chunks:BlobPart[]=[];
        const done=new Promise<Blob>((resolve,reject)=>{
          recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
          recorder.onerror=()=>reject(Error("Não foi possível gravar o vídeo."));
          recorder.onstop=()=>resolve(new Blob(chunks,{type:mime.split(";")[0] ?? "video/webm"}));
        });
        const start=performance.now();
        const frame=(now:number)=>{
          const progress=Math.min(1,(now-start)/duration);
          world.mugs.forEach((group,index)=>{group.rotation.y=oldAngles[index]!+progress*Math.PI*2;});
          paintPoster(context,poster.width,poster.height,propsRef.current.scene,backgroundImageRef.current);
          drawThree(context,poster.width,poster.height);
          onProgress(Math.round(progress*100));
          if(progress<1)raf=requestAnimationFrame(frame);
          else if(recorder.state!=="inactive")recorder.stop();
        };
        recorder.start(250);soundSource?.start();
        raf=requestAnimationFrame(frame);
        return await done;
      } finally {
        cancelAnimationFrame(raf);try{soundSource?.stop();}catch{}musicNodes.forEach(osc=>{try{osc.stop();}catch{}});
        if(soundContext)void soundContext.close();
        world.mugs.forEach((g,i)=>g.rotation.y=oldAngles[i]!);
        world.camera.position.copy(oldCameraPosition);
        world.controls.target.copy(oldTarget);
        world.renderer.setSize(priorSize.x,priorSize.y,false);world.camera.aspect=prevAspect;world.camera.updateProjectionMatrix();
        world.controls.update();
        recordingRef.current=false;
      }
    },
  }));

  useEffect(()=>{
    backgroundImageRef.current=null;
    if(!props.backgroundUrl)return;
    let cancelled=false;
    const img=new Image();
    img.onload=()=>{if(!cancelled)backgroundImageRef.current=img;};
    img.src=props.backgroundUrl;
    return()=>{cancelled=true;};
  },[props.backgroundUrl]);

  useEffect(()=>{
    const host=hostRef.current;if(!host)return;
    let stopped=false,frame=0,observer:ResizeObserver|null=null;
    // Reserva 2D quando o WebGL não abre neste dispositivo: desenha a
    // caneca com a arte no canvas 2D em vez de deixar o painel em branco.
    const startFallback=()=>{
      if(stopped)return;
      const canvas=document.createElement("canvas");
      host.appendChild(canvas);
      const ctx=canvas.getContext("2d");
      if(!ctx){
        // Nem o 2D abriu: avisa com texto escuro, legível no fundo claro.
        const note=document.createElement("p");
        note.textContent="A visualização da caneca não abriu neste dispositivo. Tente abrir no Chrome ou Edge.";
        note.style.cssText="color:#4b3358;padding:24px 18px;font:700 14px Manrope,sans-serif;text-align:center";
        host.appendChild(note);
        return;
      }
      const fb:FallbackWorld={
        canvas,
        angle:0,
        zoom:1.125,
        draw:()=>{},
        drawInto:(c,w,h)=>paintFallbackProduct(c,w,h,{kind:propsRef.current.kind,colors:propsRef.current.colors,art:artImageRef.current,angle:0,
          // Na foto salva o zoom da tela é limitado para a alça nunca
          // sair cortada: com o zoom cheio da pré-visualização a
          // borda de fora da alça passava da largura da foto.
          zoom:Math.min(fb.zoom,propsRef.current.two?0.98:1.1),
          two:propsRef.current.two,photo:photoImageRef.current,photoTwo:photoTwoImageRef.current,printWidthCm:propsRef.current.printWidthCm,diameterCm:propsRef.current.diameterCm,printHeightCm:propsRef.current.printHeightCm,bodyHeightCm:propsRef.current.bodyHeightCm}),
      };
      fb.draw=()=>{
        const dpr=Math.min(2,window.devicePixelRatio||1),w=host.clientWidth,h=host.clientHeight;
        if(!w||!h)return;
        if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+"px";canvas.style.height=h+"px";}
        ctx.setTransform(dpr,0,0,dpr,0,0);
        ctx.clearRect(0,0,w,h);
        paintFallbackProduct(ctx,w,h,{kind:propsRef.current.kind,colors:propsRef.current.colors,art:artImageRef.current,angle:fb.angle,zoom:fb.zoom,two:propsRef.current.two,photo:photoImageRef.current,photoTwo:photoTwoImageRef.current,printWidthCm:propsRef.current.printWidthCm,diameterCm:propsRef.current.diameterCm,printHeightCm:propsRef.current.printHeightCm,bodyHeightCm:propsRef.current.bodyHeightCm});
      };
      fallbackRef.current=fb;
      observer=new ResizeObserver(fb.draw);observer.observe(host);
      let oldX:number|null=null;
      canvas.addEventListener("pointerdown",e=>{oldX=e.clientX;canvas.setPointerCapture(e.pointerId)});
      canvas.addEventListener("pointermove",e=>{if(oldX===null)return;fb.angle+=(e.clientX-oldX)*.015;oldX=e.clientX;fb.draw()});
      canvas.addEventListener("pointerup",()=>oldX=null);
      canvas.addEventListener("pointercancel",()=>oldX=null);
      canvas.addEventListener("wheel",e=>{e.preventDefault();fb.zoom=Math.max(.6,Math.min(2.2,fb.zoom*(e.deltaY<0?1.1:.9)));fb.draw()},{passive:false});
      const tick=()=>{if(stopped)return;frame=requestAnimationFrame(tick);if(propsRef.current.spinning){fb.angle+=.008;fb.draw();}};tick();fb.draw();
    };
    const init=async()=>{
      let THREE:ThreeLib;
      let OrbitControls:typeof import("three/addons/controls/OrbitControls.js").OrbitControls;
      let RoomEnvironment:typeof import("three/addons/environments/RoomEnvironment.js").RoomEnvironment;
      let RectAreaLightUniformsLib:typeof import("three/addons/lights/RectAreaLightUniformsLib.js").RectAreaLightUniformsLib;
      try{
        THREE=await import("three");
        [{OrbitControls},{RoomEnvironment},{RectAreaLightUniformsLib}]=await Promise.all([
          import("three/addons/controls/OrbitControls.js"),
          import("three/addons/environments/RoomEnvironment.js"),
          import("three/addons/lights/RectAreaLightUniformsLib.js"),
        ]);
      }catch{startFallback();return;}
      if(stopped)return;
      let renderer:import("three").WebGLRenderer;
      try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});}
      catch{startFallback();return;}
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
      // Keep uploaded artwork in its original sRGB color values. Tone mapping
      // was compressing highlights and making pale prints look almost white.
      renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.toneMappingExposure=1;
      host.appendChild(renderer.domElement);
      const scene=new THREE.Scene();
      const pmrem=new THREE.PMREMGenerator(renderer);const room=new RoomEnvironment();const env=pmrem.fromScene(room,.05).texture;
      scene.environment=env;room.dispose();pmrem.dispose();
      // Softer studio lights reveal the artwork without blowing out its whites.
      // The porcelain remains glossy through its physical clearcoat material.
      scene.add(new THREE.HemisphereLight(0xffffff,0xb8abc0,.38));
      const key=new THREE.DirectionalLight(0xffffff,.82);key.position.set(-4,7,6);scene.add(key);
      const edge=new THREE.DirectionalLight(0xe5d5fa,.28);edge.position.set(5,3,-5);scene.add(edge);
      const fill=new THREE.DirectionalLight(0xffffff,.16);fill.position.set(3,1,6);scene.add(fill);
      // Softboxes create visible porcelain highlights without overexposing
      // the printed artwork or washing out pastel colors.
      RectAreaLightUniformsLib.init();
      const leftSoftbox=new THREE.RectAreaLight(0xffffff,2.2,1.5,4.2);
      leftSoftbox.position.set(-3.2,1.4,3.5);leftSoftbox.lookAt(0,0,0);scene.add(leftSoftbox);
      const rightSoftbox=new THREE.RectAreaLight(0xffffff,1.5,1.1,3.8);
      rightSoftbox.position.set(3.1,1.1,2.8);rightSoftbox.lookAt(0,0,0);scene.add(rightSoftbox);
      const topSoftbox=new THREE.RectAreaLight(0xffffff,1.8,3.4,1.2);
      topSoftbox.position.set(0,3.8,1.1);topSoftbox.lookAt(0,0,0);scene.add(topSoftbox);
      const camera=new THREE.PerspectiveCamera(36,1,.1,100);camera.position.set(0,0.38,5.6);
      const controls=new OrbitControls(camera,renderer.domElement);controls.enablePan=false;controls.enableDamping=true;controls.minDistance=5;controls.maxDistance=12;controls.target.set(0,0,0);controls.update();controls.saveState();
      worldRef.current={three:THREE,renderer,scene,camera,controls,mugs:[],ceramic:[],environment:env,disposeEnv:()=>env.dispose()};
      const resize=()=>{if(!host.clientWidth||!host.clientHeight)return;const width=host.clientWidth,height=host.clientHeight;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();};
      observer=new ResizeObserver(resize);observer.observe(host);resize();
      rebuild();updateTexture();
      const tick=()=>{if(stopped)return;frame=requestAnimationFrame(tick);const w=worldRef.current;if(!w)return;
        if(propsRef.current.spinning&&!recordingRef.current)w.mugs.forEach(g=>g.rotation.y+=.006);
        controls.update();if(!recordingRef.current)renderer.render(scene,camera);
      };tick();
    };
    void init();
    return()=>{stopped=true;cancelAnimationFrame(frame);observer?.disconnect();const w=worldRef.current;worldRef.current=null;
      fallbackRef.current=null;
      if(w){w.controls.dispose();w.texture?.dispose();w.disposeEnv?.();w.mugs.forEach(group=>{group.traverse(obj=>{if(obj instanceof w.three.Mesh)obj.geometry.dispose();});(group.userData["shadowMap"] as import("three").Texture|undefined)?.dispose();(group.userData["shadowMaterial"] as import("three").Material|undefined)?.dispose();});w.renderer.dispose();w.renderer.forceContextLoss();w.renderer.domElement.remove();}
      host.replaceChildren();
    };
  },[]);

  const rebuild=()=>{
    const w=worldRef.current;if(!w)return;
    for(const group of w.mugs){w.scene.remove(group);group.traverse(obj=>{if(obj instanceof w.three.Mesh)obj.geometry.dispose();});(group.userData["shadowMap"] as import("three").Texture|undefined)?.dispose();(group.userData["shadowMaterial"] as import("three").Material|undefined)?.dispose();}
    for(const material of w.ceramic){material.body.dispose();material.handle.dispose();material.interior.dispose();material.rim.dispose();}
    w.mugs=[];w.ceramic=[];
    const {kind,two,colors}=propsRef.current;
    for(let i=0;i<(two?2:1);i++){
      const {group,materials}=createMug(w.three,kind,colors);
      group.position.x=two?(i===0?-1.75:1.75):0;
      group.position.z=two?(i===0?0.15:-0.15):0;
      // Posição de descanso: alça do lado, visível, como quando para.
      group.rotation.y=restRotation(kind,two,i);
      if(two)group.scale.setScalar(.90);
      w.scene.add(group);w.mugs.push(group);w.ceramic.push(materials);
    }
    const aspect=(hostRef.current?.clientWidth??600)/Math.max(1,hostRef.current?.clientHeight??350);
    const tall=kind!=="porcelana";
    w.camera.position.set(0,tall?1.05:0.38,previewCameraZ(kind,two,aspect));
    w.controls.target.set(0,0,0);w.controls.update();
    updateColors();updateTexture();
  };

  const updateColors=()=>{
    const w=worldRef.current;if(!w)return;const c=propsRef.current.colors;
    w.ceramic.forEach(m=>{
      m.handle.color.set(c.handle);m.rim.color.set(c.rim);m.interior.color.set(c.interior);
    });
  };

  const updateTexture=()=>{
    const w=worldRef.current;if(!w)return;
    const {artUrl,colors,kind,printWidthCm,printHeightCm,bodyHeightCm,diameterCm}=propsRef.current;
    const requestId=++loadingRef.current;
    const paint=(image?:HTMLImageElement)=>{
      if(requestId!==loadingRef.current||worldRef.current!==w)return;
      // A sharper wrap texture matters when the user exports a 2400 px photo.
      // Respect older GPUs that cannot allocate the full 3072 px texture.
      const textureWidth=Math.min(3072,w.renderer.capabilities.maxTextureSize);
      const canvas=document.createElement("canvas");canvas.width=textureWidth;canvas.height=textureWidth/2;
      const ctx=canvas.getContext("2d");if(!ctx)return;
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
      // White porcelain should read as clean neutral white, not pink-grey.
      // Other product bodies retain their previous base-color treatment.
      ctx.fillStyle=colors.body.toLowerCase()==="#ffffff"?(kind==="porcelana"?"#ffffff":"#f7f4f6"):colors.body;
      ctx.fillRect(0,0,canvas.width,canvas.height);
      if(image){
        // A faixa da arte dá a volta inteira: começa logo depois da
        // folga da alça (+X / UV u=.25) e cruza a costura U=0/1 (a
        // frente). Mantém a largura verdadeira da arte em relação à
        // circunferência da caneca.
        const wrap=kind==="porcelana"?porcelainWrapLayout(printWidthCm,diameterCm):null;
        const coverage=wrap?.coverage??(kind==="squeeze"?1:kind==="copo"?.82:kind==="garrafa"?Math.min(1,printWidthCm/(Math.PI*diameterCm)):.77);
        const artWidth=canvas.width*coverage;
        // These heights are proportional to the texture, never fixed pixels:
        // at 3072px the old 780px bottle image covered only half the body.
        // On the bottle, artwork now reaches both edges of its printable barrel.
        // Porcelana: a arte cobre o cilindro TODO, de cima a baixo,
        // sem faixinha branca. O cilindro do modelo tem 2,78 de altura
        // para ~2,0 de diâmetro, ou seja ~11,4 cm na escala da caneca
        // real (8,2 cm de diâmetro). A altura de impressão (9 cm) só
        // define a escala dos motivos (printBandHeight, abaixo): a
        // imagem desenhada continua do mesmo tamanho e na mesma
        // posição, e o recorte da textura é que abre até as bordas,
        // mostrando mais arte em cima e embaixo sem esticar nada.
        const modelBodyHeightCm=bodyHeightCm>0?2.78*(diameterCm/2.005):0;
        const printBandHeight=kind==="porcelana"&&modelBodyHeightCm>0
          ?canvas.height*Math.min(1,printHeightCm/modelBodyHeightCm)
          :canvas.height;
        const artHeight=kind==="copo"?canvas.height*(760/1024):canvas.height;
        const y=(canvas.height-artHeight)/2;
        const left=wrap?wrap.startU*canvas.width:canvas.width*.75-artWidth/2;
        ctx.save();
        // Preserve the original colors of portraits, skin and digital papers.
        // Artificial contrast/saturation turned real photos orange and harsh.
        // Lighting and the porcelain material supply gloss, not a bitmap filter.
        ctx.filter = "none";
        if (kind === "porcelana" && wrap) {
          // Arte grande de novo também no 3D: desenha a textura ampliada
          // IGUAL nos dois eixos, centrada no corpo — o meio da arte
          // cobre a caneca toda sem deformar. Ampliar só a largura
          // (como antes) esticava os motivos na horizontal. A altura
          // desenhada parte da faixa de impressão (printBandHeight),
          // não da textura inteira: assim os motivos ficam do mesmo
          // tamanho e a arte só aparece mais em cima e embaixo. Se a
          // arte de impressão for baixa demais para alcançar o corpo
          // inteiro, o zoom sobe igual nos dois eixos até cobrir.
          // A faixa cruza a costura, então pinta em duas partes
          // (a parte principal e a parte que volta para o começo), cada
          // uma recortada na sua faixa, para a emenda não vazar arte
          // para a folguinha da alça.
          const coverZoom = modelBodyHeightCm>0
            ? Math.max(PORCELAIN_ART_ZOOM, modelBodyHeightCm / Math.max(1, printHeightCm))
            : PORCELAIN_ART_ZOOM;
          const drawW = artWidth * coverZoom;
          const drawH = printBandHeight * coverZoom;
          const bandCenterX = (wrap.startU + wrap.coverage / 2) * canvas.width;
          const drawX = bandCenterX - drawW / 2;
          const drawY = y + artHeight / 2 - drawH / 2;
          ctx.beginPath();
          ctx.rect(left, y, artWidth, artHeight);
          ctx.clip();
          ctx.drawImage(image, drawX, drawY, drawW, drawH);
          ctx.restore();
          ctx.save();
          ctx.filter = "none";
          ctx.beginPath();
          ctx.rect(left - canvas.width, y, artWidth, artHeight);
          ctx.clip();
          ctx.drawImage(image, drawX - canvas.width, drawY, drawW, drawH);
          ctx.restore();
        } else {
          ctx.drawImage(image, left, y, artWidth, artHeight);
          ctx.drawImage(image, left - canvas.width, y, artWidth, artHeight);
          ctx.drawImage(image, left + canvas.width, y, artWidth, artHeight);
          ctx.restore();
        }
      }
      // Do not paint white reflection streaks into the artwork texture:
      // they fade pinks, lilacs and other light colors. Gloss comes from the
      // porcelain clearcoat and studio reflections in the 3D material instead.
      if(!image){
        const reflection=ctx.createLinearGradient(0,0,canvas.width,0);
        reflection.addColorStop(0,"#ffffff20");
        reflection.addColorStop(.08,"#ffffff38");
        reflection.addColorStop(.19,"#30233b12");
        reflection.addColorStop(.36,"#170c2618");
        reflection.addColorStop(.57,"#ffffff28");
        reflection.addColorStop(.76,"#21172e10");
        reflection.addColorStop(.92,"#ffffff38");
        reflection.addColorStop(1,"#ffffff20");
        ctx.fillStyle=reflection;ctx.fillRect(0,0,canvas.width,canvas.height);
      }
      const tex=new w.three.CanvasTexture(canvas);tex.colorSpace=w.three.SRGBColorSpace;tex.anisotropy=w.renderer.capabilities.getMaxAnisotropy();
      w.texture?.dispose();w.texture=tex;
      // Printed artwork must not be lit like white ceramic: direct and
      // environment lighting were washing out pale pinks and lilacs.
      // Render the print through the emissive channel at its original sRGB
      // values, then let the physical clearcoat add only the porcelain gloss.
      w.ceramic.forEach(m=>{
        if(image){
          m.body.map=null;
          m.body.color.set("#000000");
          m.body.emissive.set("#ffffff");
          m.body.emissiveMap=tex;
          m.body.emissiveIntensity=1;
          // Brilho da porcelana também na área da arte, mas suave: o
          // reflexo forte do ambiente lavava as cores e a arte ficava
          // com cor diferente da do editor. A arte continua no canal
          // emissivo, com as cores originais, e o verniz dá o brilho.
          m.body.envMapIntensity=0.45;
          m.body.roughness=0.14;
          m.body.clearcoat=1;
          m.body.clearcoatRoughness=0.035;
        }else{
          m.body.map=tex;
          m.body.emissiveMap=null;
          m.body.emissive.set("#000000");
          m.body.emissiveIntensity=0;
          m.body.color.set(colors.body);
          m.body.envMapIntensity=1.8;
          m.body.roughness=0.055;
          m.body.clearcoat=1;
          m.body.clearcoatRoughness=0.012;
        }
        m.body.needsUpdate=true;
      });
    };
    if(!artUrl){paint();return;}
    const image=new Image();image.onload=()=>paint(image);image.onerror=()=>paint();image.src=artUrl;
  };

  // A arte da reserva 2D: carrega a mesma imagem do mockup 3D.
  useEffect(()=>{
    const url=props.artUrl;
    if(!url){artImageRef.current=null;fallbackRef.current?.draw();return;}
    const img=new Image();
    img.onload=()=>{artImageRef.current=img;fallbackRef.current?.draw();};
    img.onerror=()=>{artImageRef.current=null;fallbackRef.current?.draw();};
    img.src=url;
  },[props.artUrl]);

  // As fotos reais da caneca de porcelana para a reserva 2D: quando
  // carregam, a reserva redesenha com a foto no lugar do desenho.
  // (Em PNG, que todo navegador decodifica — o WebP do PR #114 não
  // carregava em algum aparelho e a caneca caía no desenho, com a
  // alça fina e cortada. A foto em PNG é maior, mas é o que garante
  // que a foto real aparece.)
  useEffect(()=>{
    let cancelled=false;
    const loadOnce=(src:string)=>new Promise<HTMLImageElement|null>((resolve)=>{
      const img=new Image();
      img.onload=()=>resolve(img);
      img.onerror=()=>resolve(null);
      img.src=src;
    });
    const load=async(src:string,set:(img:HTMLImageElement|null)=>void)=>{
      let img=await loadOnce(src);
      // Se der erro, tenta carregar de novo uma vez: a foto real
      // tem que aparecer — sem ela, a caneca cai no desenho.
      if(!img)img=await loadOnce(src);
      if(!cancelled){set(img);fallbackRef.current?.draw();}
    };
    photoReadyRef.current=Promise.all([
      load(MUG_PHOTO_SINGLE,(img)=>{photoImageRef.current=img;}),
      load(MUG_PHOTO_TWO,(img)=>{photoTwoImageRef.current=img;}),
    ]).then(()=>{});
    return()=>{cancelled=true;};
  },[]);

  useEffect(()=>{rebuild();fallbackRef.current?.draw();},[props.kind,props.two]);
  useEffect(()=>{updateTexture();fallbackRef.current?.draw();},[props.artUrl,props.colors.body,props.printWidthCm,props.printHeightCm,props.bodyHeightCm,props.diameterCm]);
  useEffect(()=>{updateColors();fallbackRef.current?.draw();},[props.colors]);

  return <div ref={hostRef} className="wm2-product-canvas" role="img" aria-label="Mockup giratório de produto brilhante com a arte aplicada"/>;
});
