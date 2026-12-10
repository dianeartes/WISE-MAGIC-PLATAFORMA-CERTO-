import { useEffect, useState, type ReactNode } from "react";
import { Lightbulb } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export function PanelHeader({
  eyebrow,
  title,
  right,
}: {
  eyebrow: string;
  title: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3 border-b border-purple-900/40 pb-3">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-wider text-pink-400">{eyebrow}</div>
        <h2 className="mt-0.5 text-base font-extrabold leading-tight text-white">{title}</h2>
      </div>
      {right}
    </div>
  );
}

export function Section({
  title,
  children,
  className,
  right,
}: {
  title?: ReactNode;
  children: ReactNode;
  className?: string;
  right?: ReactNode;
}) {
  return (
    <section
      className={cn(
        "mb-4 rounded-2xl border border-purple-500/30 bg-[#130a21]/90 p-4 shadow-lg backdrop-blur",
        className,
      )}
    >
      {title && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="text-sm font-bold text-white">{title}</div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 flex gap-2.5 rounded-2xl border border-purple-500/30 bg-[#170c2a]/90 p-3.5 text-xs leading-relaxed text-zinc-300 shadow-sm backdrop-blur">
      <Lightbulb className="mt-0.5 size-4 shrink-0 text-pink-400" />
      <div>{children}</div>
    </div>
  );
}

export function FieldLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mb-1.5 text-xs font-bold text-white", className)}>{children}</div>;
}

/** Number input that lets the user type freely and commits on blur / Enter. */
export function NumberField({
  value,
  onCommit,
  unit,
  step = 0.1,
  min,
  max,
  digits = 1,
  label,
  labelClassName,
  inputClassName,
  unitClassName,
  disabled,
}: {
  value: number;
  onCommit: (v: number) => void;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  digits?: number;
  label?: string;
  labelClassName?: string;
  inputClassName?: string;
  unitClassName?: string;
  disabled?: boolean;
}) {
  const fmt = (v: number) => String(+v.toFixed(digits)).replace(".", ",");
  const [text, setText] = useState(fmt(value));
  useEffect(() => setText(fmt(value)), [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const commit = () => {
    const n = parseFloat(text.replace(",", "."));
    if (!isFinite(n)) return setText(fmt(value));
    let v = n;
    if (min !== undefined) v = Math.max(min, v);
    if (max !== undefined) v = Math.min(max, v);
    onCommit(v);
    setText(fmt(v));
  };
  return (
    <label className="block">
      {label && <FieldLabel className={labelClassName}>{label}</FieldLabel>}
      <div
        className={cn(
          "flex h-9 items-center rounded-xl border border-purple-800/60 bg-[#160a2c] pr-2 focus-within:border-pink-500",
          disabled && "opacity-50",
        )}
      >
        <input
          inputMode="decimal"
          disabled={disabled}
          className={cn(
            "h-full w-full min-w-0 bg-transparent px-2.5 font-mono text-xs font-bold text-white outline-none",
            inputClassName,
          )}
          value={text}
          step={step}
          onChange={(e) => {
            setText(e.target.value);
            const n = parseFloat(e.target.value.replace(",", "."));
            if (isFinite(n)) {
              let v = n;
              if (min !== undefined) v = Math.max(min, v);
              if (max !== undefined) v = Math.min(max, v);
              onCommit(v);
            }
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
        />
        {unit && <span className={cn("shrink-0 text-xs font-medium text-zinc-400", unitClassName)}>{unit}</span>}
      </div>
    </label>
  );
}

export function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
  disabled,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  disabled?: boolean;
}) {
  return (
    <div className={cn("mb-3", disabled && "pointer-events-none opacity-50")}>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-muted-foreground">{label}</span>
        <span className="font-mono text-foreground">{format ? format(value) : value}</span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(v) => onChange(v[0] ?? value)}
      />
    </div>
  );
}

export function ToggleRow({
  label,
  checked,
  onChange,
  hint,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start justify-between gap-3 py-2 select-none",
        disabled && "opacity-50 pointer-events-none",
      )}
    >
      <span className="flex-1 pr-3">
        <span className="block text-sm font-medium text-white">{label}</span>
        {hint && <span className="mt-1 block text-xs leading-relaxed text-zinc-400">{hint}</span>}
      </span>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        className="data-[state=checked]:bg-[#e11d74] data-[state=unchecked]:bg-[#2a243a] border border-white/10 shrink-0"
      />
    </label>
  );
}

export function Seg<T extends string>({
  options,
  value,
  onChange,
  cols = 3,
}: {
  options: { value: T; label: ReactNode; icon?: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  cols?: number;
}) {
  return (
    <div
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          data-active={o.value === value}
          onClick={() => onChange(o.value)}
          className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-lilac/60 hover:text-foreground data-[active=true]:border-primary data-[active=true]:bg-brand-soft data-[active=true]:text-foreground"
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyNote({
  icon,
  title,
  text,
}: {
  icon: ReactNode;
  title: string;
  text?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border p-6 text-center">
      <div className="text-lilac">{icon}</div>
      <div className="text-sm font-semibold text-foreground">{title}</div>
      {text && <div className="text-xs text-muted-foreground">{text}</div>}
    </div>
  );
}
