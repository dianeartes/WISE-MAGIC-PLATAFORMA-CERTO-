import { useMemo } from "react";
import { artUrl } from "./templates";
import type { ConviteElement, Design } from "./types";

// Renders the invitation art (background + elements) inside any box.
// The art has a fixed 4:5 aspect (portrait invitation card). Text sizes are
// expressed in container units: the design canvas is 400 units wide, so a
// fontSize of 24 renders as 6cqw.
export function CanvasArt({
  design,
  urls,
  interactive,
  selectedId,
  onSelect,
  onDragStart,
}: {
  design: Design;
  urls: Record<string, string>;
  interactive?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onDragStart?: (e: React.PointerEvent, el: ConviteElement) => void;
}) {
  const sorted = useMemo(
    () => [...design.elements].sort((a, b) => a.z - b.z),
    [design.elements],
  );
  const bgUrl = design.bgBlobKey ? urls[design.bgBlobKey] : undefined;
  const artSrc = !bgUrl && design.bgArt ? artUrl(design.bgArt) : undefined;
  return (
    <div
      className="relative w-full overflow-hidden"
      style={{
        aspectRatio: "4 / 5",
        background: design.bgGradient || design.bgColor,
        containerType: "inline-size",
      }}
      onPointerDown={interactive ? () => onSelect?.(null) : undefined}
    >
      {artSrc ? (
        <img
          src={artSrc}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          draggable={false}
        />
      ) : null}
      {bgUrl ? (
        <img
          src={bgUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          draggable={false}
        />
      ) : null}
      {sorted.map((el) => (
        <CanvasElement
          key={el.id}
          el={el}
          urls={urls}
          interactive={interactive}
          selected={selectedId === el.id}
          onSelect={onSelect}
          onDragStart={onDragStart}
        />
      ))}
    </div>
  );
}

function CanvasElement({
  el,
  urls,
  interactive,
  selected,
  onSelect,
  onDragStart,
}: {
  el: ConviteElement;
  urls: Record<string, string>;
  interactive?: boolean;
  selected?: boolean;
  onSelect?: (id: string | null) => void;
  onDragStart?: (e: React.PointerEvent, el: ConviteElement) => void;
}) {
  const style: React.CSSProperties = {
    position: "absolute",
    left: `${el.x}%`,
    top: `${el.y}%`,
    width: `${el.w}%`,
    transform: `rotate(${el.rotation}deg)`,
    opacity: el.opacity,
    zIndex: el.z,
    filter: el.shadow ? "drop-shadow(0 2px 6px rgba(0,0,0,0.45))" : undefined,
    touchAction: interactive ? "none" : undefined,
    cursor: interactive ? (el.locked ? "not-allowed" : "move") : undefined,
    outline: selected ? "2px dashed #f9a8d4" : undefined,
    outlineOffset: 2,
  };
  const handlePointer = interactive
    ? (e: React.PointerEvent) => {
        e.stopPropagation();
        onSelect?.(el.id);
        if (!el.locked) onDragStart?.(e, el);
      }
    : undefined;
  if (el.type === "image") {
    const url = el.blobKey ? urls[el.blobKey] : undefined;
    return (
      <div style={style} onPointerDown={handlePointer}>
        {url ? (
          <img src={url} alt="" className="block w-full" draggable={false} />
        ) : (
          <div className="flex aspect-square w-full items-center justify-center bg-white/10 text-xs text-white/70">
            imagem
          </div>
        )}
      </div>
    );
  }
  return (
    <div
      style={{
        ...style,
        fontFamily: el.fontFamily ?? "Outfit",
        fontSize: `${((el.fontSize ?? 24) / 400) * 100}cqw`,
        color: el.color ?? "#fff",
        textAlign: el.align ?? "center",
        fontWeight: el.bold ? 700 : 400,
        fontStyle: el.italic ? "italic" : "normal",
        lineHeight: 1.25,
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
      }}
      onPointerDown={handlePointer}
    >
      {el.text ?? ""}
    </div>
  );
}
