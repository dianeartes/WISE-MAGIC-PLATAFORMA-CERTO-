import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/precifique/components/ui/dialog";
import { Button } from "@/components/precifique/components/ui/button";
import { Input } from "@/components/precifique/components/ui/input";
import { Label } from "@/components/precifique/components/ui/label";
import { Textarea } from "@/components/precifique/components/ui/textarea";
import { Trash2, ImagePlus, RefreshCw } from "lucide-react";
import { Produto } from "@/components/precifique/types/produto";

interface InfoDialogProps {
  produto: Produto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (produto: Produto) => void;
  onExcluir?: (id: string) => void;
}

export function InfoDialog({ produto, open, onOpenChange, onSave, onExcluir }: InfoDialogProps) {
  const [formData, setFormData] = useState({
    nome: "",
    descricao: "",
    horasProd: "",
    comprimento: "",
    largura: "",
    altura: "",
    peso: "",
    foto: null as File | null,
  });
  const [fotoPreview, setFotoPreview] = useState("");
  const [fotoRemovida, setFotoRemovida] = useState(false);

  useEffect(() => {
    if (produto) {
      setFormData({
        nome: produto.nome,
        descricao: produto.descricao,
        horasProd: produto.horasProd.toString(),
        comprimento: produto.comprimento.toString(),
        largura: produto.largura.toString(),
        altura: produto.altura.toString(),
        peso: produto.peso.toString(),
        foto: null,
      });
      setFotoPreview(produto.foto || "");
      setFotoRemovida(false);
    }
  }, [produto, open]);

  if (!produto) return null;

  const handleFotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFormData({ ...formData, foto: file });
      setFotoPreview(URL.createObjectURL(file));
      setFotoRemovida(false);
    }
  };

  const handleRemoverFoto = () => {
    setFormData({ ...formData, foto: null });
    setFotoPreview("");
    setFotoRemovida(true);
  };

  const handleSave = () => {
    const finalFoto = fotoRemovida ? "" : (formData.foto ? URL.createObjectURL(formData.foto) : produto.foto);
    const finalFotoPath = fotoRemovida ? "" : produto.fotoPath;

    const produtoAtualizado: Produto = {
      ...produto,
      nome: formData.nome,
      descricao: formData.descricao,
      horasProd: parseFloat(formData.horasProd) || 0,
      comprimento: parseFloat(formData.comprimento) || 0,
      largura: parseFloat(formData.largura) || 0,
      altura: parseFloat(formData.altura) || 0,
      peso: parseFloat(formData.peso) || 0,
      foto: finalFoto,
      fotoPath: finalFotoPath,
      fotoFile: fotoRemovida ? null : formData.foto,
    };
    onSave(produtoAtualizado);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px] bg-[#eaf3ed] border border-[#cedbcf] rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto text-[#1e3836]">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <DialogTitle className="text-xl font-bold text-[#1e3836]">
              Editar Informações do Produto
            </DialogTitle>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-3">
          <div className="space-y-1.5">
            <Label className="font-semibold text-xs text-[#1e3836]">Nome do Produto</Label>
            <Input
              value={formData.nome}
              onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
              className="bg-white border-[#cedbcf] text-[#1e3836]"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="font-semibold text-xs text-[#1e3836]">Descrição</Label>
            <Textarea
              value={formData.descricao}
              onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
              className="bg-white border-[#cedbcf] text-[#1e3836]"
            />
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            <div className="space-y-1.5">
              <Label className="font-semibold text-xs text-[#1e3836]">Horas Prod.</Label>
              <Input
                type="number"
                step="0.1"
                value={formData.horasProd}
                onChange={(e) => setFormData({ ...formData, horasProd: e.target.value })}
                className="bg-white border-[#cedbcf] text-[#1e3836]"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="font-semibold text-xs text-[#1e3836]">Compr. (cm)</Label>
              <Input
                type="number"
                value={formData.comprimento}
                onChange={(e) => setFormData({ ...formData, comprimento: e.target.value })}
                className="bg-white border-[#cedbcf] text-[#1e3836]"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="font-semibold text-xs text-[#1e3836]">Largura (cm)</Label>
              <Input
                type="number"
                value={formData.largura}
                onChange={(e) => setFormData({ ...formData, largura: e.target.value })}
                className="bg-white border-[#cedbcf] text-[#1e3836]"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="font-semibold text-xs text-[#1e3836]">Altura (cm)</Label>
              <Input
                type="number"
                value={formData.altura}
                onChange={(e) => setFormData({ ...formData, altura: e.target.value })}
                className="bg-white border-[#cedbcf] text-[#1e3836]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="font-semibold text-xs text-[#1e3836]">Peso (g)</Label>
            <Input
              type="number"
              value={formData.peso}
              onChange={(e) => setFormData({ ...formData, peso: e.target.value })}
              className="bg-white border-[#cedbcf] text-[#1e3836]"
            />
          </div>

          {/* Seção de Foto do Produto: Apagar e Trocar */}
          <div className="space-y-2 border border-[#cedbcf] rounded-xl p-3 bg-white">
            <Label className="font-semibold text-xs text-[#1e3836] block">Foto do Produto</Label>
            
            {fotoPreview ? (
              <div className="flex items-center gap-4 p-2 bg-[#f5f8f5] rounded-xl border border-[#e2ebe3]">
                <img 
                  src={fotoPreview} 
                  alt="Prévia do Produto" 
                  className="w-20 h-20 object-contain rounded-lg border border-gray-200 bg-white p-1 shrink-0"
                />
                <div className="flex-1 space-y-1">
                  <p className="text-xs font-bold text-[#1e3836]">Foto vinculada ao produto</p>
                  <p className="text-[11px] lg:text-sm text-[#607d7b]">Envie uma nova imagem para substituir ou apague a foto atual.</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleRemoverFoto}
                      className="border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700 h-8 text-xs font-semibold gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Apagar Foto
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#607d7b] italic">Nenhuma foto anexada a este produto.</p>
            )}

            <div className="pt-1">
              <Label className="text-[11px] lg:text-sm text-[#1e3836] font-medium block mb-1">
                {fotoPreview ? "Escolher outra foto para trocar:" : "Enviar foto:"}
              </Label>
              <Input
                type="file"
                accept="image/*"
                onChange={handleFotoChange}
                className="cursor-pointer bg-white border-[#cedbcf] text-xs file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:bg-[#e2ede4] file:text-[#1e3836]"
              />
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-row items-center justify-between gap-2 sm:justify-between w-full">
          <div>
            {onExcluir && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  if (window.confirm(`Deseja realmente excluir o produto "${produto.nome}"? Esta ação não pode ser desfeita.`)) {
                    onExcluir(produto.id);
                    onOpenChange(false);
                  }
                }}
                className="text-red-600 hover:text-red-700 hover:bg-red-50 text-xs font-bold gap-1 px-3"
              >
                <Trash2 className="w-4 h-4" />
                Excluir Produto
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} className="border-[#cedbcf]">
              Cancelar
            </Button>
            <Button onClick={handleSave} className="bg-[#d96b27] hover:bg-[#c65d1d] text-white font-bold">
              Salvar Alterações
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
