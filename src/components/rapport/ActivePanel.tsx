import { Copy, ImageUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RapportStore } from "@/hooks/use-rapport";
import { SliderRow } from "./controls";

const fmt = (n: number, d = 2) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString("pt-BR");

function PanelShell({
  title,
  onDelete,
  deleteLabel,
  children,
}: {
  title: string;
  onDelete: () => void;
  deleteLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-3.5 rounded-2xl border border-purple-900/60 bg-[#140a25] p-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="truncate font-display text-[11px] font-bold uppercase italic tracking-[0.14em] text-pink-400">
          {title}
        </h4>
        <button
          type="button"
          onClick={onDelete}
          className="rounded-md p-1 text-destructive transition-colors hover:bg-destructive/15"
          aria-label={deleteLabel}
          title={deleteLabel}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      {children}
    </div>
  );
}

export function ActivePanel({ store, onReplaceBackground }: { store: RapportStore; onReplaceBackground: () => void }) {
  const { doc, selection, selectedElement: el, updateElement, removeElement, duplicateElement } = store;
  const W = doc.settings.moduleW;
  const H = doc.settings.moduleH;
  const maxDim = Math.max(W, H);
  const groupSize = el?.batchOrigin === "multiplicado" && el.batchId
    ? doc.elements.filter((item) => item.batchOrigin === "multiplicado" && item.batchId === el.batchId).length
    : 0;
  const canResizeGroup = groupSize > 1;
  const resizeAll = canResizeGroup && store.scaleScope === "all";

  if (selection?.type === "background" && doc.background) {
    const bg = doc.background;
    const up = store.updateBackground;
    return (
      <PanelShell title="Fundo ativo" onDelete={store.removeBackground} deleteLabel="Remover fundo">
        <SliderRow
          label="Escala"
          value={bg.widthCm}
          display={`${fmt(bg.widthCm)} cm`}
          min={0.1}
          max={Math.max(maxDim * 4, bg.widthCm)}
          step={0.01}
          onChange={(v) => up({ widthCm: v })}
          onStep={(d) => up({ widthCm: Math.max(0.1, bg.widthCm * (d > 0 ? 1.1 : 1 / 1.1)) })}
        />
        <SliderRow
          label="Ângulo"
          value={bg.rotation}
          display={`${Math.round(bg.rotation)}°`}
          min={-180}
          max={180}
          step={1}
          onChange={(v) => up({ rotation: v })}
        />
        <SliderRow
          label="Transparência"
          value={Math.round((1 - bg.opacity) * 100)}
          display={`${Math.round((1 - bg.opacity) * 100)}%`}
          min={0}
          max={100}
          step={1}
          onChange={(v) => up({ opacity: 1 - v / 100 })}
        />
        <SliderRow
          label="Mover na horizontal"
          value={bg.offsetX * W}
          display={`${fmt(bg.offsetX * W)} cm`}
          min={-W / 2}
          max={W / 2}
          step={0.01}
          onChange={(v) => up({ offsetX: v / W })}
        />
        <SliderRow
          label="Mover na vertical"
          value={bg.offsetY * H}
          display={`${fmt(bg.offsetY * H)} cm`}
          min={-H / 2}
          max={H / 2}
          step={0.01}
          onChange={(v) => up({ offsetY: v / H })}
        />
        <div className="grid grid-cols-2 gap-2">
          <Button variant="panel" size="sm" onClick={onReplaceBackground}>
            <ImageUp /> Substituir
          </Button>
          <Button variant="danger" size="sm" onClick={store.removeBackground}>
            <Trash2 /> Remover
          </Button>
        </div>
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          O papel digital se repete em cada módulo. A continuidade nas bordas depende da imagem enviada: só fica
          sem emendas se o papel já for contínuo.
        </p>
      </PanelShell>
    );
  }

  if (!el) return null;

  return (
    <PanelShell title={el.name} onDelete={() => removeElement(el.id)} deleteLabel="Excluir elemento">
      {canResizeGroup && (
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-purple-900/60 bg-[#160d26] p-2">
          <Button
            variant={resizeAll ? "brand" : "panel"}
            size="sm"
            onClick={() => store.setScaleScope("all")}
          >
            Todos os laços
          </Button>
          <Button
            variant={!resizeAll ? "brand" : "panel"}
            size="sm"
            onClick={() => store.setScaleScope("single")}
          >
            Só este laço
          </Button>
        </div>
      )}
      <SliderRow
        label={resizeAll ? "Escala de TODOS os desenhos" : canResizeGroup ? "Escala só DESTE desenho" : "Escala"}
        value={el.widthCm}
        display={`${fmt(el.widthCm)} cm`}
        min={0.05}
        max={canResizeGroup ? Math.max(Math.min(W, H) * 0.3, el.widthCm) : Math.max(maxDim * 2, el.widthCm)}
        step={0.01}
        onChange={(v) => resizeAll ? store.resizeMultipliedGroup(el.id, v) : updateElement(el.id, { widthCm: v })}
        onStep={(d) => {
          const target = Math.max(0.02, el.widthCm * (d > 0 ? 1.1 : 1 / 1.1));
          if (resizeAll) store.resizeMultipliedGroup(el.id, target);
          else updateElement(el.id, { widthCm: target });
        }}
      />
      <SliderRow
        label="Rotação"
        value={el.rotation}
        display={`${Math.round(el.rotation)}°`}
        min={-180}
        max={180}
        step={1}
        onChange={(v) => updateElement(el.id, { rotation: v })}
      />
      <SliderRow
        label="Transparência"
        value={Math.round((1 - el.opacity) * 100)}
        display={`${Math.round((1 - el.opacity) * 100)}%`}
        min={0}
        max={100}
        step={1}
        onChange={(v) => updateElement(el.id, { opacity: 1 - v / 100 })}
      />
      <SliderRow
        label="Posição horizontal"
        value={el.x * W}
        display={`${fmt(el.x * W)} cm`}
        min={0}
        max={W}
        step={0.01}
        onChange={(v) => updateElement(el.id, { x: Math.min(v / W, 0.99999) })}
      />
      <SliderRow
        label="Posição vertical"
        value={el.y * H}
        display={`${fmt(el.y * H)} cm`}
        min={0}
        max={H}
        step={0.01}
        onChange={(v) => updateElement(el.id, { y: Math.min(v / H, 0.99999) })}
      />
      {canResizeGroup && (
        <p className="text-[10px] text-lilac">
          {resizeAll
            ? `Você está aumentando os ${groupSize} desenhos juntos. Se ficarem próximos demais, diminua a escala.`
            : "Você está alterando só este desenho. Clique em Todos os laços para aumentar todos juntos."}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="panel" size="sm" onClick={() => duplicateElement(el.id)}>
          <Copy /> Duplicar
        </Button>
        <Button variant="danger" size="sm" onClick={() => removeElement(el.id)}>
          <Trash2 /> Excluir
        </Button>
      </div>
    </PanelShell>
  );
}
