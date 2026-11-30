import { assetUrl } from "@/lib/studio/assets";
import { artboardSize } from "@/lib/studio/templates";
import type { Template } from "@/lib/studio/types";
import { cn } from "@/lib/utils";

export function TemplateThumb({ template, className }: { template: Template; className?: string }) {
  const ab = artboardSize(template);
  const pad = Math.max(ab.w, ab.h) * 0.06;
  return (
    <svg
      viewBox={`${-pad} ${-pad} ${ab.w + pad * 2} ${ab.h + pad * 2}`}
      className={cn("h-full w-full", className)}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden
    >
      {template.parts.map((p) => {
        if (p.maskAssetId) {
          const url = assetUrl(p.maskAssetId);
          return url ? (
            <image
              key={p.id}
              href={url}
              x={p.x}
              y={p.y}
              width={p.w}
              height={p.h}
              preserveAspectRatio="none"
            />
          ) : (
            <rect
              key={p.id}
              x={p.x}
              y={p.y}
              width={p.w}
              height={p.h}
              fill="#FFFFFF"
              className="fill-white"
            />
          );
        }
        return (
          <g
            key={p.id}
            transform={`translate(${p.x} ${p.y}) scale(${p.w / p.vb[2]} ${p.h / p.vb[3]}) translate(${-p.vb[0]} ${-p.vb[1]})`}
          >
            <path d={p.d} fill="#FFFFFF" className="fill-white" vectorEffect="non-scaling-stroke" />
            {p.guideD && (
              <path
                d={p.guideD}
                fill="none"
                stroke="#EC4899"
                strokeWidth={1.2}
                className="fill-none stroke-pink-500"
                strokeDasharray={template.category === "Papelaria Criativa" ? "2 1.5" : undefined}
                vectorEffect="non-scaling-stroke"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

