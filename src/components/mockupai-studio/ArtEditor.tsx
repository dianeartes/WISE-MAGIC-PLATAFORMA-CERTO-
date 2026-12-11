import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { Canvas, FabricObject } from "fabric";

export type ArtSelection = {
  type: string;
  fill: string;
  opacity: number;
  text?: string;
  fontSize?: number;
  fontFamily?: string;
};

export type ArtEditorHandle = {
  addText: (text?: string) => void;
  addShape: (kind: "circle" | "rect" | "star") => void;
  addImage: (src: string, asBackground?: boolean) => Promise<void>;
  scaleSelected: (factor: number) => void;
  fitSelectedToArt: () => void;
  applyTemplate: (kind: "floral" | "natal" | "professora" | "branco") => void;
  setBackground: (color: string) => void;
  setSelectedColor: (color: string) => void;
  setSelectedOpacity: (opacity: number) => void;
  setSelectedText: (text: string) => void;
  setSelectedFontSize: (size: number) => void;
  setSelectedFontFamily: (family: string) => void;
  removeSelected: () => void;
  duplicateSelected: () => Promise<void>;
  autoDuplicate: () => Promise<void>;
  flipSelected: (horizontal: boolean) => void;
  reorder: (toFront: boolean) => void;
  undo: () => void;
  redo: () => void;
  clear: () => void;
  exportDataUrl: (dpi?: number, format?: "png" | "jpeg", mirror?: boolean) => string;
  getMinimumImageDpi: () => number | null;
  serialize: () => string;
  restore: (json: string) => Promise<void>;
};

type Props = {
  widthCm: number;
  heightCm: number;
  onTexture: (url: string) => void;
  onSelection: (selection: ArtSelection | null) => void;
  onHistory: (canUndo: boolean, canRedo: boolean) => void;
};

const W = 900;
const pxHeight = (w: number, h: number) => Math.round((W * h) / w);
const STORAGE_KEY = "wise-magic-studio-canecas-draft-v2";

// Rascunho da sessão, só na memória: sobrevive a sair e voltar no aplicativo
// (a arte e a posição ficam guardadas), mas o F5 recarrega a página e o
// editor começa limpo — a imagem não fica mais presa no aplicativo.
let sessionDraft: string | null = null;

export const ArtEditor = forwardRef<ArtEditorHandle, Props>(function ArtEditor(
  { widthCm, heightCm, onTexture, onSelection, onHistory },
  ref,
) {
  const elementRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<typeof import("fabric") | null>(null);
  const editorRef = useRef<Canvas | null>(null);
  const historyRef = useRef<string[]>([]);
  const cursorRef = useRef(-1);
  const restoringRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onTextureRef = useRef(onTexture);
  const onSelectionRef = useRef(onSelection);
  const onHistoryRef = useRef(onHistory);
  const dimensionsRef = useRef({ widthCm, heightCm });
  onTextureRef.current = onTexture;
  onSelectionRef.current = onSelection;
  onHistoryRef.current = onHistory;
  dimensionsRef.current = { widthCm, heightCm };

  const updateTexture = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const c = editorRef.current;
      if (!c) return;
      // Textura nítida: o editor tem 900 px de largura e a textura 3D tem
      // 3072 px, com a arte cobrindo ~2380 px dela — com 1.4× (1260 px) a
      // arte era esticada quase 2× e ficava desfocada na caneca. Com 2.7×
      // (~2430 px) ela chega 1:1 na textura e fica nítida.
      try { onTextureRef.current(c.toDataURL({ format: "png", multiplier: 2.7 })); } catch { /* Browser may be restoring image data. */ }
    }, 75);
  };

  const updateSelection = () => {
    const o = editorRef.current?.getActiveObject();
    if (!o) return onSelectionRef.current(null);
    const textObj = o as FabricObject & { text?: string; fontSize?: number; fontFamily?: string };
    onSelectionRef.current({
      type: o.type,
      fill: typeof o.fill === "string" ? o.fill : "#b589f7",
      opacity: o.opacity ?? 1,
      ...(typeof textObj.text === "string" ? { text: textObj.text, fontSize: textObj.fontSize, fontFamily: textObj.fontFamily } : {}),
    });
  };

  const save = () => {
    const c = editorRef.current;
    if (!c || restoringRef.current) return;
    const shot = JSON.stringify(c.toJSON());
    if (historyRef.current[cursorRef.current] !== shot) {
      historyRef.current = historyRef.current.slice(0, cursorRef.current + 1);
      historyRef.current.push(shot);
      if (historyRef.current.length > 35) historyRef.current.shift();
      cursorRef.current = historyRef.current.length - 1;
      onHistoryRef.current(cursorRef.current > 0, false);
      // Rascunho só da sessão (na memória): mantém a arte e a posição ao
      // sair e voltar no aplicativo, e o F5 começa com o editor limpo.
      sessionDraft = shot;
    }
    updateTexture();
  };

  const load = async (json: string, record = false) => {
    const c = editorRef.current;
    if (!c) return;
    restoringRef.current = true;
    try {
      c.discardActiveObject();
      await c.loadFromJSON(json);
      // Old drafts may contain cached, preview-sized images. Keep the actual
      // source bitmap available for full-resolution export and live editing.
      const f=fabricRef.current;
      if(f)c.getObjects().forEach(object=>{if(object instanceof f.FabricImage)object.objectCaching=false;});
      c.requestRenderAll();
      updateSelection();
      updateTexture();
    } finally { restoringRef.current = false; }
    if (record) save();
  };

  useEffect(() => {
    let disposed = false;
    const mount = async () => {
      const fabric = await import("fabric");
      if (disposed || !elementRef.current) return;
      fabricRef.current = fabric;
      fabric.FabricObject.customProperties = Array.from(new Set([...fabric.FabricObject.customProperties, "wmRole"]));
      const canvas = new fabric.Canvas(elementRef.current, {
        width: W,
        height: pxHeight(dimensionsRef.current.widthCm, dimensionsRef.current.heightCm),
        backgroundColor: "#fffafd",
        preserveObjectStacking: true,
        selectionColor: "#b589f733",
        selectionBorderColor: "#ff4db8",
      });
      editorRef.current = canvas;
      canvas.on("selection:created", updateSelection);
      canvas.on("selection:updated", updateSelection);
      canvas.on("selection:cleared", updateSelection);
      canvas.on("object:added", save);
      canvas.on("object:removed", save);
      canvas.on("object:modified", save);
      canvas.on("object:moving", updateTexture);
      canvas.on("object:scaling", updateTexture);
      canvas.on("object:rotating", updateTexture);
      canvas.on("text:changed", save);

      // O rascunho antigo ficava preso no navegador e nem o F5 tirava:
      // apaga a cópia guardada de uma vez e usa só o rascunho da sessão.
      try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* sem acesso ao armazenamento */ }
      const draft = sessionDraft;
      if (draft) {
        try { await load(draft); } catch { canvas.backgroundColor = "#fffafd"; }
      }
      if (disposed) return;
      historyRef.current = [JSON.stringify(canvas.toJSON())];
      cursorRef.current = 0;
      onHistoryRef.current(false, false);
      canvas.requestRenderAll();
      updateTexture();
    };
    void mount();
    return () => {
      disposed = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      const c = editorRef.current;
      editorRef.current = null;
      if (c) void c.dispose();
    };
  }, []);

  useEffect(() => {
    const c = editorRef.current;
    if (!c) return;
    c.setDimensions({ width: W, height: pxHeight(widthCm, heightCm) });
    c.requestRenderAll();
    updateTexture();
  }, [widthCm, heightCm]);

  useImperativeHandle(ref, () => ({
    addText(text = "Seu texto aqui") {
      const f = fabricRef.current, c = editorRef.current;
      if (!f || !c) return;
      const o = new f.Textbox(text, { left: 220, top: c.height / 2 - 45, width: 460, fontSize: 56, fontFamily: "Georgia", fill: "#9d4b8e", fontWeight: "bold", textAlign: "center", editable: true });
      c.add(o); c.setActiveObject(o); c.requestRenderAll(); updateSelection();
    },
    addShape(kind) {
      const f = fabricRef.current, c = editorRef.current;
      if (!f || !c) return;
      const common = { left: W / 2 - 65, top: c.height / 2 - 65, fill: "#ff85c8", stroke: "#a867b4", strokeWidth: 2 };
      const o = kind === "circle" ? new f.Circle({ ...common, radius: 62 }) : kind === "star" ? new f.Polygon(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 27 : 66; return { x: Math.cos(a) * r, y: Math.sin(a) * r }; }), common) : new f.Rect({ ...common, width: 150, height: 105, rx: 20, ry: 20 });
      c.add(o); c.setActiveObject(o); c.requestRenderAll(); updateSelection();
    },
    async addImage(src, asBackground = false) {
      const f = fabricRef.current, c = editorRef.current;
      if (!f || !c) return;
      const image = await f.FabricImage.fromURL(src);
      // Avoid scaling up a low-resolution Fabric cache when printing at 300 DPI.
      // The native uploaded bitmap is always the rendering source.
      image.objectCaching=false;
      if (asBackground) {
        // Replace the previous paper, while preserving texts and other elements.
        // Recognize full-canvas images from older saved drafts as well.
        const previousPaper = c.getObjects().filter(o =>
          o.get("wmRole") === "paper" ||
          (o instanceof f.FabricImage && o.getScaledWidth() >= W * .98 && o.getScaledHeight() >= c.height * .98 && Math.abs(o.left) < 2 && Math.abs(o.top) < 2)
        );
        restoringRef.current = true;
        c.remove(...previousPaper);
        restoringRef.current = false;
        const cover = Math.max(W / Math.max(1, image.width), c.height / Math.max(1, image.height));
        image.scale(cover); // No stretched paper: retain the original pattern proportions.
        image.set({ left: (W - image.getScaledWidth()) / 2, top: (c.height - image.getScaledHeight()) / 2, selectable: true });
        image.set("wmRole", "paper");
      } else {
        image.scaleToWidth(Math.min(360, image.width || 360));
        image.set({ left: (W - image.getScaledWidth()) / 2, top: Math.max(0, (c.height - image.getScaledHeight()) / 2) });
      }
      c.add(image);
      if (asBackground) c.sendObjectToBack(image);
      image.setCoords();
      c.setActiveObject(image); c.requestRenderAll(); updateSelection();
    },
    scaleSelected(factor) {
      const c = editorRef.current, o = c?.getActiveObject();
      if (!c || !o || !Number.isFinite(factor) || factor <= 0) return;
      const center = o.getCenterPoint();
      o.set({
        scaleX: Math.max(.02, Math.min(20, o.scaleX * factor)),
        scaleY: Math.max(.02, Math.min(20, o.scaleY * factor)),
      });
      o.setPositionByOrigin(center, "center", "center");
      o.setCoords(); c.requestRenderAll(); save(); updateSelection();
    },
    fitSelectedToArt() {
      const c = editorRef.current, o = c?.getActiveObject();
      if (!c || !o || !o.width || !o.height) return;
      const cover = Math.max(W / o.width, c.height / o.height);
      o.set({ scaleX: cover, scaleY: cover, left: (W - o.width * cover) / 2, top: (c.height - o.height * cover) / 2 });
      o.setCoords(); c.requestRenderAll(); save(); updateSelection();
    },
    applyTemplate(kind) {
      const f = fabricRef.current, c = editorRef.current;
      if (!f || !c) return;
      restoringRef.current = true;
      c.discardActiveObject(); c.clear();
      const palettes = { floral: ["#fce5ee", "#ce719f", "#8b4d79"], natal: ["#f2f5ed", "#b44e60", "#47735f"], professora: ["#ede6fa", "#7861b0", "#b589f7"], branco: ["#fffafd", "#a05a9b", "#7959b9"] } as const;
      const [bg,primary,ink] = palettes[kind];
      c.backgroundColor = bg;
      if (kind !== "branco") {
        const titles = { floral: "Feito com amor ♡", natal: "Natal cheio de carinho", professora: "Ensinar é transformar vidas!" };
        for (const [x,y,s] of [[67,60,27],[820,65,35],[90,c.height-80,24],[790,c.height-70,30]] as const) {
          for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.add(new f.Circle({ left: x + Math.cos(a)*s*.6, top: y + Math.sin(a)*s*.6, radius: s*.42, fill: primary, opacity: .48, selectable: true })); }
          c.add(new f.Circle({ left:x+3,top:y+3,radius:s*.32,fill:kind==="natal"?"#e3bd6c":"#f0c977" }));
        }
        c.add(new f.Textbox(titles[kind], { left: 195, top: c.height*.34, width: 510, fontSize: kind==="floral"?66:52, fontFamily:"Georgia", fontWeight:"bold", fill:ink, textAlign:"center" }));
      }
      restoringRef.current = false;
      c.requestRenderAll(); save();
    },
    setBackground(color) { const c = editorRef.current; if (!c) return; c.backgroundColor = color; c.requestRenderAll(); save(); },
    setSelectedColor(color) { const c=editorRef.current,o=c?.getActiveObject(); if (!c||!o) return; o.set("fill",color); c.requestRenderAll(); updateSelection(); save(); },
    setSelectedOpacity(opacity) { const c=editorRef.current,o=c?.getActiveObject(); if (!c||!o) return; o.set("opacity",opacity); c.requestRenderAll(); updateSelection(); save(); },
    setSelectedText(text) { const c=editorRef.current,o=c?.getActiveObject() as FabricObject & { text?: string }; if (!c||!o||typeof o.text!=="string") return; o.set("text",text); o.setCoords(); c.requestRenderAll(); updateSelection(); save(); },
    setSelectedFontSize(size) {const c=editorRef.current,o=c?.getActiveObject() as FabricObject & { text?: string };if(!c||!o||typeof o.text!=="string")return;o.set("fontSize",Math.max(12,Math.min(240,size)));o.setCoords();c.requestRenderAll();updateSelection();save();},
    setSelectedFontFamily(family) {const c=editorRef.current,o=c?.getActiveObject() as FabricObject & { text?: string };if(!c||!o||typeof o.text!=="string")return;o.set("fontFamily",family);o.setCoords();c.requestRenderAll();updateSelection();save();},
    removeSelected() { const c=editorRef.current,o=c?.getActiveObject(); if (!c||!o) return; c.remove(o); c.discardActiveObject(); c.requestRenderAll(); updateSelection(); },
    async duplicateSelected() { const c=editorRef.current,o=c?.getActiveObject(); if (!c||!o)return; const duplicate=await o.clone();duplicate.set({left:(o.left||0)+25,top:(o.top||0)+25});c.add(duplicate);c.setActiveObject(duplicate);c.requestRenderAll();updateSelection(); },
    async autoDuplicate() {
      const c = editorRef.current, f = fabricRef.current;
      if (!c || !f) return;
      const active = c.getActiveObject();
      let targetImg: FabricObject | null = null;
      if (active && active instanceof f.FabricImage) {
        targetImg = active;
      } else {
        const imgs = c.getObjects().filter(o => o instanceof f.FabricImage && o.get("wmRole") !== "paper");
        if (imgs.length > 0) targetImg = imgs[0];
        else {
          const allImgs = c.getObjects().filter(o => o instanceof f.FabricImage);
          if (allImgs.length > 0) targetImg = allImgs[0];
        }
      }
      if (!targetImg || !(targetImg instanceof f.FabricImage)) return;
      const imgEl = targetImg.getElement() as HTMLImageElement;
      if (!imgEl) return;

      c.remove(targetImg);
      const count = 2;
      const tileWidth = W / count;
      const tileHeight = c.height;

      const clonedObjects: FabricObject[] = [];
      for (let i = 0; i < count; i++) {
        const clone = await f.FabricImage.fromURL(imgEl.src);
        clone.objectCaching = false;
        const scaleX = tileWidth / clone.width;
        const scaleY = tileHeight / clone.height;
        clone.set({
          scaleX,
          scaleY,
          left: (i * tileWidth) - (W / 2) + (tileWidth / 2),
          top: 0,
          originX: 'center',
          originY: 'top',
          selectable: true
        });
        clone.setCoords();
        clonedObjects.push(clone);
      }

      const group = new f.Group(clonedObjects, {
        left: W / 2,
        top: c.height / 2,
        originX: 'center',
        originY: 'center',
      });

      c.add(group);
      c.setActiveObject(group);
      c.requestRenderAll();
      save();
      updateSelection();
    },
    flipSelected(horizontal) {const c=editorRef.current,o=c?.getActiveObject();if(!c||!o)return;o.set(horizontal?"flipX":"flipY",!(horizontal?o.flipX:o.flipY));c.requestRenderAll();save();},
    reorder(toFront) {const c=editorRef.current,o=c?.getActiveObject();if(!c||!o)return;if(toFront)c.bringObjectToFront(o);else c.sendObjectToBack(o);c.requestRenderAll();save();},
    undo() {if(cursorRef.current<=0)return;cursorRef.current--;void load(historyRef.current[cursorRef.current]!);onHistoryRef.current(cursorRef.current>0,true);},
    redo() {if(cursorRef.current>=historyRef.current.length-1)return;cursorRef.current++;void load(historyRef.current[cursorRef.current]!);onHistoryRef.current(true,cursorRef.current<historyRef.current.length-1);},
    clear() {const c=editorRef.current;if(!c)return;restoringRef.current=true;c.clear();c.backgroundColor="#fffafd";restoringRef.current=false;c.requestRenderAll();updateSelection();save();sessionDraft=null;},
    exportDataUrl(dpi=300,format="png",mirror=false) {
      const c=editorRef.current;if(!c)return "";
      const multiplier=(dimensionsRef.current.widthCm/2.54*dpi)/W;
      // Export at the real print pixel dimensions, rasterizing vector text and
      // shapes directly and sampling each uploaded image from its original.
      // Fabric's object cache is intentionally bypassed for this one render.
      const objects=c.getObjects(),caching=objects.map(o=>o.objectCaching);
      objects.forEach(o=>{o.objectCaching=false;});
      try {
        const source=c.toCanvasElement(multiplier);
        const mime=format==="jpeg"?"image/jpeg":"image/png";
        if(!mirror)return source.toDataURL(mime,.98);
        const out=document.createElement("canvas");out.width=source.width;out.height=source.height;
        const ctx=out.getContext("2d");if(!ctx)return source.toDataURL(mime,.98);
        ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
        ctx.translate(out.width,0);ctx.scale(-1,1);ctx.drawImage(source,0,0);
        return out.toDataURL(mime,.98);
      } finally {
        objects.forEach((o,i)=>{o.objectCaching=caching[i]!;});
        c.requestRenderAll();
      }
    },
    getMinimumImageDpi() {
      const c=editorRef.current,f=fabricRef.current;if(!c||!f)return null;
      const {widthCm,heightCm}=dimensionsRef.current;
      let minimum=Infinity;
      for(const object of c.getObjects()) {
        if(!(object instanceof f.FabricImage))continue;
        const printedWidthCm=object.getScaledWidth()/c.width*widthCm;
        const printedHeightCm=object.getScaledHeight()/c.height*heightCm;
        if(printedWidthCm<=0||printedHeightCm<=0)continue;
        const dpiX=object.width*2.54/printedWidthCm;
        const dpiY=object.height*2.54/printedHeightCm;
        minimum=Math.min(minimum,dpiX,dpiY);
      }
      return Number.isFinite(minimum)?Math.round(minimum):null;
    },
    serialize() {return JSON.stringify(editorRef.current?.toJSON()??{});},
    restore(json) {return load(json,true);},
  }));

  return <div className="wm-art-canvas-frame"><canvas ref={elementRef} /></div>;
});
