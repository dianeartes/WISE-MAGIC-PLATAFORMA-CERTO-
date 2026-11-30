import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Download, Grid3x3, Minus, Plus, ScanLine, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { boundingRadius, clamp, periodicOffsets, pointInRotatedRect } from "@/lib/rapport/geometry";
import { elementSize, renderPattern } from "@/lib/rapport/render";
import type { PatternElement } from "@/lib/rapport/types";
import type { RapportStore } from "@/hooks/use-rapport";

/** 100 % zoom = real size on a 96 dpi screen. */
const BASE_PPC = 96 / 2.54;
const MIN_ZOOM = 0.05;
const MAX_ZOOM = 40;
const HANDLE = 7;
const ROT_GAP = 26;
// This is only the on-screen cache; downloads still use the original images.
// A 4096² canvas can exhaust the graphics memory while dragging large motifs,
// leaving a white module even though the violet selection outlines still draw.
const MODULE_MAX_PX = 2560;

/** Canvas colours (brand palette). */
const C = {
  lilac: "#C86CFF",
  magenta: "#FF4FD8",
  violet: "#7A1FFF",
  white: "#FFFFFF",
  guide: "rgba(200,108,255,0.45)",
  checkA: "#ffffff",
  checkB: "#e6e1ee",
};

type Drag =
  | { kind: "move"; id: string; sx: number; sy: number; cx: number; cy: number }
  | { kind: "scale"; id: string; startDist: number; startW: number; cx: number; cy: number }
  | { kind: "rotate"; id: string; startAngle: number; startRot: number; cx: number; cy: number }
  | { kind: "bg"; sx: number; sy: number; ox: number; oy: number }
  | { kind: "pan"; sx: number; sy: number; px: number; py: number }
  | { kind: "pinch"; dist: number; zoom: number; mx: number; my: number; px: number; py: number };

interface Props {
  store: RapportStore;
  onExport: () => void;
  onClear: () => void;
}

export function Stage({ store, onExport, onClear }: Props) {
  const { doc, selection, setSelection, updateElement, updateBackground } = store;
  const { settings } = doc;
  const W = settings.moduleW;
  const H = settings.moduleH;
  const gridW = W * settings.cols;
  const gridH = H * settings.rows;

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const moduleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState({ zoom: 1, panX: 0, panY: 0 });
  const [guides, setGuides] = useState(true);
  const viewRef = useRef(view);
  viewRef.current = view;

  /** Which repeat of the selected element shows the handles (module offsets). */
  const instanceRef = useRef({ kx: 0, ky: 0 });
  const dragRef = useRef<Drag | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());

  const ppc = BASE_PPC * view.zoom;

  // ---------- sizing ----------
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (!r) return;
      setSize({ w: Math.round(r.width), h: Math.round(r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = useCallback(() => {
    if (!size.w || !size.h) return;
    const p = Math.min((size.w * 0.78) / gridW, (size.h * 0.78) / gridH);
    setView({ zoom: clamp(p / BASE_PPC, MIN_ZOOM, MAX_ZOOM), panX: 0, panY: 0 });
  }, [size.w, size.h, gridW, gridH]);

  // A ready-made kit's size slider must visibly enlarge/shrink the WHOLE artwork.
  // Re-fitting on every centimetre change kept it the same size on screen and
  // caused a visible flash. Auto-fit only when its image or repeat count changes.
  // All other editor modes keep their established automatic framing.
  const fitKey = doc.readyTile
    ? `ready:${doc.readyTile.id}:${settings.cols}x${settings.rows}`
    : `${gridW}x${gridH}`;
  const lastFitKey = useRef("");
  useEffect(() => {
    if (!size.w || !size.h) return;
    if (lastFitKey.current !== fitKey) {
      lastFitKey.current = fitKey;
      fit();
    }
  }, [fitKey, size.w, size.h, fit]);

  // When the selection changes from the panel, show handles on a middle repeat.
  const selId = selection?.type === "element" ? selection.id : null;
  useEffect(() => {
    if (selId && !dragRef.current) {
      instanceRef.current = { kx: Math.floor((settings.cols - 1) / 2), ky: Math.floor((settings.rows - 1) / 2) };
    }
  }, [selId, settings.cols, settings.rows]);

  // ---------- coordinates ----------
  const origin = useCallback(
    (v = viewRef.current) => {
      const p = BASE_PPC * v.zoom;
      return { ox: size.w / 2 + v.panX - (gridW * p) / 2, oy: size.h / 2 + v.panY - (gridH * p) / 2, p };
    },
    [size.w, size.h, gridW, gridH],
  );

  const toWorld = useCallback(
    (sx: number, sy: number) => {
      const { ox, oy, p } = origin();
      return { x: (sx - ox) / p, y: (sy - oy) / p };
    },
    [origin],
  );

  const zoomAt = useCallback(
    (nextZoom: number, sx: number, sy: number) => {
      setView((v) => {
        const z = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
        const p0 = BASE_PPC * v.zoom;
        const p1 = BASE_PPC * z;
        const ox0 = size.w / 2 + v.panX - (gridW * p0) / 2;
        const oy0 = size.h / 2 + v.panY - (gridH * p0) / 2;
        const wx = (sx - ox0) / p0;
        const wy = (sy - oy0) / p0;
        const ox1 = sx - wx * p1;
        const oy1 = sy - wy * p1;
        return { zoom: z, panX: ox1 - size.w / 2 + (gridW * p1) / 2, panY: oy1 - size.h / 2 + (gridH * p1) / 2 };
      });
    },
    [size.w, size.h, gridW, gridH],
  );

  // ---------- module render (cached canvas, repeated as a pattern) ----------
  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  useLayoutEffect(() => {
    const mp = Math.min(ppc * dpr, MODULE_MAX_PX / Math.max(W, H));
    const mw = Math.max(1, Math.round(W * mp));
    const mh = Math.max(1, Math.round(H * mp));
    let mc = moduleCanvasRef.current;
    if (!mc) {
      mc = document.createElement("canvas");
      moduleCanvasRef.current = mc;
    }
    if (mc.width !== mw || mc.height !== mh) {
      mc.width = mw;
      mc.height = mh;
    }
    const mctx = mc.getContext("2d")!;
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.clearRect(0, 0, mw, mh);
    renderPattern(mctx, doc, { ppc: mw / W, rect: { x0: 0, y0: 0, x1: W, y1: H }, quality: "preview" });
  }, [doc, ppc, dpr, W, H]);

  // ---------- main draw ----------
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const mc = moduleCanvasRef.current;
    if (!canvas || !mc || !size.w) return;
    if (canvas.width !== size.w * dpr || canvas.height !== size.h * dpr) {
      canvas.width = size.w * dpr;
      canvas.height = size.h * dpr;
    }
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    const { ox, oy, p } = origin();
    const gw = gridW * p;
    const gh = gridH * p;

    // work-area glow
    ctx.save();
    ctx.shadowColor = "rgba(200,108,255,0.28)";
    ctx.shadowBlur = 40;
    ctx.fillStyle = "#000";
    ctx.fillRect(ox, oy, gw, gh);
    ctx.restore();

    // transparency checkerboard
    if (settings.transparent) {
      const cs = 10;
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, gw, gh);
      ctx.clip();
      ctx.fillStyle = C.checkA;
      ctx.fillRect(ox, oy, gw, gh);
      ctx.fillStyle = C.checkB;
      for (let y = 0; y * cs < gh; y++)
        for (let x = (y % 2) as number; x * cs < gw; x += 2) ctx.fillRect(ox + x * cs, oy + y * cs, cs, cs);
      ctx.restore();
    }

    // Draw visible modules directly so zoom keeps source colours and avoids
    // the extra resampling caused by transformed canvas patterns.
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, gw, gh);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const cellW = W * p;
    const cellH = H * p;
    const c0 = Math.max(0, Math.floor(-ox / cellW));
    const c1 = Math.min(settings.cols, Math.ceil((size.w - ox) / cellW));
    const r0 = Math.max(0, Math.floor(-oy / cellH));
    const r1 = Math.min(settings.rows, Math.ceil((size.h - oy) / cellH));
    if ((c1 - c0) * (r1 - r0) <= 1600) {
      const snap = (n: number) => Math.round(n * dpr) / dpr;
      for (let row = r0; row < r1; row++) {
        const top = snap(oy + row * cellH);
        const bottom = snap(oy + (row + 1) * cellH);
        for (let col = c0; col < c1; col++) {
          const left = snap(ox + col * cellW);
          const right = snap(ox + (col + 1) * cellW);
          if (right > left && bottom > top) ctx.drawImage(mc, left, top, right - left, bottom - top);
        }
      }
    } else {
      // The pattern is faster when thousands of tiny cells fit on screen.
      const pattern = ctx.createPattern(mc, "repeat");
      if (pattern) {
        pattern.setTransform(new DOMMatrix().translate(ox, oy).scale(cellW / mc.width, cellH / mc.height));
        ctx.fillStyle = pattern;
        ctx.fillRect(ox, oy, gw, gh);
      }
    }
    ctx.restore();

    // guides: columns and rows
    if (guides && !doc.readyTile) {
      ctx.save();
      ctx.strokeStyle = C.guide;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (let c = 1; c < settings.cols; c++) {
        const x = Math.round(ox + c * W * p) + 0.5;
        ctx.moveTo(x, oy);
        ctx.lineTo(x, oy + gh);
      }
      for (let r = 1; r < settings.rows; r++) {
        const y = Math.round(oy + r * H * p) + 0.5;
        ctx.moveTo(ox, y);
        ctx.lineTo(ox + gw, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // background selected: frame
    if (!doc.readyTile && selection?.type === "background" && doc.background) {
      ctx.save();
      ctx.strokeStyle = C.lilac;
      ctx.lineWidth = 2;
      ctx.shadowColor = C.magenta;
      ctx.shadowBlur = 12;
      ctx.strokeRect(ox - 1, oy - 1, gw + 2, gh + 2);
      ctx.restore();
    }

    // element selected: all repeats outlined, handles on the active one
    const el = !doc.readyTile && selection?.type === "element" ? doc.elements.find((e) => e.id === selection.id) : null;
    if (el && el.visible) {
      const { w, h } = elementSize(el);
      const cx = el.x * W;
      const cy = el.y * H;
      const rad = (el.rotation * Math.PI) / 180;
      const outline = (wx: number, wy: number) => {
        ctx.save();
        ctx.translate(ox + wx * p, oy + wy * p);
        ctx.rotate(rad);
        ctx.strokeRect((-w / 2) * p, (-h / 2) * p, w * p, h * p);
        ctx.restore();
      };
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, gw, gh);
      ctx.clip();
      ctx.strokeStyle = "rgba(122,31,255,0.85)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      for (const [i, j] of periodicOffsets(cx, cy, boundingRadius(w, h), W, H, {
        x0: 0,
        y0: 0,
        x1: gridW,
        y1: gridH,
      }))
        outline(cx + i * W, cy + j * H);
      ctx.restore();

      const { kx, ky } = instanceRef.current;
      const ax = ox + (cx + kx * W) * p;
      const ay = oy + (cy + ky * H) * p;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(rad);
      const hw = (w / 2) * p;
      const hh = (h / 2) * p;
      ctx.strokeStyle = C.lilac;
      ctx.lineWidth = 1.5;
      ctx.shadowColor = C.magenta;
      ctx.shadowBlur = 6;
      ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(0, -hh);
      ctx.lineTo(0, -hh - ROT_GAP);
      ctx.stroke();
      const dot = (x: number, y: number, round: boolean) => {
        ctx.beginPath();
        if (round) ctx.arc(x, y, HANDLE, 0, Math.PI * 2);
        else ctx.rect(x - HANDLE + 1, y - HANDLE + 1, (HANDLE - 1) * 2, (HANDLE - 1) * 2);
        ctx.fillStyle = C.white;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = round ? C.magenta : C.violet;
        ctx.stroke();
      };
      dot(-hw, -hh, false);
      dot(hw, -hh, false);
      dot(hw, hh, false);
      dot(-hw, hh, false);
      dot(0, -hh - ROT_GAP, true);
      ctx.restore();
    }
  }, [size, dpr, origin, gridW, gridH, settings, W, H, guides, selection, doc]);

  useEffect(() => {
    const id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [draw, view]);

  // ---------- hit testing ----------
  const handleAt = useCallback(
    (sx: number, sy: number): { kind: "scale" | "rotate"; el: PatternElement; cx: number; cy: number } | null => {
      if (doc.readyTile) return null;
      const el = selection?.type === "element" ? doc.elements.find((e) => e.id === selection.id) : null;
      if (!el || !el.visible) return null;
      const { ox, oy, p } = origin();
      const { w, h } = elementSize(el);
      const { kx, ky } = instanceRef.current;
      const cxw = (el.x + kx) * W;
      const cyw = (el.y + ky) * H;
      const ax = ox + cxw * p;
      const ay = oy + cyw * p;
      const a = (-el.rotation * Math.PI) / 180;
      const dx = sx - ax;
      const dy = sy - ay;
      const lx = dx * Math.cos(a) - dy * Math.sin(a);
      const ly = dx * Math.sin(a) + dy * Math.cos(a);
      const hw = (w / 2) * p;
      const hh = (h / 2) * p;
      const near = (x: number, y: number) => Math.hypot(lx - x, ly - y) <= HANDLE + 4;
      if (near(0, -hh - ROT_GAP)) return { kind: "rotate", el, cx: cxw, cy: cyw };
      if (near(-hw, -hh) || near(hw, -hh) || near(hw, hh) || near(-hw, hh))
        return { kind: "scale", el, cx: cxw, cy: cyw };
      return null;
    },
    [selection, doc.elements, doc.readyTile, origin, W, H],
  );

  const elementAt = useCallback(
    (wx: number, wy: number) => {
      if (doc.readyTile) return null;
      if (wx < 0 || wy < 0 || wx > gridW || wy > gridH) return null;
      for (let k = doc.elements.length - 1; k >= 0; k--) {
        const el = doc.elements[k];
        if (!el || !el.visible) continue;
        const { w, h } = elementSize(el);
        const cx = el.x * W;
        const cy = el.y * H;
        for (const [i, j] of periodicOffsets(cx, cy, boundingRadius(w, h), W, H, {
          x0: wx,
          y0: wy,
          x1: wx,
          y1: wy,
        })) {
          if (pointInRotatedRect(wx, wy, cx + i * W, cy + j * H, w, h, el.rotation)) return { el, i, j };
        }
      }
      return null;
    },
    [doc.elements, doc.readyTile, gridW, gridH, W, H],
  );

  // ---------- pointer interaction ----------
  const localPoint = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { sx: e.clientX - r.left, sy: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { sx, sy } = localPoint(e);
    canvasRef.current!.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: sx, y: sy });

    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      if (!a || !b) return;
      const v = viewRef.current;
      dragRef.current = {
        kind: "pinch",
        dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        zoom: v.zoom,
        mx: (a.x + b.x) / 2,
        my: (a.y + b.y) / 2,
        px: v.panX,
        py: v.panY,
      };
      return;
    }
    if (e.button === 1) {
      dragRef.current = { kind: "pan", sx, sy, px: view.panX, py: view.panY };
      return;
    }

    if (doc.readyTile) {
      setSelection(null);
      dragRef.current = { kind: "pan", sx, sy, px: view.panX, py: view.panY };
      return;
    }

    const handle = handleAt(sx, sy);
    const wp = toWorld(sx, sy);
    if (handle) {
      const dist = Math.hypot(wp.x - handle.cx, wp.y - handle.cy);
      if (handle.kind === "scale")
        dragRef.current = {
          kind: "scale",
          id: handle.el.id,
          startDist: dist || 0.0001,
          startW: handle.el.widthCm,
          cx: handle.cx,
          cy: handle.cy,
        };
      else
        dragRef.current = {
          kind: "rotate",
          id: handle.el.id,
          startAngle: Math.atan2(wp.y - handle.cy, wp.x - handle.cx),
          startRot: handle.el.rotation,
          cx: handle.cx,
          cy: handle.cy,
        };
      return;
    }

    const hit = elementAt(wp.x, wp.y);
    if (hit) {
      instanceRef.current = { kx: hit.i, ky: hit.j };
      setSelection({ type: "element", id: hit.el.id });
      dragRef.current = {
        kind: "move",
        id: hit.el.id,
        sx: wp.x,
        sy: wp.y,
        cx: (hit.el.x + hit.i) * W,
        cy: (hit.el.y + hit.j) * H,
      };
      return;
    }

    const inGrid = wp.x >= 0 && wp.y >= 0 && wp.x <= gridW && wp.y <= gridH;
    if (inGrid && doc.background) {
      if (selection?.type === "background") {
        dragRef.current = { kind: "bg", sx: wp.x, sy: wp.y, ox: doc.background.offsetX, oy: doc.background.offsetY };
      } else {
        setSelection({ type: "background" });
        dragRef.current = { kind: "pan", sx, sy, px: view.panX, py: view.panY };
      }
      return;
    }

    setSelection(null);
    dragRef.current = { kind: "pan", sx, sy, px: view.panX, py: view.panY };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { sx, sy } = localPoint(e);
    if (pointersRef.current.has(e.pointerId)) pointersRef.current.set(e.pointerId, { x: sx, y: sy });
    const d = dragRef.current;
    const canvas = canvasRef.current!;

    if (!d) {
      const h = handleAt(sx, sy);
      if (h) canvas.style.cursor = h.kind === "rotate" ? "crosshair" : "nwse-resize";
      else {
        const wp = toWorld(sx, sy);
        canvas.style.cursor = elementAt(wp.x, wp.y)
          ? "move"
          : selection?.type === "background" && wp.x >= 0 && wp.y >= 0 && wp.x <= gridW && wp.y <= gridH
            ? "move"
            : "grab";
      }
      return;
    }

    if (d.kind === "pinch") {
      const pts = [...pointersRef.current.values()];
      if (pts.length < 2) return;
      const [a, b] = pts;
      if (!a || !b) return;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const nz = clamp((d.zoom * dist) / d.dist, MIN_ZOOM, MAX_ZOOM);
      // keep the pinch midpoint anchored
      const p0 = BASE_PPC * d.zoom;
      const p1 = BASE_PPC * nz;
      const ox0 = size.w / 2 + d.px - (gridW * p0) / 2;
      const oy0 = size.h / 2 + d.py - (gridH * p0) / 2;
      const wx = (d.mx - ox0) / p0;
      const wy = (d.my - oy0) / p0;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      setView({
        zoom: nz,
        panX: mx - wx * p1 - size.w / 2 + (gridW * p1) / 2,
        panY: my - wy * p1 - size.h / 2 + (gridH * p1) / 2,
      });
      return;
    }
    if (d.kind === "pan") {
      setView((v) => ({ ...v, panX: d.px + sx - d.sx, panY: d.py + sy - d.sy }));
      return;
    }
    const wp = toWorld(sx, sy);
    if (d.kind === "move") {
      const ncx = d.cx + (wp.x - d.sx);
      const ncy = d.cy + (wp.y - d.sy);
      const kx = Math.floor(ncx / W);
      const ky = Math.floor(ncy / H);
      instanceRef.current = { kx, ky };
      updateElement(d.id, { x: ncx / W - kx, y: ncy / H - ky });
    } else if (d.kind === "scale") {
      const dist = Math.hypot(wp.x - d.cx, wp.y - d.cy);
      const nw = clamp((d.startW * dist) / d.startDist, 0.02, Math.max(W, H) * 4);
      const selected = doc.elements.find((element) => element.id === d.id);
      if (store.scaleScope === "all" && selected?.batchOrigin === "multiplicado") {
        store.resizeMultipliedGroup(d.id, nw);
      } else {
        updateElement(d.id, { widthCm: nw });
      }
    } else if (d.kind === "rotate") {
      const ang = Math.atan2(wp.y - d.cy, wp.x - d.cx);
      let rot = d.startRot + ((ang - d.startAngle) * 180) / Math.PI;
      rot = ((((rot + 180) % 360) + 360) % 360) - 180;
      if (e.shiftKey) rot = Math.round(rot / 15) * 15;
      updateElement(d.id, { rotation: Math.round(rot * 10) / 10 });
    } else if (d.kind === "bg") {
      updateBackground({ offsetX: d.ox + (wp.x - d.sx) / W, offsetY: d.oy + (wp.y - d.sy) / H });
    }
  };

  const endPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (canvasRef.current?.hasPointerCapture(e.pointerId)) canvasRef.current.releasePointerCapture(e.pointerId);
    if (pointersRef.current.size === 0) dragRef.current = null;
    else if (dragRef.current?.kind === "pinch") dragRef.current = null;
  };

  // wheel zoom (native, non-passive so the page does not scroll)
  const wheelRef = useRef<(e: WheelEvent) => void>(() => {});
  wheelRef.current = (e: WheelEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
    zoomAt(viewRef.current.zoom * Math.exp(-dy * 0.0015), e.clientX - r.left, e.clientY - r.top);
  };
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      wheelRef.current(e);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const stepZoom = (k: number) => zoomAt(view.zoom * k, size.w / 2, size.h / 2);
  const empty = doc.elements.length === 0 && !doc.background && !doc.readyTile;
  const fmt = (n: number) => (Math.round(n * 100) / 100).toLocaleString("pt-BR");

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-stage">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full touch-none select-none"
        style={{ width: size.w, height: size.h }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        aria-label="Área de trabalho da estampa"
      />

      {empty && (
        <div className="pointer-events-none absolute inset-x-0 top-6 flex justify-center px-4">
          <div className="rounded-full border border-lilac/25 bg-panel/80 px-4 py-2 text-xs text-muted-foreground backdrop-blur">
            Envie um <span className="text-lilac">papel digital</span> ou um{" "}
            <span className="text-magenta">elemento</span> para começar a estampa.
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-4 left-4 hidden rounded-lg border border-purple-900/60 bg-[#140e1f]/90 px-3 py-2 font-display text-[10px] uppercase tracking-[0.14em] text-zinc-300 backdrop-blur sm:block">
        Módulo <span className="text-white font-bold">{fmt(W)} × {fmt(H)} cm</span> · Malha{" "}
        <span className="text-white font-bold">
          {settings.cols} × {settings.rows}
        </span>{" "}
        · Estampa <span className="text-white font-bold">{fmt(gridW)} × {fmt(gridH)} cm</span>
      </div>

      <div className="absolute bottom-4 right-4 flex flex-col items-end gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="icon"
            size="icon"
            onClick={() => setGuides((g) => !g)}
            aria-pressed={guides}
            title={guides ? "Ocultar guias de colunas e linhas" : "Mostrar guias de colunas e linhas"}
            className={guides ? "border-pink-500/60 text-pink-400" : ""}
          >
            <Grid3x3 />
          </Button>
          <Button variant="icon" size="icon" onClick={fit} title="Centralizar e enquadrar a estampa">
            <ScanLine />
          </Button>
          <div className="flex h-9 items-center overflow-hidden rounded-lg border border-purple-900/60 bg-[#160d26]">
            <button
              type="button"
              onClick={() => stepZoom(1 / 1.2)}
              className="flex h-full w-9 items-center justify-center text-white transition-colors hover:bg-white/5 cursor-pointer"
              aria-label="Diminuir zoom"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-16 border-x border-purple-900/60 text-center font-display text-xs font-semibold text-pink-400">
              {Math.round(view.zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => stepZoom(1.2)}
              className="flex h-full w-9 items-center justify-center text-white transition-colors hover:bg-white/5 cursor-pointer"
              aria-label="Aumentar zoom"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={empty}
            onClick={onClear}
            className="flex items-center gap-2 rounded-full border border-pink-900/40 bg-[#1e0e22] px-4 py-2 text-xs font-bold text-white shadow-lg hover:bg-[#2b1430] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Trash2 className="size-4 text-pink-400" /> Limpar tudo
          </button>
          <Button variant="brand" size="lg" onClick={onExport} className="rounded-full px-7">
            <Download /> Exportar estampa
          </Button>
        </div>
      </div>
    </div>
  );
}
