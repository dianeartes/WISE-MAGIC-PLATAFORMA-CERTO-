import { Button } from "@/components/precifique/components/ui/button";
import { Produto } from "@/components/precifique/types/produto";
import { Trash2, Edit3, Layers, FileText } from "lucide-react";

interface ProductCardProps {
  produto: Produto;
  onInfo: () => void;
  onComponentes: () => void;
  onRelatorio: () => void;
  onPrecificar: () => void;
  onExcluir: () => void;
}

export function ProductCard({ 
  produto, 
  onInfo, 
  onComponentes, 
  onRelatorio, 
  onPrecificar,
  onExcluir 
}: ProductCardProps) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-[#e2ebe3] shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start sm:items-center gap-4 flex-1">
        {produto.foto ? (
          <img 
            src={produto.foto} 
            alt={produto.nome} 
            crossOrigin="anonymous"
            onClick={onInfo}
            className="w-20 h-20 object-contain rounded-xl border border-gray-200 bg-[#fafafa] p-1 shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
            title="Clique para editar ou trocar foto"
          />
        ) : (
          <div 
            onClick={onInfo}
            className="w-20 h-20 bg-muted/60 hover:bg-muted rounded-xl flex flex-col items-center justify-center text-muted-foreground text-xs shrink-0 cursor-pointer border border-dashed border-gray-300 transition-colors"
            title="Clique para adicionar foto"
          >
            <span>Sem foto</span>
            <span className="text-[10px] lg:text-sm text-primary mt-1">+ foto</span>
          </div>
        )}
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-lg text-[#1e3836]">{produto.nome}</h3>
          </div>
          <p className="text-muted-foreground text-xs uppercase tracking-wide max-w-lg line-clamp-2">
            {produto.descricao || "Sem descrição"}
          </p>
          <div className="flex items-center gap-3 text-xs text-[#607d7b] pt-1">
            <span>Dimensões: <strong>{produto.comprimento}×{produto.largura}×{produto.altura} cm</strong></span>
            <span>•</span>
            <span>Peso: <strong>{produto.peso}g</strong></span>
          </div>
        </div>
      </div>
      
      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-[#f0f4f1]">
        <Button 
          className="bg-[#2d7a6b] hover:bg-[#236357] text-white font-bold rounded-xl shadow-xs"
          onClick={onPrecificar}
        >
          Precificar / Vender
        </Button>
        <Button 
          variant="outline" 
          size="sm"
          className="border-[#cedbcf] text-[#1e3836] hover:bg-[#f5f8f5] font-semibold rounded-xl gap-1"
          onClick={onInfo}
        >
          <Edit3 className="h-3.5 w-3.5" />
          Editar / Foto
        </Button>
        <Button 
          className="bg-[#e07d4f] hover:bg-[#c96a3f] text-white rounded-xl font-semibold gap-1" 
          size="sm" 
          onClick={onComponentes}
        >
          <Layers className="h-3.5 w-3.5" />
          Componentes
        </Button>
        <Button 
          variant="outline" 
          size="sm"
          className="border-[#d96b27] text-[#d96b27] hover:bg-[#d96b27]/10 rounded-xl font-semibold gap-1"
          onClick={onRelatorio}
        >
          <FileText className="h-3.5 w-3.5" />
          Relatório
        </Button>
        <Button 
          variant="outline" 
          size="sm"
          className="border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700 rounded-xl font-semibold gap-1 cursor-pointer"
          onClick={onExcluir}
          title="Excluir este produto"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Excluir
        </Button>
      </div>
    </div>
  );
}
