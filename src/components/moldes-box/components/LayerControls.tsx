import React from "react";
import {
  Copy,
  Trash2,
  FlipHorizontal,
  RotateCw,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Maximize,
  Sparkles,
  AlignVerticalJustifyCenter,
  Lock,
  Unlock,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Repeat,
  Grid,
  Scissors,
  Crop,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export interface Layer {
  id: string;
  src: string;
  x: number; // Deslocamento X em cm do centro
  y: number; // Deslocamento Y em cm do centro
  w: number; // Largura em cm
  h: number; // Altura em cm
  r: number; // Rotação em graus (0, 90, 180, etc)
  opacity?: number;
  flipX?: boolean;
  flipY?: boolean;
  locked?: boolean;
  aspectRatio?: number; // Proporção w / h original
  lockAspect?: boolean; // Travar proporção para nunca esticar
  scale?: number; // Percentual de escala / zoom (ex: 100)
  repeat?: boolean; // Mosaico contínuo (repetir estampa cobrindo todos os lados como no Corel)
  cropTop?: number; // Percentual cortado pelo topo (0 a 85%)
  cropBottom?: number; // Percentual cortado pela base/pernas (0 a 85%)
  cropLeft?: number; // Percentual cortado pela esquerda (0 a 85%)
  cropRight?: number; // Percentual cortado pela direita (0 a 85%)
  kind?:
    | "paper_top"
    | "paper_fundo"
    | "paper_fundo_top"
    | "paper_fundo_bottom"
    | "paper_bottom"
    | "element";
  name?: string;
}

export interface LayerControlsBaseProps {
  activeLayer: Layer;
  updateLayer: (id: string, updates: Partial<Layer>) => void;
  deleteLayer: (id: string) => void;
  duplicateLayerSmart: (layer: Layer) => void;
  snapLayerToSlot: (
    id: string,
    slot: "top" | "fundo" | "fundo_top" | "fundo_bottom" | "bottom" | "full"
  ) => void;
  resultados: {
    larguraTotal: number;
    alturaTotal: number;
    hTopoBase?: number;
    hFundo?: number;
    hFrente?: number;
    hasDimensions?: boolean;
  };
  moldeMetade: boolean;
}

/**
 * CONTROLES DEDICADOS EXCLUSIVAMENTE AO KIT DIGITAL / PAPÉIS DE FUNDO
 * (Fica integrado dentro do próprio quadro do Kit Digital)
 */
export const KitDigitalControls: React.FC<LayerControlsBaseProps> = ({
  activeLayer,
  updateLayer,
  deleteLayer,
  duplicateLayerSmart,
  snapLayerToSlot,
  resultados,
  moldeMetade,
}) => {
  const currentAspect =
    activeLayer.aspectRatio ||
    (activeLayer.w > 0 && activeLayer.h > 0
      ? activeLayer.w / activeLayer.h
      : 1);

  const currentScale = activeLayer.scale || 100;
  const isPatternMode = activeLayer.repeat !== false;
  const targetMoldW = resultados.larguraTotal || 28;

  const handleScaleChange = (newScale: number) => {
    const clampedScale = Math.max(10, Math.min(400, Math.round(newScale)));
    
    if (isPatternMode) {
      // Modo Mosaico Contínuo (PowerClip Corel):
      // A escala reduz o tamanho das figuras (as corujinhas), e a área continua cobrindo
      // 100% da largura e altura sem sobrar NENHUM espaço vazio dos lados!
      updateLayer(activeLayer.id, {
        scale: clampedScale,
        w: Math.max(activeLayer.w, targetMoldW),
        x: activeLayer.w < targetMoldW ? 0 : activeLayer.x,
      });
    } else {
      const ratio = clampedScale / currentScale;
      const newW = Number(Math.max(0.5, activeLayer.w * ratio).toFixed(2));
      const newH = Number(Math.max(0.5, activeLayer.h * ratio).toFixed(2));

      updateLayer(activeLayer.id, {
        scale: clampedScale,
        w: newW,
        h: newH,
      });
    }
  };

  const handleFillFullWidth = () => {
    updateLayer(activeLayer.id, {
      w: targetMoldW,
      x: 0,
      repeat: true,
    });
  };

  return (
    <div className="mt-4 pt-4 border-t border-marrom/15 space-y-3.5 bg-[#FAF8F5]/80 p-3.5 sm:p-4 rounded-xl border">
      {/* Banner da estampa ativa */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-marrom/10">
        <div className="flex items-center gap-2">
          <img
            src={activeLayer.src}
            alt="Ativo"
            className="w-7 h-7 object-cover rounded-md border border-marrom/20"
          />
          <div>
            <h5 className="text-xs sm:text-sm font-black text-marrom uppercase tracking-tight">
              Ajustes do Papel: {activeLayer.name || "Estampa Selecionada"}
            </h5>
            <p className="text-[11px] text-marrom/70 font-semibold">
              Dimensões: {activeLayer.w.toFixed(1)} × {activeLayer.h.toFixed(1)} cm • {isPatternMode ? "Mosaico Contínuo (Corel)" : "Estampa Única"} • {activeLayer.r}°
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => deleteLayer(activeLayer.id)}
            className="px-2.5 py-1.5 text-xs font-black uppercase text-red-500 hover:bg-red-50 border border-red-200 bg-white rounded-lg cursor-pointer flex items-center gap-1"
            title="Remover apenas este papel (Atalho: Tecla Delete/Backspace)"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Excluir</span>
          </button>
        </div>
      </div>

      {/* RECURSO POWERCLIP: PREENCHIMENTO & REPETIÇÃO CONTÍNUA (COMO NO COREL) */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-laranja/25 space-y-3.5 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-laranja/15 flex items-center justify-center text-laranja">
              <Grid className="w-4 h-4" />
            </div>
            <div>
              <span className="font-black text-sm sm:text-base text-marrom uppercase tracking-wide">
                Tamanho da Estampa & Mosaico (PowerClip)
              </span>
              <p className="text-xs sm:text-sm text-marrom/80 font-semibold">
                Diminua as corujinhas mantendo o molde 100% preenchido dos lados
              </p>
            </div>
          </div>

          {/* Alternador de Modo Mosaico / Única */}
          <div className="flex items-center gap-1.5 bg-[#FAF8F5] p-1 rounded-lg border border-marrom/15">
            <button
              type="button"
              onClick={() => {
                updateLayer(activeLayer.id, {
                  repeat: true,
                  w: Math.max(activeLayer.w, targetMoldW),
                  x: 0,
                });
              }}
              className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-black uppercase transition-all cursor-pointer flex items-center gap-1.5 ${
                isPatternMode
                  ? "bg-verde text-marrom shadow-xs border border-verde/40"
                  : "text-marrom/70 hover:text-marrom"
              }`}
              title="Repete o padrão contínuo cobrindo toda a largura sem sobrar espaços vazios"
            >
              <Repeat className="w-3.5 h-3.5" />
              Mosaico (Corel)
            </button>
            <button
              type="button"
              onClick={() => updateLayer(activeLayer.id, { repeat: false })}
              className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-black uppercase transition-all cursor-pointer ${
                !isPatternMode
                  ? "bg-laranja text-white shadow-xs border border-laranja/40"
                  : "text-marrom/70 hover:text-marrom"
              }`}
              title="Exibe a estampa como imagem única"
            >
              Estampa Única
            </button>
          </div>
        </div>

        {/* BOTÃO DE AÇÃO RÁPIDA: PREENCHER LATERAIS */}
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#FFF8F0] border border-laranja/20 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm text-marrom font-bold">
            <Sparkles className="w-4 h-4 text-laranja shrink-0" />
            <span>Ficaram espaços vazios nos lados?</span>
          </div>
          <button
            type="button"
            onClick={handleFillFullWidth}
            className="px-3.5 py-1.5 bg-laranja hover:bg-laranja/90 text-white rounded-lg font-black text-xs sm:text-sm uppercase shadow-xs flex items-center gap-1.5 cursor-pointer transition-all shrink-0"
            title="Preenche 100% da largura do molde de ponta a ponta"
          >
            <Maximize className="w-3.5 h-3.5" />
            Preencher Toda a Largura
          </button>
        </div>

        {/* SLIDER DE TAMANHO DAS CORUJINHAS / ZOOM */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-marrom">
            <span>Tamanho dos Desenhos (Corujinhas):</span>
            <span className="text-xs sm:text-sm font-black text-laranja bg-[#FFF9F5] px-2.5 py-0.5 rounded border border-laranja/30">
              {currentScale}%
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleScaleChange(Math.max(10, currentScale - 5))}
              className="w-8 h-8 rounded-lg bg-white hover:bg-laranja/10 text-marrom font-black border border-marrom/20 flex items-center justify-center cursor-pointer shrink-0"
              title="Diminuir Estampa (-5%)"
            >
              <ZoomOut className="w-4 h-4 text-laranja" />
            </button>

            <input
              type="range"
              min="10"
              max="300"
              step="1"
              value={currentScale}
              onChange={(e) => handleScaleChange(parseFloat(e.target.value))}
              className="w-full h-2.5 bg-marrom/15 rounded-lg appearance-none cursor-pointer accent-laranja hover:bg-marrom/25 transition-all"
            />

            <button
              type="button"
              onClick={() => handleScaleChange(Math.min(300, currentScale + 5))}
              className="w-8 h-8 rounded-lg bg-white hover:bg-laranja/10 text-marrom font-black border border-marrom/20 flex items-center justify-center cursor-pointer shrink-0"
              title="Aumentar Estampa (+5%)"
            >
              <ZoomIn className="w-4 h-4 text-laranja" />
            </button>
          </div>
        </div>

        {/* ATALHOS RÁPIDOS DE TAMANHO */}
        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
          <span className="text-xs font-bold text-marrom/75 mr-1">Tamanho Rápido:</span>
          {[20, 30, 40, 50, 75, 100, 150].map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => handleScaleChange(sc)}
              className={`px-2.5 py-1 rounded text-xs font-black uppercase border transition-all cursor-pointer ${
                currentScale === sc
                  ? "bg-laranja text-white border-laranja shadow-xs"
                  : "bg-white text-marrom/80 border-marrom/15 hover:bg-marrom/5"
              }`}
            >
              {sc}%
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              updateLayer(activeLayer.id, {
                w: targetMoldW,
                h: Number((targetMoldW / currentAspect).toFixed(2)),
                scale: 100,
                repeat: true,
                x: 0,
              });
            }}
            className="ml-auto px-2.5 py-1 rounded text-xs font-black text-marrom bg-white hover:bg-marrom/10 border border-marrom/20 cursor-pointer flex items-center gap-1"
            title="Restaurar tamanho original e preencher largura total"
          >
            <RotateCcw className="w-3.5 h-3.5 text-laranja" />
            Restaurar 100%
          </button>
        </div>
      </div>

      {/* FACA DE RECORTE SEPARADA PARA O KIT DIGITAL */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-laranja/25 space-y-3.5 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-laranja/15 flex items-center justify-center text-laranja">
              <Scissors className="w-4 h-4" />
            </div>
            <div>
              <span className="font-black text-sm sm:text-base text-marrom uppercase tracking-wide">
                Faca de Recorte da Estampa (Cortar Papel)
              </span>
              <p className="text-xs sm:text-sm text-marrom/80 font-semibold">
                Corte a estampa na altura ou largura que desejar para encaixe sob medida
              </p>
            </div>
          </div>

          {(activeLayer.cropBottom || activeLayer.cropTop || activeLayer.cropLeft || activeLayer.cropRight) ? (
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  cropTop: 0,
                  cropBottom: 0,
                  cropLeft: 0,
                  cropRight: 0,
                })
              }
              className="px-3 py-1 rounded-lg text-xs sm:text-sm font-black text-laranja bg-laranja/10 hover:bg-laranja/20 border border-laranja/30 cursor-pointer flex items-center gap-1 transition-all"
              title="Desfazer recorte e restaurar papel inteiro"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar Papel
            </button>
          ) : null}
        </div>

        {/* Sliders da Faca de Recorte para a Estampa */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Cortar Base */}
          <div className="bg-[#FAF8F5] p-3 rounded-lg border border-marrom/10 space-y-1.5">
            <div className="flex justify-between items-center text-xs sm:text-sm font-bold text-marrom">
              <span>🔻 Cortar Base (Embaixo):</span>
              <span className="font-black text-laranja text-xs sm:text-sm">{activeLayer.cropBottom || 0}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="85"
              step="1"
              value={activeLayer.cropBottom || 0}
              onChange={(e) => updateLayer(activeLayer.id, { cropBottom: parseFloat(e.target.value) })}
              className="w-full h-2 bg-marrom/15 rounded-lg appearance-none cursor-pointer accent-laranja hover:bg-marrom/25 transition-all"
            />
          </div>

          {/* Cortar Topo */}
          <div className="bg-[#FAF8F5] p-3 rounded-lg border border-marrom/10 space-y-1.5">
            <div className="flex justify-between items-center text-xs sm:text-sm font-bold text-marrom">
              <span>🔺 Cortar Topo (Cima):</span>
              <span className="font-black text-laranja text-xs sm:text-sm">{activeLayer.cropTop || 0}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="85"
              step="1"
              value={activeLayer.cropTop || 0}
              onChange={(e) => updateLayer(activeLayer.id, { cropTop: parseFloat(e.target.value) })}
              className="w-full h-2 bg-marrom/15 rounded-lg appearance-none cursor-pointer accent-laranja hover:bg-marrom/25 transition-all"
            />
          </div>

          {/* Cortar Esquerda */}
          <div className="bg-[#FAF8F5] p-3 rounded-lg border border-marrom/10 space-y-1.5">
            <div className="flex justify-between items-center text-xs sm:text-sm font-bold text-marrom">
              <span>◀️ Cortar Esquerda:</span>
              <span className="font-black text-laranja text-xs sm:text-sm">{activeLayer.cropLeft || 0}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="85"
              step="1"
              value={activeLayer.cropLeft || 0}
              onChange={(e) => updateLayer(activeLayer.id, { cropLeft: parseFloat(e.target.value) })}
              className="w-full h-2 bg-marrom/15 rounded-lg appearance-none cursor-pointer accent-laranja hover:bg-marrom/25 transition-all"
            />
          </div>

          {/* Cortar Direita */}
          <div className="bg-[#FAF8F5] p-3 rounded-lg border border-marrom/10 space-y-1.5">
            <div className="flex justify-between items-center text-xs sm:text-sm font-bold text-marrom">
              <span>▶️ Cortar Direita:</span>
              <span className="font-black text-laranja text-xs sm:text-sm">{activeLayer.cropRight || 0}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="85"
              step="1"
              value={activeLayer.cropRight || 0}
              onChange={(e) => updateLayer(activeLayer.id, { cropRight: parseFloat(e.target.value) })}
              className="w-full h-2 bg-marrom/15 rounded-lg appearance-none cursor-pointer accent-laranja hover:bg-marrom/25 transition-all"
            />
          </div>
        </div>
      </div>

      {/* ROTAÇÃO E POSIÇÃO DO PAPEL NO MOLDE */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* Girar e Espelhar */}
        <div className="bg-white p-3.5 rounded-xl border border-marrom/15 space-y-2.5">
          <div className="flex justify-between items-center text-xs sm:text-sm font-black text-marrom uppercase">
            <span>Girar & Espelhar Estampa</span>
            <span className="text-laranja font-black text-xs sm:text-sm">{activeLayer.r}°</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => updateLayer(activeLayer.id, { r: 0 })}
              className={`py-2 rounded-lg font-black text-xs sm:text-sm border cursor-pointer ${
                activeLayer.r === 0
                  ? "bg-laranja text-white border-laranja"
                  : "bg-[#FAF8F5] text-marrom border-marrom/15 hover:bg-marrom/5"
              }`}
            >
              0°
            </button>
            <button
              type="button"
              onClick={() => updateLayer(activeLayer.id, { r: 180 })}
              className={`py-2 rounded-lg font-black text-xs sm:text-sm border cursor-pointer ${
                activeLayer.r === 180
                  ? "bg-laranja text-white border-laranja"
                  : "bg-[#FAF8F5] text-marrom border-marrom/15 hover:bg-marrom/5"
              }`}
              title="Girar 180 graus"
            >
              180°
            </button>
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  r: (activeLayer.r + 90) % 360,
                })
              }
              className="py-2 rounded-lg font-bold text-xs sm:text-sm bg-[#FAF8F5] hover:bg-marrom/10 text-marrom border border-marrom/15 flex items-center justify-center cursor-pointer"
              title="Girar +90°"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  flipX: !activeLayer.flipX,
                })
              }
              className={`py-2 rounded-lg font-bold text-xs sm:text-sm border flex items-center justify-center cursor-pointer ${
                activeLayer.flipX
                  ? "bg-laranja text-white border-laranja"
                  : "bg-[#FAF8F5] hover:bg-marrom/10 text-marrom border-marrom/15"
              }`}
              title="Espelhar Horizontalmente"
            >
              <FlipHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Ajuste Fino de Posição do Papel */}
        <div className="bg-white p-3.5 rounded-xl border border-marrom/15 space-y-2.5">
          <div className="flex justify-between items-center text-xs sm:text-sm font-black text-marrom uppercase">
            <span>Posição no Molde (X: {activeLayer.x.toFixed(1)} / Y: {activeLayer.y.toFixed(1)} cm)</span>
            <button
              type="button"
              onClick={() => updateLayer(activeLayer.id, { x: 0, y: 0 })}
              className="text-xs font-bold text-laranja hover:underline cursor-pointer"
              title="Centralizar papel no meio exato (y=0)"
            >
              Centralizar (0 cm)
            </button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  y: Number((activeLayer.y - 1).toFixed(1)),
                })
              }
              className="py-2 bg-[#FAF8F5] hover:bg-marrom/10 text-marrom rounded-lg font-bold text-xs border border-marrom/15 flex items-center justify-center gap-1 cursor-pointer"
              title="Subir Papel 1,0 cm"
            >
              <ArrowUp className="w-3.5 h-3.5 text-laranja" />
              <span>Subir 1cm</span>
            </button>
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  y: Number((activeLayer.y + 1).toFixed(1)),
                })
              }
              className="py-2 bg-[#FAF8F5] hover:bg-marrom/10 text-marrom rounded-lg font-bold text-xs border border-marrom/15 flex items-center justify-center gap-1 cursor-pointer"
              title="Descer Papel 1,0 cm"
            >
              <ArrowDown className="w-3.5 h-3.5 text-laranja" />
              <span>Descer 1cm</span>
            </button>
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  y: Number((activeLayer.y - 0.2).toFixed(1)),
                })
              }
              className="py-2 bg-[#FAF8F5] hover:bg-marrom/10 text-marrom rounded-lg font-bold text-xs border border-marrom/15 flex items-center justify-center gap-1 cursor-pointer"
              title="Subir Papel 2mm (Ajuste Fino)"
            >
              <ArrowUp className="w-3 h-3 text-marrom/60" />
              <span>+2mm</span>
            </button>
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  y: Number((activeLayer.y + 0.2).toFixed(1)),
                })
              }
              className="py-2 bg-[#FAF8F5] hover:bg-marrom/10 text-marrom rounded-lg font-bold text-xs border border-marrom/15 flex items-center justify-center gap-1 cursor-pointer"
              title="Descer Papel 2mm (Ajuste Fino)"
            >
              <ArrowDown className="w-3 h-3 text-marrom/60" />
              <span>-2mm</span>
            </button>
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  x: Number((activeLayer.x - 0.5).toFixed(1)),
                })
              }
              className="py-2 bg-[#FAF8F5] hover:bg-marrom/10 text-marrom rounded-lg font-bold text-xs border border-marrom/15 flex items-center justify-center gap-1 cursor-pointer"
              title="Mover para Esquerda"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  x: Number((activeLayer.x + 0.5).toFixed(1)),
                })
              }
              className="py-2 bg-[#FAF8F5] hover:bg-marrom/10 text-marrom rounded-lg font-bold text-xs border border-marrom/15 flex items-center justify-center gap-1 cursor-pointer"
              title="Mover para Direita"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * CONTROLES DEDICADOS EXCLUSIVAMENTE AOS ELEMENTOS & BONECAS DECORATIVAS
 * (Fica integrado dentro do próprio quadro dos Elementos)
 */
export const ElementControls: React.FC<LayerControlsBaseProps> = ({
  activeLayer,
  updateLayer,
  deleteLayer,
  duplicateLayerSmart,
  resultados,
  moldeMetade,
}) => {
  const currentAspect =
    activeLayer.aspectRatio ||
    (activeLayer.w > 0 && activeLayer.h > 0
      ? activeLayer.w / activeLayer.h
      : 1);

  const currentScale = activeLayer.scale || 100;

  const handleScaleChange = (newScale: number) => {
    const clampedScale = Math.max(10, Math.min(400, Math.round(newScale)));
    const ratio = clampedScale / currentScale;
    const newW = Number(Math.max(0.5, activeLayer.w * ratio).toFixed(2));
    const newH = Number(Math.max(0.5, activeLayer.h * ratio).toFixed(2));

    updateLayer(activeLayer.id, {
      scale: clampedScale,
      w: newW,
      h: newH,
    });
  };

  return (
    <div className="mt-4 pt-4 border-t border-marrom/15 space-y-3.5 bg-[#FAF8F5]/80 p-3.5 sm:p-4 rounded-xl border">
      {/* Header do elemento selecionado */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-marrom/10">
        <div className="flex items-center gap-2">
          <img
            src={activeLayer.src}
            alt={activeLayer.name}
            className="w-9 h-9 object-contain rounded-md bg-white border border-marrom/20 p-0.5"
          />
          <div>
            <h5 className="text-sm sm:text-base font-black text-marrom uppercase tracking-tight">
              Ajustes: {activeLayer.name || "Elemento Selecionado"}
            </h5>
            <p className="text-xs sm:text-sm text-marrom/80 font-semibold">
              {activeLayer.w.toFixed(1)} × {activeLayer.h.toFixed(1)} cm • Ângulo: {activeLayer.r}° • Posição: X={activeLayer.x.toFixed(1)} / Y={activeLayer.y.toFixed(1)} cm
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => duplicateLayerSmart(activeLayer)}
            className="h-9 text-xs sm:text-sm font-black uppercase text-marrom border-marrom/20 bg-white hover:bg-laranja/10 hover:text-laranja cursor-pointer px-3 rounded-lg"
            title="Duplicar para as costas (inverte 180° e espelha posição Y)"
          >
            <Copy className="w-4 h-4 mr-1 text-laranja" />
            Duplicar p/ Costas (180°)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => deleteLayer(activeLayer.id)}
            className="h-9 text-xs sm:text-sm font-black uppercase text-red-500 border-red-200 hover:bg-red-50 bg-white cursor-pointer px-3 rounded-lg"
            title="Excluir apenas este elemento (Atalho: Tecla Delete/Backspace)"
          >
            <Trash2 className="w-4 h-4 mr-1" />
            Excluir
          </Button>
        </div>
      </div>

      {/* ZOOM & ESCALA DO ELEMENTO */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-laranja/25 space-y-3 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-laranja/15 flex items-center justify-center text-laranja">
              <ZoomIn className="w-4 h-4" />
            </div>
            <div>
              <span className="font-black text-sm sm:text-base text-marrom uppercase tracking-wide">
                Zoom & Tamanho Proporcional (Sem Esticar)
              </span>
              <p className="text-xs sm:text-sm text-marrom/80 font-semibold">
                Altere o tamanho da bonequinha/frase mantendo a nitidez original
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  lockAspect: activeLayer.lockAspect === false ? true : false,
                })
              }
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-black uppercase border flex items-center gap-1.5 transition-all cursor-pointer ${
                activeLayer.lockAspect !== false
                  ? "bg-verde/20 text-marrom border-verde/40 shadow-xs"
                  : "bg-white text-marrom/70 border-marrom/20"
              }`}
            >
              {activeLayer.lockAspect !== false ? (
                <>
                  <Lock className="w-3.5 h-3.5 text-verde" />
                  Proporção Travada
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5 text-marrom/60" />
                  Livre
                </>
              )}
            </button>
            <span className="text-xs sm:text-sm font-black text-laranja bg-[#FFF9F5] px-2.5 py-1 rounded-md border border-laranja/30">
              {currentScale}%
            </span>
          </div>
        </div>

        {/* SLIDER DE ARRASTAR */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleScaleChange(currentScale - 5)}
            className="w-8 h-8 rounded-lg bg-white hover:bg-laranja/10 text-marrom font-black border border-marrom/20 flex items-center justify-center cursor-pointer shrink-0"
            title="Diminuir Zoom (-5%)"
          >
            <ZoomOut className="w-4 h-4 text-laranja" />
          </button>

          <input
            type="range"
            min="15"
            max="300"
            step="1"
            value={currentScale}
            onChange={(e) => handleScaleChange(parseFloat(e.target.value))}
            className="w-full h-2.5 bg-marrom/15 rounded-lg appearance-none cursor-pointer accent-laranja hover:bg-marrom/25 transition-all"
          />

          <button
            type="button"
            onClick={() => handleScaleChange(currentScale + 5)}
            className="w-8 h-8 rounded-lg bg-white hover:bg-laranja/10 text-marrom font-black border border-marrom/20 flex items-center justify-center cursor-pointer shrink-0"
            title="Aumentar Zoom (+5%)"
          >
            <ZoomIn className="w-4 h-4 text-laranja" />
          </button>
        </div>

        {/* ATALHOS RÁPIDOS */}
        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
          <span className="text-xs font-bold text-marrom/75 mr-1">Atalhos:</span>
          {[50, 75, 100, 125, 150, 200].map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => handleScaleChange(sc)}
              className={`px-2.5 py-1 rounded text-xs font-black uppercase border transition-all cursor-pointer ${
                currentScale === sc
                  ? "bg-laranja text-white border-laranja shadow-xs"
                  : "bg-white text-marrom/80 border-marrom/15 hover:bg-marrom/5"
              }`}
            >
              {sc}%
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              if (currentAspect > 0) {
                const elemW = 10;
                updateLayer(activeLayer.id, {
                  w: elemW,
                  h: Number((elemW / currentAspect).toFixed(2)),
                  scale: 100,
                });
              }
            }}
            className="ml-auto px-2.5 py-1 rounded text-xs font-black text-marrom bg-white hover:bg-marrom/10 border border-marrom/20 cursor-pointer flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5 text-laranja" />
            Tamanho Padrão
          </button>
        </div>
      </div>

      {/* POSIÇÃO E ROTAÇÃO DO ELEMENTO */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* Girar e Espelhar */}
        <div className="bg-white p-3.5 rounded-xl border border-marrom/15 space-y-2.5">
          <div className="flex justify-between items-center text-xs sm:text-sm font-black text-marrom uppercase">
            <span>Girar & Espelhar Elemento</span>
            <span className="text-laranja font-black text-xs sm:text-sm">{activeLayer.r}°</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => updateLayer(activeLayer.id, { r: 0 })}
              className={`py-2 rounded-lg font-black text-xs sm:text-sm border cursor-pointer ${
                activeLayer.r === 0
                  ? "bg-laranja text-white border-laranja"
                  : "bg-[#FAF8F5] text-marrom border-marrom/15 hover:bg-marrom/5"
              }`}
            >
              0°
            </button>
            <button
              type="button"
              onClick={() => updateLayer(activeLayer.id, { r: 180 })}
              className={`py-2 rounded-lg font-black text-xs sm:text-sm border cursor-pointer ${
                activeLayer.r === 180
                  ? "bg-laranja text-white border-laranja"
                  : "bg-[#FAF8F5] text-marrom border-marrom/15 hover:bg-marrom/5"
              }`}
              title="Girar 180 graus"
            >
              180°
            </button>
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  r: (activeLayer.r + 90) % 360,
                })
              }
              className="py-2 rounded-lg font-bold text-xs sm:text-sm bg-[#FAF8F5] hover:bg-marrom/10 text-marrom border border-marrom/15 flex items-center justify-center cursor-pointer"
              title="Girar +90°"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  flipX: !activeLayer.flipX,
                })
              }
              className={`py-2 rounded-lg font-bold text-xs sm:text-sm border flex items-center justify-center cursor-pointer ${
                activeLayer.flipX
                  ? "bg-laranja text-white border-laranja"
                  : "bg-[#FAF8F5] hover:bg-marrom/10 text-marrom border-marrom/15"
              }`}
              title="Espelhar Horizontalmente"
            >
              <FlipHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Ajuste Fino de Posição */}
        <div className="bg-white p-3.5 rounded-xl border border-marrom/15 space-y-2.5">
          <div className="flex justify-between items-center text-xs sm:text-sm font-black text-marrom uppercase">
            <span>Posição no Molde (X / Y)</span>
            <button
              type="button"
              onClick={() => updateLayer(activeLayer.id, { x: 0, y: 0 })}
              className="text-xs font-bold text-laranja hover:underline cursor-pointer"
            >
              Centralizar (0 cm)
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  y: Number((activeLayer.y - 0.5).toFixed(1)),
                })
              }
              className="py-2 bg-[#FAF8F5] hover:bg-marrom/10 text-marrom rounded-lg font-bold text-xs sm:text-sm border border-marrom/15 flex items-center justify-center cursor-pointer"
              title="Mover 0,5 cm para Cima"
            >
              <ArrowUp className="w-4 h-4 text-laranja" />
            </button>
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  y: Number((activeLayer.y + 0.5).toFixed(1)),
                })
              }
              className="py-2 bg-[#FAF8F5] hover:bg-marrom/10 text-marrom rounded-lg font-bold text-xs sm:text-sm border border-marrom/15 flex items-center justify-center cursor-pointer"
              title="Mover 0,5 cm para Baixo"
            >
              <ArrowDown className="w-4 h-4 text-laranja" />
            </button>
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  x: Number((activeLayer.x - 0.5).toFixed(1)),
                })
              }
              className="py-2 bg-[#FAF8F5] hover:bg-marrom/10 text-marrom rounded-lg font-bold text-xs sm:text-sm border border-marrom/15 flex items-center justify-center cursor-pointer"
              title="Mover 0,5 cm para Esquerda"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                updateLayer(activeLayer.id, {
                  x: Number((activeLayer.x + 0.5).toFixed(1)),
                })
              }
              className="py-2 bg-[#FAF8F5] hover:bg-marrom/10 text-marrom rounded-lg font-bold text-xs sm:text-sm border border-marrom/15 flex items-center justify-center cursor-pointer"
              title="Mover 0,5 cm para Direita"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Fallback Componente Universal
 */
export const LayerControls: React.FC<LayerControlsBaseProps> = (props) => {
  if (props.activeLayer.kind === "element") {
    return <ElementControls {...props} />;
  }
  return <KitDigitalControls {...props} />;
};
