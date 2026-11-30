import { useEffect, useRef, useState, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { ACCEPTED_TYPES } from "@/lib/rapport/images";

export function Section({
  icon,
  label,
  children,
  className,
}: {
  icon?: ReactNode;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-3", className)}>
      <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-pink-400 [&_svg]:h-4 [&_svg]:w-4">
        {icon}
        {label}
      </h3>
      {children}
    </section>
  );
}

const parseNum = (s: string) => Number(s.replace(",", "."));

/** Number box that accepts "2,5" or "2.5" and only commits valid values. */
export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 0.1,
  integer,
  suffix,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  integer?: boolean;
  suffix?: string;
}) {
  const [text, setText] = useState(String(value).replace(".", ","));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(String(Math.round(value * 1000) / 1000).replace(".", ","));
  }, [value]);

  const commit = (s: string) => {
    let n = parseNum(s);
    if (!Number.isFinite(n)) return;
    if (integer) n = Math.round(n);
    if (n < min || n > max) return;
    onChange(n);
  };

  return (
    <label className="block rounded-xl border border-purple-900/60 bg-[#160d26] px-4 py-3 transition-colors focus-within:border-pink-500/75 focus-within:shadow-[0_0_12px_rgba(236,72,153,0.3)]">
      <span className="block font-display text-xs font-extrabold uppercase tracking-[0.14em] text-pink-300">
        {label}
      </span>
      <span className="flex items-baseline gap-1.5 mt-1">
        <input
          inputMode={integer ? "numeric" : "decimal"}
          value={text}
          onFocus={() => (focused.current = true)}
          onBlur={() => {
            focused.current = false;
            setText(String(Math.round(value * 1000) / 1000).replace(".", ","));
          }}
          onChange={(e) => {
            setText(e.target.value);
            commit(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const n = Math.min(max, Math.max(min, value + (e.key === "ArrowUp" ? step : -step)));
              const v = integer ? Math.round(n) : Math.round(n * 1000) / 1000;
              onChange(v);
              setText(String(v).replace(".", ","));
            }
          }}
          className="w-full bg-transparent text-base font-bold text-white outline-none"
          aria-label={label}
        />
        {suffix && <span className="text-xs text-zinc-400">{suffix}</span>}
      </span>
    </label>
  );
}

export function SliderRow({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
  onStep,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  /** optional − / + buttons (e.g. diminuir / aumentar) */
  onStep?: (dir: 1 | -1) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-display text-xs font-bold uppercase tracking-[0.1em] text-foreground/90">
          {label}
        </span>
        <span className="font-display text-xs font-bold text-lilac">{display}</span>
      </div>
      <div className="flex items-center gap-2.5">
        {onStep && (
          <button
            type="button"
            onClick={() => onStep(-1)}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-purple-900/60 bg-[#160d26] text-pink-400 hover:border-pink-500/60 cursor-pointer"
            aria-label={`Diminuir ${label.toLowerCase()}`}
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
        )}
        <Slider
          value={[Math.min(max, Math.max(min, value))]}
          min={min}
          max={max}
          step={step}
          onValueChange={([v]) => v !== undefined && onChange(v)}
          aria-label={label}
        />
        {onStep && (
          <button
            type="button"
            onClick={() => onStep(1)}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-purple-900/60 bg-[#160d26] text-pink-400 hover:border-pink-500/60 cursor-pointer"
            aria-label={`Aumentar ${label.toLowerCase()}`}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Hidden file input + trigger. */
export function useFilePicker(onFiles: (files: File[]) => void, multiple = false) {
  const ref = useRef<HTMLInputElement>(null);
  const input = (
    <input
      ref={ref}
      type="file"
      accept={ACCEPTED_TYPES}
      multiple={multiple}
      className="hidden"
      onChange={(e) => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = "";
        if (files.length) onFiles(files);
      }}
    />
  );
  return { input, open: () => ref.current?.click() };
}
