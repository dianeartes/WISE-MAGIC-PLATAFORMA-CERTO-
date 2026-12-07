import React, { useState, useMemo, useEffect, useRef } from "react";
import { jsPDF } from "jspdf";
import { motion, AnimatePresence } from "motion/react";
import {
  Scissors,
  FileDown,
  Box,
  Info,
  Settings2,
  Printer,
  Smartphone,
  Monitor,
  Apple,
  LogOut,
  HelpCircle,
  X,
  AlertTriangle,
  Menu,
  PlusCircle,
  Copy,
  Trash2,
  Maximize,
  FlipHorizontal,
  RotateCw,
  Layers,
  Sparkles,
  Check,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  Lock,
  Unlock,
  RotateCcw as ResetIcon,
  Download,
  FileArchive,
  FolderArchive,
  LayoutGrid,
  Columns,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { KitDigitalControls, ElementControls, LayerControls, Layer } from "./components/LayerControls";
import { downloadCleanProjectZip } from "./utils/zipExporter";
import { DrivePickerModal } from "@/components/studio/DrivePickerModal";
import type { DriveItem } from "@/lib/drive/driveStorage";
import box1Img from "./assets/images/box1_real.jpg";
import box2Img from "./assets/images/box2_real.jpg";
import appLogoImg from "./assets/images/logo_calculadora_box_1790880442130.jpg";

// Firebase Imports
import { auth, googleProvider, db } from "./lib/firebase";
import { signInWithPopup, signInWithRedirect, signOut, browserPopupRedirectResolver } from "firebase/auth";
import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { useAuth, FirebaseProvider } from "./components/FirebaseProvider";
import { AdminPanel } from "./components/AdminPanel";
import { FinancialPanel } from "./components/FinancialPanel";

export interface MoldPoint {
  x: number;
  y: number;
}

export function getMoldPoints(
  larguraTotal: number,
  alturaTotal: number,
  aComp: number,
  pComp: number,
  moldeMetade: boolean,
  caixa?: number,
  hTopoBase?: number,
  hFundo?: number,
  hFrente?: number
): MoldPoint[] {
  if (larguraTotal <= 0 || alturaTotal <= 0) {
    return [];
  }

  const c = caixa !== undefined ? caixa : pComp / 2;
  const topo = hTopoBase !== undefined ? hTopoBase : pComp / 2;
  const frente = hFrente !== undefined ? hFrente : aComp;
  const fundo = hFundo !== undefined ? hFundo : pComp;

  const x0 = 0;
  const x1 = c; // Recuo lateral onde entra a frente e as costas (caixa de leite)
  const x2 = Math.max(x1, larguraTotal - c); // Lado direito recuado
  const x3 = larguraTotal; // Largura total (faixa superior, fundo e base)

  const y0 = 0;
  const y1 = topo; // Fim da ponta superior (zíper/topo)
  const y2 = y1 + frente; // Fim da frente / início do fundo
  const y3 = y2 + fundo; // Fim do fundo / início das costas
  const y4 = y3 + frente; // Fim das costas / início da ponta inferior
  const y5 = y4 + topo; // Fim da ponta inferior (garante que ponta superior e inferior tenham exatamente o mesmo tamanho)

  if (moldeMetade) {
    const yMeio = y2 + fundo / 2; // Linha de dobra no meio do fundo
    return [
      { x: x0, y: y0 }, // 1. Topo esquerdo
      { x: x3, y: y0 }, // 2. Topo direito
      { x: x3, y: y1 }, // 3. Fim faixa superior direita
      { x: x2, y: y1 }, // 4. Entra lateral frente direita
      { x: x2, y: y2 }, // 5. Lateral frente direita
      { x: x3, y: y2 }, // 6. Sai no fundo direito
      { x: x3, y: yMeio }, // 7. Linha de dobra direita
      { x: x0, y: yMeio }, // 8. Linha de dobra esquerda
      { x: x0, y: y2 }, // 9. Lateral fundo esquerdo
      { x: x1, y: y2 }, // 10. Entra lateral frente esquerda
      { x: x1, y: y1 }, // 11. Lateral frente esquerda
      { x: x0, y: y1 }, // 12. Sai na faixa superior esquerda
    ];
  }

  return [
    { x: x0, y: y0 }, // 1. Topo esquerdo
    { x: x3, y: y0 }, // 2. Topo direito
    { x: x3, y: y1 }, // 3. Fim faixa superior direita
    { x: x2, y: y1 }, // 4. Entra na lateral frente direita
    { x: x2, y: y2 }, // 5. Lateral frente direita
    { x: x3, y: y2 }, // 6. Sai no fundo direito
    { x: x3, y: y3 }, // 7. Lateral fundo direito
    { x: x2, y: y3 }, // 8. Entra na lateral costas direita
    { x: x2, y: y4 }, // 9. Lateral costas direita
    { x: x3, y: y4 }, // 10. Sai na faixa inferior direita
    { x: x3, y: y5 }, // 11. Base inferior direita
    { x: x0, y: y5 }, // 12. Base inferior esquerda
    { x: x0, y: y4 }, // 13. Início faixa inferior esquerda
    { x: x1, y: y4 }, // 14. Entra na lateral costas esquerda
    { x: x1, y: y3 }, // 15. Lateral costas esquerda
    { x: x0, y: y3 }, // 16. Sai no fundo esquerdo
    { x: x0, y: y2 }, // 17. Lateral fundo esquerdo
    { x: x1, y: y2 }, // 18. Entra na lateral frente esquerda
    { x: x1, y: y1 }, // 19. Lateral frente esquerda
    { x: x0, y: y1 }, // 20. Sai na faixa superior esquerda
  ];
}

// Modelo 2: Gabarito com 4 pontas (cantos) e cortes centrais no meio (Foto 1, 2 e 3)
export function getMoldPointsBox2(
  larguraTotal: number,
  alturaTotal: number,
  pontasLargura: number,
  pontasAltura: number,
  meioLargura: number,
  meioAltura: number,
  moldeMetade: boolean = false
): MoldPoint[] {
  if (larguraTotal <= 0 || alturaTotal <= 0) {
    return [];
  }

  const W = larguraTotal;
  const H = alturaTotal;
  const pw = Math.max(0, Math.min(pontasLargura, W / 2));
  const ph = Math.max(0, Math.min(pontasAltura, H / 2));
  const mw = Math.max(0, Math.min(meioLargura, W / 2));
  const mh = Math.max(0, Math.min(meioAltura, H));

  const yCenter = H / 2;
  const yMeioTop = Math.max(ph, yCenter - mh / 2);
  const yMeioBottom = Math.min(H - ph, yCenter + mh / 2);

  if (moldeMetade) {
    return [
      { x: pw, y: 0 },
      { x: W - pw, y: 0 },
      { x: W - pw, y: ph },
      { x: W, y: ph },
      { x: W, y: yMeioTop },
      { x: W - mw, y: yMeioTop },
      { x: W - mw, y: yCenter },
      { x: mw, y: yCenter },
      { x: mw, y: yMeioTop },
      { x: 0, y: yMeioTop },
      { x: 0, y: ph },
      { x: pw, y: ph },
    ];
  }

  return [
    { x: pw, y: 0 }, // 1. Topo esquerdo interno
    { x: W - pw, y: 0 }, // 2. Topo direito interno
    { x: W - pw, y: ph }, // 3. Desce ponta direita
    { x: W, y: ph }, // 4. Abre lateral direita superior
    { x: W, y: yMeioTop }, // 5. Desce até corte do meio direito
    { x: W - mw, y: yMeioTop }, // 6. Entra corte do meio direito
    { x: W - mw, y: yMeioBottom }, // 7. Desce corte do meio direito
    { x: W, y: yMeioBottom }, // 8. Sai corte do meio direito
    { x: W, y: H - ph }, // 9. Desce até ponta inferior direita
    { x: W - pw, y: H - ph }, // 10. Entra ponta inferior direita
    { x: W - pw, y: H }, // 11. Desce base inferior direita
    { x: pw, y: H }, // 12. Base inferior esquerda
    { x: pw, y: H - ph }, // 13. Sobe ponta inferior esquerda
    { x: 0, y: H - ph }, // 14. Abre lateral esquerda inferior
    { x: 0, y: yMeioBottom }, // 15. Sobe até corte do meio esquerdo
    { x: mw, y: yMeioBottom }, // 16. Entra corte do meio esquerdo
    { x: mw, y: yMeioTop }, // 17. Sobe corte do meio esquerdo
    { x: 0, y: yMeioTop }, // 18. Sai corte do meio esquerdo
    { x: 0, y: ph }, // 19. Sobe até ponta superior esquerda
    { x: pw, y: ph }, // 20. Entra ponta superior esquerda
  ];
}

// Ordenação segura para renderização das camadas: papéis primeiro (com o fundo no meio sobrepondo a emenda), elementos por cima
export const sortLayersForRender = (layers: Layer[], isMoldeMetade: boolean = false): Layer[] => {
  const filtered = isMoldeMetade
    ? layers.filter(
        (l) =>
          l.kind !== "paper_bottom" &&
          l.kind !== "paper_fundo_bottom" &&
          !(l.kind === "element" && l.y > 0.5)
      )
    : layers;

  return [...filtered].sort((a, b) => {
    const getWeight = (l: Layer) => {
      if (l.kind === "paper_top") return 1;
      if (l.kind === "paper_bottom") return 2;
      if (l.kind === "paper_fundo_top") return 3;
      if (l.kind === "paper_fundo_bottom") return 4;
      if (l.kind === "paper_fundo") return 5; // Fundo desenhado sobre a junta superior/inferior para 0% de falha branca
      return 10; // Elementos PNG por cima de tudo
    };
    return getWeight(a) - getWeight(b);
  });
};

const renderClippedMoldCanvas = async (
  moldPoints: MoldPoint[],
  larguraTotal: number,
  hFinal: number,
  layers: Layer[],
  isMoldeMetade: boolean = false
): Promise<string | null> => {
  if (!layers || layers.length === 0 || !moldPoints || moldPoints.length === 0) return null;

  // Resolução calibrada para alta nitidez fotográfica (165 DPI) e geração ultra-rápida (menos de 1 segundo)
  const pxPerCm = 65;
  const w = Math.max(10, Math.round(larguraTotal * pxPerCm));
  const h = Math.max(10, Math.round(hFinal * pxPerCm));
  const fullH = isMoldeMetade ? hFinal * 2 : hFinal;

  // Canvas onde as camadas de arte são desenhadas
  const artCanvas = document.createElement("canvas");
  artCanvas.width = w;
  artCanvas.height = h;
  const artCtx = artCanvas.getContext("2d");
  if (!artCtx) return null;

  artCtx.imageSmoothingEnabled = true;
  artCtx.imageSmoothingQuality = "high";

  // 1. Carregar todas as imagens em PARALELO simultâneo com timeout de segurança
  const sortedLayers = sortLayersForRender(layers, isMoldeMetade);
  const loadedLayers = await Promise.all(
    sortedLayers.map((layer) => {
      if (!layer || !layer.src) return Promise.resolve({ layer, img: null });
      return new Promise<{ layer: Layer; img: HTMLImageElement | null }>((resolve) => {
        const img = new Image();
        if (layer.src.startsWith("http://") || layer.src.startsWith("https://")) {
          img.crossOrigin = "anonymous";
        }
        let finished = false;
        const done = (result: HTMLImageElement | null) => {
          if (!finished) {
            finished = true;
            resolve({ layer, img: result });
          }
        };
        const timer = setTimeout(() => done(null), 3500); // 3.5s timeout de segurança para nunca travar
        img.onload = () => {
          clearTimeout(timer);
          done(img);
        };
        img.onerror = () => {
          clearTimeout(timer);
          done(null);
        };
        img.src = layer.src;
      });
    })
  );

  // 2. Desenhar as camadas já decodificadas na memória RAM
  for (const { layer, img } of loadedLayers) {
    if (!layer || !img) continue;
    artCtx.save();
    const centerX = (larguraTotal / 2 + layer.x) * pxPerCm;
    const centerY = (fullH / 2 + layer.y) * pxPerCm;
    const drawW = (layer.w || 10) * pxPerCm;
    const drawH = (layer.h || 10) * pxPerCm;

    artCtx.translate(centerX, centerY);
    if (layer.r) {
      artCtx.rotate((layer.r * Math.PI) / 180);
    }
    artCtx.scale(layer.flipX ? -1 : 1, layer.flipY ? -1 : 1);
    artCtx.globalAlpha = layer.opacity !== undefined ? layer.opacity : 1;

    const natW = img.naturalWidth || img.width || 1;
    const natH = img.naturalHeight || img.height || 1;

    // Faca de Recorte (Crop nos 4 lados)
    const cropT = (layer.cropTop || 0) / 100;
    const cropB = (layer.cropBottom || 0) / 100;
    const cropL = (layer.cropLeft || 0) / 100;
    const cropR = (layer.cropRight || 0) / 100;

    if (cropT > 0 || cropB > 0 || cropL > 0 || cropR > 0) {
      const clipX = -drawW / 2 + drawW * cropL;
      const clipY = -drawH / 2 + drawH * cropT;
      const clipW = Math.max(1, drawW * (1 - cropL - cropR));
      const clipH = Math.max(1, drawH * (1 - cropT - cropB));
      artCtx.beginPath();
      artCtx.rect(clipX, clipY, clipW, clipH);
      artCtx.clip();
    }

    if (layer.lockAspect === false) {
      artCtx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    } else if (layer.kind === "element") {
      const imgAspect = natW / natH;
      const targetAspect = drawW / drawH;
      let renderW = drawW;
      let renderH = drawH;
      if (imgAspect > targetAspect) {
        renderH = drawW / imgAspect;
      } else {
        renderW = drawH * imgAspect;
      }
      artCtx.drawImage(img, -renderW / 2, -renderH / 2, renderW, renderH);
    } else if (layer.repeat !== false) {
      const scaleFactor = (layer.scale || 100) / 100;
      const baseDim = 15 * pxPerCm;
      const imgAspect = natW / natH;
      const tileW = Math.max(8, Math.round(baseDim * scaleFactor));
      const tileH = Math.max(8, Math.round((baseDim * scaleFactor) / imgAspect));

      const tileCanvas = document.createElement("canvas");
      tileCanvas.width = tileW;
      tileCanvas.height = tileH;
      const tileCtx = tileCanvas.getContext("2d");
      if (tileCtx) {
        tileCtx.imageSmoothingEnabled = true;
        tileCtx.imageSmoothingQuality = "high";
        tileCtx.drawImage(img, 0, 0, tileW, tileH);
        const pattern = artCtx.createPattern(tileCanvas, "repeat");
        if (pattern) {
          artCtx.fillStyle = pattern;
          artCtx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
        } else {
          artCtx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        }
      } else {
        artCtx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      }
    } else {
      const imgAspect = natW / natH;
      const targetAspect = drawW / drawH;

      let sx = 0;
      let sy = 0;
      let sWidth = natW;
      let sHeight = natH;

      if (imgAspect > targetAspect) {
        sWidth = natH * targetAspect;
        sx = (natW - sWidth) / 2;
      } else {
        sHeight = natW / targetAspect;
        sy = (natH - sHeight) / 2;
      }

      artCtx.drawImage(
        img,
        sx,
        sy,
        sWidth,
        sHeight,
        -drawW / 2,
        -drawH / 2,
        drawW,
        drawH
      );
    }

    artCtx.restore();
  }

  // 3. Recorte rigoroso no formato exato do molde (destination-in elimina tudo fora do molde)
  artCtx.globalCompositeOperation = "destination-in";
  artCtx.beginPath();
  moldPoints.forEach((p, i) => {
    const px = p.x * pxPerCm;
    const py = p.y * pxPerCm;
    if (i === 0) artCtx.moveTo(px, py);
    else artCtx.lineTo(px, py);
  });
  artCtx.closePath();
  artCtx.fillStyle = "#000000";
  artCtx.fill();

  // 4. Traçado nítido do molde com transparência preservada (#5D4037)
  artCtx.globalCompositeOperation = "source-over";
  artCtx.beginPath();
  moldPoints.forEach((p, i) => {
    const px = p.x * pxPerCm;
    const py = p.y * pxPerCm;
    if (i === 0) artCtx.moveTo(px, py);
    else artCtx.lineTo(px, py);
  });
  artCtx.closePath();
  artCtx.strokeStyle = "#5D4037";
  artCtx.lineWidth = Math.max(2, Math.round(0.08 * pxPerCm));
  artCtx.stroke();

  try {
    return artCanvas.toDataURL("image/png");
  } catch (err) {
    console.error("Erro ao converter canvas em dataURL:", err);
    return null;
  }
}

export function MoldesBoxApp({ onClose }: { onClose?: () => void }) {
  return (
    <FirebaseProvider>
      <MoldesBoxAppContent onClose={onClose} />
    </FirebaseProvider>
  );
}

export default MoldesBoxApp;

function MoldesBoxAppContent({ onClose }: { onClose?: () => void }) {
  const {
    user,
    userProfile,
    loading,
    isAdmin,
    isAuthorized,
    error: authError,
  } = useAuth();
  const [activeTab, setActiveTab] = useState<
    "calculator" | "admin" | "financial"
  >("calculator");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [whatsappInput, setWhatsappInput] = useState("");
  const [updatingWhatsapp, setUpdatingWhatsapp] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfLoadingMsg, setPdfLoadingMsg] = useState("");

  // Seleção de Modelo: 'box1' (Clássica) ou 'box2' (4 Pontas & Meio)
  const [tipoModelo, setTipoModelo] = useState<"box1" | "box2">("box1");
  // Tela inicial de boas-vindas para a artesã escolher o modelo
  const [telaInicial, setTelaInicial] = useState<boolean>(true);

  // Limpeza de fotos temporárias salvas anteriormente para garantir que sempre use as fotos oficiais
  useEffect(() => {
    try {
      localStorage.removeItem("custom_box1_img");
      localStorage.removeItem("custom_box2_img");
    } catch {}
  }, []);

  // Initial dimension states - Modelo 1 (Zerados por padrão)
  const [largura, setLargura] = useState("");
  const [altura, setAltura] = useState("");
  const [profundidade, setProfundidade] = useState("");
  const [margem, setMargem] = useState("0");
  const [nome, setNome] = useState("Minha Necessaire");

  // Medidas Modelo 2 (Conforme Foto 1, 2 e 3 da Artesã)
  const [box2Largura, setBox2Largura] = useState("26");
  const [box2Altura, setBox2Altura] = useState("20");
  const [box2PontasLargura, setBox2PontasLargura] = useState("1,57");
  const [box2PontasAltura, setBox2PontasAltura] = useState("1,36");
  const [box2MeioLargura, setBox2MeioLargura] = useState("1,53");
  const [box2MeioAltura, setBox2MeioAltura] = useState("2,49");
  const [box2Margem, setBox2Margem] = useState("0");
  const [box2Nome, setBox2Nome] = useState("Necessaire Box 2");

  const [layers, setLayers] = useState<Layer[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [drivePickerPreset, setDrivePickerPreset] = useState<"full" | "top" | "fundo_top" | "element" | null>(null);

  const [larguraTecido, setLarguraTecido] = useState(140);
  const [comprimentoTecido, setComprimentoTecido] = useState(100);
  const [precoMetro, setPrecoMetro] = useState(25.0);
  const [formatoPapel, setFormatoPapel] = useState<"a4" | "a3" | "custom">(
    "a4"
  );
  const [orientacaoPapel, setOrientacaoPapel] = useState<"p" | "l">("p");
  const [moldeMetade, setMoldeMetade] = useState(false);
  const [mostrarDivisaoA4, setMostrarDivisaoA4] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [showHowToUse, setShowHowToUse] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [isExportingZip, setIsExportingZip] = useState(false);

  const handleDownloadCleanZip = async () => {
    try {
      setIsExportingZip(true);
      await downloadCleanProjectZip();
    } catch (err) {
      console.error("Erro ao gerar ZIP do projeto:", err);
    } finally {
      setIsExportingZip(false);
    }
  };

  // SVG Interactive Dragging & Resizing State
  const [draggingLayerId, setDraggingLayerId] = useState<string | null>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    initialX: number;
    initialY: number;
  } | null>(null);

  const resizingStateRef = useRef<{
    layerId: string;
    corner: "nw" | "ne" | "se" | "sw";
    clientX: number;
    clientY: number;
    initialW: number;
    initialH: number;
    initialScale: number;
    aspectRatio: number;
  } | null>(null);

  const rotatingStateRef = useRef<{
    layerId: string;
    centerScreenX: number;
    centerScreenY: number;
    initialAngle: number;
  } | null>(null);

  const cropDraggingStateRef = useRef<{
    layerId: string;
    clientX: number;
    clientY: number;
    initialCropBottom: number;
    initialH: number;
    rotation: number;
    flipY: boolean;
  } | null>(null);

  const handleSvgPointerDown = (e: React.PointerEvent, layerId: string) => {
    e.stopPropagation();
    try {
      (e.target as Element).setPointerCapture(e.pointerId);
    } catch {}
    setSelectedLayerId(layerId);
    setDraggingLayerId(layerId);
    const layer = layers.find((l) => l.id === layerId);
    if (!layer) return;
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      initialX: layer.x,
      initialY: layer.y,
    };
  };

  const handleResizePointerDown = (
    e: React.PointerEvent,
    layer: Layer,
    corner: "nw" | "ne" | "se" | "sw"
  ) => {
    e.stopPropagation();
    try {
      (e.target as Element).setPointerCapture(e.pointerId);
    } catch {}
    setSelectedLayerId(layer.id);
    const aspect =
      layer.aspectRatio ||
      (layer.w > 0 && layer.h > 0 ? layer.w / layer.h : 1);
    const curScale = layer.scale || 100;
    resizingStateRef.current = {
      layerId: layer.id,
      corner,
      clientX: e.clientX,
      clientY: e.clientY,
      initialW: layer.w,
      initialH: layer.h,
      initialScale: curScale,
      aspectRatio: aspect,
    };
  };

  const handleRotatePointerDown = (e: React.PointerEvent, layer: Layer) => {
    e.stopPropagation();
    try {
      (e.target as Element).setPointerCapture(e.pointerId);
    } catch {}
    setSelectedLayerId(layer.id);

    const svgEl = (e.target as Element).closest("svg");
    if (!svgEl || !resultados.hasDimensions) return;
    const rect = svgEl.getBoundingClientRect();

    const hFinal = moldeMetade
      ? resultados.alturaTotal / 2
      : resultados.alturaTotal;
    const totalSvgW = resultados.larguraTotal + 4;
    const totalSvgH = hFinal + 4;

    const layerSvgCenterX = resultados.larguraTotal / 2 + layer.x;
    const layerSvgCenterY = (moldeMetade ? resultados.alturaTotal / 2 : resultados.alturaTotal / 2) + layer.y;

    const centerScreenX =
      rect.left + ((layerSvgCenterX + 2) / totalSvgW) * rect.width;
    const centerScreenY =
      rect.top + ((layerSvgCenterY + 2) / totalSvgH) * rect.height;

    rotatingStateRef.current = {
      layerId: layer.id,
      centerScreenX,
      centerScreenY,
      initialAngle: layer.r || 0,
    };
  };

  const handleRotateStep = (
    layer: Layer,
    delta: number,
    e?: React.PointerEvent | React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    let newR = Math.round((layer.r || 0) + delta);
    newR = ((newR % 360) + 360) % 360;
    updateLayer(layer.id, { r: newR });
  };

  const handleSetAngle = (
    layer: Layer,
    angle: number,
    e?: React.PointerEvent | React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    updateLayer(layer.id, { r: angle });
  };

  const handleCropBottomPointerDown = (e: React.PointerEvent, layer: Layer) => {
    e.stopPropagation();
    try {
      (e.target as Element).setPointerCapture(e.pointerId);
    } catch {}
    setSelectedLayerId(layer.id);
    cropDraggingStateRef.current = {
      layerId: layer.id,
      clientX: e.clientX,
      clientY: e.clientY,
      initialCropBottom: layer.cropBottom || 0,
      initialH: layer.h,
      rotation: layer.r || 0,
      flipY: !!layer.flipY,
    };
  };

  const handleStepCropBottom = (
    layer: Layer,
    step: number,
    e?: React.PointerEvent | React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    const cur = layer.cropBottom || 0;
    const next = Math.max(0, Math.min(85, cur + step));
    updateLayer(layer.id, { cropBottom: next });
  };

  const handleResetCropBottom = (
    layer: Layer,
    e?: React.PointerEvent | React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    updateLayer(layer.id, { cropBottom: 0 });
  };

  const handleSvgPointerMove = (e: React.PointerEvent) => {
    if (!resultados.hasDimensions) return;
    const svgEl = e.currentTarget as SVGSVGElement;
    if (!svgEl) return;
    const rect = svgEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const scale = (resultados.larguraTotal + 4) / rect.width;

    // Recorte / Faca de Baixo em andamento pela alça inferior
    if (cropDraggingStateRef.current) {
      const {
        layerId,
        clientX,
        clientY,
        initialCropBottom,
        initialH,
        rotation,
        flipY,
      } = cropDraggingStateRef.current;

      const rad = (rotation * Math.PI) / 180;
      const ux = -Math.sin(rad) * (flipY ? -1 : 1);
      const uy = Math.cos(rad) * (flipY ? -1 : 1);

      const deltaX = e.clientX - clientX;
      const deltaY = e.clientY - clientY;

      const deltaLocalYPixels = deltaX * ux + deltaY * uy;
      const deltaLocalY = deltaLocalYPixels * scale;

      const deltaCropPct = (-deltaLocalY / (initialH || 1)) * 100;
      const newCropBottom = Math.max(
        0,
        Math.min(85, Math.round(initialCropBottom + deltaCropPct))
      );

      updateLayer(layerId, { cropBottom: newCropBottom });
      return;
    }

    // Rotação em andamento pela alça
    if (rotatingStateRef.current) {
      const { layerId, centerScreenX, centerScreenY } =
        rotatingStateRef.current;
      const dx = e.clientX - centerScreenX;
      const dy = e.clientY - centerScreenY;
      let angleDeg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI + 90);
      angleDeg = ((angleDeg % 360) + 360) % 360;

      // Snap magnético suave para ângulos retos (0°, 90°, 180°, 270°)
      if (Math.abs(angleDeg - 0) <= 3 || Math.abs(angleDeg - 360) <= 3)
        angleDeg = 0;
      else if (Math.abs(angleDeg - 90) <= 3) angleDeg = 90;
      else if (Math.abs(angleDeg - 180) <= 3) angleDeg = 180;
      else if (Math.abs(angleDeg - 270) <= 3) angleDeg = 270;

      updateLayer(layerId, { r: angleDeg });
      return;
    }

    // Resizing em andamento pelas alças
    if (resizingStateRef.current) {
      const {
        layerId,
        corner,
        clientX,
        clientY,
        initialW,
        initialScale,
        aspectRatio,
      } = resizingStateRef.current;

      const deltaX = (e.clientX - clientX) * scale;
      const deltaY = (e.clientY - clientY) * scale;

      let effectiveDelta = 0;
      if (corner === "se") {
        effectiveDelta = (deltaX + deltaY * (aspectRatio || 1)) / 2;
      } else if (corner === "sw") {
        effectiveDelta = (-deltaX + deltaY * (aspectRatio || 1)) / 2;
      } else if (corner === "ne") {
        effectiveDelta = (deltaX - deltaY * (aspectRatio || 1)) / 2;
      } else if (corner === "nw") {
        effectiveDelta = (-deltaX - deltaY * (aspectRatio || 1)) / 2;
      }

      const newW = Math.max(
        1,
        Math.min(resultados.larguraTotal * 2.5, initialW + effectiveDelta * 2)
      );
      const newH = Math.max(1, newW / (aspectRatio || 1));
      const scaleRatio = newW / (initialW || 1);
      const newScale = Math.max(
        10,
        Math.min(500, Math.round((initialScale || 100) * scaleRatio))
      );

      updateLayer(layerId, {
        w: Number(newW.toFixed(2)),
        h: Number(newH.toFixed(2)),
        scale: newScale,
      });
      return;
    }

    // Arrastar posição
    if (draggingLayerId && dragStartRef.current) {
      const deltaX = (e.clientX - dragStartRef.current.clientX) * scale;
      const deltaY = (e.clientY - dragStartRef.current.clientY) * scale;

      const newX = Number((dragStartRef.current.initialX + deltaX).toFixed(1));
      const newY = Number((dragStartRef.current.initialY + deltaY).toFixed(1));

      updateLayer(draggingLayerId, { x: newX, y: newY });
    }
  };

  const handleSvgPointerUp = () => {
    if (cropDraggingStateRef.current) {
      cropDraggingStateRef.current = null;
    }
    if (rotatingStateRef.current) {
      rotatingStateRef.current = null;
    }
    if (resizingStateRef.current) {
      resizingStateRef.current = null;
    }
    if (draggingLayerId) {
      setDraggingLayerId(null);
      dragStartRef.current = null;
    }
  };

  // Atalho de Teclado: Tecla DELETE ou BACKSPACE para apagar o papel/elemento selecionado individualmente
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedLayerId) {
          e.preventDefault();
          deleteLayer(selectedLayerId);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedLayerId]);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);

    const isIOSDevice =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setIsIOS(isIOSDevice);

    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setDeferredPrompt(null);
      }
    } else {
      setShowInstallModal(true);
    }
  };

  const handleGoogleLogin = async () => {
    setLoginLoading(true);
    setLoginError(null);
    setPopupBlocked(false);

    // Trava de segurança: destrava automaticamente se demorar mais de 12 segundos
    const timer = setTimeout(() => {
      setLoginLoading(false);
      setPopupBlocked(true);
      setLoginError(
        "A janela do Google demorou para abrir ou foi bloqueada pelo navegador. Toque em 'Entrar sem Pop-up' abaixo ou tente novamente."
      );
    }, 12000);

    try {
      await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      clearTimeout(timer);
    } catch (error: any) {
      clearTimeout(timer);
      console.error("Erro no login Google:", error);
      if (error?.code === "auth/popup-blocked") {
        setPopupBlocked(true);
        setLoginError(
          "O navegador bloqueou a janela pop-up do Google. Toque em 'Entrar sem Pop-up' abaixo para abrir diretamente na mesma página."
        );
      } else if (error?.code === "auth/cancelled-popup-request") {
        setLoginError("Login em andamento ou cancelado. Você já pode tentar clicar novamente.");
      } else if (error?.code === "auth/popup-closed-by-user") {
        setLoginError("A janela do Google foi fechada antes de concluir o login. Pode clicar para tentar novamente.");
      } else if (error?.code === "auth/unauthorized-domain") {
        setLoginError(
          `Domínio não autorizado no Firebase (${window.location.hostname}). Adicione este endereço no Firebase Authentication.`
        );
      } else if (error?.code === "auth/network-request-failed") {
        setLoginError("Falha de conexão com a internet. Verifique sua rede e tente novamente.");
      } else {
        setLoginError(
          `Não foi possível abrir o Google: ${error?.message || "Tente novamente ou recarregue a página."}`
        );
      }
    } finally {
      clearTimeout(timer);
      setLoginLoading(false);
    }
  };

  const handleGoogleRedirectLogin = async () => {
    setLoginLoading(true);
    setLoginError(null);
    try {
      await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
    } catch (error: any) {
      console.error("Erro no redirecionamento Google:", error);
      setLoginError(`Erro ao redirecionar: ${error?.message || "Tente abrir no Chrome ou Safari."}`);
      setLoginLoading(false);
    }
  };

  const handleUnlockLogin = () => {
    setLoginLoading(false);
    setLoginError(null);
    setPopupBlocked(false);
  };

  const handleLogout = async () => {
    try {
      localStorage.removeItem("atelier_user_profile_cache");
    } catch {}
    await signOut(auth);
    setActiveTab("calculator");
  };

  const handleUpdateWhatsapp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = whatsappInput.replace(/\D/g, "");

    if (!user || cleaned.length < 10) {
      alert("Por favor, insira um WhatsApp válido com DDD (ex: 11 99999-9999)");
      return;
    }

    setUpdatingWhatsapp(true);
    try {
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, {
        whatsapp: cleaned,
        lastUpdated: serverTimestamp(),
      });
      window.location.reload();
    } catch (err) {
      console.error("Erro ao atualizar WhatsApp:", err);
      alert("Erro ao salvar WhatsApp. Tente novamente.");
    } finally {
      setUpdatingWhatsapp(false);
    }
  };

  const resultados = useMemo(() => {
    if (tipoModelo === "box2") {
      const lTotal = parseFloat(box2Largura.replace(",", ".")) || 0;
      const aTotal = parseFloat(box2Altura.replace(",", ".")) || 0;
      const pw = parseFloat(box2PontasLargura.replace(",", ".")) || 0;
      const ph = parseFloat(box2PontasAltura.replace(",", ".")) || 0;
      const mw = parseFloat(box2MeioLargura.replace(",", ".")) || 0;
      const mh = parseFloat(box2MeioAltura.replace(",", ".")) || 0;
      const mCostura = parseFloat(box2Margem.replace(",", ".")) || 0;

      const hasDimensions = lTotal > 0 && aTotal > 0;

      if (!hasDimensions) {
        return {
          larguraTotal: 0,
          alturaTotal: 0,
          caixa: 0,
          lComp: 0,
          aComp: 0,
          pComp: 0,
          mComp: mCostura,
          lFrente: 0,
          hTopoBase: 0,
          hFundo: 0,
          hFrente: 0,
          hasDimensions: false,
          box2: { pw: 0, ph: 0, mw: 0, mh: 0, mCostura: 0 },
        };
      }

      return {
        larguraTotal: Number(lTotal.toFixed(1)),
        alturaTotal: Number(aTotal.toFixed(1)),
        caixa: pw,
        lComp: lTotal,
        aComp: aTotal,
        pComp: mh,
        mComp: mCostura,
        lFrente: lTotal,
        hTopoBase: ph,
        hFundo: mh,
        hFrente: Math.max(1, (aTotal - ph * 2 - mh) / 2),
        hasDimensions: true,
        box2: {
          pw,
          ph,
          mw,
          mh,
          mCostura,
        },
      };
    }

    const lComp = parseFloat(largura.replace(",", ".")) || 0;
    const aComp = parseFloat(altura.replace(",", ".")) || 0;
    const pComp = parseFloat(profundidade.replace(",", ".")) || 0;
    const mComp = parseFloat(margem.replace(",", ".")) || 0;

    const hasDimensions = lComp > 0 && aComp > 0 && pComp > 0;

    if (!hasDimensions) {
      return {
        larguraTotal: 0,
        alturaTotal: 0,
        caixa: 0,
        lComp: 0,
        aComp: 0,
        pComp: 0,
        mComp,
        lFrente: 0,
        hTopoBase: 0,
        hFundo: 0,
        hFrente: 0,
        hasDimensions: false,
      };
    }

    const parsedMargem = parseFloat(margem.replace(",", "."));
    const mEfetiva = isNaN(parsedMargem) ? 0 : Math.max(0, parsedMargem);

    // Identificar modelo: "Necessaire Diamante" preserva exatamente o cálculo aprovado pelo usuário
    const isDiamante =
      nome.toLowerCase().includes("diamante") ||
      (lComp === 22 && aComp === 12 && pComp === 12);

    let caixa: number;
    let hTopoBase: number;
    let hFundo: number;
    let hFrente: number;
    let alturaTotal: number;
    let lFrente: number;
    let larguraTotal: number;

    if (isDiamante) {
      // 1. Aba Superior (Topo) e Aba Inferior (Base) = metade da profundidade (pComp / 2)
      hTopoBase = Number((pComp / 2).toFixed(1));
      // 2. Fundo Central = profundidade total (pComp)
      hFundo = Number(pComp.toFixed(1));
      // 3. Recorte Painel Frente e Costas com desconto de 1,5 cm do canal do zíper
      const descontoZiper = 1.5;
      hFrente = Number(Math.max(1, aComp - descontoZiper).toFixed(1));
      // 4. Altura total do molde aberto = Aba Superior + Frente + Fundo + Costas + Aba Inferior = 45.0 cm
      alturaTotal = Number((hTopoBase * 2 + hFrente * 2 + hFundo).toFixed(1));
      // 5. Recorte da caixa de leite = (profundidade / 2) - 0.5 cm de acabamento = 5.5 cm
      caixa = Math.max(0.5, Number(((pComp / 2) - 0.5).toFixed(1)));
      // 6. Largura Frente com margem = 22 + (2 * 1) = 24.0 cm
      lFrente = Number((lComp + (mEfetiva > 0 ? mEfetiva * 2 : 0)).toFixed(1));
      // 7. Largura total aberta do molde = 24.0 + 5.5 * 2 = 35.0 cm
      larguraTotal = Number((lFrente + caixa * 2).toFixed(1));
    } else {
      // Padrão Caixa Box Clássica, Box Média, Box Quadrada, Mini Box (conforme gabarito oficial da artesã):
      // - Recorte lateral / Caixa de leite = metade da altura (aComp / 2)
      // - Ponta superior e ponta inferior sempre com a MESMA medida: metade da profundidade (pComp / 2) + margem quando houver
      caixa = Number((aComp / 2).toFixed(1));
      hTopoBase = Number((pComp / 2).toFixed(1));
      hFundo = Number(pComp.toFixed(1));
      hFrente = Number(aComp.toFixed(1));
      alturaTotal = Number((hTopoBase * 2 + hFrente * 2 + hFundo).toFixed(1));
      lFrente = Number((lComp + (mEfetiva > 0 ? mEfetiva * 2 : 0)).toFixed(1));
      larguraTotal = Number(
        (lComp + caixa * 2 + (mEfetiva > 0 ? mEfetiva * 2 : 0)).toFixed(1)
      );
    }

    return {
      larguraTotal,
      alturaTotal,
      caixa,
      lComp,
      aComp,
      pComp,
      mComp,
      lFrente,
      hTopoBase,
      hFundo,
      hFrente,
      hasDimensions: true,
    };
  }, [
    tipoModelo,
    box2Largura,
    box2Altura,
    box2PontasLargura,
    box2PontasAltura,
    box2MeioLargura,
    box2MeioAltura,
    box2Margem,
    largura,
    altura,
    profundidade,
    margem,
    nome,
  ]);

  // Sincronizar papéis digitais existentes quando o usuário alterar as medidas do molde
  useEffect(() => {
    if (!resultados.hasDimensions || resultados.larguraTotal <= 0) return;
    const { larguraTotal, alturaTotal, hTopoBase } = resultados;
    const totalH = alturaTotal;
    const hCorpoCentral = Math.max(4, totalH - hTopoBase * 2);
    const hMeioMetade = Number((hCorpoCentral / 2).toFixed(1));
    const halfHeight = totalH / 2;
    const topCenterY = -(totalH / 4);
    const bottomCenterY = totalH / 4;

    setLayers((prev) => {
      let changed = false;
      const updated = prev.map((l) => {
        if (l.kind === "paper_top") {
          changed = true;
          return {
            ...l,
            w: larguraTotal,
            h: Number((halfHeight + 0.1).toFixed(1)),
            y: Number(topCenterY.toFixed(2)),
            r: 0,
          };
        }
        if (l.kind === "paper_bottom") {
          changed = true;
          return {
            ...l,
            w: larguraTotal,
            h: Number((halfHeight + 0.1).toFixed(1)),
            y: Number(bottomCenterY.toFixed(2)),
          };
        }
        if (l.kind === "paper_fundo_top") {
          changed = true;
          return {
            ...l,
            w: larguraTotal,
            h: Number((hMeioMetade + 0.2).toFixed(1)),
            y: Number((-hMeioMetade / 2).toFixed(2)),
          };
        }
        if (l.kind === "paper_fundo_bottom") {
          changed = true;
          return {
            ...l,
            w: larguraTotal,
            h: Number((hMeioMetade + 0.2).toFixed(1)),
            y: Number((hMeioMetade / 2).toFixed(2)),
          };
        }
        if (l.kind === "paper_fundo") {
          changed = true;
          return {
            ...l,
            w: larguraTotal,
            h: Number((hCorpoCentral + 0.2).toFixed(1)),
            y: 0,
          };
        }
        return l;
      });
      return changed ? updated : prev;
    });
  }, [
    resultados.larguraTotal,
    resultados.alturaTotal,
    resultados.hTopoBase,
    resultados.hasDimensions,
  ]);

  // Dimensões do molde e verificação de compatibilidade com a folha
  const moldW = resultados.larguraTotal;
  const moldH = moldeMetade ? resultados.alturaTotal / 2 : resultados.alturaTotal;

  const folhaDims = useMemo(() => {
    if (formatoPapel === "a4") {
      return orientacaoPapel === "p"
        ? { w: 21.0, h: 29.7, nome: "A4", orient: "Em Pé" }
        : { w: 29.7, h: 21.0, nome: "A4", orient: "Deitada" };
    }
    if (formatoPapel === "a3") {
      return orientacaoPapel === "p"
        ? { w: 29.7, h: 42.0, nome: "A3", orient: "Em Pé" }
        : { w: 42.0, h: 29.7, nome: "A3", orient: "Deitada" };
    }
    return { w: Infinity, h: Infinity, nome: "Personalizado", orient: "" };
  }, [formatoPapel, orientacaoPapel]);

  const cabeNaFolhaAtual = useMemo(() => {
    if (!resultados.hasDimensions || formatoPapel === "custom") return true;
    return moldW <= folhaDims.w && moldH <= folhaDims.h;
  }, [resultados.hasDimensions, formatoPapel, moldW, moldH, folhaDims]);

  // Auto-switch to custom paper if exceeds A3
  useEffect(() => {
    if (!resultados.hasDimensions) return;
    const { larguraTotal, alturaTotal } = resultados;
    const hFinal = moldeMetade ? alturaTotal / 2 : alturaTotal;

    const maxDim1 = 29.7;
    const maxDim2 = 42.0;

    const exceedsA3 =
      (larguraTotal > maxDim1 && larguraTotal > maxDim2) ||
      (hFinal > maxDim1 && hFinal > maxDim2) ||
      larguraTotal > maxDim2 ||
      hFinal > maxDim2;

    if (exceedsA3 && formatoPapel !== "custom") {
      setFormatoPapel("custom");
    }
  }, [resultados, moldeMetade, formatoPapel]);

  const moldPoints = useMemo(() => {
    if (!resultados.hasDimensions) return [];
    if (tipoModelo === "box2") {
      return getMoldPointsBox2(
        resultados.larguraTotal,
        resultados.alturaTotal,
        (resultados as any).box2?.pw || 0,
        (resultados as any).box2?.ph || 0,
        (resultados as any).box2?.mw || 0,
        (resultados as any).box2?.mh || 0,
        moldeMetade
      );
    }
    return getMoldPoints(
      resultados.larguraTotal,
      resultados.alturaTotal,
      resultados.aComp,
      resultados.pComp,
      moldeMetade,
      resultados.caixa,
      resultados.hTopoBase,
      resultados.hFundo,
      resultados.hFrente
    );
  }, [resultados, moldeMetade, tipoModelo]);

  const producao = useMemo(() => {
    if (
      !resultados.hasDimensions ||
      resultados.larguraTotal <= 0 ||
      resultados.alturaTotal <= 0
    ) {
      return {
        unidadesLargura: 0,
        unidadesComprimento: 0,
        totalUnidades: 0,
        custoTotal: 0,
        custoUnitario: 0,
      };
    }
    const unidadesLargura = Math.floor(larguraTecido / resultados.larguraTotal);
    const unidadesComprimento = Math.floor(
      comprimentoTecido / resultados.alturaTotal
    );
    const totalUnidades = Math.max(0, unidadesLargura * unidadesComprimento);
    const custoTotal = (comprimentoTecido / 100) * precoMetro;
    const custoUnitario = totalUnidades > 0 ? custoTotal / totalUnidades : 0;

    return {
      unidadesLargura,
      unidadesComprimento,
      totalUnidades,
      custoTotal,
      custoUnitario,
    };
  }, [larguraTecido, comprimentoTecido, precoMetro, resultados]);

  const handleStringInput =
    (setter: (val: string) => void) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      if (val === "" || /^[0-9,.]*$/.test(val)) {
        setter(val);
      }
    };

  const activeLayer = useMemo(
    () =>
      selectedLayerId ? layers.find((l) => l.id === selectedLayerId) : null,
    [layers, selectedLayerId]
  );

  const activePaper = useMemo(() => {
    if (selectedLayerId) {
      const found = layers.find(
        (l) => l.id === selectedLayerId && l.kind !== "element"
      );
      if (found) return found;
    }
    return (
      layers.find((l) => l.kind && l.kind.startsWith("paper_")) ||
      layers.find((l) => l.kind !== "element") ||
      null
    );
  }, [layers, selectedLayerId]);

  const activeElement = useMemo(() => {
    if (selectedLayerId) {
      const found = layers.find(
        (l) => l.id === selectedLayerId && l.kind === "element"
      );
      if (found) return found;
    }
    return layers.find((l) => l.kind === "element") || null;
  }, [layers, selectedLayerId]);

  const updateLayer = (id: string, updates: Partial<Layer>) => {
    if (!id) return;
    setLayers((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
    );
  };

  const deleteLayer = (id: string) => {
    setSelectedLayerId(null);
    setTimeout(() => {
      setLayers((prev) => prev.filter((l) => l.id !== id));
    }, 10);
  };

  const addLayerFromImageSrc = (
    imageSrc: string,
    targetPreset?:
      | "auto"
      | "top"
      | "fundo"
      | "fundo_top"
      | "fundo_bottom"
      | "bottom"
      | "full"
      | "element",
    customTitle?: string
  ) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const maxDim = 1600;
      let width = img.width || 800;
      let height = img.height || 800;

      if (width > height) {
        if (width > maxDim) {
          height *= maxDim / width;
          width = maxDim;
        }
      } else {
        if (height > maxDim) {
          width *= maxDim / height;
          height = maxDim;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(img, 0, 0, width, height);
      let resizedBase64 = imageSrc;
      try {
        resizedBase64 = canvas.toDataURL("image/png", 0.88);
      } catch {
        // Fallback to original imageSrc if cross-origin tainted
      }
      const id = Math.random().toString(36).substr(2, 9);
      const imgAspect = width > 0 && height > 0 ? width / height : 1;

      const targetW =
        resultados.hasDimensions && resultados.larguraTotal > 0
          ? resultados.larguraTotal
          : 28;
      const totalH =
        resultados.hasDimensions && resultados.alturaTotal > 0
          ? resultados.alturaTotal
          : 28;
      const hTopo = resultados.hTopoBase || 3;
      const hCorpoCentral = Math.max(6, totalH - hTopo * 2);
      const hMeioMetade = Number((hCorpoCentral / 2).toFixed(1));
      const halfHeight = totalH / 2;
      const topCenterY = -(totalH / 4);
      const bottomCenterY = totalH / 4;

      let initialW = targetW;
      let initialH = targetW / imgAspect;
      let initialX = 0;
      let initialY = 0;
      let initialR = 0;
      let kind: Layer["kind"] = "element";
      let name = customTitle || "Elemento";

      const mode = targetPreset || "auto";

      if (mode === "top") {
        kind = "paper_top";
        name = customTitle || "Papel Painel Cima (Frente)";
        initialW = targetW;
        initialH = Number((halfHeight + 0.1).toFixed(1));
        initialX = 0;
        initialY = Number(topCenterY.toFixed(2));
        initialR = 0;
      } else if (mode === "fundo") {
        kind = "paper_fundo";
        name = customTitle || "Papel Faixa Meio (Fundo Inteiro)";
        initialW = targetW;
        initialH = Number((hCorpoCentral + 0.2).toFixed(1));
        initialX = 0;
        initialY = 0;
        initialR = 0;
      } else if (mode === "fundo_top") {
        kind = "paper_fundo_top";
        name = customTitle || "Faixa Meio Frente (0°)";
        initialW = targetW;
        initialH = Number((hMeioMetade + 0.2).toFixed(1));
        initialX = 0;
        initialY = Number((-hMeioMetade / 2).toFixed(2));
        initialR = 0;
      } else if (mode === "fundo_bottom") {
        kind = "paper_fundo_bottom";
        name = customTitle || "Faixa Meio Costas (180°)";
        initialW = targetW;
        initialH = Number((hMeioMetade + 0.2).toFixed(1));
        initialX = 0;
        initialY = Number((hMeioMetade / 2).toFixed(2));
        initialR = 180;
      } else if (mode === "full") {
        kind = "paper_top";
        name = customTitle || "Papel Molde Inteiro";
        initialW = targetW;
        initialH = Number((totalH + 0.1).toFixed(1));
        initialX = 0;
        initialY = 0;
        initialR = 0;
      } else if (mode === "bottom") {
        kind = "paper_bottom";
        name = customTitle || "Papel Painel Baixo (Costas 180°)";
        initialW = targetW;
        initialH = Number((halfHeight + 0.1).toFixed(1));
        initialX = 0;
        initialY = Number(bottomCenterY.toFixed(2));
        initialR = 180;
      } else if (mode === "element") {
        kind = "element";
        name = customTitle || `Elemento Decorativo #${
          layers.filter((l) => l.kind === "element").length + 1
        }`;
        const elemW = Math.min(10, targetW * 0.45);
        const elemH = elemW / imgAspect;
        initialW = Number(elemW.toFixed(1));
        initialH = Number(elemH.toFixed(1));
        initialX = 0;
        initialY = Number(topCenterY.toFixed(2));
        initialR = 0;
      } else {
        // Auto preset detection
        const hasTop = layers.some((l) => l.kind === "paper_top");
        const hasBottom = layers.some((l) => l.kind === "paper_bottom");
        const hasFundo = layers.some((l) => l.kind === "paper_fundo" || l.kind === "paper_fundo_top" || l.kind === "paper_fundo_bottom");

        if (!hasTop) {
          kind = "paper_top";
          name = customTitle || "Papel Painel Cima (Frente)";
          initialW = targetW;
          initialH = Number((halfHeight + 0.1).toFixed(1));
          initialX = 0;
          initialY = Number(topCenterY.toFixed(2));
          initialR = 0;
        } else if (!hasBottom) {
          kind = "paper_bottom";
          name = customTitle || "Papel Painel Baixo (Costas 180°)";
          initialW = targetW;
          initialH = Number((halfHeight + 0.1).toFixed(1));
          initialX = 0;
          initialY = Number(bottomCenterY.toFixed(2));
          initialR = 180;
        } else if (!hasFundo) {
          kind = "paper_fundo";
          name = customTitle || "Papel Faixa Meio (Fundo)";
          initialW = targetW;
          initialH = Number((hCorpoCentral + 0.2).toFixed(1));
          initialX = 0;
          initialY = 0;
          initialR = 0;
        } else {
          kind = "element";
          name = customTitle || `Elemento Decorativo #${
            layers.filter((l) => l.kind === "element").length + 1
          }`;
          const elemW = Math.min(10, targetW * 0.45);
          const elemH = elemW / imgAspect;
          initialW = Number(elemW.toFixed(1));
          initialH = Number(elemH.toFixed(1));
          initialX = 0;
          initialY = Number(topCenterY.toFixed(2));
          initialR = 0;
        }
      }

      if (isNaN(initialW) || initialW <= 1) initialW = 20;
      if (isNaN(initialH) || initialH <= 1) initialH = 20;

      const newLayer: Layer = {
        id,
        src: resizedBase64,
        x: initialX,
        y: initialY,
        w: Number(initialW.toFixed(1)),
        h: Number(initialH.toFixed(1)),
        r: initialR,
        opacity: 1,
        flipX: false,
        flipY: false,
        locked: false,
        kind,
        name,
        scale: 100,
        aspectRatio: imgAspect,
        lockAspect: true,
        repeat: kind !== "element",
      };

      if (kind.startsWith("paper_")) {
        setLayers((prev) => {
          const filtered = prev.filter((l) => l.kind !== kind);
          return [...filtered, newLayer];
        });
      } else {
        setLayers((prev) => [...prev, newLayer]);
      }

      setSelectedLayerId(id);
    };
    img.src = imageSrc;
  };

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    targetPreset?:
      | "auto"
      | "top"
      | "fundo"
      | "fundo_top"
      | "fundo_bottom"
      | "bottom"
      | "full"
      | "element"
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        addLayerFromImageSrc(reader.result as string, targetPreset, file.name);
      };
      reader.readAsDataURL(file);
      e.target.value = "";
    }
  };

  const snapLayerToSlot = (
    id: string,
    slot: "top" | "fundo" | "fundo_top" | "fundo_bottom" | "bottom" | "full"
  ) => {
    const targetW =
      resultados.hasDimensions && resultados.larguraTotal > 0
        ? resultados.larguraTotal
        : 28;
    const totalH =
      resultados.hasDimensions && resultados.alturaTotal > 0
        ? resultados.alturaTotal
        : 28;
    const hTopo = resultados.hTopoBase || 3;
    const hCorpoCentral = Math.max(6, totalH - hTopo * 2); // 22.0 cm
    const hMeioMetade = Number((hCorpoCentral / 2).toFixed(1)); // 11.0 cm
    const halfHeight = totalH / 2;
    const topCenterY = -(totalH / 4);
    const bottomCenterY = totalH / 4;

    if (slot === "top") {
      updateLayer(id, {
        w: Number(targetW.toFixed(1)),
        h: Number((halfHeight + 0.1).toFixed(1)),
        x: 0,
        y: Number(topCenterY.toFixed(2)),
        r: 0,
        kind: "paper_top",
      });
    } else if (slot === "fundo") {
      updateLayer(id, {
        w: Number(targetW.toFixed(1)),
        h: Number((hCorpoCentral + 0.2).toFixed(1)),
        x: 0,
        y: 0,
        r: 0,
        kind: "paper_fundo",
      });
    } else if (slot === "fundo_top") {
      updateLayer(id, {
        w: Number(targetW.toFixed(1)),
        h: Number((hMeioMetade + 0.2).toFixed(1)),
        x: 0,
        y: Number((-hMeioMetade / 2).toFixed(2)),
        r: 0,
        kind: "paper_fundo_top",
      });
    } else if (slot === "fundo_bottom") {
      updateLayer(id, {
        w: Number(targetW.toFixed(1)),
        h: Number((hMeioMetade + 0.2).toFixed(1)),
        x: 0,
        y: Number((hMeioMetade / 2).toFixed(2)),
        r: 180,
        kind: "paper_fundo_bottom",
      });
    } else if (slot === "bottom") {
      updateLayer(id, {
        w: Number(targetW.toFixed(1)),
        h: Number((halfHeight + 0.1).toFixed(1)),
        x: 0,
        y: Number(bottomCenterY.toFixed(2)),
        r: 180,
        kind: "paper_bottom",
      });
    } else if (slot === "full") {
      updateLayer(id, {
        w: Number(targetW.toFixed(1)),
        h: Number((totalH + 0.1).toFixed(1)),
        x: 0,
        y: 0,
        r: 0,
      });
    }
  };

  const duplicateLayerSmart = (layer: Layer) => {
    const newId = Math.random().toString(36).substr(2, 9);
    const totalH =
      resultados.hasDimensions && resultados.alturaTotal > 0
        ? moldeMetade
          ? resultados.alturaTotal / 2
          : resultados.alturaTotal
        : 28;
    const hTopo = resultados.hTopoBase || 3;
    const hCorpoCentral = Math.max(6, totalH - hTopo * 2);
    const hMeioMetade = Number((hCorpoCentral / 2).toFixed(1));
    const topCenterY = -(totalH / 4);
    const bottomCenterY = totalH / 4;

    let targetOffsetY = -layer.y;
    let targetR = (layer.r + 180) % 360;
    let newKind = layer.kind;
    let newName = (layer.name || "Elemento") + " (Costas 180°)";

    if (layer.kind === "paper_top") {
      newKind = "paper_bottom";
      targetOffsetY = bottomCenterY;
      targetR = 180;
      newName = "Papel Painel Baixo (Costas 180°)";
    } else if (layer.kind === "paper_bottom") {
      newKind = "paper_top";
      targetOffsetY = topCenterY;
      targetR = 0;
      newName = "Papel Painel Cima (Frente)";
    } else if (layer.kind === "paper_fundo_top") {
      newKind = "paper_fundo_bottom";
      targetOffsetY = Number((hMeioMetade / 2).toFixed(2));
      targetR = 180;
      newName = "Faixa Meio Costas (180°)";
    } else if (layer.kind === "paper_fundo_bottom") {
      newKind = "paper_fundo_top";
      targetOffsetY = Number((-hMeioMetade / 2).toFixed(2));
      targetR = 0;
      newName = "Faixa Meio Frente (0°)";
    } else if (layer.kind === "paper_fundo") {
      targetOffsetY = 0;
      targetR = 0;
    } else {
      // Elemento individual (Boneca, Nome, Frase, Tag)
      // Inverte a posição Y perfeitamente simétrica para o outro lado do molde
      targetOffsetY = -layer.y;
      targetR = (layer.r + 180) % 360;
    }

    const duplicated: Layer = {
      ...layer,
      id: newId,
      name: newName,
      x: layer.x,
      y: Number(targetOffsetY.toFixed(2)),
      w: layer.w,
      h: layer.h,
      r: targetR,
      kind: newKind,
      locked: false,
    };
    setLayers((prev) => [...prev, duplicated]);
    setSelectedLayerId(newId);
  };

  /**
   * ESPELHAR FRENTE COMPLETA PARA AS COSTAS COM 1 CLIQUE
   * Copia o papel de cima (180°), faixa do meio (180°) e todos os elementos/bonecas (180° simétrico)
   */
  const mirrorFrontToBack = () => {
    const totalH =
      resultados.hasDimensions && resultados.alturaTotal > 0
        ? moldeMetade
          ? resultados.alturaTotal / 2
          : resultados.alturaTotal
        : 28;
    const hTopo = resultados.hTopoBase || 3;
    const hCorpoCentral = Math.max(6, totalH - hTopo * 2);
    const hMeioMetade = Number((hCorpoCentral / 2).toFixed(1));
    const bottomCenterY = totalH / 4;

    setLayers((prev) => {
      // 1. Achar papel do topo (frente)
      const topPaper = prev.find((l) => l.kind === "paper_top");
      // 2. Achar faixa do meio (frente)
      const meioFrente = prev.find(
        (l) => l.kind === "paper_fundo_top" || l.kind === "paper_fundo"
      );
      // 3. Achar todos os elementos na frente (y <= 0)
      const frontElements = prev.filter(
        (l) => l.kind === "element" && l.y <= 0
      );

      // Manter apenas camadas da frente e excluir réplicas antigas de costas para não duplicar infinitamente
      const baseFiltered = prev.filter(
        (l) =>
          l.kind !== "paper_bottom" &&
          l.kind !== "paper_fundo_bottom" &&
          !(l.kind === "element" && l.y > 0)
      );

      const newBottomLayers: Layer[] = [];

      // Duplicar Papel do Topo para o Painel Baixo (Costas 180°)
      if (topPaper) {
        newBottomLayers.push({
          ...topPaper,
          id: `layer_${Date.now()}_bottom_paper`,
          kind: "paper_bottom",
          name: "Papel Painel Baixo (Costas 180°)",
          x: topPaper.x,
          y: Number(bottomCenterY.toFixed(2)),
          r: (topPaper.r + 180) % 360,
          w: topPaper.w,
          h: topPaper.h,
          scale: topPaper.scale || 100,
          lockAspect: topPaper.lockAspect,
        });
      }

      // Duplicar Faixa do Meio Frente para Meio Costas (180°)
      if (meioFrente) {
        newBottomLayers.push({
          ...meioFrente,
          id: `layer_${Date.now()}_bottom_fundo`,
          kind: "paper_fundo_bottom",
          name: "Faixa Meio Costas (180°)",
          x: meioFrente.x,
          y: Number((hMeioMetade / 2).toFixed(2)),
          r: (meioFrente.r + 180) % 360,
          w: meioFrente.w,
          h: meioFrente.h,
          scale: meioFrente.scale || 100,
          lockAspect: meioFrente.lockAspect,
        });
      }

      // Duplicar cada elemento/bonequinha/frase para o lado de baixo (180° e Y invertido)
      frontElements.forEach((elem, idx) => {
        newBottomLayers.push({
          ...elem,
          id: `layer_${Date.now()}_elem_mirror_${idx}`,
          name: `${elem.name || "Elemento"} (Costas 180°)`,
          x: elem.x,
          y: Number((-elem.y).toFixed(2)),
          r: (elem.r + 180) % 360,
          scale: elem.scale || 100,
          lockAspect: elem.lockAspect,
        });
      });

      return [...baseFiltered, ...newBottomLayers];
    });
  };

  const gerarPDF = async (
    formato: "a4" | "a3" | "custom" = "a4",
    orientacao: "p" | "l" = "p",
    acao: "baixar" | "imprimir" = "baixar"
  ) => {
    if (!resultados || !resultados.hasDimensions) {
      alert(
        "Por favor, preencha as medidas (Largura, Altura e Profundidade) antes de gerar o PDF."
      );
      return;
    }
    const { larguraTotal, alturaTotal } = resultados;
    const hFinal = moldeMetade ? alturaTotal / 2 : alturaTotal;

    // Calcular pontos do molde diretamente para garantir dados 100% atualizados no modelo ativo
    const activeMoldPoints =
      tipoModelo === "box2"
        ? getMoldPointsBox2(
            larguraTotal,
            alturaTotal,
            (resultados as any).box2?.pw || 0,
            (resultados as any).box2?.ph || 0,
            (resultados as any).box2?.mw || 0,
            (resultados as any).box2?.mh || 0,
            moldeMetade
          )
        : (moldPoints && moldPoints.length > 0
            ? moldPoints
            : getMoldPoints(
                larguraTotal,
                alturaTotal,
                resultados.aComp,
                resultados.pComp,
                moldeMetade,
                resultados.caixa,
                resultados.hTopoBase,
                resultados.hFundo,
                resultados.hFrente
              ));

    try {
      setIsGeneratingPdf(true);
      setPdfLoadingMsg(
        acao === "imprimir"
          ? "Preparando impressão direta com arte..."
          : "Renderizando arte e preparando o arquivo PDF..."
      );
      await new Promise((r) => setTimeout(r, 60));

      let finalWidth: number, finalHeight: number;
      if (formato === "a4") {
        [finalWidth, finalHeight] = [21.0, 29.7];
      } else if (formato === "a3") {
        [finalWidth, finalHeight] = [29.7, 42.0];
      } else {
        finalWidth = Math.ceil(larguraTotal + 4);
        finalHeight = Math.ceil(hFinal + 4);
      }

      // Detecção inteligente de orientação para NUNCA cortar a peça/arte
      let effOrientacao = orientacao;
      if (formato !== "custom") {
        const curW = effOrientacao === "p" ? finalWidth : finalHeight;
        const curH = effOrientacao === "p" ? finalHeight : finalWidth;
        // Se na orientação atual ultrapassa a largura ou altura da folha, mas cabe virando (ex: A4 Paisagem para Box 2 de 26x20cm)
        if ((larguraTotal > curW || hFinal > curH) && (larguraTotal <= curH && hFinal <= curW)) {
          effOrientacao = effOrientacao === "p" ? "l" : "p";
        }
      }

      if (formato !== "custom") {
        if (effOrientacao === "l") {
          [finalWidth, finalHeight] = [Math.max(finalWidth, finalHeight), Math.min(finalWidth, finalHeight)];
        } else {
          [finalWidth, finalHeight] = [Math.min(finalWidth, finalHeight), Math.max(finalWidth, finalHeight)];
        }
      }

      // Margem de segurança: se o molde ainda ultrapassar a folha selecionada, expandir folha para garantir 100% de escala real sem cortes
      if (larguraTotal > finalWidth - 0.4) {
        finalWidth = Number((larguraTotal + 2.5).toFixed(2));
      }
      if (hFinal > finalHeight - 0.4) {
        finalHeight = Number((hFinal + 2.5).toFixed(2));
      }

      const doc = new jsPDF({
        orientation: finalWidth > finalHeight ? "l" : "p",
        unit: "cm",
        format: [finalWidth, finalHeight],
        compress: true,
      });

      const pageWidth = finalWidth;
      const pageHeight = finalHeight;

      const startX = (pageWidth - larguraTotal) / 2;
      const startY = (pageHeight - hFinal) / 2;

      // Transform raw activeMoldPoints to document page coordinates
      const points: [number, number][] = activeMoldPoints.map((p) => [
        startX + p.x,
        startY + p.y,
      ]);

      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, pageWidth, pageHeight, "F");

      // Render clipped layers inside the mold shape
      const clippedArt = await renderClippedMoldCanvas(
        activeMoldPoints,
        larguraTotal,
        hFinal,
        layers,
        moldeMetade
      );
      if (clippedArt) {
        doc.addImage(
          clippedArt,
          "PNG",
          startX,
          startY,
          larguraTotal,
          hFinal,
          undefined,
          "FAST"
        );
      } else {
        doc.setFillColor(245, 250, 245);
        const fillShape = (ctx: any, pts: [number, number][]) => {
          if (pts.length === 0) return;
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i][0], pts[i][1]);
          }
          ctx.lineTo(pts[0][0], pts[0][1]);
          ctx.fill();
        };
        fillShape(doc, points);
      }

      // Desenhar o contorno nítido do molde (#5D4037) em escala 100%
      doc.setDrawColor(93, 64, 55);
      doc.setLineWidth(0.08);

      const drawShape = (ctx: any, pts: [number, number][]) => {
        if (pts.length === 0) return;
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i][0], pts[i][1]);
        }
        ctx.lineTo(pts[0][0], pts[0][1]);
        ctx.stroke();
      };

      drawShape(doc, points);

      // Marcações nos vértices e pontas do estojo para corte perfeito
      doc.setFillColor(93, 64, 55);
      points.forEach(([px, py]) => {
        doc.rect(px - 0.05, py - 0.05, 0.1, 0.1, "F");
      });

      // Se for molde metade, desenhar linha tracejada da dobra
      if (moldeMetade) {
        doc.setDrawColor(0, 102, 204);
        doc.setLineDashPattern([0.4, 0.4], 0);
        doc.setLineWidth(0.08);
        doc.line(
          startX,
          startY + hFinal,
          startX + larguraTotal,
          startY + hFinal
        );
        doc.setLineDashPattern([], 0);
      } else {
        // Piques de dobra no meio para facilitar a costura (sem invadir a arte)
        const midY = startY + hFinal / 2;
        doc.setDrawColor(0, 102, 204);
        doc.setLineWidth(0.05);
        doc.line(startX - 0.6, midY, startX - 0.1, midY);
        doc.line(startX + larguraTotal + 0.1, midY, startX + larguraTotal + 0.6, midY);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(0, 102, 204);
        doc.text("Dobra", startX - 0.7, midY + 0.05, { align: "right" });
        doc.text("Dobra", startX + larguraTotal + 0.7, midY + 0.05, { align: "left" });
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(80, 80, 80);

      const labelL = `${(larguraTotal || 0).toFixed(1).replace(".", ",")} cm`;
      const labelH = `${(hFinal || 0).toFixed(1).replace(".", ",")} cm`;

      doc.text(labelL, pageWidth / 2, Math.max(0.6, startY - 0.3), {
        align: "center",
      });

      if (!moldeMetade) {
        doc.text(labelH, Math.max(0.6, startX - 0.3), pageHeight / 2, {
          angle: 90,
          align: "center",
        });
      }

      if (moldeMetade) {
        doc.setFontSize(9);
        doc.setTextColor(0, 102, 204);
        doc.text(
          "DOBRA DO TECIDO (MEIO)",
          pageWidth / 2,
          Math.min(pageHeight - 0.6, startY + hFinal + 0.8),
          { align: "center" }
        );
      }

      const projectName = (tipoModelo === "box2" ? (box2Nome || "Necessaire_Box_2") : (nome || "Minha_Necessaire"));
      const safeName = projectName.replace(/[^\w\s]/gi, "").replace(/\s+/g, "_");
      const baseFileName = `${safeName}_COM_ARTE_${formato.toUpperCase()}_${effOrientacao.toUpperCase()}.pdf`;

      if (acao === "baixar") {
        try {
          doc.save(baseFileName);
        } catch (saveErr) {
          console.error("Erro no doc.save, usando fallback direto via Blob:", saveErr);
          const blob = doc.output("blob");
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = baseFileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 2000);
        }
      } else {
        doc.autoPrint();
        const blob = doc.output("blob");
        const blobUrl = URL.createObjectURL(blob);
        const printFileName = `${safeName}_IMPRIMIR_COM_ARTE.pdf`;

        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
        if (isMobile) {
          const win = window.open(blobUrl, "_blank");
          if (!win) {
            const a = document.createElement("a");
            a.href = blobUrl;
            a.download = printFileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          }
        } else {
          const printWindow = window.open(blobUrl, "_blank");
          if (printWindow) {
            setTimeout(() => {
              try {
                printWindow.focus();
                printWindow.print();
              } catch (_) {}
            }, 800);
          } else {
            // Se pop-up estiver bloqueado, dispara download direto
            const a = document.createElement("a");
            a.href = blobUrl;
            a.download = printFileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          }
        }
      }
    } catch (error) {
      console.error("Erro PDF:", error);
      alert("Erro ao processar PDF. Verifique os dados.");
    } finally {
      setIsGeneratingPdf(false);
      setPdfLoadingMsg("");
    }
  };

  // Gerador de Arte Completa Inteira para Plotter / Gráfica (100% Escala Real em Folha Única Sem Emendas)
  const gerarArtePlotterPDF = async (acao: "baixar" | "imprimir" = "baixar") => {
    if (!resultados || !resultados.hasDimensions) {
      alert(
        "Por favor, preencha as medidas (Largura, Altura e Profundidade) antes de gerar o PDF."
      );
      return;
    }
    const {
      larguraTotal,
      alturaTotal,
      aComp,
      pComp,
      caixa,
      hTopoBase,
      hFundo,
      hFrente,
    } = resultados;

    // A arte para gráfica/plotter vai SEMPRE com o molde inteiro aberto (frente, fundo e costas) em tamanho real
    const hFinal = alturaTotal;
    const fullMoldPoints =
      tipoModelo === "box2"
        ? getMoldPointsBox2(
            larguraTotal,
            alturaTotal,
            (resultados as any).box2?.pw || 0,
            (resultados as any).box2?.ph || 0,
            (resultados as any).box2?.mw || 0,
            (resultados as any).box2?.mh || 0,
            false
          )
        : getMoldPoints(
            larguraTotal,
            alturaTotal,
            aComp,
            pComp,
            false,
            caixa,
            hTopoBase,
            hFundo,
            hFrente
          );

    try {
      setIsGeneratingPdf(true);
      setPdfLoadingMsg("Renderizando arte para plotter em escala real (100%)...");
      await new Promise((r) => setTimeout(r, 60));

      // Margens técnicas para a plotter:
      // Topo de 5.0 cm para que cabeçalho e quadrado de teste fiquem com respiro total sem NUNCA encostar na arte
      // Laterais de 2.5 cm e rodapé de 2.5 cm
      const marginTop = 5.0;
      const marginBottom = 2.5;
      const marginSides = 2.5;
      const pageWidth = Number((larguraTotal + marginSides * 2).toFixed(2));
      const pageHeight = Number((hFinal + marginTop + marginBottom).toFixed(2));

      const doc = new jsPDF({
        orientation: pageWidth > pageHeight ? "l" : "p",
        unit: "cm",
        format: [pageWidth, pageHeight],
        compress: true,
      });

      // Fundo branco da folha de plotter
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, pageWidth, pageHeight, "F");

      const startX = marginSides;
      const startY = marginTop;

      // Coordenadas absolutas na folha
      const points: [number, number][] = fullMoldPoints.map((p) => [
        startX + p.x,
        startY + p.y,
      ]);

      // Renderizar a arte completa em alta resolução 100% dentro da silhueta do molde inteiro
      const clippedArt = await renderClippedMoldCanvas(
        fullMoldPoints,
        larguraTotal,
        hFinal,
        layers,
        false
      );

      if (clippedArt) {
        doc.addImage(
          clippedArt,
          "PNG",
          startX,
          startY,
          larguraTotal,
          hFinal,
          undefined,
          "FAST"
        );
      } else {
        doc.setFillColor(245, 250, 245);
        const fillShape = (ctx: any, pts: [number, number][]) => {
          if (pts.length === 0) return;
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i][0], pts[i][1]);
          }
          ctx.lineTo(pts[0][0], pts[0][1]);
          ctx.fill();
        };
        fillShape(doc, points);
      }

      // Traçado nítido de corte (#5D4037) em escala 100% real ao redor do molde
      doc.setDrawColor(93, 64, 55);
      doc.setLineWidth(0.08);
      const drawShape = (ctx: any, pts: [number, number][]) => {
        if (pts.length === 0) return;
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i][0], pts[i][1]);
        }
        ctx.lineTo(pts[0][0], pts[0][1]);
        ctx.stroke();
      };
      drawShape(doc, points);

      // Nós / marcadores nas pontas externas para corte exato na régua/faca
      doc.setFillColor(93, 64, 55);
      points.forEach(([px, py]) => {
        doc.rect(px - 0.06, py - 0.06, 0.12, 0.12, "F");
      });

      // Piques de dobra do meio do fundo (APENAS na margem branca externa, SEM tocar nem entrar na arte)
      const midY = startY + hFinal / 2;
      doc.setDrawColor(0, 102, 204);
      doc.setLineWidth(0.05);
      doc.line(startX - 0.8, midY, startX - 0.1, midY); // Pique lateral esquerdo externo
      doc.line(startX + larguraTotal + 0.1, midY, startX + larguraTotal + 0.8, midY); // Pique lateral direito externo
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(0, 102, 204);
      doc.text("Pique Dobra", startX - 0.9, midY + 0.05, { align: "right" });
      doc.text("Pique Dobra", startX + larguraTotal + 0.9, midY + 0.05, { align: "left" });

      // Quadrado de Teste de Escala 3 x 3 cm (Posicionado na margem superior externa, com respiro total sem tocar a arte)
      const testX = pageWidth - 4.5;
      const testY = 1.0;
      doc.setDrawColor(93, 64, 55);
      doc.setLineWidth(0.04);
      doc.rect(testX, testY, 3.0, 3.0, "S");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);
      doc.setTextColor(93, 64, 55);
      doc.text("TESTE ESCALA", testX + 1.5, testY + 1.0, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6);
      doc.text("3,0 x 3,0 cm", testX + 1.5, testY + 1.6, { align: "center" });
      doc.text("(Meça com régua)", testX + 1.5, testY + 2.1, { align: "center" });

      // Cabeçalho de Identificação Técnica para a Gráfica (na margem superior)
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(93, 64, 55);
      doc.text(
        `${nome.toUpperCase()} • ARTE COMPLETA PARA PLOTTER / GRÁFICA (100% ESCALA REAL)`,
        1.5,
        1.5
      );

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(120, 100, 90);
      doc.text(
        `Molde Aberto: ${larguraTotal.toFixed(1)} x ${alturaTotal.toFixed(1)} cm • Caixa de Leite: ${caixa} cm • Sem emendas • Sublimação Total / Sintético`,
        1.5,
        2.2
      );

      // Cotas de Dimensão Real (apenas nas margens externas)
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(80, 80, 80);
      doc.text(
        `Largura Total: ${larguraTotal.toFixed(1).replace(".", ",")} cm`,
        pageWidth / 2,
        startY - 0.4,
        { align: "center" }
      );
      doc.text(
        `Altura Total: ${alturaTotal.toFixed(1).replace(".", ",")} cm`,
        startX - 0.5,
        pageHeight / 2,
        { angle: 90, align: "center" }
      );

      // Rodapé (na margem inferior externa)
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(140, 140, 140);
      doc.text(
        "Calculadora de Necessaire Box Pro • Arquivo para Gráfica / Plotter de Sublimação • Escala 100% (Sem cortes nem emendas)",
        pageWidth / 2,
        pageHeight - 0.8,
        { align: "center" }
      );

      const safeName = nome.replace(/[^\w\s]/gi, "").replace(/\s+/g, "_");
      const fileName = `${safeName}_ARTE_INTEIRA_PLOTTER_100_ESCALA_REAL.pdf`;

      if (acao === "baixar") {
        try {
          doc.save(fileName);
        } catch (saveErr) {
          console.error("Erro no doc.save:", saveErr);
          const blob = doc.output("blob");
          const url = URL.createObjectURL(blob);
          window.open(url, "_blank");
        }
      } else {
        const blob = doc.output("blob");
        const url = URL.createObjectURL(blob);
        const printWindow = window.open(url, "_blank");
        if (printWindow) {
          printWindow.addEventListener("load", () => {
            setTimeout(() => {
              printWindow.print();
            }, 500);
          });
        } else {
          doc.autoPrint();
          window.open(doc.output("bloburl"), "_blank");
        }
      }
    } catch (err) {
      console.error("Erro ao gerar arte inteira na plotter:", err);
      alert("Ocorreu um erro ao gerar o PDF da arte para plotter.");
    } finally {
      setIsGeneratingPdf(false);
      setPdfLoadingMsg("");
    }
  };

  // Recorte de linha 2D Cohen-Sutherland contra um retângulo delimitador
  const clipLineSegment = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number
  ): [number, number, number, number] | null => {
    const INSIDE = 0;
    const LEFT = 1;
    const RIGHT = 2;
    const BOTTOM = 4;
    const TOP = 8;

    const getCode = (x: number, y: number) => {
      let c = INSIDE;
      if (x < minX - 1e-5) c |= LEFT;
      else if (x > maxX + 1e-5) c |= RIGHT;
      if (y < minY - 1e-5) c |= TOP;
      else if (y > maxY + 1e-5) c |= BOTTOM;
      return c;
    };

    let c1 = getCode(x1, y1);
    let c2 = getCode(x2, y2);
    let loops = 0;

    while (loops++ < 30) {
      if ((c1 | c2) === 0) {
        return [x1, y1, x2, y2];
      }
      if ((c1 & c2) !== 0) {
        return null;
      }
      const cOut = c1 !== 0 ? c1 : c2;
      let x = 0;
      let y = 0;

      if (cOut & BOTTOM) {
        x = x1 + ((x2 - x1) * (maxY - y1)) / (y2 - y1);
        y = maxY;
      } else if (cOut & TOP) {
        x = x1 + ((x2 - x1) * (minY - y1)) / (y2 - y1);
        y = minY;
      } else if (cOut & RIGHT) {
        y = y1 + ((y2 - y1) * (maxX - x1)) / (x2 - x1);
        x = maxX;
      } else if (cOut & LEFT) {
        y = y1 + ((y2 - y1) * (minX - x1)) / (x2 - x1);
        x = minX;
      }

      if (cOut === c1) {
        x1 = x;
        y1 = y;
        c1 = getCode(x1, y1);
      } else {
        x2 = x;
        y2 = y;
        c2 = getCode(x2, y2);
      }
    }
    return null;
  };

  // Função para desenhar o Mini Mapa do Molde Real dividido com numeração das folhas
  const drawMiniMoldMap = (
    doc: jsPDF,
    mapX: number,
    mapY: number,
    mapMaxW: number,
    mapMaxH: number,
    mPoints: { x: number; y: number }[],
    larguraTotal: number,
    hFinal: number,
    numCols: number,
    numRows: number,
    activeNum: number
  ) => {
    if (!mPoints || mPoints.length < 3) return;

    const stepW = larguraTotal / numCols;
    const stepH = hFinal / numRows;

    // Manter a proporção real exata do molde no mapinha
    const moldRatio = larguraTotal / Math.max(0.1, hFinal);
    let drawW = mapMaxW;
    let drawH = mapMaxW / moldRatio;
    if (drawH > mapMaxH) {
      drawH = mapMaxH;
      drawW = mapMaxH * moldRatio;
    }
    const scale = drawW / larguraTotal;
    const ox = mapX + (mapMaxW - drawW) / 2;
    const oy = mapY + (mapMaxH - drawH) / 2;

    // Sutherland-Hodgman polygon clipping para recortar o molde exato em cada quadrante
    const clipPoly = (
      subject: { x: number; y: number }[],
      box: [number, number, number, number]
    ) => {
      let out = subject;
      const edges = [
        {
          inside: (p: { x: number; y: number }) => p.x >= box[0] - 1e-6,
          intersect: (p1: { x: number; y: number }, p2: { x: number; y: number }) => {
            const dx = Math.abs(p2.x - p1.x) > 1e-9 ? p2.x - p1.x : 1e-9;
            return {
              x: box[0],
              y: p1.y + ((p2.y - p1.y) * (box[0] - p1.x)) / dx,
            };
          },
        },
        {
          inside: (p: { x: number; y: number }) => p.x <= box[1] + 1e-6,
          intersect: (p1: { x: number; y: number }, p2: { x: number; y: number }) => {
            const dx = Math.abs(p2.x - p1.x) > 1e-9 ? p2.x - p1.x : 1e-9;
            return {
              x: box[1],
              y: p1.y + ((p2.y - p1.y) * (box[1] - p1.x)) / dx,
            };
          },
        },
        {
          inside: (p: { x: number; y: number }) => p.y >= box[2] - 1e-6,
          intersect: (p1: { x: number; y: number }, p2: { x: number; y: number }) => {
            const dy = Math.abs(p2.y - p1.y) > 1e-9 ? p2.y - p1.y : 1e-9;
            return {
              x: p1.x + ((p2.x - p1.x) * (box[2] - p1.y)) / dy,
              y: box[2],
            };
          },
        },
        {
          inside: (p: { x: number; y: number }) => p.y <= box[3] + 1e-6,
          intersect: (p1: { x: number; y: number }, p2: { x: number; y: number }) => {
            const dy = Math.abs(p2.y - p1.y) > 1e-9 ? p2.y - p1.y : 1e-9;
            return {
              x: p1.x + ((p2.x - p1.x) * (box[3] - p1.y)) / dy,
              y: box[3],
            };
          },
        },
      ];

      for (const edge of edges) {
        const inp = out;
        out = [];
        if (inp.length === 0) break;
        let s = inp[inp.length - 1];
        for (const p of inp) {
          if (edge.inside(p)) {
            if (edge.inside(s)) {
              out.push(p);
            } else {
              out.push(edge.intersect(s, p));
              out.push(p);
            }
          } else if (edge.inside(s)) {
            out.push(edge.intersect(s, p));
          }
          s = p;
        }
      }
      return out;
    };

    // Título do mapa
    doc.setFontSize(6);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(93, 64, 55);
    doc.text("MAPA DO MOLDE:", mapX, mapY - 0.12);

    // Desenhar cada parte/folha do molde com preenchimento e numeração
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        const num = r * numCols + c + 1;
        const clipBox: [number, number, number, number] = [
          c * stepW,
          (c + 1) * stepW,
          r * stepH,
          (r + 1) * stepH,
        ];
        const poly = clipPoly(mPoints, clipBox);
        if (poly.length >= 3) {
          const deltas: [number, number][] = [];
          for (let i = 1; i < poly.length; i++) {
            deltas.push([
              (poly[i].x - poly[i - 1].x) * scale,
              (poly[i].y - poly[i - 1].y) * scale,
            ]);
          }

          const isCurrent = num === activeNum;
          if (isCurrent) {
            doc.setFillColor(244, 129, 66); // Laranja ativo da folha atual
            doc.setDrawColor(191, 54, 12);
          } else {
            doc.setFillColor(245, 245, 245); // Cinza claro para as outras folhas
            doc.setDrawColor(160, 160, 160);
          }
          doc.setLineWidth(0.025);
          doc.lines(
            deltas,
            ox + poly[0].x * scale,
            oy + poly[0].y * scale,
            [1, 1],
            "FD",
            true
          );

          // Centroide para centralizar o número da folha
          let cx = 0;
          let cy = 0;
          poly.forEach((p) => {
            cx += p.x;
            cy += p.y;
          });
          cx = (cx / poly.length) * scale + ox;
          cy = (cy / poly.length) * scale + oy;

          doc.setFont("helvetica", "bold");
          doc.setFontSize(numCols > 3 || numRows > 3 ? 5 : 6);
          if (isCurrent) {
            doc.setTextColor(255, 255, 255);
          } else {
            doc.setTextColor(70, 70, 70);
          }
          doc.text(`${num}`, cx, cy + 0.08, { align: "center" });
        }
      }
    }

    // Contorno externo nítido do molde completo para fechamento impecável
    const fullDeltas: [number, number][] = [];
    for (let i = 1; i < mPoints.length; i++) {
      fullDeltas.push([
        (mPoints[i].x - mPoints[i - 1].x) * scale,
        (mPoints[i].y - mPoints[i - 1].y) * scale,
      ]);
    }
    doc.setDrawColor(93, 64, 55);
    doc.setLineWidth(0.035);
    doc.lines(
      fullDeltas,
      ox + mPoints[0].x * scale,
      oy + mPoints[0].y * scale,
      [1, 1],
      "S",
      true
    );
  };

  // Gerador de Molde Limpo Dividido em 4 Folhas A4 (Para Colar e Montar em Tamanho Real 1:1)
  const gerarMoldeDivididoA4PDF = async (acao: "baixar" | "imprimir" = "baixar") => {
    if (!resultados || !resultados.hasDimensions) {
      alert(
        "Por favor, preencha as medidas (Largura, Altura e Profundidade) antes de gerar o PDF."
      );
      return;
    }
    const {
      larguraTotal,
      alturaTotal,
      aComp,
      pComp,
      lComp,
      caixa,
    } = resultados;
    const hFinal = moldeMetade ? alturaTotal / 2 : alturaTotal;
    const maxWPerSheet = 18.0;
    const maxHPerSheet = 23.0;
    const numCols = Math.max(2, Math.ceil(larguraTotal / maxWPerSheet));
    const numRows = Math.max(2, Math.ceil(hFinal / maxHPerSheet));
    const totalFolhas = numCols * numRows;
    const stepW = larguraTotal / numCols;
    const stepH = hFinal / numRows;

    try {
      // Documento PDF padrão A4 (21.0 x 29.7 cm)
      const doc = new jsPDF({
        orientation: "p",
        unit: "cm",
        format: [21.0, 29.7],
        compress: true,
      });

      const pageWidth = 21.0;
      const pageHeight = 29.7;

      const quadrantes = [];
      for (let r = 0; r < numRows; r++) {
        for (let c = 0; c < numCols; c++) {
          const num = r * numCols + c + 1;
          let posVertical = "SUPERIOR";
          if (numRows > 2) {
            if (r === 0) posVertical = "SUPERIOR";
            else if (r === numRows - 1) posVertical = "INFERIOR";
            else posVertical = "CENTRAL";
          } else {
            posVertical = r === 0 ? "SUPERIOR" : "INFERIOR";
          }

          let posHorizontal = "ESQUERDO";
          if (numCols > 2) {
            if (c === 0) posHorizontal = "ESQUERDO";
            else if (c === numCols - 1) posHorizontal = "DIREITO";
            else posHorizontal = "CENTRAL";
          } else {
            posHorizontal = c === 0 ? "ESQUERDO" : "DIREITO";
          }

          const instrucoes: string[] = [];
          if (c < numCols - 1) instrucoes.push(`Cole à direita com a Folha ${num + 1}`);
          if (c > 0) instrucoes.push(`Cole à esquerda com a Folha ${num - 1}`);
          if (r < numRows - 1) instrucoes.push(`Cole abaixo com a Folha ${num + numCols}`);
          if (r > 0) instrucoes.push(`Cole acima com a Folha ${num - numCols}`);

          quadrantes.push({
            num,
            nome: `${posVertical} ${posHorizontal} (PARTE ${num}/${totalFolhas})`,
            col: c,
            row: r,
            instrucaoColagem: instrucoes.join(" • "),
          });
        }
      }

      quadrantes.forEach((quad, index) => {
        if (index > 0) {
          doc.addPage([pageWidth, pageHeight], "p");
        }

        // Fundo branco da folha
        doc.setFillColor(255, 255, 255);
        doc.rect(0, 0, pageWidth, pageHeight, "F");

        // Margem de segurança suave da folha
        doc.setDrawColor(220, 220, 220);
        doc.setLineWidth(0.02);
        doc.rect(0.8, 0.8, pageWidth - 1.6, pageHeight - 1.6, "S");

        // 1. Cabeçalho da Folha
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.5);
        doc.setTextColor(93, 64, 55); // #5D4037
        doc.text("MOLDE DIVIDIDO A4 • ESCALA 100%", 1.2, 1.45);

        doc.setFontSize(9);
        doc.setTextColor(230, 81, 0); // Laranja
        doc.text(`FOLHA ${quad.num} DE ${totalFolhas} • ${quad.nome}`, 1.2, 2.0);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(90, 90, 90);
        doc.text(
          `Peça Pronta: ${lComp} x ${aComp} x ${pComp} cm • Molde Total: ${larguraTotal.toFixed(1)} x ${hFinal.toFixed(1)} cm ${
            moldeMetade ? "(Molde Metade)" : "(Molde Inteiro)"
          }`,
          1.2,
          2.5
        );
        doc.text(
          `Instruções: Imprima sempre em 100% (Tamanho Real).`,
          1.2,
          2.95
        );
        doc.setFont("helvetica", "bold");
        doc.setTextColor(0, 102, 204);
        doc.text(
          quad.instrucaoColagem,
          1.2,
          3.4
        );

        // Quadrado de Teste de Escala 3 x 3 cm
        const testX = pageWidth - 4.2;
        const testY = 1.0;
        doc.setDrawColor(93, 64, 55);
        doc.setLineWidth(0.04);
        doc.rect(testX, testY, 3.0, 3.0, "S");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(93, 64, 55);
        doc.text("TESTE ESCALA", testX + 1.5, testY + 1.0, { align: "center" });
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6);
        doc.text("3,0 x 3,0 cm", testX + 1.5, testY + 1.6, { align: "center" });
        doc.text("(Meça com régua)", testX + 1.5, testY + 2.1, { align: "center" });

        // Mini Mapa do Molde Real com desenho do molde e numeração das folhas
        const mapX = testX - 3.4;
        const mapY = 1.1;
        const mapMaxW = 2.8;
        const mapMaxH = 2.3;
        drawMiniMoldMap(
          doc,
          mapX,
          mapY,
          mapMaxW,
          mapMaxH,
          moldPoints,
          larguraTotal,
          hFinal,
          numCols,
          numRows,
          quad.num
        );

        // 2. Área de Desenho do Quadrante
        const quadW = stepW;
        const quadH = stepH;
        const headerSpace = 4.6;
        const footerSpace = 1.6;
        const availableH = pageHeight - headerSpace - footerSpace;

        // Posição base do quadrante centralizado na página
        const startDrawX = (pageWidth - quadW) / 2;
        const startDrawY = headerSpace + Math.max(0, (availableH - quadH) / 2);

        const quadMinX = quad.col * stepW;
        const quadMaxX = (quad.col + 1) * stepW;
        const quadMinY = quad.row * stepH;
        const quadMaxY = (quad.row + 1) * stepH;

        const moldOriginOnPageX = startDrawX - quadMinX;
        const moldOriginOnPageY = startDrawY - quadMinY;

        const qBoxLeft = startDrawX;
        const qBoxTop = startDrawY;
        const qBoxRight = qBoxLeft + quadW;
        const qBoxBottom = qBoxTop + quadH;

        // Fundo suave da área do quadrante
        doc.setFillColor(250, 252, 250);
        doc.rect(qBoxLeft, qBoxTop, quadW, quadH, "F");

        // Desenhar contorno do molde em linhas pretas nítidas (apenas os segmentos deste quadrante)
        doc.setDrawColor(40, 40, 40);
        doc.setLineWidth(0.06);
        for (let i = 0; i < moldPoints.length; i++) {
          const p1 = moldPoints[i];
          const p2 = moldPoints[(i + 1) % moldPoints.length];
          const clipped = clipLineSegment(
            p1.x,
            p1.y,
            p2.x,
            p2.y,
            quadMinX,
            quadMaxX,
            quadMinY,
            quadMaxY
          );
          if (clipped) {
            doc.line(
              moldOriginOnPageX + clipped[0],
              moldOriginOnPageY + clipped[1],
              moldOriginOnPageX + clipped[2],
              moldOriginOnPageY + clipped[3]
            );
          }
        }

        // Nós quadrados pretos nos vértices pertencentes a este quadrante
        doc.setFillColor(0, 0, 0);
        moldPoints.forEach((p) => {
          if (
            p.x >= quadMinX - 0.05 &&
            p.x <= quadMaxX + 0.05 &&
            p.y >= quadMinY - 0.05 &&
            p.y <= quadMaxY + 0.05
          ) {
            doc.rect(
              moldOriginOnPageX + p.x - 0.08,
              moldOriginOnPageY + p.y - 0.08,
              0.16,
              0.16,
              "F"
            );
          }
        });

        // 3. Linhas guias azuis tracejadas das emendas
        doc.setDrawColor(0, 102, 204);
        doc.setLineWidth(0.04);
        doc.setLineDashPattern([0.25, 0.25], 0);

        if (quad.col < numCols - 1) {
          doc.line(qBoxRight, qBoxTop - 0.4, qBoxRight, qBoxBottom + 0.4);
        }
        if (quad.col > 0) {
          doc.line(qBoxLeft, qBoxTop - 0.4, qBoxLeft, qBoxBottom + 0.4);
        }
        if (quad.row < numRows - 1) {
          doc.line(qBoxLeft - 0.4, qBoxBottom, qBoxRight + 0.4, qBoxBottom);
        }
        if (quad.row > 0) {
          doc.line(qBoxLeft - 0.4, qBoxTop, qBoxRight + 0.4, qBoxTop);
        }
        doc.setLineDashPattern([], 0);

        // Cruzetas de registro
        const drawCrosshair = (cx: number, cy: number) => {
          doc.setDrawColor(0, 102, 204);
          doc.setLineWidth(0.05);
          doc.line(cx - 0.25, cy, cx + 0.25, cy);
          doc.line(cx, cy - 0.25, cx, cy + 0.25);
          doc.circle(cx, cy, 0.1, "S");
        };

        if (quad.col < numCols - 1) {
          drawCrosshair(qBoxRight, qBoxTop);
          drawCrosshair(qBoxRight, qBoxTop + quadH / 2);
          drawCrosshair(qBoxRight, qBoxBottom);
          doc.setFillColor(0, 0, 0);
          doc.rect(qBoxRight - 0.1, qBoxTop - 0.1, 0.2, 0.2, "F");
          doc.rect(qBoxRight - 0.1, qBoxBottom - 0.1, 0.2, 0.2, "F");
        }
        if (quad.col > 0) {
          drawCrosshair(qBoxLeft, qBoxTop);
          drawCrosshair(qBoxLeft, qBoxTop + quadH / 2);
          drawCrosshair(qBoxLeft, qBoxBottom);
          doc.setFillColor(0, 0, 0);
          doc.rect(qBoxLeft - 0.1, qBoxTop - 0.1, 0.2, 0.2, "F");
          doc.rect(qBoxLeft - 0.1, qBoxBottom - 0.1, 0.2, 0.2, "F");
        }
        if (quad.row < numRows - 1) {
          drawCrosshair(qBoxLeft + quadW / 2, qBoxBottom);
        }
        if (quad.row > 0) {
          drawCrosshair(qBoxLeft + quadW / 2, qBoxTop);
        }

        // Textos indicativos de colagem nas bordas de união
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(0, 102, 204);

        if (quad.col < numCols - 1) {
          doc.text(
            `✂️ JUNÇÃO (COLAR COM A FOLHA ${quad.num + 1})`,
            qBoxRight - 0.2,
            qBoxTop + quadH / 2,
            { angle: 90, align: "center" }
          );
        }
        if (quad.col > 0) {
          doc.text(
            `✂️ JUNÇÃO (COLAR COM A FOLHA ${quad.num - 1})`,
            qBoxLeft + 0.35,
            qBoxTop + quadH / 2,
            { angle: 90, align: "center" }
          );
        }
        if (quad.row < numRows - 1) {
          doc.text(
            `✂️ JUNÇÃO (COLAR COM A FOLHA ${quad.num + numCols})`,
            qBoxLeft + quadW / 2,
            qBoxBottom - 0.2,
            { align: "center" }
          );
        }
        if (quad.row > 0) {
          doc.text(
            `✂️ JUNÇÃO (COLAR COM A FOLHA ${quad.num - numCols})`,
            qBoxLeft + quadW / 2,
            qBoxTop + 0.35,
            { align: "center" }
          );
        }

        // Se for metade, marca a dobra do tecido
        if (moldeMetade && quad.row === numRows - 1) {
          doc.setFontSize(8);
          doc.setTextColor(230, 81, 0);
          doc.text(
            "DOBRA DO TECIDO (MEIO)",
            qBoxLeft + quadW / 2,
            qBoxBottom - 0.3,
            { align: "center" }
          );
        }

        // Cota da caixa de leite
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(120, 100, 90);
        doc.text(`Caixa: ${caixa} cm`, qBoxLeft + 0.3, qBoxTop + 0.5);

        // Rodapé da Folha
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(140, 140, 140);
        doc.text(
          "Calculadora de Necessaire Box Pro • Molde Limpo 100% Escala Real",
          pageWidth / 2,
          pageHeight - 0.9,
          { align: "center" }
        );
      });

      const safeName = nome.replace(/[^\w\s]/gi, "").replace(/\s+/g, "_");
      const fileName = `${safeName}_MOLDE_DIVIDIDO_${totalFolhas}_FOLHAS_A4.pdf`;

      if (acao === "baixar") {
        try {
          doc.save(fileName);
        } catch (saveErr) {
          console.error("Erro no doc.save:", saveErr);
          const blob = doc.output("blob");
          const url = URL.createObjectURL(blob);
          window.open(url, "_blank");
        }
      } else {
        const blob = doc.output("blob");
        const url = URL.createObjectURL(blob);
        const printWindow = window.open(url, "_blank");
        if (printWindow) {
          printWindow.addEventListener("load", () => {
            setTimeout(() => {
              printWindow.print();
            }, 500);
          });
        } else {
          doc.autoPrint();
          window.open(doc.output("bloburl"), "_blank");
        }
      }
    } catch (err) {
      console.error("Erro ao gerar PDF dividido:", err);
      alert("Ocorreu um erro ao gerar o PDF dividido do molde.");
    }
  };

  // Gerador de Molde Limpo Dividido para Metade até a Dobra em Folhas A4 (Escala Real 100% sem cortes)
  const gerarMoldeDividido2FolhasPDF = async (acao: "baixar" | "imprimir" = "baixar") => {
    if (!resultados || !resultados.hasDimensions) {
      alert(
        "Por favor, preencha as medidas (Largura, Altura e Profundidade) antes de gerar o PDF."
      );
      return;
    }
    const {
      larguraTotal,
      alturaTotal,
      aComp,
      pComp,
      lComp,
      caixa,
    } = resultados;
    const midY = Number((alturaTotal / 2).toFixed(2));
    const maxWPerSheet = 18.0;
    const maxHPerSheet = 23.0;
    const numCols = Math.max(2, Math.ceil(larguraTotal / maxWPerSheet));
    const numRows = Math.max(1, Math.ceil(midY / maxHPerSheet));
    const totalFolhas = numCols * numRows;
    const stepW = larguraTotal / numCols;
    const stepH = midY / numRows;

    try {
      const pageWidth = 21.0;
      const pageHeight = 29.7; // Padrão A4 exato para impressão doméstica e profissional

      const doc = new jsPDF({
        orientation: "p",
        unit: "cm",
        format: [pageWidth, pageHeight],
        compress: true,
      });

      const quadrantes = [];
      for (let r = 0; r < numRows; r++) {
        for (let c = 0; c < numCols; c++) {
          const num = r * numCols + c + 1;
          let posVertical = "SUPERIOR";
          if (numRows > 2) {
            if (r === 0) posVertical = "SUPERIOR";
            else if (r === numRows - 1) posVertical = "INFERIOR";
            else posVertical = "CENTRAL";
          } else if (numRows === 2) {
            posVertical = r === 0 ? "SUPERIOR" : "INFERIOR";
          } else {
            posVertical = "PARTE";
          }

          let posHorizontal = "ESQUERDO";
          if (numCols > 2) {
            if (c === 0) posHorizontal = "ESQUERDO";
            else if (c === numCols - 1) posHorizontal = "DIREITO";
            else posHorizontal = "CENTRAL";
          } else {
            posHorizontal = c === 0 ? "ESQUERDO" : "DIREITO";
          }

          const instrucoes: string[] = [];
          if (c < numCols - 1) instrucoes.push(`Cole à direita com a Folha ${num + 1}`);
          if (c > 0) instrucoes.push(`Cole à esquerda com a Folha ${num - 1}`);
          if (r < numRows - 1) instrucoes.push(`Cole abaixo com a Folha ${num + numCols}`);
          if (r > 0) instrucoes.push(`Cole acima com a Folha ${num - numCols}`);
          if (r === numRows - 1) instrucoes.push(`Alinhe a borda inferior na dobra do tecido`);

          quadrantes.push({
            num,
            nome: `${posVertical} ${posHorizontal} (METADE ATÉ A DOBRA)`,
            col: c,
            row: r,
            instrucaoColagem: instrucoes.join(" • "),
          });
        }
      }

      quadrantes.forEach((quad, index) => {
        if (index > 0) {
          doc.addPage([pageWidth, pageHeight], "p");
        }

        // Fundo branco da folha
        doc.setFillColor(255, 255, 255);
        doc.rect(0, 0, pageWidth, pageHeight, "F");

        // Margem de segurança suave da folha
        doc.setDrawColor(220, 220, 220);
        doc.setLineWidth(0.02);
        doc.rect(0.8, 0.8, pageWidth - 1.6, pageHeight - 1.6, "S");

        const quadW = stepW;
        const quadH = stepH;
        const headerSpace = 4.6;
        const footerSpace = 1.6;
        const availableH = pageHeight - headerSpace - footerSpace;

        const startDrawX = (pageWidth - quadW) / 2;
        const startDrawY = headerSpace + Math.max(0, (availableH - quadH) / 2);

        const quadMinX = quad.col * stepW;
        const quadMaxX = (quad.col + 1) * stepW;
        const quadMinY = quad.row * stepH;
        const quadMaxY = (quad.row + 1) * stepH;

        const moldOriginOnPageX = startDrawX - quadMinX;
        const moldOriginOnPageY = startDrawY - quadMinY;

        const qBoxLeft = startDrawX;
        const qBoxTop = startDrawY;
        const qBoxRight = qBoxLeft + quadW;
        const qBoxBottom = qBoxTop + quadH;

        // 1. Cabeçalho Superior da Folha
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.5);
        doc.setTextColor(93, 64, 55);
        doc.text("MOLDE DIVIDIDO A4 • ESCALA 100%", 1.2, 1.45);

        doc.setFontSize(9);
        doc.setTextColor(230, 81, 0);
        doc.text(`FOLHA ${quad.num} DE ${totalFolhas} • ${quad.nome}`, 1.2, 2.0);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(90, 90, 90);
        doc.text(
          `Peça Pronta: ${lComp} x ${aComp} x ${pComp} cm • Molde Total: ${larguraTotal.toFixed(1)} x ${alturaTotal.toFixed(1)} cm (Molde Metade)`,
          1.2,
          2.5
        );
        doc.text(
          `Instruções: Imprima sempre em 100% (Tamanho Real).`,
          1.2,
          2.95
        );
        doc.setFont("helvetica", "bold");
        doc.setTextColor(0, 102, 204);
        doc.text(
          quad.instrucaoColagem,
          1.2,
          3.4
        );

        // Quadrado de Teste de Escala 3 x 3 cm
        const testX = pageWidth - 4.2;
        const testY = 1.0;
        doc.setDrawColor(93, 64, 55);
        doc.setLineWidth(0.04);
        doc.rect(testX, testY, 3.0, 3.0, "S");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(93, 64, 55);
        doc.text("TESTE ESCALA", testX + 1.5, testY + 1.0, { align: "center" });
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6);
        doc.text("3,0 x 3,0 cm", testX + 1.5, testY + 1.6, { align: "center" });
        doc.text("(Meça com régua)", testX + 1.5, testY + 2.1, { align: "center" });

        // Mini Mapa do Molde Real com numeração das folhas
        const mapX = testX - 3.4;
        const mapY = 1.1;
        const mapMaxW = 2.8;
        const mapMaxH = 2.3;
        const pointsMetade =
          tipoModelo === "box2"
            ? getMoldPointsBox2(
                larguraTotal,
                alturaTotal,
                (resultados as any).box2?.pw || 0,
                (resultados as any).box2?.ph || 0,
                (resultados as any).box2?.mw || 0,
                (resultados as any).box2?.mh || 0,
                true
              )
            : getMoldPoints(
                larguraTotal,
                alturaTotal,
                aComp,
                pComp,
                true,
                caixa,
                resultados.hTopoBase,
                resultados.hFundo,
                resultados.hFrente
              );
        drawMiniMoldMap(
          doc,
          mapX,
          mapY,
          mapMaxW,
          mapMaxH,
          pointsMetade,
          larguraTotal,
          midY,
          numCols,
          numRows,
          quad.num
        );

        // Fundo suave da metade
        doc.setFillColor(250, 252, 250);
        doc.rect(qBoxLeft, qBoxTop, quadW, quadH, "F");

        // Contorno nítido do molde recortado
        doc.setDrawColor(40, 40, 40);
        doc.setLineWidth(0.06);
        for (let i = 0; i < moldPoints.length; i++) {
          const p1 = moldPoints[i];
          const p2 = moldPoints[(i + 1) % moldPoints.length];
          const clipped = clipLineSegment(
            p1.x,
            p1.y,
            p2.x,
            p2.y,
            quadMinX,
            quadMaxX,
            quadMinY,
            quadMaxY
          );
          if (clipped) {
            doc.line(
              moldOriginOnPageX + clipped[0],
              moldOriginOnPageY + clipped[1],
              moldOriginOnPageX + clipped[2],
              moldOriginOnPageY + clipped[3]
            );
          }
        }

        // Nós pretos nos vértices desta metade
        doc.setFillColor(0, 0, 0);
        moldPoints.forEach((p) => {
          if (
            p.x >= quadMinX - 0.05 &&
            p.x <= quadMaxX + 0.05 &&
            p.y >= quadMinY - 0.05 &&
            p.y <= quadMaxY + 0.05
          ) {
            doc.rect(
              moldOriginOnPageX + p.x - 0.08,
              moldOriginOnPageY + p.y - 0.08,
              0.16,
              0.16,
              "F"
            );
          }
        });

        // Linhas divisórias tracejadas azuis das emendas
        doc.setDrawColor(0, 102, 204);
        doc.setLineWidth(0.04);
        doc.setLineDashPattern([0.25, 0.25], 0);

        if (quad.col < numCols - 1) {
          doc.line(qBoxRight, qBoxTop - 0.4, qBoxRight, qBoxBottom + 0.4);
        }
        if (quad.col > 0) {
          doc.line(qBoxLeft, qBoxTop - 0.4, qBoxLeft, qBoxBottom + 0.4);
        }
        if (quad.row < numRows - 1) {
          doc.line(qBoxLeft - 0.4, qBoxBottom, qBoxRight + 0.4, qBoxBottom);
        }
        if (quad.row > 0) {
          doc.line(qBoxLeft - 0.4, qBoxTop, qBoxRight + 0.4, qBoxTop);
        }
        doc.setLineDashPattern([], 0);

        // Cruzetas de registro
        const drawCrosshair = (cx: number, cy: number) => {
          doc.setDrawColor(0, 102, 204);
          doc.setLineWidth(0.05);
          doc.line(cx - 0.25, cy, cx + 0.25, cy);
          doc.line(cx, cy - 0.25, cx, cy + 0.25);
          doc.circle(cx, cy, 0.1, "S");
        };

        if (quad.col < numCols - 1) {
          drawCrosshair(qBoxRight, qBoxTop);
          drawCrosshair(qBoxRight, qBoxTop + quadH / 2);
          drawCrosshair(qBoxRight, qBoxBottom);
          doc.setFillColor(0, 0, 0);
          doc.rect(qBoxRight - 0.1, qBoxTop - 0.1, 0.2, 0.2, "F");
          doc.rect(qBoxRight - 0.1, qBoxBottom - 0.1, 0.2, 0.2, "F");
        }
        if (quad.col > 0) {
          drawCrosshair(qBoxLeft, qBoxTop);
          drawCrosshair(qBoxLeft, qBoxTop + quadH / 2);
          drawCrosshair(qBoxLeft, qBoxBottom);
          doc.setFillColor(0, 0, 0);
          doc.rect(qBoxLeft - 0.1, qBoxTop - 0.1, 0.2, 0.2, "F");
          doc.rect(qBoxLeft - 0.1, qBoxBottom - 0.1, 0.2, 0.2, "F");
        }
        if (quad.row < numRows - 1) {
          drawCrosshair(qBoxLeft + quadW / 2, qBoxBottom);
        }
        if (quad.row > 0) {
          drawCrosshair(qBoxLeft + quadW / 2, qBoxTop);
        }

        // Textos indicativos de colagem nas bordas de união
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(0, 102, 204);

        if (quad.col < numCols - 1) {
          doc.text(
            `✂️ JUNÇÃO (COLAR COM A FOLHA ${quad.num + 1})`,
            qBoxRight - 0.2,
            qBoxTop + quadH / 2,
            { angle: 90, align: "center" }
          );
        }
        if (quad.col > 0) {
          doc.text(
            `✂️ JUNÇÃO (COLAR COM A FOLHA ${quad.num - 1})`,
            qBoxLeft + 0.35,
            qBoxTop + quadH / 2,
            { angle: 90, align: "center" }
          );
        }
        if (quad.row < numRows - 1) {
          doc.text(
            `✂️ JUNÇÃO (COLAR COM A FOLHA ${quad.num + numCols})`,
            qBoxLeft + quadW / 2,
            qBoxBottom - 0.2,
            { align: "center" }
          );
        }
        if (quad.row > 0) {
          doc.text(
            `✂️ JUNÇÃO (COLAR COM A FOLHA ${quad.num - numCols})`,
            qBoxLeft + quadW / 2,
            qBoxTop + 0.35,
            { align: "center" }
          );
        }

        // Indicação da dobra do tecido na borda inferior
        if (quad.row === numRows - 1) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8);
          doc.setTextColor(230, 81, 0);
          doc.text(
            "DOBRA DO TECIDO (MEIO DO FUNDO)",
            qBoxLeft + quadW / 2,
            qBoxBottom + 0.45,
            { align: "center" }
          );
        }

        // Cota da caixa de leite
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(120, 100, 90);
        doc.text(`Caixa: ${caixa} cm`, qBoxLeft + 0.3, qBoxTop + 0.5);

        // Rodapé da Folha
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(140, 140, 140);
        doc.text(
          "Calculadora de Necessaire Box Pro • Molde Limpo 100% Escala Real",
          pageWidth / 2,
          pageHeight - 0.9,
          { align: "center" }
        );
      });

      const safeName = nome.replace(/[^\w\s]/gi, "").replace(/\s+/g, "_");
      const fileName = `${safeName}_MOLDE_METADE_${totalFolhas}_FOLHAS_A4.pdf`;

      if (acao === "baixar") {
        try {
          doc.save(fileName);
        } catch (saveErr) {
          console.error("Erro no doc.save:", saveErr);
          const blob = doc.output("blob");
          const url = URL.createObjectURL(blob);
          window.open(url, "_blank");
        }
      } else {
        const blob = doc.output("blob");
        const url = URL.createObjectURL(blob);
        const printWindow = window.open(url, "_blank");
        if (printWindow) {
          printWindow.addEventListener("load", () => {
            setTimeout(() => {
              printWindow.print();
            }, 500);
          });
        } else {
          doc.autoPrint();
          window.open(doc.output("bloburl"), "_blank");
        }
      }
    } catch (err) {
      console.error("Erro ao gerar PDF dividido da metade:", err);
      alert("Ocorreu um erro ao gerar o PDF dividido da metade.");
    }
  };

  // Gerador de Molde Limpo em Folha Única (Sem Arte / Apenas Traçado Vetorial)
  const gerarMoldeLimpoPDF = async (
    formato: "a4" | "a3" | "custom" = "a4",
    orientacao: "p" | "l" = "p",
    acao: "baixar" | "imprimir" = "baixar"
  ) => {
    if (!resultados || !resultados.hasDimensions) {
      alert("Por favor, preencha as medidas antes de gerar o PDF.");
      return;
    }
    const {
      larguraTotal,
      alturaTotal,
      aComp,
      pComp,
      lComp,
      mComp,
      caixa,
    } = resultados;
    const hFinal = moldeMetade ? alturaTotal / 2 : alturaTotal;

    try {
      let finalWidth: number, finalHeight: number;
      if (formato === "a4") {
        [finalWidth, finalHeight] = [21.0, 29.7];
      } else if (formato === "a3") {
        [finalWidth, finalHeight] = [29.7, 42.0];
      } else {
        finalWidth = Math.ceil(larguraTotal + 4);
        finalHeight = Math.ceil(hFinal + 4);
      }

      if (formato !== "custom" && orientacao === "l") {
        [finalWidth, finalHeight] = [finalHeight, finalWidth];
      }

      const doc = new jsPDF({
        orientation: finalWidth > finalHeight ? "l" : "p",
        unit: "cm",
        format: [finalWidth, finalHeight],
        compress: true,
      });

      const pageWidth = finalWidth;
      const pageHeight = finalHeight;
      const startX = (pageWidth - larguraTotal) / 2;
      const startY = (pageHeight - hFinal) / 2;

      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, pageWidth, pageHeight, "F");

      // Cabeçalho
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(93, 64, 55);
      doc.text(
        formato === "custom"
          ? "MOLDE LIMPO 100% ESCALA REAL (FOLHA ÚNICA / PLOTTER)"
          : "MOLDE LIMPO PARA CORTE (SEM ARTE)",
        startX,
        Math.max(1.0, startY - 0.9)
      );

      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(120, 120, 120);
      doc.text(
        `Necessaire: ${lComp} x ${aComp} x ${pComp} cm • Margem: ${mComp} cm • Caixa de Leite: ${caixa} cm • Total: ${larguraTotal.toFixed(1)} x ${hFinal.toFixed(1)} cm`,
        startX,
        Math.max(1.4, startY - 0.45)
      );

      // Quadrado de Teste de Escala 3 x 3 cm para Plotter
      if (formato === "custom") {
        const testX = pageWidth - 4.5;
        const testY = 0.9;
        doc.setDrawColor(93, 64, 55);
        doc.setLineWidth(0.04);
        doc.rect(testX, testY, 3.0, 3.0, "S");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(93, 64, 55);
        doc.text("TESTE ESCALA", testX + 1.5, testY + 1.1, { align: "center" });
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6);
        doc.text("3,0 x 3,0 cm", testX + 1.5, testY + 1.7, { align: "center" });
        doc.text("(Meça com régua)", testX + 1.5, testY + 2.2, { align: "center" });
      }

      // Pontos do molde
      const points: [number, number][] = moldPoints.map((p) => [
        startX + p.x,
        startY + p.y,
      ]);

      // Fundo suave
      doc.setFillColor(250, 252, 250);
      const fillShape = (ctx: any, pts: [number, number][]) => {
        if (pts.length === 0) return;
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i][0], pts[i][1]);
        }
        ctx.lineTo(pts[0][0], pts[0][1]);
        ctx.fill();
      };
      fillShape(doc, points);

      // Linhas principais do contorno
      doc.setDrawColor(40, 40, 40);
      doc.setLineWidth(0.06);
      for (let i = 0; i < points.length; i++) {
        const p1 = points[i];
        const p2 = points[(i + 1) % points.length];
        doc.line(p1[0], p1[1], p2[0], p2[1]);
      }

      // Linhas centrais de divisão e registro
      doc.setDrawColor(0, 102, 204);
      doc.setLineWidth(0.03);
      doc.setLineDashPattern([0.3, 0.3], 0);
      doc.line(
        startX + larguraTotal / 2,
        startY,
        startX + larguraTotal / 2,
        startY + hFinal
      );
      doc.line(
        startX,
        startY + hFinal / 2,
        startX + larguraTotal,
        startY + hFinal / 2
      );
      doc.setLineDashPattern([], 0);

      // Marcação dos nós nos vértices
      doc.setFillColor(0, 0, 0);
      points.forEach(([px, py]) => {
        doc.rect(px - 0.08, py - 0.08, 0.16, 0.16, "F");
      });

      // Medidas
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(80, 80, 80);
      doc.text(
        `${larguraTotal.toFixed(1).replace(".", ",")} cm`,
        pageWidth / 2,
        Math.max(0.6, startY - 0.2),
        { align: "center" }
      );

      const safeName = nome.replace(/[^\w\s]/gi, "").replace(/\s+/g, "_");
      const fileName =
        formato === "custom"
          ? `${safeName}_MOLDE_LIMPO_PLOTTER_100.pdf`
          : `${safeName}_MOLDE_LIMPO_${formato.toUpperCase()}.pdf`;

      if (acao === "baixar") {
        doc.save(fileName);
      } else {
        const blob = doc.output("blob");
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank");
      }
    } catch (err) {
      console.error(err);
      alert("Erro ao gerar PDF limpo.");
    }
  };

  // SVG path generation
  const svgPathD = useMemo(() => {
    if (!moldPoints || moldPoints.length === 0) return "";
    return moldPoints
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
      .concat("Z")
      .join(" ");
  }, [moldPoints]);

  // Acesso direto sem exigência de login ou autorização externa


  return (
    <div className="min-h-screen bg-creme font-sans">
      <header className="bg-white border-b border-marrom/10 sticky top-0 z-50">
        <div className="max-w-[1720px] mx-auto px-4 sm:px-8 h-20 sm:h-24 flex items-center justify-between">
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shadow border border-white/40 overflow-hidden shrink-0 bg-white">
              <img
                src={appLogoImg}
                alt="Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="notranslate" translate="no">
              <h1 className="notranslate text-lg sm:text-2xl font-heading font-black text-marrom leading-none tracking-tight">
                Necessaire Box
              </h1>
              <p className="notranslate text-[10px] sm:text-xs font-sans font-bold text-marrom/80 uppercase tracking-[0.2em] mt-1 lg:text-sm">
                Calculadora de Moldes Pro
              </p>
            </div>
          </div>

          {/* Desktop Menu */}
          <div className="hidden lg:flex items-center gap-6">
            <button
              onClick={() => setShowHowToUse(true)}
              className="flex items-center gap-2 hover:opacity-80 transition-all cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full border border-laranja/30 flex items-center justify-center text-laranja font-black text-sm bg-white lg:text-base">
                ?
              </div>
              <div className="flex flex-col leading-tight text-left">
                <span className="text-[10px] font-bold text-marrom/75 uppercase">Como</span>
                <span className="text-xs font-black text-marrom uppercase lg:text-sm">Usar</span>
              </div>
            </button>


            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-2.5 bg-[#5D4037] hover:bg-[#4E342E] text-[#F3ECE1] font-black text-base sm:text-lg px-6 py-3 rounded-2xl transition-all shadow-md cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                title="Voltar ao WiseMagic"
              >
                <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                <span>Voltar ao WiseMagic</span>
              </button>
            )}

          </div>

          {/* Mobile Menu Toggle */}
          <div className="lg:hidden flex items-center gap-2">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-2 bg-[#5D4037] text-[#F3ECE1] font-black text-sm sm:text-base px-4 py-2.5 rounded-xl cursor-pointer"
                title="Voltar ao WiseMagic"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Voltar</span>
              </button>
            )}
            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="w-10 h-10 rounded-xl bg-creme border border-marrom/10 flex items-center justify-center text-marrom cursor-pointer"
            >
              {showMobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Content */}
        <AnimatePresence>
          {showMobileMenu && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="lg:hidden bg-white border-t border-marrom/5 overflow-hidden"
            >
              <div className="px-6 py-6 space-y-4">
                <button
                  onClick={() => {
                    setShowHowToUse(true);
                    setShowMobileMenu(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 p-3.5 rounded-xl border border-laranja/20 bg-laranja/5 text-laranja font-black text-xs uppercase tracking-wider cursor-pointer lg:text-sm"
                >
                  <HelpCircle className="w-5 h-5" />
                  <span>COMO USAR</span>
                </button>

              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="max-w-[1920px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <AnimatePresence mode="wait">
          {activeTab === "calculator" && (
            <motion.div
              key="calc"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full"
            >
              {telaInicial ? (
                /* TELA INICIAL LIMPA DE BOAS-VINDAS DA ARTESÃ (CONFORME A FOTO) */
                <motion.div
                  key="tela-inicial"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  className="max-w-5xl lg:max-w-6xl mx-auto py-4 sm:py-8 px-2 sm:px-4 text-center relative"
                >


                  {/* Logo no topo conforme a foto da artesã */}
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden shadow-lg border-2 border-white/80 mx-auto mb-4 hover:scale-105 transition-transform duration-300 bg-white">
                    <img
                      src={appLogoImg}
                      alt="Logo Calculadora de Necessaire Box"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Título de Boas-Vindas */}
                  <div className="relative inline-block mb-1">
                    <span className="text-pink-400 absolute -left-8 sm:-left-12 top-0 text-xl sm:text-3xl animate-bounce">♡</span>
                    <span className="text-pink-400 absolute -right-8 sm:-right-12 top-0 text-xl sm:text-3xl animate-bounce">♡</span>
                    <h1 className="text-3xl sm:text-5xl md:text-6xl font-heading font-black text-[#4E342E] tracking-tight uppercase">
                      BEM-VINDA, ARTESÃ!
                    </h1>
                  </div>
                  <p className="text-xs sm:text-sm lg:text-base font-black text-[#8D6E63] uppercase tracking-[0.25em] mb-4">
                    ACESSE SUA FERRAMENTA DE TRABALHO
                  </p>

                  <div className="flex items-center justify-center gap-2 mb-5">
                    <div className="w-10 h-[1.5px] bg-pink-300/80" />
                    <span className="text-pink-500 text-xs lg:text-sm">♥</span>
                    <div className="w-10 h-[1.5px] bg-pink-300/80" />
                  </div>

                  {/* Faixa / Pílula de Destaque Rosa Pontilhada */}
                  <div className="inline-flex items-center gap-2.5 px-6 py-2.5 sm:px-8 sm:py-3 rounded-full border-2 border-dashed border-[#F48FB1] bg-[#FFF0F5] text-[#C2185B] font-heading font-black text-xs sm:text-sm md:text-base shadow-xs uppercase tracking-wide mb-8 sm:mb-10">
                    <span className="text-pink-500">♡</span>
                    <span>CLIQUE E ESCOLHA A SUA NECESSAIRE BOX!</span>
                    <span className="text-pink-500">♡</span>
                  </div>

                  {/* OS DOIS CARDS LADO A LADO COM FOTOS E BOTÕES DESTACADOS */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 max-w-4xl lg:max-w-5xl mx-auto">
                    {/* CARD 1: NECESSAIRE BOX 1 (VERDE) */}
                    <div className="bg-[#DDF2E4] border-2 border-[#A8D8B9] rounded-[2.5rem] p-4 sm:p-6 flex flex-col justify-between shadow-sm hover:shadow-xl transition-all duration-300">
                      <div className="rounded-2xl overflow-hidden shadow-sm border border-white/90 bg-white mb-5 aspect-[4/5] relative group">
                        <img
                          src={box1Img}
                          alt="Necessaire Box 1"
                          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setTipoModelo("box1");
                          setTelaInicial(false);
                        }}
                        className="w-full bg-[#2E7D32] hover:bg-[#1B5E20] active:scale-[0.98] text-white font-heading font-black text-sm sm:text-base md:text-lg py-4 px-6 rounded-full shadow-lg hover:shadow-green-900/20 transition-all flex items-center justify-center gap-3 cursor-pointer uppercase tracking-wider"
                      >
                        <span>NECESSAIRE BOX 1</span>
                        <span className="text-xl font-black">›</span>
                      </button>
                    </div>

                    {/* CARD 2: NECESSAIRE BOX 2 (LARANJA) */}
                    <div className="bg-[#FFE8D6] border-2 border-[#FFCCAA] rounded-[2.5rem] p-4 sm:p-6 flex flex-col justify-between shadow-sm hover:shadow-xl transition-all duration-300">
                      <div className="rounded-2xl overflow-hidden shadow-sm border border-white/90 bg-white mb-5 aspect-[4/5] relative group">
                        <img
                          src={box2Img}
                          alt="Necessaire Box 2"
                          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setTipoModelo("box2");
                          setTelaInicial(false);
                        }}
                        className="w-full bg-[#F4511E] hover:bg-[#D84315] active:scale-[0.98] text-white font-heading font-black text-sm sm:text-base md:text-lg py-4 px-6 rounded-full shadow-lg hover:shadow-orange-900/20 transition-all flex items-center justify-center gap-3 cursor-pointer uppercase tracking-wider"
                      >
                        <span>NECESSAIRE BOX 2</span>
                        <span className="text-xl font-black">›</span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <>
                  {/* BARRA SUPERIOR DO WORKSPACE COM APENAS UM BOTÃO PARA NÃO CONFUNDIR A CLIENTE */}
                  <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm border border-marrom/15 mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 w-full sm:w-auto">
                      <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-xs border border-white/60 overflow-hidden shrink-0 bg-white">
                        <img
                          src={appLogoImg}
                          alt="Logo"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] sm:text-xs lg:text-sm font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                            tipoModelo === "box1" ? "bg-[#2E7D32]/10 text-[#2E7D32]" : "bg-laranja/10 text-laranja"
                          }`}>
                            {tipoModelo === "box1" ? "Modelo 1 Ativo" : "Modelo 2 Ativo"}
                          </span>
                        </div>
                        <h2 className="text-base sm:text-xl lg:text-2xl font-heading font-black text-marrom leading-tight mt-0.5">
                          {tipoModelo === "box1" ? "Necessaire Box Clássica" : "Necessaire Box 2 (Caixinha Dupla)"}
                        </h2>
                      </div>
                    </div>

                    {/* SÓ UM BOTÃO PARA A CLIENTE NÃO CONFUNDIR CONFORME PEDIDO */}
                    <button
                      type="button"
                      onClick={() => setTelaInicial(true)}
                      className="w-full sm:w-auto px-5 py-3 rounded-2xl border-2 border-laranja/30 bg-laranja/5 hover:bg-laranja/15 active:scale-98 text-marrom font-heading font-black text-xs sm:text-sm uppercase tracking-wide transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs shrink-0"
                      title="Voltar para a tela inicial e escolher outro modelo"
                    >
                      <span className="text-base leading-none text-laranja font-black">←</span>
                      <span>Trocar Modelo</span>
                    </button>
                  </div>

                  {/* GRID COM 3 COLUNAS CONFORME O DESIGN ORIGINAL */}
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* COLUNA 1 (ESQUERDA): CONFIGURAÇÃO, SUGESTÕES E CUSTOS */}
                <div className="xl:col-span-3 space-y-4">
                  {tipoModelo === "box2" ? (
                    <>
                      {/* 1. Configuração do Molde Box 2 (Conforme Foto 2 da Artesã) */}
                      <Card className="border border-marrom/20 rounded-2xl shadow-sm overflow-hidden bg-white">
                        <div className="h-3 sm:h-3.5 bg-laranja w-full" />
                        <CardHeader className="py-3.5 px-5 flex flex-row items-center justify-between gap-3 border-b border-marrom/5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-laranja/10 flex items-center justify-center shrink-0">
                              <Settings2 className="w-5 h-5 text-laranja" />
                            </div>
                            <div>
                              <CardTitle className="text-base font-heading font-black text-marrom uppercase tracking-tight">
                                Configuração Box 2
                              </CardTitle>
                              <CardDescription className="text-marrom/75 text-xs sm:text-sm font-semibold">
                                4 Pontas e Cortes do Meio
                              </CardDescription>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setBox2Nome("Necessaire Box 2");
                              setBox2Largura("26");
                              setBox2Altura("20");
                              setBox2PontasLargura("1,57");
                              setBox2PontasAltura("1,36");
                              setBox2MeioLargura("1,53");
                              setBox2MeioAltura("2,49");
                              setBox2Margem("0");
                            }}
                            className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-marrom/70 hover:text-laranja bg-marrom/5 hover:bg-laranja/10 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                            title="Restaurar padrão"
                          >
                            <ResetIcon className="w-4 h-4" />
                            <span>Padrão</span>
                          </button>
                        </CardHeader>
                        <CardContent className="p-5 space-y-4">
                          <div className="space-y-1.5">
                            <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide">
                              Nome do Projeto
                            </Label>
                            <Input
                              type="text"
                              value={box2Nome}
                              onChange={(e) => setBox2Nome(e.target.value)}
                              placeholder="Necessaire Box 2"
                              className="h-11 rounded-xl border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-sm sm:text-base px-3.5"
                            />
                          </div>

                          {/* Largura e Altura do Gabarito com Sliders */}
                          <div className="grid grid-cols-2 gap-3.5">
                            <div className="space-y-1.5">
                              <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide flex items-center gap-1">
                                <span>⤢</span> Largura gabarito (cm)
                              </Label>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={box2Largura}
                                onChange={(e) => setBox2Largura(e.target.value)}
                                className="h-11 rounded-xl border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-center text-sm sm:text-base px-3.5"
                              />
                              <input
                                type="range"
                                min={10}
                                max={60}
                                step={0.5}
                                value={parseFloat(box2Largura.replace(",", ".")) || 26}
                                onChange={(e) => setBox2Largura(String(e.target.value))}
                                className="w-full accent-laranja cursor-pointer"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide flex items-center gap-1">
                                <span>↕</span> Altura gabarito (cm)
                              </Label>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={box2Altura}
                                onChange={(e) => setBox2Altura(e.target.value)}
                                className="h-11 rounded-xl border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-center text-sm sm:text-base px-3.5"
                              />
                              <input
                                type="range"
                                min={10}
                                max={60}
                                step={0.5}
                                value={parseFloat(box2Altura.replace(",", ".")) || 20}
                                onChange={(e) => setBox2Altura(String(e.target.value))}
                                className="w-full accent-laranja cursor-pointer"
                              />
                            </div>
                          </div>

                          {/* 4 Pontas Largura e Altura com Sliders */}
                          <div className="grid grid-cols-2 gap-3.5 pt-1 border-t border-marrom/10">
                            <div className="space-y-1.5">
                              <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide flex items-center gap-1">
                                <span>⏸</span> 4 pontas largura (cm)
                              </Label>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={box2PontasLargura}
                                onChange={(e) => setBox2PontasLargura(e.target.value)}
                                className="h-11 rounded-xl border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-center text-sm sm:text-base px-3.5"
                              />
                              <input
                                type="range"
                                min={0}
                                max={15}
                                step={0.1}
                                value={parseFloat(box2PontasLargura.replace(",", ".")) || 1.57}
                                onChange={(e) => setBox2PontasLargura(String(Number(e.target.value).toFixed(2)).replace(".", ","))}
                                className="w-full accent-laranja cursor-pointer"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide flex items-center gap-1">
                                <span>☰</span> 4 pontas altura (cm)
                              </Label>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={box2PontasAltura}
                                onChange={(e) => setBox2PontasAltura(e.target.value)}
                                className="h-11 rounded-xl border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-center text-sm sm:text-base px-3.5"
                              />
                              <input
                                type="range"
                                min={0}
                                max={15}
                                step={0.1}
                                value={parseFloat(box2PontasAltura.replace(",", ".")) || 1.36}
                                onChange={(e) => setBox2PontasAltura(String(Number(e.target.value).toFixed(2)).replace(".", ","))}
                                className="w-full accent-laranja cursor-pointer"
                              />
                            </div>
                          </div>

                          {/* Corte do Meio Largura e Altura com Sliders */}
                          <div className="grid grid-cols-2 gap-3.5 pt-1 border-t border-marrom/10">
                            <div className="space-y-1.5">
                              <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide flex items-center gap-1">
                                <span>⏸</span> Corte meio largura (cm)
                              </Label>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={box2MeioLargura}
                                onChange={(e) => setBox2MeioLargura(e.target.value)}
                                className="h-11 rounded-xl border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-center text-sm sm:text-base px-3.5"
                              />
                              <input
                                type="range"
                                min={0}
                                max={15}
                                step={0.1}
                                value={parseFloat(box2MeioLargura.replace(",", ".")) || 1.53}
                                onChange={(e) => setBox2MeioLargura(String(Number(e.target.value).toFixed(2)).replace(".", ","))}
                                className="w-full accent-laranja cursor-pointer"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide flex items-center gap-1">
                                <span>☰</span> Corte meio altura (cm)
                              </Label>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={box2MeioAltura}
                                onChange={(e) => setBox2MeioAltura(e.target.value)}
                                className="h-11 rounded-xl border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-center text-sm sm:text-base px-3.5"
                              />
                              <input
                                type="range"
                                min={0}
                                max={25}
                                step={0.1}
                                value={parseFloat(box2MeioAltura.replace(",", ".")) || 2.49}
                                onChange={(e) => setBox2MeioAltura(String(Number(e.target.value).toFixed(2)).replace(".", ","))}
                                className="w-full accent-laranja cursor-pointer"
                              />
                            </div>
                          </div>

                          {/* Margem de Costura */}
                          <div className="space-y-1.5 pt-1 border-t border-marrom/10">
                            <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide flex items-center gap-1">
                              <span>✂</span> Margem de costura (cm)
                            </Label>
                            <Input
                              type="text"
                              inputMode="decimal"
                              value={box2Margem}
                              onChange={(e) => setBox2Margem(e.target.value)}
                              placeholder="0"
                              className="h-11 rounded-xl border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-center text-sm sm:text-base px-3.5"
                            />
                          </div>
                        </CardContent>
                      </Card>

                      {/* 2. Sugestões de Medidas Box 2 */}
                      <Card className="border border-marrom/20 rounded-2xl shadow-sm overflow-hidden bg-white">
                        <div className="h-3 sm:h-3.5 bg-laranja w-full" />
                        <CardHeader className="py-3.5 px-5 flex items-center gap-3 border-b border-marrom/5">
                          <div className="w-9 h-9 rounded-xl bg-laranja/10 flex items-center justify-center shrink-0">
                            <Sparkles className="w-5 h-5 text-laranja" />
                          </div>
                          <div>
                            <CardTitle className="text-base font-heading font-black text-marrom uppercase tracking-tight">
                              Sugestões Box 2
                            </CardTitle>
                            <CardDescription className="text-marrom/75 text-xs sm:text-sm font-semibold">
                              Escolha um padrão da Box 2
                            </CardDescription>
                          </div>
                        </CardHeader>
                        <CardContent className="p-0">
                          <table className="w-full text-left">
                            <thead className="bg-creme/40 border-y border-marrom/10 text-marrom/85 font-black uppercase text-xs tracking-wider lg:text-sm">
                              <tr>
                                <th className="p-3 pl-4">MODELO</th>
                                <th className="p-3">GABARITO</th>
                                <th className="p-3 text-center">4 PONTAS</th>
                                <th className="p-3 text-center pr-4">PAPEL</th>
                              </tr>
                            </thead>
                            <tbody className="font-bold text-marrom text-xs sm:text-sm">
                              {[
                                ["Gabarito A4 (Fotos 1 e 2)", "26", "20", "1,57", "1,36", "1,53", "2,49", "A4"],
                                ["Box 2 Grande (Foto 3)", "35", "42", "5", "5", "5", "10", "A3"],
                                ["Box 2 Retangular (2x3)", "25", "30", "2", "3", "2", "6", "A4"],
                                ["Box 2 Média", "28", "32", "3,5", "3,5", "3,5", "7", "A3"],
                              ].map(([t, w, h, pw, ph, mw, mh, papel]) => (
                                <tr
                                  key={t}
                                  className="border-b border-marrom/5 hover:bg-laranja/5 cursor-pointer transition-colors"
                                  onClick={() => {
                                    setBox2Nome(t);
                                    setBox2Largura(w);
                                    setBox2Altura(h);
                                    setBox2PontasLargura(pw);
                                    setBox2PontasAltura(ph);
                                    setBox2MeioLargura(mw);
                                    setBox2MeioAltura(mh);
                                    setBox2Margem("0");
                                  }}
                                >
                                  <td className="p-3 pl-4 font-black">{t}</td>
                                  <td className="p-3 text-marrom/80 font-bold">{w} x {h}</td>
                                  <td className="p-3 text-center font-bold">{pw} x {ph}</td>
                                  <td
                                    className={`p-3 text-center pr-4 font-black ${
                                      papel === "A4" ? "text-verde" : "text-laranja"
                                    }`}
                                  >
                                    {papel}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </CardContent>
                      </Card>
                    </>
                  ) : (
                    <>
                      {/* 1. Configuração do Molde Box 1 (Original 100% Preservado) */}
                      <Card className="border border-marrom/20 rounded-2xl shadow-sm overflow-hidden bg-white">
                        <div className="h-3 sm:h-3.5 bg-laranja w-full" />
                        <CardHeader className="py-3.5 px-5 flex flex-row items-center justify-between gap-3 border-b border-marrom/5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-laranja/10 flex items-center justify-center shrink-0">
                              <Settings2 className="w-5 h-5 text-laranja" />
                            </div>
                            <div>
                              <CardTitle className="text-base font-heading font-black text-marrom uppercase tracking-tight">
                                Configuração do Molde
                              </CardTitle>
                              <CardDescription className="text-marrom/75 text-xs sm:text-sm font-semibold">
                                Insira as medidas do seu projeto
                              </CardDescription>
                            </div>
                          </div>

                          {(largura || altura || profundidade || nome) && (
                            <button
                              type="button"
                              onClick={() => {
                                setNome("");
                                setLargura("");
                                setAltura("");
                                setProfundidade("");
                                setMargem("0");
                              }}
                              className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-marrom/70 hover:text-red-500 bg-marrom/5 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                              title="Limpar campos"
                            >
                              <ResetIcon className="w-4 h-4" />
                              <span>Zerar</span>
                            </button>
                          )}
                        </CardHeader>
                        <CardContent className="p-5 space-y-4">
                          <div className="space-y-1.5">
                            <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide">
                              Nome do Projeto
                            </Label>
                            <Input
                              type="text"
                              value={nome}
                              onChange={(e) => setNome(e.target.value)}
                              placeholder="Minha Necessaire"
                              className="h-11 rounded-xl border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-sm sm:text-base px-3.5"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3.5">
                            <div className="space-y-1.5">
                              <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide">
                                Largura (cm)
                              </Label>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={largura}
                                onChange={(e) => setLargura(e.target.value)}
                                placeholder="0,0"
                                className="h-11 rounded-xl border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-sm sm:text-base px-3.5"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide">
                                Altura (cm)
                              </Label>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={altura}
                                onChange={(e) => setAltura(e.target.value)}
                                placeholder="0,0"
                                className="h-11 rounded-xl border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-sm sm:text-base px-3.5"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3.5">
                            <div className="space-y-1.5">
                              <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide">
                                Profundidade (cm)
                              </Label>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={profundidade}
                                onChange={(e) => setProfundidade(e.target.value)}
                                placeholder="0,0"
                                className="h-11 rounded-xl border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-sm sm:text-base px-3.5"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide">
                                Margem Costura (cm)
                              </Label>
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={margem}
                                onChange={(e) => setMargem(e.target.value)}
                                placeholder="0"
                                className="h-11 rounded-xl border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-sm sm:text-base px-3.5"
                              />
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      {/* 2. Sugestões de Medidas Box 1 (Original 100% Preservado) */}
                      <Card className="border border-marrom/20 rounded-2xl shadow-sm overflow-hidden bg-white">
                        <div className="h-3 sm:h-3.5 bg-laranja w-full" />
                        <CardHeader className="py-3.5 px-5 flex items-center gap-3 border-b border-marrom/5">
                          <div className="w-9 h-9 rounded-xl bg-laranja/10 flex items-center justify-center shrink-0">
                            <Sparkles className="w-5 h-5 text-laranja" />
                          </div>
                          <div>
                            <CardTitle className="text-base font-heading font-black text-marrom uppercase tracking-tight">
                              Sugestões de Medidas
                            </CardTitle>
                            <CardDescription className="text-marrom/75 text-xs sm:text-sm font-semibold">
                              Escolha um padrão para aplicar
                            </CardDescription>
                          </div>
                        </CardHeader>
                        <CardContent className="p-0">
                          <table className="w-full text-left">
                            <thead className="bg-creme/40 border-y border-marrom/10 text-marrom/85 font-black uppercase text-xs tracking-wider lg:text-sm">
                              <tr>
                                <th className="p-3 pl-4">TAMANHO</th>
                                <th className="p-3">L / A / P</th>
                                <th className="p-3 text-center">TOTAL</th>
                                <th className="p-3 text-center pr-4">PAPEL</th>
                              </tr>
                            </thead>
                            <tbody className="font-bold text-marrom text-xs sm:text-sm">
                              {[
                                ["Necessaire Diamante", "22 / 12 / 12", "35 x 45", "A3"],
                                ["Box Clássica", "17 / 11 / 7", "28 x 36", "A3"],
                                ["Box Média", "18 / 10 / 6", "28 x 32", "A3"],
                                ["Box Quadrada (P)", "16 / 8 / 6", "24 x 28", "A3"],
                                ["Mini Box", "12 / 8 / 5", "20 x 26", "A4"],
                              ].map(([t, m, total, papel]) => (
                                <tr
                                  key={t}
                                  className="border-b border-marrom/5 hover:bg-laranja/5 cursor-pointer transition-colors"
                                  onClick={() => {
                                    const parts = m.split(" / ");
                                    setNome(t);
                                    setLargura(parts[0]);
                                    setAltura(parts[1]);
                                    setProfundidade(parts[2]);
                                    setMargem(t === "Necessaire Diamante" ? "1,0" : "0");
                                  }}
                                >
                                  <td className="p-3 pl-4 font-black">{t}</td>
                                  <td className="p-3 text-marrom/80 font-bold">{m}</td>
                                  <td className="p-3 text-center font-bold">{total}</td>
                                  <td
                                    className={`p-3 text-center pr-4 font-black ${
                                      papel === "A4" ? "text-verde" : "text-laranja"
                                    }`}
                                  >
                                    {papel}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </CardContent>
                      </Card>
                    </>
                  )}

                  {/* 3. Produção e Custos */}
                  <Card className="border border-marrom/20 rounded-2xl shadow-sm overflow-hidden bg-white">
                    <div className="h-3 sm:h-3.5 bg-laranja w-full" />
                    <CardHeader className="py-3.5 px-5 flex items-center gap-3 border-b border-marrom/5">
                      <div className="w-9 h-9 rounded-xl bg-laranja/10 flex items-center justify-center shrink-0">
                        <Scissors className="w-5 h-5 text-laranja" />
                      </div>
                      <div>
                        <CardTitle className="text-base font-heading font-black text-marrom uppercase tracking-tight">
                          Cálculo de Produção e Custos
                        </CardTitle>
                        <CardDescription className="text-marrom/75 text-xs sm:text-sm font-semibold">
                          Estime peças e gastos por metro de tecido
                        </CardDescription>
                      </div>
                    </CardHeader>
                    <CardContent className="p-4 sm:p-5 space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide">
                            Largura Tecido (cm)
                          </Label>
                          <Input
                            type="number"
                            value={larguraTecido}
                            onChange={(e) =>
                              setLarguraTecido(Number(e.target.value))
                            }
                            className="h-10 rounded-lg border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-sm px-3 lg:text-base"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide">
                            Comprimento (cm)
                          </Label>
                          <Input
                            type="number"
                            value={comprimentoTecido}
                            onChange={(e) =>
                              setComprimentoTecido(Number(e.target.value))
                            }
                            className="h-10 rounded-lg border border-marrom/20 bg-[#FAF8F5] text-marrom font-bold text-sm px-3 lg:text-base"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide">
                          Preço do Metro (R$)
                        </Label>
                        <div className="flex items-center h-10 rounded-lg border border-marrom/20 bg-[#FAF8F5] px-3">
                          <span className="text-marrom/70 font-black text-sm mr-2 lg:text-base">
                            R$
                          </span>
                          <input
                            type="number"
                            value={precoMetro || ""}
                            onChange={(e) =>
                              setPrecoMetro(Number(e.target.value))
                            }
                            className="w-full bg-transparent border-0 focus:outline-none text-marrom font-bold text-sm lg:text-base"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div className="bg-[#FEF6F3] p-3.5 rounded-xl border border-[#FFE0D1] flex flex-col justify-center">
                          <p className="text-xs font-black uppercase text-laranja tracking-wide lg:text-sm">
                            TOTAL DE PEÇAS
                          </p>
                          <p className="text-2xl sm:text-3xl font-heading font-black text-marrom leading-none my-1.5">
                            {producao.totalUnidades}
                          </p>
                          <p className="text-xs text-marrom/80 font-bold lg:text-sm">
                            {producao.unidadesLargura}L × {producao.unidadesComprimento}C
                          </p>
                        </div>
                        <div className="bg-[#F2FAF3] p-3.5 rounded-xl border border-[#D5EED8] flex flex-col justify-center">
                          <p className="text-xs font-black uppercase text-[#2E7D32] tracking-wide lg:text-sm">
                            CUSTO POR PEÇA
                          </p>
                          <p className="text-2xl sm:text-3xl font-heading font-black text-marrom leading-none my-1.5">
                            R$ {producao.custoUnitario.toFixed(2).replace(".", ",")}
                          </p>
                          <p className="text-xs text-marrom/80 font-bold lg:text-sm">
                            Tot: R$ {producao.custoTotal.toFixed(2).replace(".", ",")}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* COLUNA 2 (CENTRO): MÉTRICAS, KIT DIGITAL / PAPÉIS E ELEMENTOS */}
                <div className="xl:col-span-5 space-y-4">
                  {/* Linha com 3 Métricas Topo */}
                  <div className="flex sm:grid sm:grid-cols-3 gap-2.5 sm:gap-3.5 overflow-x-auto sm:overflow-visible pb-2 sm:pb-0 scrollbar-thin snap-x">
                    <Card className="min-w-[170px] sm:min-w-0 flex-1 shrink-0 sm:shrink snap-start border border-marrom/20 rounded-2xl shadow-xs bg-white p-3.5 sm:p-4">
                      <div className="flex gap-3 items-center">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#A8D1B1]/30 text-verde shrink-0">
                          <Scissors className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-black text-marrom/80 uppercase tracking-tight whitespace-nowrap">
                            LARGURA TOTAL
                          </p>
                          <div className="flex items-baseline gap-1">
                            <span className="text-xl sm:text-3xl font-heading font-black text-marrom leading-tight">
                              {resultados.hasDimensions
                                ? resultados.larguraTotal.toFixed(1).replace(".", ",")
                                : "0,0"}
                            </span>
                            <span className="text-xs sm:text-sm font-black text-marrom/70">
                              cm
                            </span>
                          </div>
                          <p className="text-xs text-marrom/70 font-semibold whitespace-nowrap lg:text-sm">
                            Medida do papel
                          </p>
                        </div>
                      </div>
                    </Card>

                    <Card className="min-w-[170px] sm:min-w-0 flex-1 shrink-0 sm:shrink snap-start border border-marrom/20 rounded-2xl shadow-xs bg-white p-3.5 sm:p-4">
                      <div className="flex gap-3 items-center">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#A8D1B1]/30 text-verde shrink-0">
                          <Scissors className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-black text-marrom/80 uppercase tracking-tight whitespace-nowrap">
                            ALTURA TOTAL
                          </p>
                          <div className="flex items-baseline gap-1">
                            <span className="text-xl sm:text-3xl font-heading font-black text-marrom leading-tight">
                              {resultados.hasDimensions
                                ? (moldeMetade
                                    ? resultados.alturaTotal / 2
                                    : resultados.alturaTotal
                                  )
                                    .toFixed(1)
                                    .replace(".", ",")
                                : "0,0"}
                            </span>
                            <span className="text-xs sm:text-sm font-black text-marrom/70">
                              cm
                            </span>
                          </div>
                          <p className="text-xs text-marrom/70 font-semibold whitespace-nowrap lg:text-sm">
                            Medida do papel
                          </p>
                        </div>
                      </div>
                    </Card>

                    <Card className="min-w-[170px] sm:min-w-0 flex-1 shrink-0 sm:shrink snap-start border border-marrom/20 rounded-2xl shadow-xs bg-white p-3.5 sm:p-4">
                      <div className="flex gap-3 items-center">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#FFCCBC]/40 text-laranja shrink-0">
                          <Box className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-black text-marrom/80 uppercase tracking-tight whitespace-nowrap">
                            RECORTE LATERAL
                          </p>
                          <div className="flex items-baseline gap-1">
                            <span className="text-xl sm:text-3xl font-heading font-black text-marrom leading-tight">
                              {resultados.hasDimensions
                                ? resultados.caixa.toFixed(1).replace(".", ",")
                                : "0,0"}
                            </span>
                            <span className="text-xs sm:text-sm font-black text-marrom/70">
                              cm
                            </span>
                          </div>
                          <p className="text-xs text-marrom/70 font-semibold whitespace-nowrap lg:text-sm">
                            Corte / Fundo
                          </p>
                        </div>
                      </div>
                    </Card>
                  </div>

                  {/* Kit Digital / Papéis de Fundo */}
                  <Card className="border border-marrom/20 rounded-2xl shadow-sm overflow-hidden bg-white">
                    <div className="h-3 sm:h-3.5 bg-laranja w-full" />
                    <CardHeader className="py-3.5 px-4 sm:px-5 flex flex-col gap-2.5 border-b border-marrom/5">
                      <div className="flex items-center gap-3 w-full">
                        <div className="w-9 h-9 rounded-xl bg-laranja/10 flex items-center justify-center shrink-0">
                          <Layers className="w-5 h-5 text-laranja" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <CardTitle className="text-base font-heading font-black text-marrom uppercase tracking-tight">
                            Kit Digital / Papéis de Fundo
                          </CardTitle>
                          <CardDescription className="text-marrom/75 text-xs sm:text-sm font-semibold">
                            Estampe os painéis com rotação e encaixe automático (Frente, Meios e Costas)
                          </CardDescription>
                        </div>
                      </div>

                      <div className="flex items-center flex-wrap gap-2 w-full pt-1">
                        <button
                          type="button"
                          onClick={mirrorFrontToBack}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-laranja to-[#E65100] hover:from-[#E65100] hover:to-[#BF360C] text-white font-black text-xs uppercase rounded-xl shadow-xs hover:shadow transition-all shrink-0 cursor-pointer lg:text-sm"
                          title="Espelhar e copiar tudo da Frente (Painel Cima, Faixa Meio e Elementos) para o lado de Baixo (Costas 180°)"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Espelhar Frente p/ Costas (180°)</span>
                        </button>

                        {layers.some((l) => l.kind !== "element") && (
                          <button
                            type="button"
                            onClick={() => {
                              setLayers((prev) => prev.filter((l) => l.kind === "element"));
                              if (activeLayer && activeLayer.kind !== "element") {
                                setSelectedLayerId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 font-black text-xs uppercase rounded-xl border border-red-200 transition-all shrink-0 cursor-pointer lg:text-sm"
                            title="Remover todas as estampas do Kit Digital"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Limpar Papéis</span>
                          </button>
                        )}

                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-laranja/5 text-marrom font-black text-xs uppercase rounded-xl border border-marrom/20 shadow-xs transition-all shrink-0 lg:text-sm">
                          <PlusCircle className="w-3.5 h-3.5 text-laranja" />
                          <span>Preencher Todo</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleImageUpload(e, "full")}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </CardHeader>

                    <CardContent className="p-4 sm:p-5 space-y-4">
                      {/* Slots de Papel do Kit Digital (Painel Cima e Meio Frente com Copiar Baixo e Copiar Meio) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Slot 1: Painel Cima (Frente 0°) */}
                        {(() => {
                          const paper = layers.find(
                            (l) => l.kind === "paper_top"
                          );
                          return (
                            <div
                              className={`p-3 rounded-xl border border-dashed flex flex-col justify-between min-h-[135px] transition-all ${
                                paper
                                  ? selectedLayerId === paper.id
                                    ? "border-laranja bg-laranja/5 ring-2 ring-laranja/30"
                                    : "border-verde/40 bg-white"
                                  : "border-marrom/20 bg-[#FAF8F5]"
                              }`}
                            >
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs sm:text-sm font-black text-marrom uppercase tracking-tight">
                                  Painel Cima
                                </span>
                                <span className="text-xs font-bold px-2 py-0.5 rounded bg-laranja/10 text-laranja uppercase lg:text-sm">
                                  0° Frente
                                </span>
                              </div>

                              {paper ? (
                                <div className="space-y-2">
                                  <div
                                    onClick={() => setSelectedLayerId(paper.id)}
                                    className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-white border border-marrom/10 hover:border-laranja/40 shadow-xs"
                                  >
                                    <img
                                      src={paper.src}
                                      alt="Frente"
                                      className="w-9 h-9 object-cover rounded-md border shrink-0"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs sm:text-sm font-bold text-marrom truncate">
                                        Papel Frente
                                      </p>
                                      <p className="text-xs text-marrom/70 font-semibold lg:text-sm">
                                        {paper.w.toFixed(1)} × {paper.h.toFixed(1)} cm
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex flex-col gap-1.5">
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <label className="w-full text-center text-xs font-black py-1.5 bg-marrom/5 hover:bg-marrom/10 rounded-md cursor-pointer text-marrom lg:text-sm">
                                        Trocar
                                        <input
                                          type="file"
                                          accept="image/*"
                                          onChange={(e) =>
                                            handleImageUpload(e, "top")
                                          }
                                          className="hidden"
                                        />
                                      </label>
                                      <button
                                        type="button"
                                        onClick={() => setDrivePickerPreset("top")}
                                        className="w-full text-center text-xs font-black py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-md cursor-pointer flex items-center justify-center gap-1 lg:text-sm"
                                      >
                                        <FolderArchive className="size-3" /> Drive
                                      </button>
                                    </div>
                                    <div className="flex items-center justify-between gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => duplicateLayerSmart(paper)}
                                        className="flex-1 py-1.5 px-2 text-xs font-black text-laranja bg-laranja/10 hover:bg-laranja/20 rounded-md cursor-pointer text-center lg:text-sm"
                                        title="Copiar para o Painel Baixo (180°)"
                                      >
                                        Copiar Baixo
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => deleteLayer(paper.id)}
                                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-md cursor-pointer"
                                        title="Remover"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex flex-col gap-1.5">
                                  <label className="cursor-pointer flex flex-col items-center justify-center p-2.5 rounded-xl bg-white border border-marrom/15 hover:border-laranja text-center transition-all group min-h-[70px]">
                                    <span className="text-xs sm:text-sm font-black text-laranja group-hover:underline">
                                      + PAINEL CIMA (0°)
                                    </span>
                                    <span className="text-[10px] text-marrom/60">Do computador</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      onChange={(e) =>
                                        handleImageUpload(e, "top")
                                      }
                                      className="hidden"
                                    />
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => setDrivePickerPreset("top")}
                                    className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer hover:opacity-90 transition-all lg:text-sm"
                                  >
                                    <FolderArchive className="w-3.5 h-3.5" />
                                    <span>Pegar do Drive</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Slot 2: Faixa Meio Frente (0°) */}
                        {(() => {
                          const paper = layers.find(
                            (l) => l.kind === "paper_fundo_top" || l.kind === "paper_fundo"
                          );
                          return (
                            <div
                              className={`p-3 rounded-xl border border-dashed flex flex-col justify-between min-h-[135px] transition-all ${
                                paper
                                  ? selectedLayerId === paper.id
                                    ? "border-laranja bg-laranja/5 ring-2 ring-laranja/30"
                                    : "border-verde/40 bg-white"
                                  : "border-marrom/20 bg-[#FAF8F5]"
                              }`}
                            >
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs sm:text-sm font-black text-marrom uppercase tracking-tight">
                                  Meio Frente
                                </span>
                                <span className="text-xs font-bold px-2 py-0.5 rounded bg-laranja/10 text-laranja uppercase lg:text-sm">
                                  0° Meio
                                </span>
                              </div>

                              {paper ? (
                                <div className="space-y-2">
                                  <div
                                    onClick={() => setSelectedLayerId(paper.id)}
                                    className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-white border border-marrom/10 hover:border-laranja/40 shadow-xs"
                                  >
                                    <img
                                      src={paper.src}
                                      alt="Meio Frente"
                                      className="w-9 h-9 object-cover rounded-md border shrink-0"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs sm:text-sm font-bold text-marrom truncate">
                                        Meio Frente
                                      </p>
                                      <p className="text-xs text-marrom/70 font-semibold lg:text-sm">
                                        {paper.w.toFixed(1)} × {paper.h.toFixed(1)} cm
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex flex-col gap-1.5">
                                    <label className="w-full text-center text-xs font-black py-1.5 bg-marrom/5 hover:bg-marrom/10 rounded-md cursor-pointer text-marrom lg:text-sm">
                                      Trocar
                                      <input
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) =>
                                          handleImageUpload(e, "fundo_top")
                                        }
                                        className="hidden"
                                      />
                                    </label>
                                    <div className="flex items-center justify-between gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => duplicateLayerSmart(paper)}
                                        className="flex-1 py-1.5 px-2 text-xs font-black text-laranja bg-laranja/10 hover:bg-laranja/20 rounded-md cursor-pointer text-center lg:text-sm"
                                        title="Copiar para o Meio Costas (180°)"
                                      >
                                        Copiar Meio
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => deleteLayer(paper.id)}
                                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-md cursor-pointer"
                                        title="Remover"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex flex-col gap-1.5">
                                  <label className="cursor-pointer flex flex-col items-center justify-center p-2.5 rounded-xl bg-white border border-marrom/15 hover:border-laranja text-center transition-all group min-h-[70px]">
                                    <span className="text-xs sm:text-sm font-black text-laranja group-hover:underline">
                                      + MEIO FRENTE (0°)
                                    </span>
                                    <span className="text-[10px] text-marrom/60">Do computador</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      onChange={(e) =>
                                        handleImageUpload(e, "fundo_top")
                                      }
                                      className="hidden"
                                    />
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => setDrivePickerPreset("fundo_top")}
                                    className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer hover:opacity-90 transition-all lg:text-sm"
                                  >
                                    <FolderArchive className="w-3.5 h-3.5" />
                                    <span>Pegar do Drive</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      {/* Controles do Papel Ativo Integrados dentro do Quadro de Kit Digital */}
                      {activePaper && (
                        <KitDigitalControls
                          activeLayer={activePaper}
                          updateLayer={updateLayer}
                          deleteLayer={deleteLayer}
                          duplicateLayerSmart={duplicateLayerSmart}
                          snapLayerToSlot={snapLayerToSlot}
                          resultados={resultados}
                          moldeMetade={moldeMetade}
                        />
                      )}
                    </CardContent>
                  </Card>

                  {/* Elementos & Bonecas Decorativas */}
                  <Card className="border border-marrom/20 rounded-2xl shadow-sm overflow-hidden bg-white">
                    <div className="h-3 sm:h-3.5 bg-laranja w-full" />
                    <CardHeader className="py-3.5 px-4 sm:px-5 flex flex-col gap-2.5 border-b border-marrom/5">
                      <div className="flex items-center gap-3 w-full">
                        <div className="w-9 h-9 rounded-xl bg-laranja/10 flex items-center justify-center shrink-0">
                          <Sparkles className="w-5 h-5 text-laranja" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <CardTitle className="text-base font-heading font-black text-marrom uppercase tracking-tight">
                            Elementos & Bonecas Decorativas (
                            {layers.filter((l) => l.kind === "element").length})
                          </CardTitle>
                          <CardDescription className="text-marrom/75 text-xs sm:text-sm font-semibold">
                            Posicione bonecas, frases e tags transparentes com controle de escala
                          </CardDescription>
                        </div>
                      </div>

                      <div className="flex items-center flex-wrap gap-2 w-full pt-1">
                        <button
                          type="button"
                          onClick={mirrorFrontToBack}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-laranja/10 text-marrom font-black text-xs uppercase rounded-xl border border-laranja/40 shadow-xs transition-all shrink-0 cursor-pointer lg:text-sm"
                          title="Espelha todas as bonecas, frases e tags da frente para as costas (180°)"
                        >
                          <Copy className="w-3.5 h-3.5 text-laranja" />
                          <span>Espelhar p/ Costas</span>
                        </button>

                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-laranja/10 text-marrom border border-marrom/20 font-black text-xs uppercase rounded-xl shadow-xs transition-all shrink-0 lg:text-sm">
                          <PlusCircle className="w-3.5 h-3.5 text-laranja" />
                          <span>Computador</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleImageUpload(e, "element")}
                            className="hidden"
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() => setDrivePickerPreset("element")}
                          className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-black text-xs uppercase rounded-xl shadow-xs transition-all shrink-0 lg:text-sm"
                          title="Pegar elemento PNG do Drive de Arquivos"
                        >
                          <FolderArchive className="w-3.5 h-3.5" />
                          <span>Pegar do Drive</span>
                        </button>
                      </div>
                    </CardHeader>

                    <CardContent className="p-4 sm:p-5 space-y-3">
                      {layers.filter((l) => l.kind === "element").length === 0 ? (
                        <div className="py-6 px-4 border-2 border-dashed border-marrom/15 rounded-xl text-center bg-[#FAF8F5] flex flex-col items-center justify-center">
                          <div className="w-10 h-10 rounded-full bg-laranja/10 flex items-center justify-center text-laranja mb-2.5">
                            <Sparkles className="w-5 h-5" />
                          </div>
                          <p className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wide mb-1">
                            NENHUM ELEMENTO ADICIONADO AINDA
                          </p>
                          <p className="text-xs sm:text-sm text-marrom/75 max-w-sm mb-3.5 font-medium">
                            Adicione nomes, personagens ou flores em PNG transparente
                          </p>
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2.5 bg-laranja text-white rounded-xl text-xs sm:text-sm font-black uppercase shadow-xs hover:bg-laranja/90 transition-all">
                              <PlusCircle className="w-4 h-4" />
                              <span>+ Do Computador</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleImageUpload(e, "element")}
                                className="hidden"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => setDrivePickerPreset("element")}
                              className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 hover:opacity-90 text-white rounded-xl text-xs sm:text-sm font-black uppercase shadow-xs transition-all"
                            >
                              <FolderArchive className="w-4 h-4" />
                              <span>+ Pegar do Drive de Arquivos</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          {layers
                            .filter((l) => l.kind === "element")
                            .map((elem, idx) => {
                              const isSelected = selectedLayerId === elem.id;
                              return (
                                <div
                                  key={elem.id}
                                  onClick={() => setSelectedLayerId(elem.id)}
                                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                                    isSelected
                                      ? "bg-laranja/10 border-laranja shadow-xs ring-2 ring-laranja/40"
                                      : "bg-[#FAF8F5] border-marrom/15 hover:bg-white"
                                  }`}
                                >
                                  <img
                                    src={elem.src}
                                    alt={elem.name}
                                    className="w-10 h-10 object-contain rounded-lg bg-white border p-0.5 shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs sm:text-sm font-bold text-marrom truncate">
                                      {elem.name || `Elemento #${idx + 1}`}
                                    </p>
                                    <p className="text-xs text-marrom/70 font-semibold lg:text-sm">
                                      {elem.w.toFixed(1)} × {elem.h.toFixed(1)} cm • {elem.r}°
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        duplicateLayerSmart(elem);
                                      }}
                                      className="text-laranja hover:bg-laranja/10 p-1.5 rounded-lg cursor-pointer"
                                      title="Duplicar para as costas (gira 180° na posição espelhada)"
                                    >
                                      <Copy className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        deleteLayer(elem.id);
                                      }}
                                      className="text-marrom/50 hover:text-red-500 hover:bg-red-50 p-1.5 rounded-lg cursor-pointer"
                                      title="Excluir elemento"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      )}

                      {/* Controles do Elemento Ativo Integrados dentro do Quadro de Elementos */}
                      {activeElement && (
                        <ElementControls
                          activeLayer={activeElement}
                          updateLayer={updateLayer}
                          deleteLayer={deleteLayer}
                          duplicateLayerSmart={duplicateLayerSmart}
                          snapLayerToSlot={snapLayerToSlot}
                          resultados={resultados}
                          moldeMetade={moldeMetade}
                        />
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* COLUNA 3 (DIREITA): VISUALIZAÇÃO DO MOLDE */}
                <div className="xl:col-span-4 space-y-4">
                  <Card className="border border-marrom/20 rounded-2xl shadow-sm overflow-hidden bg-white flex flex-col h-full">
                    <div className="h-3 sm:h-3.5 bg-laranja w-full" />
                    <CardHeader className="py-3.5 px-4 sm:px-5 flex flex-col gap-2.5 border-b border-marrom/5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-laranja/10 flex items-center justify-center shrink-0">
                          <Box className="w-5 h-5 text-laranja" />
                        </div>
                        <div>
                          <CardTitle className="text-base font-heading font-black text-marrom uppercase tracking-tight">
                            Visualização do Molde
                          </CardTitle>
                          <CardDescription className="text-marrom/75 text-xs sm:text-sm font-semibold">
                            Escala e recortes exibem linhas de costura e margens de corte
                          </CardDescription>
                        </div>
                      </div>

                      {/* Controles de Formato e Molde */}
                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-marrom/5">
                        <div className="bg-[#EBE7DF] p-1 rounded-full flex gap-1 border border-marrom/10 shrink-0">
                          {[
                            { label: "Folha A4", id: "a4" },
                            { label: "Folha A3", id: "a3" },
                            { label: "Personalizado", id: "custom" },
                          ].map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() =>
                                setFormatoPapel(
                                  f.id as "a4" | "a3" | "custom"
                                )
                              }
                              className={`px-3 py-1 rounded-full text-xs sm:text-sm font-black uppercase transition-all cursor-pointer whitespace-nowrap ${
                                formatoPapel === f.id
                                  ? "bg-marrom text-white shadow-sm"
                                  : "text-marrom/70 hover:text-marrom"
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => setMoldeMetade(!moldeMetade)}
                          className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-black uppercase border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                            moldeMetade
                              ? "bg-verde text-marrom border-verde shadow-sm"
                              : "bg-[#EBE7DF] text-marrom/80 border-marrom/10 hover:text-marrom"
                          }`}
                        >
                          {moldeMetade ? "Molde: Metade" : "Molde: Inteiro"}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setOrientacaoPapel((prev) =>
                              prev === "p" ? "l" : "p"
                            )
                          }
                          className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-black uppercase border transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
                            orientacaoPapel === "l"
                              ? "bg-laranja text-white border-laranja shadow-sm"
                              : "bg-[#EBE7DF] text-marrom/90 border-marrom/15 hover:bg-[#E2DCCE]"
                          }`}
                          title="Alternar orientação de impressão: Retrato (em pé) ou Paisagem (deitado)"
                        >
                          <RotateCcw className={`w-3.5 h-3.5 transition-transform ${orientacaoPapel === "l" ? "rotate-90" : ""}`} />
                          {orientacaoPapel === "l" ? "Papel: Paisagem (Deitado)" : "Papel: Retrato (Em Pé)"}
                        </button>
                      </div>
                    </CardHeader>

                    <CardContent className="p-0 bg-[#E8E1D5] relative min-h-[480px] flex-1 flex items-center justify-center overflow-hidden">
                      {/* Grid de Fundo */}
                      <div
                        className="absolute inset-0 opacity-[0.35] pointer-events-none"
                        style={{
                          backgroundImage:
                            "linear-gradient(#BCAAA4 1px, transparent 1px), linear-gradient(90deg, #BCAAA4 1px, transparent 1px)",
                          backgroundSize: "20px 20px",
                        }}
                      />

                      {/* Visualizador Dinâmico ou Placeholder Aguardando Medidas */}
                      <div className="relative z-10 p-6 w-full flex flex-col items-center justify-center gap-2">
                        {resultados.hasDimensions ? (
                          <div className="bg-white rounded-2xl shadow-xl p-5 border border-marrom/20 relative flex flex-col items-center">
                            {/* Tags de Dimensão e Orientação do Papel */}
                            <div className="flex flex-wrap items-center justify-center gap-2 mb-2">
                              <span className="bg-laranja/10 text-laranja px-3.5 py-1 rounded-full text-xs sm:text-sm font-black uppercase border border-laranja/20">
                                Largura: {resultados.larguraTotal.toFixed(1)} cm
                              </span>
                              <span className="bg-marrom/10 text-marrom px-3.5 py-1 rounded-full text-xs sm:text-sm font-black uppercase border border-marrom/15">
                                Altura: {(moldeMetade ? resultados.alturaTotal / 2 : resultados.alturaTotal).toFixed(1)} cm
                              </span>
                              <span className="bg-amber-500/10 text-amber-900 px-3.5 py-1 rounded-full text-xs sm:text-sm font-black uppercase border border-amber-500/20">
                                Caixa de Leite: {resultados.caixa.toFixed(1)} cm
                              </span>
                              {formatoPapel !== "custom" && (
                                <span
                                  className={`px-3 py-1 rounded-full text-xs font-black uppercase border transition-all ${
                                    cabeNaFolhaAtual
                                      ? "bg-verde/20 text-marrom border-verde/30"
                                      : "bg-red-500/15 text-red-700 border-red-500/30 font-black"
                                  }`}
                                >
                                  {cabeNaFolhaAtual ? (
                                    `Folha ${formatoPapel.toUpperCase()}: ${orientacaoPapel === "p" 
                                      ? (formatoPapel === "a4" ? "21 x 29.7 cm (Em Pé)" : "29.7 x 42 cm (Em Pé)") 
                                      : (formatoPapel === "a4" ? "29.7 x 21 cm (Deitada)" : "42 x 29.7 cm (Deitada)")}`
                                  ) : (
                                    `⚠️ Não cabe em ${formatoPapel.toUpperCase()} (${folhaDims.w} x ${folhaDims.h} cm)`
                                  )}
                                </span>
                              )}
                            </div>

                            {/* Alerta na Tela quando não cabe na folha */}
                            {!cabeNaFolhaAtual && (
                              <div className="w-full max-w-lg my-2 p-3.5 rounded-2xl bg-amber-500/15 border-2 border-amber-500/40 text-marrom flex flex-col gap-2 shadow-sm">
                                <div className="flex items-start gap-2.5">
                                  <div className="w-8 h-8 rounded-xl bg-amber-500/25 flex items-center justify-center shrink-0 mt-0.5">
                                    <AlertTriangle className="w-5 h-5 text-amber-800" />
                                  </div>
                                  <div className="flex-1">
                                    <p className="text-xs sm:text-sm font-black uppercase text-amber-950 tracking-tight leading-tight">
                                      Atenção: O Molde Não Cabe na Folha {formatoPapel.toUpperCase()}!
                                    </p>
                                    <p className="text-[11px] sm:text-xs font-semibold text-amber-900/90 mt-0.5 leading-snug lg:text-sm">
                                      O molde mede <b>{moldW.toFixed(1)} x {moldH.toFixed(1)} cm</b> e ultrapassa a folha {formatoPapel.toUpperCase()}. Para imprimir corretamente, escolha <b>Folha A3</b> ou <b>Personalizado</b>{moldeMetade ? "" : " (ou ative Molde: Metade)"}.
                                    </p>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-amber-500/20">
                                  <button
                                    type="button"
                                    onClick={() => setFormatoPapel("a3")}
                                    className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-black uppercase shadow transition-all cursor-pointer"
                                  >
                                    Mudar p/ Folha A3
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setFormatoPapel("custom")}
                                    className="px-3 py-1 rounded-lg bg-marrom hover:bg-marrom/90 text-white text-[11px] font-black uppercase shadow transition-all cursor-pointer"
                                  >
                                    Formato Personalizado
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => gerarMoldeDividido2FolhasPDF("baixar")}
                                    className="px-3 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-[11px] font-black uppercase shadow transition-all cursor-pointer flex items-center gap-1"
                                    title="Salvar molde limpo em 2 folhas A4 (metade esquerda e direita)"
                                  >
                                    <Columns className="w-3 h-3" />
                                    Dividir em 2 A4
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => gerarMoldeDivididoA4PDF("baixar")}
                                    className="px-3 py-1 rounded-lg bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white text-[11px] font-black uppercase shadow transition-all cursor-pointer flex items-center gap-1"
                                    title="Salvar molde limpo em 4 folhas A4 (4 quadrantes)"
                                  >
                                    <LayoutGrid className="w-3 h-3" />
                                    Dividir em 4 A4
                                  </button>
                                  {!moldeMetade && (
                                    <button
                                      type="button"
                                      onClick={() => setMoldeMetade(true)}
                                      className="px-3 py-1 rounded-lg bg-verde hover:bg-verde/90 text-marrom text-[11px] font-black uppercase shadow transition-all cursor-pointer"
                                    >
                                      Ativar Molde Metade
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Barra de Controles Rápidos da Pré-visualização do Molde */}
                            <div className="flex items-center justify-between gap-2 px-1 mb-2">
                              <span className="text-[11px] font-bold text-marrom/70 uppercase tracking-wider">
                                Visualização do Molde
                              </span>
                              <button
                                type="button"
                                onClick={() => setMostrarDivisaoA4(!mostrarDivisaoA4)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer border ${
                                  mostrarDivisaoA4
                                    ? "bg-blue-50 text-blue-700 border-blue-300 shadow-sm"
                                    : "bg-white text-marrom/70 border-marrom/15 hover:bg-creme"
                                }`}
                                title="Exibe as linhas guias azuis de corte e união para montagem em 2 ou 4 folhas A4"
                              >
                                <LayoutGrid className="w-3.5 h-3.5" />
                                <span>{mostrarDivisaoA4 ? "Ocultar Guias A4" : "Ver Guias de Divisão A4"}</span>
                              </button>
                            </div>

                            <svg
                              width={Math.min(
                                440,
                                Math.max(240, resultados.larguraTotal * 15)
                              )}
                              height={Math.min(
                                440,
                                Math.max(
                                  240,
                                  (moldeMetade
                                    ? resultados.alturaTotal / 2
                                    : resultados.alturaTotal) * 15
                                )
                              )}
                              viewBox={`-2 -2 ${resultados.larguraTotal + 4} ${
                                (moldeMetade
                                  ? resultados.alturaTotal / 2
                                  : resultados.alturaTotal) + 4
                              }`}
                              className="overflow-visible max-h-[360px] select-none touch-none"
                              onPointerMove={handleSvgPointerMove}
                              onPointerUp={handleSvgPointerUp}
                              onPointerLeave={handleSvgPointerUp}
                            >
                              <defs>
                                <clipPath id="mold-clip-shape">
                                  <path d={svgPathD} />
                                </clipPath>
                                {sortLayersForRender(layers, moldeMetade).map((layer) => {
                                  const cropT = (layer.cropTop || 0) / 100;
                                  const cropB = (layer.cropBottom || 0) / 100;
                                  const cropL = (layer.cropLeft || 0) / 100;
                                  const cropR = (layer.cropRight || 0) / 100;
                                  const hasCrop =
                                    cropT > 0 || cropB > 0 || cropL > 0 || cropR > 0;

                                  const cropX = -layer.w / 2 + layer.w * cropL;
                                  const cropY = -layer.h / 2 + layer.h * cropT;
                                  const cropW = Math.max(
                                    0.01,
                                    layer.w * (1 - cropL - cropR)
                                  );
                                  const cropH = Math.max(
                                    0.01,
                                    layer.h * (1 - cropT - cropB)
                                  );

                                  return (
                                    <React.Fragment key={`defs-layer-${layer.id}`}>
                                      {hasCrop && (
                                        <clipPath id={`crop-clip-${layer.id}`}>
                                          <rect
                                            x={cropX}
                                            y={cropY}
                                            width={cropW}
                                            height={cropH}
                                          />
                                        </clipPath>
                                      )}
                                      {layer.kind !== "element" &&
                                        layer.repeat !== false && (
                                          <pattern
                                            id={`mold-pattern-${layer.id}`}
                                            patternUnits="userSpaceOnUse"
                                            width={Math.max(
                                              0.5,
                                              Number(
                                                (
                                                  (15 *
                                                    (layer.scale || 100)) /
                                                  100
                                                ).toFixed(2)
                                              )
                                            )}
                                            height={Math.max(
                                              0.5,
                                              Number(
                                                (
                                                  ((15 *
                                                    (layer.scale || 100)) /
                                                    100) /
                                                  (layer.aspectRatio || 1)
                                                ).toFixed(2)
                                              )
                                            )}
                                          >
                                            <image
                                              href={layer.src}
                                              x="0"
                                              y="0"
                                              width={Math.max(
                                                0.5,
                                                Number(
                                                  (
                                                    (15 *
                                                      (layer.scale || 100)) /
                                                    100
                                                  ).toFixed(2)
                                                )
                                              )}
                                              height={Math.max(
                                                0.5,
                                                Number(
                                                  (
                                                    ((15 *
                                                      (layer.scale || 100)) /
                                                      100) /
                                                    (layer.aspectRatio || 1)
                                                  ).toFixed(2)
                                                )
                                              )}
                                              preserveAspectRatio={
                                                layer.lockAspect === false
                                                  ? "none"
                                                  : "xMidYMid slice"
                                              }
                                            />
                                          </pattern>
                                        )}
                                    </React.Fragment>
                                  );
                                })}
                              </defs>

                              {/* Fundo limpo do molde se não houver imagens */}
                              <path
                                d={svgPathD}
                                fill="#E8F5E9"
                                stroke="none"
                              />

                              {/* Camadas renderizadas dentro do ClipPath do Molde */}
                              <g clipPath="url(#mold-clip-shape)">
                                {sortLayersForRender(layers, moldeMetade).map((layer) => {
                                  const centerX =
                                    resultados.larguraTotal / 2 + layer.x;
                                  const centerY =
                                    resultados.alturaTotal / 2 + layer.y;
                                  const isSelected = selectedLayerId === layer.id;
                                  const isRepeating =
                                    layer.kind !== "element" &&
                                    layer.repeat !== false;

                                  const cropT = (layer.cropTop || 0) / 100;
                                  const cropB = (layer.cropBottom || 0) / 100;
                                  const cropL = (layer.cropLeft || 0) / 100;
                                  const cropR = (layer.cropRight || 0) / 100;
                                  const hasCrop =
                                    cropT > 0 || cropB > 0 || cropL > 0 || cropR > 0;

                                  const cropX = -layer.w / 2 + layer.w * cropL;
                                  const cropY = -layer.h / 2 + layer.h * cropT;
                                  const cropW = Math.max(
                                    0.01,
                                    layer.w * (1 - cropL - cropR)
                                  );
                                  const cropH = Math.max(
                                    0.01,
                                    layer.h * (1 - cropT - cropB)
                                  );

                                  return (
                                    <g
                                      key={layer.id}
                                      transform={`translate(${centerX}, ${centerY}) rotate(${
                                        layer.r || 0
                                      }) scale(${layer.flipX ? -1 : 1}, ${
                                        layer.flipY ? -1 : 1
                                      })`}
                                      opacity={
                                        layer.opacity !== undefined
                                          ? layer.opacity
                                          : 1
                                      }
                                      className="cursor-move"
                                      onPointerDown={(e) =>
                                        handleSvgPointerDown(e, layer.id)
                                      }
                                    >
                                      {/* Conteúdo com ou sem recorte */}
                                      <g
                                        clipPath={
                                          hasCrop
                                            ? `url(#crop-clip-${layer.id})`
                                            : undefined
                                        }
                                      >
                                        {isRepeating ? (
                                          <rect
                                            x={-layer.w / 2}
                                            y={-layer.h / 2}
                                            width={layer.w}
                                            height={layer.h}
                                            fill={`url(#mold-pattern-${layer.id})`}
                                          />
                                        ) : (
                                          <image
                                            href={layer.src}
                                            x={-layer.w / 2}
                                            y={-layer.h / 2}
                                            width={layer.w}
                                            height={layer.h}
                                            preserveAspectRatio={
                                              layer.lockAspect === false
                                                ? "none"
                                                : "xMidYMid slice"
                                            }
                                          />
                                        )}
                                      </g>

                                      {/* Bounding box e indicador da faca de recorte quando selecionado */}
                                      {isSelected && (() => {
                                        const boxX = hasCrop ? cropX : -layer.w / 2;
                                        const boxY = hasCrop ? cropY : -layer.h / 2;
                                        const boxW = hasCrop ? cropW : layer.w;
                                        const boxH = hasCrop ? cropH : layer.h;

                                        const cornerHandles = [
                                          { corner: "nw" as const, cx: boxX, cy: boxY, cursor: "nwse-resize" },
                                          { corner: "ne" as const, cx: boxX + boxW, cy: boxY, cursor: "nesw-resize" },
                                          { corner: "se" as const, cx: boxX + boxW, cy: boxY + boxH, cursor: "nwse-resize" },
                                          { corner: "sw" as const, cx: boxX, cy: boxY + boxH, cursor: "nesw-resize" },
                                        ];

                                        return (
                                          <g className="select-none">
                                            {hasCrop && (
                                              <rect
                                                x={-layer.w / 2}
                                                y={-layer.h / 2}
                                                width={layer.w}
                                                height={layer.h}
                                                fill="none"
                                                stroke="#FF7043"
                                                strokeWidth="0.15"
                                                strokeDasharray="0.3,0.3"
                                                opacity="0.4"
                                                pointerEvents="none"
                                              />
                                            )}
                                            {/* Retângulo principal da seleção */}
                                            <rect
                                              x={boxX}
                                              y={boxY}
                                              width={boxW}
                                              height={boxH}
                                              fill="none"
                                              stroke="#FF5722"
                                              strokeWidth="0.32"
                                              strokeDasharray="0.6,0.35"
                                              pointerEvents="none"
                                            />

                                            {/* Barra Flutuante de ROTAÇÃO, ÂNGULO E DUPLICAR P/ COSTAS no Topo do Quadrinho */}
                                            <g
                                              transform={`translate(${boxX + boxW / 2}, ${boxY - 1.25})`}
                                              className="select-none"
                                            >
                                              {/* Linha conectora suave */}
                                              <line
                                                x1={0}
                                                y1={0.6}
                                                x2={0}
                                                y2={1.25}
                                                stroke="#FF5722"
                                                strokeWidth="0.12"
                                                strokeDasharray="0.2,0.15"
                                              />

                                              {/* Fundo Branco com borda laranja reforçado */}
                                              <rect
                                                x={-5.8}
                                                y={-0.6}
                                                width={11.6}
                                                height={1.2}
                                                rx={0.6}
                                                fill="#FFFFFF"
                                                stroke="#FF5722"
                                                strokeWidth="0.14"
                                              />

                                              {/* Botão Girar Anti-Horário ↺ (-15°) */}
                                              <g
                                                className="cursor-pointer"
                                                onPointerDown={(e) => handleRotateStep(layer, -15, e)}
                                              >
                                                <title>Girar 15° para a esquerda (anti-horário)</title>
                                                <circle cx={-4.9} cy={0} r={0.9} fill="transparent" />
                                                <circle cx={-4.9} cy={0} r={0.44} fill="#FFF3E0" stroke="#FF5722" strokeWidth="0.1" />
                                                <path
                                                  d="M -4.75,-0.2 A 0.25 0.25 0 1 0 -4.65,0.18"
                                                  fill="none"
                                                  stroke="#E65100"
                                                  strokeWidth="0.1"
                                                  strokeLinecap="round"
                                                />
                                                <polygon points="-4.75,-0.3 -4.62,-0.12 -4.88,-0.12" fill="#E65100" />
                                              </g>

                                              {/* Ângulo atual / Resetar para 0° */}
                                              <g
                                                className="cursor-pointer"
                                                onPointerDown={(e) => handleSetAngle(layer, 0, e)}
                                              >
                                                <title>Clique para redefinir o ângulo para 0°</title>
                                                <rect x={-4.2} y={-0.55} width={1.4} height={1.1} fill="transparent" />
                                                <rect
                                                  x={-4.2}
                                                  y={-0.44}
                                                  width={1.4}
                                                  height={0.88}
                                                  rx={0.28}
                                                  fill={(layer.r || 0) === 0 ? "#F5F5F5" : "#FFF9F5"}
                                                  stroke={(layer.r || 0) === 0 ? "#D6D6D6" : "#FFCCBC"}
                                                  strokeWidth="0.07"
                                                />
                                                <text
                                                  x={-3.5}
                                                  y={0.15}
                                                  textAnchor="middle"
                                                  fontSize="0.36"
                                                  fontWeight="900"
                                                  fill="#E65100"
                                                  style={{ pointerEvents: "none", fontFamily: "sans-serif" }}
                                                >
                                                  {`${layer.r || 0}°`}
                                                </text>
                                              </g>

                                              {/* Botão Rápido 180° (Inverter frente/costas) */}
                                              <g
                                                className="cursor-pointer"
                                                onPointerDown={(e) => handleSetAngle(layer, (layer.r || 0) === 180 ? 0 : 180, e)}
                                              >
                                                <title>Inverter rotação em 180° (de cabeça para baixo)</title>
                                                <rect x={-2.6} y={-0.55} width={1.3} height={1.1} fill="transparent" />
                                                <rect
                                                  x={-2.6}
                                                  y={-0.44}
                                                  width={1.3}
                                                  height={0.88}
                                                  rx={0.28}
                                                  fill={(layer.r || 0) === 180 ? "#FF5722" : "#FFF9F5"}
                                                  stroke="#FF5722"
                                                  strokeWidth="0.08"
                                                />
                                                <text
                                                  x={-1.95}
                                                  y={0.15}
                                                  textAnchor="middle"
                                                  fontSize="0.32"
                                                  fontWeight="900"
                                                  fill={(layer.r || 0) === 180 ? "#FFFFFF" : "#5D4037"}
                                                  style={{ pointerEvents: "none", fontFamily: "sans-serif" }}
                                                >
                                                  180°
                                                </text>
                                              </g>

                                              {/* Botão Girar Horário ↻ (+15°) */}
                                              <g
                                                className="cursor-pointer"
                                                onPointerDown={(e) => handleRotateStep(layer, 15, e)}
                                              >
                                                <title>Girar 15° para a direita (horário)</title>
                                                <circle cx={-0.7} cy={0} r={0.9} fill="transparent" />
                                                <circle cx={-0.7} cy={0} r={0.44} fill="#FFF3E0" stroke="#FF5722" strokeWidth="0.1" />
                                                <path
                                                  d="M -0.85,-0.2 A 0.25 0.25 0 1 1 -0.95,0.18"
                                                  fill="none"
                                                  stroke="#E65100"
                                                  strokeWidth="0.1"
                                                  strokeLinecap="round"
                                                />
                                                <polygon points="-0.85,-0.3 -0.72,-0.12 -0.98,-0.12" fill="#E65100" />
                                              </g>

                                              {/* Linha divisória vertical */}
                                              <line x1={0.1} y1={-0.42} x2={0.1} y2={0.42} stroke="#FFCCBC" strokeWidth="0.08" />

                                              {/* NOVO BOTÃO: DUPLICAR P/ COSTAS (180°) DIRETAMENTE NA ARTE */}
                                              <g
                                                className="cursor-pointer select-none"
                                                onPointerDown={(e) => {
                                                  e.stopPropagation();
                                                  duplicateLayerSmart(layer);
                                                }}
                                              >
                                                <title>Duplicar para as costas (cria cópia invertida em 180° no painel de baixo)</title>
                                                <rect x={0.3} y={-0.58} width={5.2} height={1.16} fill="transparent" />
                                                <rect
                                                  x={0.4}
                                                  y={-0.46}
                                                  width={5.0}
                                                  height={0.92}
                                                  rx={0.46}
                                                  fill="#FFF3E0"
                                                  stroke="#FF5722"
                                                  strokeWidth="0.12"
                                                />
                                                {/* Ícone de 2 folhas sobrepostas (Duplicar) */}
                                                <g transform="translate(1.15, 0)">
                                                  <rect x={-0.3} y={-0.28} width={0.44} height={0.5} rx={0.08} fill="none" stroke="#E65100" strokeWidth="0.08" />
                                                  <rect x={-0.16} y={-0.14} width={0.44} height={0.5} rx={0.08} fill="#FFF3E0" stroke="#E65100" strokeWidth="0.08" />
                                                </g>
                                                <text
                                                  x={3.25}
                                                  y={0.15}
                                                  textAnchor="middle"
                                                  fontSize="0.32"
                                                  fontWeight="900"
                                                  fill="#D84315"
                                                  style={{ pointerEvents: "none", fontFamily: "sans-serif" }}
                                                >
                                                  DUPLICAR P/ COSTAS
                                                </text>
                                              </g>

                                              {/* Puxador Redondo Superior de Rotação Manual Livre (BOLINHA DE GIRAR AUMENTADA) */}
                                              <g
                                                className="cursor-grab"
                                                style={{ cursor: "grab" }}
                                                onPointerDown={(e) => handleRotatePointerDown(e, layer)}
                                              >
                                                <title>Girar livremente (arraste em círculo para rotacionar a arte)</title>
                                                <line x1={0} y1={-0.6} x2={0} y2={-1.1} stroke="#FF5722" strokeWidth="0.12" />
                                                {/* Hitbox touch ampla para celular */}
                                                <circle cx={0} cy={-1.5} r={1.3} fill="transparent" />
                                                {/* Bolinha de girar maior e destacada */}
                                                <circle cx={0} cy={-1.5} r={0.65} fill="#FF5722" stroke="#FFFFFF" strokeWidth="0.14" />
                                                <path
                                                  d="M -0.22,-1.65 A 0.28 0.28 0 1 1 -0.18,-1.25"
                                                  fill="none"
                                                  stroke="#FFFFFF"
                                                  strokeWidth="0.1"
                                                  strokeLinecap="round"
                                                />
                                                <polygon points="-0.22,-1.78 -0.06,-1.56 -0.36,-1.56" fill="#FFFFFF" />
                                              </g>
                                            </g>

                                            {/* Alças de Redimensionamento Interativas nos 4 Cantos (BOLINHAS DE AUMENTAR/DIMINUIR AUMENTADAS) */}
                                            {cornerHandles.map((h) => (
                                              <g
                                                key={h.corner}
                                                className="cursor-pointer"
                                                style={{ cursor: h.cursor }}
                                                onPointerDown={(e) => handleResizePointerDown(e, layer, h.corner)}
                                              >
                                                <title>Arrastar para aumentar ou diminuir o tamanho da arte</title>
                                                {/* Área de toque maior para facilitar clique/toque no celular */}
                                                <circle cx={h.cx} cy={h.cy} r={1.3} fill="transparent" />
                                                {/* Alça visual branca com borda laranja bem maior e visível */}
                                                <circle
                                                  cx={h.cx}
                                                  cy={h.cy}
                                                  r={0.65}
                                                  fill="#FFFFFF"
                                                  stroke="#FF5722"
                                                  strokeWidth="0.16"
                                                />
                                                <circle cx={h.cx} cy={h.cy} r={0.28} fill="#FF5722" />
                                              </g>
                                            ))}

                                            {/* LINHA E ALÇA DA FACA DE RECORTE INFERIOR (CORTAR PERNAS / BASE) - BOLINHA/ALÇA DE CORTAR */}
                                            <g
                                              className="cursor-ns-resize"
                                              style={{ cursor: "ns-resize" }}
                                              onPointerDown={(e) => handleCropBottomPointerDown(e, layer)}
                                            >
                                              <title>Arrastar a linha para cima/baixo para cortar as pernas ou base da arte</title>
                                              {/* Linha reforçada da faca de corte bem visível */}
                                              <line
                                                x1={boxX}
                                                y1={boxY + boxH}
                                                x2={boxX + boxW}
                                                y2={boxY + boxH}
                                                stroke="#E65100"
                                                strokeWidth="0.36"
                                              />
                                              {/* Puxador central com tesoura na linha de corte ampliado */}
                                              <rect
                                                x={boxX + boxW / 2 - 1.6}
                                                y={boxY + boxH - 0.46}
                                                width={3.2}
                                                height={0.92}
                                                rx={0.46}
                                                fill="#FF5722"
                                                stroke="#FFFFFF"
                                                strokeWidth="0.12"
                                              />
                                              <text
                                                x={boxX + boxW / 2}
                                                y={boxY + boxH + 0.16}
                                                textAnchor="middle"
                                                fontSize="0.36"
                                                fontWeight="900"
                                                fill="#FFFFFF"
                                                style={{ pointerEvents: "none", fontFamily: "sans-serif" }}
                                              >
                                                ✂ Recorte ↕
                                              </text>
                                              {/* Área de toque expandida para facilitar toque no celular */}
                                              <rect
                                                x={boxX - 0.5}
                                                y={boxY + boxH - 0.9}
                                                width={boxW + 1}
                                                height={1.8}
                                                fill="transparent"
                                              />
                                            </g>

                                            {/* BARRA FLUTUANTE DA FACA DE RECORTE (Cortar Pernas / Base) */}
                                            <g
                                              transform={`translate(${boxX + boxW / 2}, ${boxY + boxH + 1.05})`}
                                              className="select-none"
                                            >
                                              {/* Linha conectora */}
                                              <line
                                                x1={0}
                                                y1={-1.05}
                                                x2={0}
                                                y2={-0.55}
                                                stroke="#E65100"
                                                strokeWidth="0.12"
                                                strokeDasharray="0.15,0.1"
                                              />

                                              {/* Fundo Branco com borda laranja */}
                                              <rect
                                                x={-3.7}
                                                y={-0.58}
                                                width={7.4}
                                                height={1.16}
                                                rx={0.58}
                                                fill="#FFF8F0"
                                                stroke="#E65100"
                                                strokeWidth="0.12"
                                              />

                                              {/* Botão Diminuir Corte / Mostrar mais pernas (-5%) */}
                                              <g
                                                className="cursor-pointer"
                                                onPointerDown={(e) => handleStepCropBottom(layer, -5, e)}
                                              >
                                                <title>Diminuir corte / Mostrar mais pernas (-5%)</title>
                                                <circle cx={-2.8} cy={0} r={1.0} fill="transparent" />
                                                <circle cx={-2.8} cy={0} r={0.46} fill="#FFE0B2" stroke="#E65100" strokeWidth="0.11" />
                                                <line x1={-3.05} y1={0} x2={-2.55} y2={0} stroke="#E65100" strokeWidth="0.14" strokeLinecap="round" />
                                              </g>

                                              {/* Área Central Interativa: Arrastar para Cima/Baixo */}
                                              <g
                                                className="cursor-ns-resize"
                                                style={{ cursor: "ns-resize" }}
                                                onPointerDown={(e) => handleCropBottomPointerDown(e, layer)}
                                              >
                                                <title>Arrastar verticalmente para regular a faca de recorte</title>
                                                <rect x={-2.2} y={-0.55} width={4.4} height={1.1} fill="transparent" />
                                                <text
                                                  x={0}
                                                  y={0.15}
                                                  textAnchor="middle"
                                                  fontSize="0.36"
                                                  fontWeight="900"
                                                  fill="#E65100"
                                                  style={{ pointerEvents: "none", fontFamily: "sans-serif" }}
                                                >
                                                  {(layer.cropBottom || 0) > 0
                                                    ? `✂ Faca: -${layer.cropBottom}% ↕`
                                                    : "✂ Faca de Recorte ↕"}
                                                </text>
                                              </g>

                                              {/* Botão Aumentar Corte / Cortar mais pernas (+5%) */}
                                              <g
                                                className="cursor-pointer"
                                                onPointerDown={(e) => handleStepCropBottom(layer, 5, e)}
                                              >
                                                <title>Aumentar corte / Cortar mais pernas (+5%)</title>
                                                <circle cx={2.8} cy={0} r={1.0} fill="transparent" />
                                                <circle cx={2.8} cy={0} r={0.46} fill="#FFE0B2" stroke="#E65100" strokeWidth="0.11" />
                                                <line x1={2.55} y1={0} x2={3.05} y2={0} stroke="#E65100" strokeWidth="0.14" strokeLinecap="round" />
                                                <line x1={2.8} y1={-0.25} x2={2.8} y2={0.25} stroke="#E65100" strokeWidth="0.14" strokeLinecap="round" />
                                              </g>

                                              {/* Se tiver corte, botãozinho para Resetar / Restaurar 100% */}
                                              {(layer.cropBottom || 0) > 0 && (
                                                <g
                                                  className="cursor-pointer"
                                                  transform="translate(4.3, 0)"
                                                  onPointerDown={(e) => handleResetCropBottom(layer, e)}
                                                >
                                                  <title>Restaurar corte / Mostrar 100% da imagem sem corte</title>
                                                  <circle cx={0} cy={0} r={0.8} fill="transparent" />
                                                  <rect x={-0.52} y={-0.52} width={1.04} height={1.04} rx={0.52} fill="#FF5722" stroke="#FFFFFF" strokeWidth="0.1" />
                                                  <path d="M -0.2,-0.2 L 0.2,0.2 M 0.2,-0.2 L -0.2,0.2" stroke="#FFFFFF" strokeWidth="0.1" strokeLinecap="round" />
                                                </g>
                                              )}
                                            </g>
                                          </g>
                                        );
                                      })()}
                                    </g>
                                  );
                                })}
                              </g>

                              {/* Contorno do Molde */}
                              <path
                                d={svgPathD}
                                fill="none"
                                stroke="#5D4037"
                                strokeWidth="0.15"
                                strokeLinejoin="round"
                              />

                              {/* Linhas guias, seções e destaques de cores idênticos ao gabarito */}
                              {tipoModelo === "box2" ? (
                                <g>
                                  {/* Cantos / 4 Pontas destacados em Laranja conforme Foto 1 */}
                                  <rect
                                    x={0}
                                    y={0}
                                    width={(resultados as any).box2?.pw || 0}
                                    height={(resultados as any).box2?.ph || 0}
                                    fill="#FFE0B2"
                                    fillOpacity={0.45}
                                    stroke="#FB8C00"
                                    strokeWidth={0.09}
                                    strokeDasharray="0.3,0.2"
                                  />
                                  <rect
                                    x={resultados.larguraTotal - ((resultados as any).box2?.pw || 0)}
                                    y={0}
                                    width={(resultados as any).box2?.pw || 0}
                                    height={(resultados as any).box2?.ph || 0}
                                    fill="#FFE0B2"
                                    fillOpacity={0.45}
                                    stroke="#FB8C00"
                                    strokeWidth={0.09}
                                    strokeDasharray="0.3,0.2"
                                  />
                                  {!moldeMetade && (
                                    <>
                                      <rect
                                        x={0}
                                        y={resultados.alturaTotal - ((resultados as any).box2?.ph || 0)}
                                        width={(resultados as any).box2?.pw || 0}
                                        height={(resultados as any).box2?.ph || 0}
                                        fill="#FFE0B2"
                                        fillOpacity={0.45}
                                        stroke="#FB8C00"
                                        strokeWidth={0.09}
                                        strokeDasharray="0.3,0.2"
                                      />
                                      <rect
                                        x={resultados.larguraTotal - ((resultados as any).box2?.pw || 0)}
                                        y={resultados.alturaTotal - ((resultados as any).box2?.ph || 0)}
                                        width={(resultados as any).box2?.pw || 0}
                                        height={(resultados as any).box2?.ph || 0}
                                        fill="#FFE0B2"
                                        fillOpacity={0.45}
                                        stroke="#FB8C00"
                                        strokeWidth={0.09}
                                        strokeDasharray="0.3,0.2"
                                      />
                                    </>
                                  )}

                                  {/* Cortes do Meio destacados em Verde conforme Foto 1 */}
                                  {(() => {
                                    const H = resultados.alturaTotal;
                                    const W = resultados.larguraTotal;
                                    const mw = (resultados as any).box2?.mw || 0;
                                    const mh = (resultados as any).box2?.mh || 0;
                                    const yMeioTop = Math.max(0, H / 2 - mh / 2);
                                    const meioHeight = moldeMetade ? Math.max(0, H / 2 - yMeioTop) : mh;
                                    return (
                                      <>
                                        <rect
                                          x={0}
                                          y={yMeioTop}
                                          width={mw}
                                          height={meioHeight}
                                          fill="#C8E6C9"
                                          fillOpacity={0.5}
                                          stroke="#43A047"
                                          strokeWidth={0.09}
                                          strokeDasharray="0.3,0.2"
                                        />
                                        <rect
                                          x={W - mw}
                                          y={yMeioTop}
                                          width={mw}
                                          height={meioHeight}
                                          fill="#C8E6C9"
                                          fillOpacity={0.5}
                                          stroke="#43A047"
                                          strokeWidth={0.09}
                                          strokeDasharray="0.3,0.2"
                                        />
                                        {/* Linhas pontilhadas do meio em verde/ciano */}
                                        <line x1={0} y1={yMeioTop} x2={W} y2={yMeioTop} stroke="#26A69A" strokeWidth={0.09} strokeDasharray="0.4,0.3" opacity={0.8} />
                                        {!moldeMetade && (
                                          <line x1={0} y1={H / 2 + mh / 2} x2={W} y2={H / 2 + mh / 2} stroke="#26A69A" strokeWidth={0.09} strokeDasharray="0.4,0.3" opacity={0.8} />
                                        )}
                                      </>
                                    );
                                  })()}

                                  {/* Linha pontilhada superior e inferior da margem em laranja */}
                                  <line
                                    x1={0}
                                    y1={(resultados as any).box2?.ph || 0}
                                    x2={resultados.larguraTotal}
                                    y2={(resultados as any).box2?.ph || 0}
                                    stroke="#FB8C00"
                                    strokeWidth={0.09}
                                    strokeDasharray="0.4,0.3"
                                    opacity={0.8}
                                  />
                                  {!moldeMetade && (
                                    <line
                                      x1={0}
                                      y1={resultados.alturaTotal - ((resultados as any).box2?.ph || 0)}
                                      x2={resultados.larguraTotal}
                                      y2={resultados.alturaTotal - ((resultados as any).box2?.ph || 0)}
                                      stroke="#FB8C00"
                                      strokeWidth={0.09}
                                      strokeDasharray="0.4,0.3"
                                      opacity={0.8}
                                    />
                                  )}

                                  {/* Linha pontilhada central em azul */}
                                  <line
                                    x1={0}
                                    y1={resultados.alturaTotal / 2}
                                    x2={resultados.larguraTotal}
                                    y2={resultados.alturaTotal / 2}
                                    stroke="#1E88E5"
                                    strokeWidth={0.12}
                                    strokeDasharray="0.5,0.4"
                                    opacity={0.85}
                                  />
                                </g>
                              ) : (
                                /* Linhas guias originais da Box 1 100% preservadas */
                                (() => {
                                  const c = resultados.caixa;
                                  const topo = resultados.hTopoBase;
                                  const frente = resultados.hFrente;
                                  const fundo = resultados.hFundo;
                                  const y1 = topo;
                                  const y2 = y1 + frente;
                                  const y3 = y2 + fundo;
                                  const y4 = y3 + frente;
                                  const yMeio = y2 + fundo / 2;
                                  const W = resultados.larguraTotal;
                                  const H = moldeMetade ? yMeio : resultados.alturaTotal;
                                  return (
                                    <g stroke="#9E9E9E" strokeWidth="0.08" strokeDasharray="0.35,0.25" opacity="0.6">
                                      {/* Linhas horizontais das dobras */}
                                      <line x1={0} y1={y1} x2={W} y2={y1} />
                                      <line x1={0} y1={y2} x2={W} y2={y2} />
                                      {moldeMetade ? (
                                        <line x1={0} y1={yMeio} x2={W} y2={yMeio} stroke="#0066CC" strokeWidth="0.14" strokeDasharray="0.5,0.4" />
                                      ) : (
                                        <>
                                          <line x1={0} y1={y3} x2={W} y2={y3} />
                                          <line x1={0} y1={y4} x2={W} y2={y4} />
                                        </>
                                      )}
                                      {/* Linhas verticais da caixinha de leite */}
                                      <line x1={c} y1={0} x2={c} y2={H} />
                                      <line x1={W - c} y1={0} x2={W - c} y2={H} />
                                    </g>
                                  );
                                })()
                              )}

                              {/* Linha de dobra se for metade */}
                              {moldeMetade && (
                                <line
                                  x1="0"
                                  y1={resultados.alturaTotal / 2}
                                  x2={resultados.larguraTotal}
                                  y2={resultados.alturaTotal / 2}
                                  stroke="#0066CC"
                                  strokeWidth="0.2"
                                  strokeDasharray="0.6,0.6"
                                />
                              )}

                              {/* Linhas Guias e Cruzetas de Divisão em 4 Folhas A4 */}
                              {mostrarDivisaoA4 && (
                                <g>
                                  {/* Linha Divisória Vertical Central */}
                                  <line
                                    x1={resultados.larguraTotal / 2}
                                    y1={-1}
                                    x2={resultados.larguraTotal / 2}
                                    y2={
                                      (moldeMetade
                                        ? resultados.alturaTotal / 2
                                        : resultados.alturaTotal) + 1
                                    }
                                    stroke="#0088FF"
                                    strokeWidth="0.16"
                                    strokeDasharray="0.5,0.5"
                                  />
                                  {/* Linha Divisória Horizontal Central */}
                                  <line
                                    x1={-1}
                                    y1={
                                      (moldeMetade
                                        ? resultados.alturaTotal / 2
                                        : resultados.alturaTotal) / 2
                                    }
                                    x2={resultados.larguraTotal + 1}
                                    y2={
                                      (moldeMetade
                                        ? resultados.alturaTotal / 2
                                        : resultados.alturaTotal) / 2
                                    }
                                    stroke="#0088FF"
                                    strokeWidth="0.16"
                                    strokeDasharray="0.5,0.5"
                                  />
                                  {/* Cruzeta e círculo central de registro */}
                                  <g
                                    transform={`translate(${
                                      resultados.larguraTotal / 2
                                    }, ${
                                      (moldeMetade
                                        ? resultados.alturaTotal / 2
                                        : resultados.alturaTotal) / 2
                                    })`}
                                  >
                                    <circle
                                      r="0.4"
                                      fill="none"
                                      stroke="#0088FF"
                                      strokeWidth="0.08"
                                    />
                                    <line
                                      x1="-0.6"
                                      y1="0"
                                      x2="0.6"
                                      y2="0"
                                      stroke="#0088FF"
                                      strokeWidth="0.08"
                                    />
                                    <line
                                      x1="0"
                                      y1="-0.6"
                                      x2="0"
                                      y2="0.6"
                                      stroke="#0088FF"
                                      strokeWidth="0.08"
                                    />
                                  </g>
                                  {/* Vértices e Nós destacados */}
                                  {moldPoints.map((p, idx) => (
                                    <rect
                                      key={idx}
                                      x={p.x - 0.2}
                                      y={p.y - 0.2}
                                      width={0.4}
                                      height={0.4}
                                      fill="#0088FF"
                                      stroke="#FFFFFF"
                                      strokeWidth="0.06"
                                    />
                                  ))}
                                </g>
                              )}
                            </svg>

                            {/* Tag de Altura Total */}
                            <div className="text-center mt-2">
                              <span className="bg-verde/20 text-marrom px-3.5 py-1 rounded-full text-xs sm:text-sm font-black uppercase border border-verde/40">
                                Altura:{" "}
                                {(moldeMetade
                                  ? resultados.alturaTotal / 2
                                  : resultados.alturaTotal
                                ).toFixed(1)}{" "}
                                cm
                              </span>
                            </div>
                          </div>
                        ) : (
                          /* CARD EXATO DO DESIGN: MOLDE AGUARDANDO MEDIDAS */
                          <div className="bg-white rounded-3xl shadow-lg p-7 max-w-sm text-center border border-marrom/15 mx-auto">
                            <div className="w-12 h-12 rounded-2xl bg-laranja/10 flex items-center justify-center mx-auto mb-3 text-laranja">
                              <Box className="w-6 h-6" />
                            </div>
                            <h3 className="text-xs sm:text-sm font-black text-marrom uppercase tracking-wider mb-1.5">
                              Molde Aguardando Medidas
                            </h3>
                            <p className="text-xs text-marrom/70 leading-relaxed font-medium lg:text-sm">
                              Preencha a Largura, Altura e Profundidade no menu ao lado (ou escolha uma das Sugestões de Medidas) para começar a visualizar o molde.
                            </p>
                          </div>
                        )}
                      </div>
                    </CardContent>

                    {/* Botões de Ação Inferiores */}
                    <CardFooter className="p-4 sm:p-5 border-t border-marrom/5 bg-white flex flex-col gap-2.5">
                      {/* Alerta de carregamento imediato para o usuário saber que o PDF está sendo preparado */}
                      {isGeneratingPdf && (
                        <div className="w-full bg-laranja/10 border border-laranja/30 text-marrom text-xs font-black py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-2 animate-pulse shadow-sm lg:text-sm">
                          <Loader2 className="w-4 h-4 animate-spin text-laranja shrink-0" />
                          <span>{pdfLoadingMsg || "Preparando arquivo PDF..."}</span>
                        </div>
                      )}

                      {/* 1. BOTÕES COM ARTE: Folha Normal (A4/A3) Baixar e Imprimir Direto, E Arte Inteira na Plotter (100% Gráfica / Sem Emendas) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 w-full">
                        <Button
                          type="button"
                          disabled={isGeneratingPdf}
                          onClick={() =>
                            gerarPDF(formatoPapel, orientacaoPapel, "baixar")
                          }
                          className="w-full min-h-[3.5rem] h-auto py-2 px-3 bg-[#A5D6A7] hover:bg-[#81C784] text-marrom font-heading font-black rounded-2xl text-xs shadow border border-marrom/10 flex items-center justify-start gap-2.5 transition-all cursor-pointer disabled:opacity-60 whitespace-normal overflow-hidden lg:text-sm"
                          title="Baixa o molde com arte no formato de folha selecionado (A4 ou A3)"
                        >
                          {isGeneratingPdf ? (
                            <Loader2 className="w-4 h-4 animate-spin shrink-0 text-marrom" />
                          ) : (
                            <FileDown className="w-4 h-4 shrink-0 text-marrom" />
                          )}
                          <div className="flex flex-col items-start leading-tight text-left min-w-0">
                            <span className="font-heading font-black text-xs text-marrom truncate w-full lg:text-sm">
                              {isGeneratingPdf ? "Gerando PDF..." : "Baixar com Arte"}
                            </span>
                            <span className="text-[10px] text-marrom/80 font-sans font-bold truncate w-full">
                              {formatoPapel === "custom" ? "Folha 100%" : `Folha ${formatoPapel.toUpperCase()}`} • {moldeMetade ? "Metade" : "Inteiro"}
                            </span>
                          </div>
                        </Button>

                        <Button
                          type="button"
                          disabled={isGeneratingPdf}
                          onClick={() =>
                            gerarPDF(formatoPapel, orientacaoPapel, "imprimir")
                          }
                          className="w-full min-h-[3.5rem] h-auto py-2 px-3 bg-[#81C784] hover:bg-[#66BB6A] text-marrom font-heading font-black rounded-2xl text-xs shadow border border-marrom/10 flex items-center justify-start gap-2.5 transition-all cursor-pointer disabled:opacity-60 whitespace-normal overflow-hidden lg:text-sm"
                          title="Abre a impressão direta do celular ou computador com a arte pronta"
                        >
                          {isGeneratingPdf ? (
                            <Loader2 className="w-4 h-4 animate-spin text-marrom shrink-0" />
                          ) : (
                            <Printer className="w-4 h-4 shrink-0 text-marrom" />
                          )}
                          <div className="flex flex-col items-start leading-tight text-left min-w-0">
                            <span className="font-heading font-black text-xs text-marrom truncate w-full lg:text-sm">
                              {isGeneratingPdf ? "Abrindo..." : "Imprimir com Arte"}
                            </span>
                            <span className="text-[10px] text-marrom/80 font-sans font-bold truncate w-full">
                              Direto Celular / PC ({formatoPapel === "custom" ? "100%" : formatoPapel.toUpperCase()})
                            </span>
                          </div>
                        </Button>

                        <Button
                          type="button"
                          disabled={isGeneratingPdf}
                          onClick={() => gerarArtePlotterPDF("baixar")}
                          className="w-full sm:col-span-2 lg:col-span-1 min-h-[3.5rem] h-auto py-2 px-3 bg-gradient-to-r from-[#2E7D32] to-[#1B5E20] hover:from-[#1B5E20] hover:to-[#0D3810] text-white font-heading font-black rounded-2xl text-xs shadow-md border border-white/20 flex items-center justify-start gap-2.5 transition-all cursor-pointer active:scale-[0.99] disabled:opacity-60 whitespace-normal overflow-hidden lg:text-sm"
                          title="Gera o molde inteiro com a arte em folha contínua única em escala real 100% sem nenhuma emenda, pronto para gráfica rápida, estamparia ou plotter de sublimação"
                        >
                          {isGeneratingPdf ? (
                            <Loader2 className="w-4 h-4 animate-spin text-amber-300 shrink-0" />
                          ) : (
                            <Sparkles className="w-4 h-4 shrink-0 text-amber-300" />
                          )}
                          <div className="flex flex-col items-start leading-tight text-left min-w-0">
                            <span className="font-heading font-black text-xs text-white truncate w-full lg:text-sm">
                              {isGeneratingPdf ? "Gerando Plotter..." : "Arte na Plotter (100%)"}
                            </span>
                            <span className="text-[10px] text-white/90 font-sans font-bold truncate w-full">
                              Gráfica • Sem Emendas ({(resultados?.larguraTotal || 0).toFixed(1)} x {(resultados?.alturaTotal || 0).toFixed(1)} cm)
                            </span>
                          </div>
                        </Button>
                      </div>

                      {/* 2. BOTÕES SEPARADOS: Salvar Molde Limpo Dividido (Metade até a Dobra ou Molde Completo) */}
                      {(() => {
                        const midY = (resultados?.alturaTotal || 0) / 2;
                        const lTotal = resultados?.larguraTotal || 0;
                        const hFinalFull = moldeMetade
                          ? (resultados?.alturaTotal || 0) / 2
                          : (resultados?.alturaTotal || 0);

                        // Metade até a dobra
                        const halfCols = Math.max(2, Math.ceil(lTotal / 18.0));
                        const halfRows = Math.max(1, Math.ceil(midY / 23.0));
                        const totalFolhasMetade = halfCols * halfRows;

                        // Molde Completo
                        const fullCols = Math.max(2, Math.ceil(lTotal / 18.0));
                        const fullRows = Math.max(2, Math.ceil(hFinalFull / 23.0));
                        const totalFolhasFull = fullCols * fullRows;
                        const isIndustrial = totalFolhasFull > 4;

                        return (
                          <div className="flex flex-col gap-2 w-full">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                              {/* Opção Metade até a Dobra (Calcula exatamente as folhas necessárias para a metade em 100%) */}
                              <Button
                                type="button"
                                onClick={() => gerarMoldeDividido2FolhasPDF("baixar")}
                                className="w-full bg-gradient-to-r from-[#F48142] to-[#E65100] hover:from-[#E65100] hover:to-[#BF360C] text-white font-heading font-black h-13 rounded-xl text-xs sm:text-sm shadow-md border border-white/20 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.99]"
                                title={
                                  totalFolhasMetade > 2
                                    ? `Peça grande: gera automaticamente ${totalFolhasMetade} folhas A4 para a metade até a dobra em escala real 100% sem cortes`
                                    : "Gera 2 folhas A4 com a metade do molde até a dobra em tamanho real 1:1 pronto para imprimir e colar"
                                }
                              >
                                <Columns className="w-4 h-4 shrink-0" />
                                <div className="flex flex-col items-start leading-tight text-left">
                                  <span className="font-heading font-black">
                                    {totalFolhasMetade > 2
                                      ? `Metade em ${totalFolhasMetade} Folhas A4`
                                      : "Molde em 2 Folhas A4"}
                                  </span>
                                  <span className="text-[10px] text-white/90 font-sans font-semibold">
                                    {totalFolhasMetade > 2
                                      ? `Metade até a Dobra (${halfCols}x${halfRows} Folhas)`
                                      : "Metade até a Dobra (100%)"}
                                  </span>
                                </div>
                              </Button>

                              {/* Opção Molde Completo Dividido A4 (4 Quadrantes ou Mosaico para Peças Grandes) */}
                              <Button
                                type="button"
                                onClick={() => gerarMoldeDivididoA4PDF("baixar")}
                                className="w-full bg-gradient-to-r from-[#E65100] to-[#BF360C] hover:from-[#BF360C] hover:to-[#8D2B0B] text-white font-heading font-black h-13 rounded-xl text-xs sm:text-sm shadow-md border border-white/20 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.99]"
                                title={
                                  isIndustrial
                                    ? `Peça grande: gera automaticamente ${totalFolhasFull} folhas A4 em mosaico (${fullCols}x${fullRows}) em tamanho real 1:1 pronto para imprimir e montar`
                                    : "Gera 4 folhas A4 com o molde limpo em 4 quadrantes em tamanho real 1:1 pronto para imprimir e colar"
                                }
                              >
                                <LayoutGrid className="w-4 h-4 shrink-0" />
                                <div className="flex flex-col items-start leading-tight text-left">
                                  <span className="font-heading font-black">
                                    {isIndustrial
                                      ? `Molde em ${totalFolhasFull} Folhas A4`
                                      : "Molde em 4 Folhas A4"}
                                  </span>
                                  <span className="text-[10px] text-white/90 font-sans font-semibold">
                                    {isIndustrial
                                      ? `Mosaico Completo ${fullCols}x${fullRows} (100%)`
                                      : "4 Quadrantes Completos (100%)"}
                                  </span>
                                </div>
                              </Button>
                            </div>

                            {/* Aviso amigável quando a peça for de grande porte */}
                            {totalFolhasMetade > 2 && (
                              <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 flex items-center gap-2 text-amber-900 text-[11px] font-medium leading-snug">
                                <span className="text-sm shrink-0 lg:text-base">💡</span>
                                <span>
                                  <strong>Dica de Montagem:</strong> Pelo tamanho da sua peça ({resultados.larguraTotal.toFixed(0)} x {resultados.alturaTotal.toFixed(0)} cm), a metade do molde é impressa em <strong>{totalFolhasMetade} folhas A4</strong> ou o molde inteiro em <strong>{totalFolhasFull} folhas A4</strong>, garantindo 100% de precisão real sem cortar nenhuma parte!
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* 3. Ações Secundárias: Molde Plotter (Folha Única) & Imprimir Molde */}
                      <div className="grid grid-cols-2 gap-2 w-full pt-1">
                        <Button
                          type="button"
                          onClick={() =>
                            gerarMoldeLimpoPDF("custom", orientacaoPapel, "baixar")
                          }
                          variant="outline"
                          className="border-marrom/20 text-marrom/80 hover:bg-laranja/5 font-black h-10 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer lg:text-sm"
                          title="Gera o molde limpo (sem estampas) em folha única contínua sem emendas em escala real 1:1, ideal para Plotter ou Gráfica Rápida"
                        >
                          <Scissors className="w-3.5 h-3.5 text-laranja" />
                          <span>Molde Limpo Plotter (100%)</span>
                        </Button>

                        <Button
                          type="button"
                          onClick={() =>
                            gerarMoldeDivididoA4PDF("imprimir")
                          }
                          variant="ghost"
                          className="w-full text-marrom/80 hover:bg-marrom/5 font-black h-10 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer lg:text-sm"
                          title="Abre a caixa de impressão para imprimir diretamente as folhas A4 em escala 100%"
                        >
                          <Printer className="w-3.5 h-3.5 text-verde" />
                          <span>Imprimir Molde A4</span>
                        </Button>
                      </div>
                    </CardFooter>
                  </Card>
                </div>
              </div>
            </>
          )}
        </motion.div>
      )}

        </AnimatePresence>
      </main>

      {/* Modal Como Usar */}
      <AnimatePresence>
        {showHowToUse && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-marrom/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-xl max-h-[90vh] overflow-hidden rounded-[2rem] border-4 border-white/20 shadow-2xl bg-[#F3EFE9]"
            >
              <div className="h-2 bg-laranja w-full" />
              <div className="p-6 sm:p-8 relative">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowHowToUse(false)}
                  className="absolute right-4 top-4 text-marrom/40 hover:bg-marrom/5 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </Button>

                <div className="flex items-center gap-3 mb-1">
                  <div className="w-8 h-8 rounded-full border-2 border-laranja flex items-center justify-center">
                    <span className="text-laranja font-black text-lg">?</span>
                  </div>
                  <h2 className="text-xl font-black text-[#5D4037]">
                    Como Usar a Calculadora
                  </h2>
                </div>
                <p className="text-marrom/60 text-xs font-medium mb-6 lg:text-sm">
                  Passo a passo para criar seus moldes perfeitos.
                </p>

                <div className="space-y-5 overflow-y-auto max-h-[50vh] pr-2 custom-scrollbar">
                  {[
                    {
                      n: "1",
                      t: "Defina as Medidas Finais",
                      d: "Insira a Largura, Altura e Profundidade desejadas para a necessaire pronta.",
                    },
                    {
                      n: "2",
                      t: "Kit Digital & Estampas",
                      d: "Use os botões de upload para carregar papel para a Frente, Fundo, Costas ou Elementos (stickers). Ajuste rotação, tamanho e espelhamento.",
                    },
                    {
                      n: "3",
                      t: "Escolha o Papel",
                      d: "Selecione A4, A3 ou Personalizado. Se o molde for grande, use 'Molde: Metade' para caber em folha A4.",
                    },
                    {
                      n: "4",
                      t: "Baixe o PDF em Escala Real",
                      d: "Clique em 'Baixar Molde PDF' para obter o arquivo pronto em escala 1:1 para impressão ou corte.",
                    },
                  ].map((step) => (
                    <div key={step.n} className="flex gap-4">
                      <div className="w-8 h-8 rounded-full bg-[#C8E6C9] text-[#2E7D32] flex items-center justify-center font-black text-sm shrink-0 lg:text-base">
                        {step.n}
                      </div>
                      <div>
                        <h3 className="font-black text-[#5D4037] text-sm mb-1 lg:text-base">
                          {step.t}
                        </h3>
                        <p className="text-xs text-marrom/70 leading-relaxed lg:text-sm">
                          {step.d}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6">
                  <Button
                    onClick={() => setShowHowToUse(false)}
                    className="w-full bg-[#5D4037] hover:bg-[#4E342E] text-white font-black h-12 rounded-xl text-base shadow cursor-pointer"
                  >
                    Entendi, vamos criar!
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>



      <footer className="max-w-[1720px] mx-auto px-6 py-12 border-t border-marrom/10 mt-12">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-6">
          <p className="notranslate text-marrom/60 font-bold uppercase text-xs lg:text-sm" translate="no">
            © 2026 Necessaire Box Pro
          </p>
          <div className="text-center sm:text-right">
            <p className="text-laranja font-black text-[10px] uppercase tracking-widest mb-1">
              FEITO COM AMOR POR
            </p>
            <h2 className="text-marrom font-heading font-black text-2xl tracking-tight leading-none">
              Diane Arts
            </h2>
          </div>
        </div>
      </footer>

      <DrivePickerModal
        open={drivePickerPreset !== null}
        onOpenChange={(open) => !open && setDrivePickerPreset(null)}
        filterKind={drivePickerPreset === "element" ? "elemento" : "fundo"}
        title={drivePickerPreset === "element" ? "Pegar Elemento do Drive" : "Pegar Papel do Drive"}
        onPick={(item: DriveItem) => {
          addLayerFromImageSrc(item.url, drivePickerPreset || "auto", item.title);
          setDrivePickerPreset(null);
        }}
      />
    </div>
  );
}
