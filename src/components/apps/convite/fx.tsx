import { useMemo } from "react";
import { artUrl } from "./templates";
import type { Design } from "./types";

const GLYPHS: Record<string, string[]> = {
  confetes: ["■", "●", "▲", "◆"],
  coracoes: ["♥"],
  estrelas: ["★", "✦"],
  brilhos: ["✦", "✧", "⋆"],
  borboletas: ["🦋"],
  flores: ["✿", "❀", "🌸"],
  particulas: ["•", "·"],
};

const COLORS = ["#f9a8d4", "#c4b5fd", "#fde68a", "#ffffff", "#f0abfc", "#93c5fd"];

// Decorative floating/falling particles for the guest page.
export function EffectsOverlay({
  effect,
  speed,
}: {
  effect: string;
  speed: number;
}) {
  const particles = useMemo(() => {
    const glyphs = GLYPHS[effect];
    if (!glyphs) return [];
    const falling = effect === "confetes" || effect === "flores";
    return Array.from({ length: 22 }, (_, i) => ({
      id: i,
      glyph: glyphs[i % glyphs.length] ?? "✦",
      left: (i * 41) % 100,
      size: 10 + ((i * 7) % 16),
      color: COLORS[i % COLORS.length] ?? "#fff",
      duration: (falling ? 7 : 9) / Math.max(speed, 0.2) + (i % 5),
      delay: (i % 9) * 0.9,
      falling,
    }));
  }, [effect, speed]);
  if (particles.length === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      {particles.map((p) => (
        <span
          key={p.id}
          style={{
            position: "absolute",
            left: `${p.left}%`,
            top: p.falling ? "-6%" : "auto",
            bottom: p.falling ? "auto" : "-6%",
            fontSize: p.size,
            color: p.color,
            opacity: 0.85,
            animation: `${p.falling ? "fallDown" : "floaty"} ${p.duration}s linear ${p.delay}s infinite`,
            textShadow: "0 0 8px rgba(249,168,212,0.6)",
          }}
        >
          {p.glyph}
        </span>
      ))}
    </div>
  );
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function cssColorFromGradient(gradient: string, fallback: string): string {
  const match = gradient.match(/#[0-9a-fA-F]{6}/);
  return match ? match[0] : fallback;
}

// Draws the invitation art onto a canvas (800x1000 * scale). Shared by the
// PNG download and the clickable-PDF generator, so both show the same art.
export async function renderDesignCanvas(
  design: Design,
  urls: Record<string, string>,
  scale = 2,
): Promise<HTMLCanvasElement> {
  const W = 800 * scale;
  const H = 1000 * scale;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx2d = canvas.getContext("2d");
  if (!ctx2d) throw new Error("Canvas não suportado neste aparelho.");

  // Background
  if (design.bgGradient) {
    const grad = ctx2d.createLinearGradient(0, 0, W * 0.4, H);
    const stops = [...design.bgGradient.matchAll(/#[0-9a-fA-F]{6}/g)].map((m) => m[0]);
    if (stops.length >= 2) {
      stops.forEach((c, i) => grad.addColorStop(i / (stops.length - 1), c));
      ctx2d.fillStyle = grad;
    } else {
      ctx2d.fillStyle = cssColorFromGradient(design.bgGradient, design.bgColor);
    }
  } else {
    ctx2d.fillStyle = design.bgColor;
  }
  ctx2d.fillRect(0, 0, W, H);

  const bgKey = design.bgBlobKey;
  const bgSrc = bgKey ? urls[bgKey] : design.bgArt ? artUrl(design.bgArt) : undefined;
  if (bgSrc) {
    try {
      const img = await loadImage(bgSrc);
      const scaleCover = Math.max(W / img.width, H / img.height);
      const dw = img.width * scaleCover;
      const dh = img.height * scaleCover;
      ctx2d.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } catch {
      /* keep gradient background */
    }
  }

  const sorted = [...design.elements].sort((a, b) => a.z - b.z);
  for (const el of sorted) {
    const x = (el.x / 100) * W;
    const y = (el.y / 100) * H;
    const w = (el.w / 100) * W;
    ctx2d.save();
    ctx2d.globalAlpha = el.opacity;
    ctx2d.translate(x + w / 2, y);
    ctx2d.rotate(((el.rotation ?? 0) * Math.PI) / 180);
    ctx2d.translate(-(x + w / 2), -y);
    if (el.shadow) {
      ctx2d.shadowColor = "rgba(0,0,0,0.45)";
      ctx2d.shadowBlur = 8 * scale;
      ctx2d.shadowOffsetY = 3 * scale;
    }
    if (el.type === "image" && el.blobKey) {
      const src = urls[el.blobKey];
      if (!src) {
        ctx2d.restore();
        continue;
      }
      try {
        const img = await loadImage(src);
        const h = (img.height / img.width) * w;
        ctx2d.drawImage(img, x, y, w, h);
      } catch {
        /* skip broken image */
      }
    } else if (el.type === "text") {
      const fontSize = ((el.fontSize ?? 24) / 400) * W;
      ctx2d.font = `${el.italic ? "italic " : ""}${el.bold ? "700 " : ""}${fontSize}px ${el.fontFamily ?? "Outfit"}, sans-serif`;
      ctx2d.fillStyle = el.color ?? "#fff";
      ctx2d.textAlign = el.align ?? "center";
      const anchorX =
        el.align === "left" ? x : el.align === "right" ? x + w : x + w / 2;
      const lines: string[] = [];
      for (const rawLine of (el.text ?? "").split("\n")) {
        let current = "";
        for (const word of rawLine.split(" ")) {
          const test = current ? `${current} ${word}` : word;
          if (ctx2d.measureText(test).width > w && current) {
            lines.push(current);
            current = word;
          } else {
            current = test;
          }
        }
        lines.push(current);
      }
      lines.forEach((line, i) => {
        ctx2d.fillText(line, anchorX, y + fontSize * 1.05 + i * fontSize * 1.25);
      });
    }
    ctx2d.restore();
  }

  return canvas;
}

// Draws the invitation art onto a canvas and downloads it as PNG.
export async function exportArtPng(
  design: Design,
  urls: Record<string, string>,
  filename: string,
  scale = 2,
) {
  const canvas = await renderDesignCanvas(design, urls, scale);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("Não foi possível gerar a imagem.");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
