import { ChevronDown, ChevronUp, Eye, EyeOff, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RapportStore } from "@/hooks/use-rapport";

function IconBtn({
  onClick,
  label,
  children,
  disabled,
  danger,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title={label}
      aria-label={label}
      className={cn(
        "flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-25 [&_svg]:h-3.5 [&_svg]:w-3.5",
        danger && "hover:bg-destructive/15 hover:text-destructive",
      )}
    >
      {children}
    </button>
  );
}

export function LayersList({ store }: { store: RapportStore }) {
  const { doc, selection, setSelection, updateElement, removeElement, moveLayer, updateBackground } = store;
  const items = [...doc.elements].reverse();
  const n = doc.elements.length;

  if (doc.readyTile) {
    return (
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        A arte pronta está sendo repetida como uma imagem única. Remova-a na Opção 3 para voltar às camadas da montagem.
      </p>
    );
  }

  if (n === 0 && !doc.background)
    return <p className="text-[11px] text-muted-foreground">Nenhum elemento carregado ainda.</p>;

  return (
    <ul className="space-y-1">
      {items.map((el, k) => {
        const idx = n - 1 - k;
        const active = selection?.type === "element" && selection.id === el.id;
        return (
          <li
            key={el.id}
            onClick={() => setSelection({ type: "element", id: el.id })}
            className={cn(
              "group flex cursor-pointer items-center gap-2 rounded-lg border px-1.5 py-1 transition-colors",
              active ? "border-lilac/60 bg-accent" : "border-transparent hover:bg-panel-2",
            )}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-checker">
              <img src={el.asset.src} alt="" className="max-h-full max-w-full object-contain" draggable={false} />
            </span>
            <span className={cn("min-w-0 flex-1 truncate text-xs", !el.visible && "text-muted-foreground line-through")}>
              {el.name}
            </span>
            <span className="flex items-center">
              <IconBtn label="Trazer para frente" onClick={() => moveLayer(el.id, 1)} disabled={idx === n - 1}>
                <ChevronUp />
              </IconBtn>
              <IconBtn label="Enviar para trás" onClick={() => moveLayer(el.id, -1)} disabled={idx === 0}>
                <ChevronDown />
              </IconBtn>
              <IconBtn
                label={el.visible ? "Ocultar" : "Mostrar"}
                onClick={() => updateElement(el.id, { visible: !el.visible })}
              >
                {el.visible ? <Eye /> : <EyeOff />}
              </IconBtn>
              <IconBtn label="Excluir" danger onClick={() => removeElement(el.id)}>
                <Trash2 />
              </IconBtn>
            </span>
          </li>
        );
      })}
      {doc.background && (
        <li
          onClick={() => setSelection({ type: "background" })}
          className={cn(
            "flex cursor-pointer items-center gap-2 rounded-lg border px-1.5 py-1 transition-colors",
            selection?.type === "background" ? "border-lilac/60 bg-accent" : "border-transparent hover:bg-panel-2",
          )}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-checker">
            <img src={doc.background.asset.src} alt="" className="h-full w-full object-cover" draggable={false} />
          </span>
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-xs",
              !doc.background.visible && "text-muted-foreground line-through",
            )}
          >
            Fundo digital
          </span>
          <IconBtn
            label={doc.background.visible ? "Ocultar" : "Mostrar"}
            onClick={() => updateBackground({ visible: !doc.background!.visible })}
          >
            {doc.background.visible ? <Eye /> : <EyeOff />}
          </IconBtn>
          <IconBtn label="Excluir fundo" danger onClick={store.removeBackground}>
            <Trash2 />
          </IconBtn>
        </li>
      )}
    </ul>
  );
}
