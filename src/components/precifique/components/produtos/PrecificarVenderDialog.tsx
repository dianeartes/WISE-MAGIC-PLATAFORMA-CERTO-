import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/precifique/components/ui/dialog";
import { Button } from "@/components/precifique/components/ui/button";
import { Input } from "@/components/precifique/components/ui/input";
import { Label } from "@/components/precifique/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/precifique/components/ui/select";
import { AlertTriangle } from "lucide-react";
import { Produto, ConfiguracoesCusto, configuracoesPadrao } from "@/components/precifique/types/produto";
import { supabase } from "@/components/precifique/integrations/supabase/client";
import { toast } from "sonner";

interface PrecificarVenderDialogProps {
  produto: Produto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVenda: (venda: any) => void;
}

const formasPagamento = ["PIX", "Dinheiro", "Cartão Débito", "Cartão Crédito", "Outro"];

export function PrecificarVenderDialog({ produto, open, onOpenChange, onVenda }: PrecificarVenderDialogProps) {
  const [cliente, setCliente] = useState("Venda Avulsa");
  const [formaPagamento, setFormaPagamento] = useState("PIX");
  const [quantidade, setQuantidade] = useState("1");
  const [margemLucro, setMargemLucro] = useState("100");
  const [taxasComissoes, setTaxasComissoes] = useState("0");
  const [vendasExistentes, setVendasExistentes] = useState<number>(0);
  const [ultimaVendaData, setUltimaVendaData] = useState<string | null>(null);
  const [confirmouDuplicata, setConfirmouDuplicata] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const config = configuracoesPadrao;

  useEffect(() => {
    if (!open || !produto) return;
    setConfirmouDuplicata(false);
    setSalvando(false);
    (async () => {
      const { data, error } = await (supabase as any)
        .from("vendas")
        .select("data_venda")
        .eq("produto_id", produto.id)
        .order("data_venda", { ascending: false });
      if (!error && data) {
        setVendasExistentes(data.length);
        setUltimaVendaData(data[0]?.data_venda ?? null);
      } else {
        setVendasExistentes(0);
        setUltimaVendaData(null);
      }
    })();
  }, [open, produto]);

  if (!produto) return null;

  const custoMateriais = produto.custoTotal;
  const maoObraBase = produto.horasProd * config.valorHora;
  const reserva13 = maoObraBase * (config.percentualReserva13 / 100);
  const reservaFerias = maoObraBase * (config.percentualReservaFerias / 100);
  const baseCustosFixos = custoMateriais + maoObraBase;
  const custosFixos = baseCustosFixos * (config.percentualCustosFixos / 100);
  const reservaManutencao = baseCustosFixos * (config.percentualReservaManutencao / 100);
  
  const custoTotalProduto = custoMateriais + maoObraBase + reserva13 + reservaFerias + custosFixos + reservaManutencao;
  
  const margem = parseFloat(margemLucro) || 0;
  const qtd = parseInt(quantidade) || 1;
  const precoUnitario = custoTotalProduto * (1 + margem / 100);
  const valorTotalVenda = precoUnitario * qtd;
  
  const taxas = parseFloat(taxasComissoes) || 0;
  const valorTaxas = valorTotalVenda * (taxas / 100);
  const lucroFinalEstimado = (valorTotalVenda - (custoTotalProduto * qtd) - valorTaxas);

  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const handleRegistrarVenda = async () => {
    if (salvando) return;
    if (vendasExistentes > 0 && !confirmouDuplicata) {
      const dataFmt = ultimaVendaData
        ? new Date(ultimaVendaData).toLocaleDateString("pt-BR")
        : "";
      toast.warning(
        `Atenção: este produto já possui ${vendasExistentes} venda(s) registrada(s)${dataFmt ? ` (última em ${dataFmt})` : ""}. Clique novamente em "Registrar Venda" se quiser realmente registrar mais uma.`,
        { duration: 6000 }
      );
      setConfirmouDuplicata(true);
      return;
    }
    setSalvando(true);
    try {
      await onVenda({
        produtoId: produto.id,
        produtoNome: produto.nome,
        cliente: cliente?.trim() || "Venda Avulsa",
        formaPagamento,
        quantidade: qtd,
        precoUnitario,
        valorTotal: valorTotalVenda,
        custoTotal: custoTotalProduto * qtd,
        lucro: lucroFinalEstimado,
        margemLucro: margem,
        data: new Date().toISOString(),
      });
      onOpenChange(false);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] bg-[#e8f5f3]">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold !text-black">
            Precificar e Vender: <span className="text-primary">{produto.nome}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {vendasExistentes > 0 && (
            <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-3 flex gap-2 items-start">
              <AlertTriangle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm !text-black">
                <strong>Atenção:</strong> este produto já possui{" "}
                <strong>{vendasExistentes} venda(s)</strong> registrada(s)
                {ultimaVendaData && (
                  <> (última em {new Date(ultimaVendaData).toLocaleDateString("pt-BR")})</>
                )}
                . Verifique se não está duplicando antes de registrar.
              </div>
            </div>
          )}

          {/* Breakdown de custos */}
          <div className="bg-white rounded-lg p-4 border border-gray-200 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="!text-black">Custo Materiais (Var):</span>
              <span className="!text-black font-medium">R$ {formatCurrency(custoMateriais)}</span>
            </div>
            <div className="flex justify-between">
              <span className="!text-black">&mdash; M. Obra (Base):</span>
              <span className="!text-black font-medium">R$ {formatCurrency(maoObraBase)}</span>
            </div>
            <div className="flex justify-between">
              <span className="!text-black">&mdash; Res. 13º ({config.percentualReserva13}%):</span>
              <span className="!text-black font-medium">R$ {formatCurrency(reserva13)}</span>
            </div>
            <div className="flex justify-between">
              <span className="!text-black">&mdash; Res. Férias ({config.percentualReservaFerias}%):</span>
              <span className="!text-black font-medium">R$ {formatCurrency(reservaFerias)}</span>
            </div>
            <div className="flex justify-between">
              <span className="!text-black">Custos Fixos ({config.percentualCustosFixos}%):</span>
              <span className="!text-black font-medium">R$ {formatCurrency(custosFixos)}</span>
            </div>
            <div className="flex justify-between">
              <span className="!text-black">Res. Manutenção ({config.percentualReservaManutencao}%):</span>
              <span className="!text-black font-medium">R$ {formatCurrency(reservaManutencao)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-gray-200">
              <span className="font-bold !text-black">CUSTO TOTAL:</span>
              <span className="font-bold text-primary">R$ {formatCurrency(custoTotalProduto)}</span>
            </div>
          </div>

          {/* Cliente */}
          <div className="space-y-2">
            <Label>Cliente (Opcional)</Label>
            <Input
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
              placeholder="Nome do cliente ou Venda Avulsa"
              className="bg-white border-gray-300"
            />
          </div>

          {/* Forma de Pagamento e Quantidade */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Forma de Pagamento</Label>
              <Select value={formaPagamento} onValueChange={setFormaPagamento}>
                <SelectTrigger className="bg-white border-gray-300">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {formasPagamento.map((forma) => (
                    <SelectItem key={forma} value={forma}>{forma}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Quantidade</Label>
              <Input 
                type="number" 
                value={quantidade} 
                onChange={(e) => setQuantidade(e.target.value)}
                className="bg-white border-gray-300"
              />
            </div>
          </div>

          {/* Margem de Lucro */}
          <div className="space-y-2">
            <Label>Margem de Lucro Desejada (%)</Label>
            <div className="flex items-center gap-4">
              <Input 
                type="number" 
                value={margemLucro} 
                onChange={(e) => setMargemLucro(e.target.value)}
                className="bg-white border-gray-300 w-32"
              />
              <div className="bg-gray-100 px-4 py-2 rounded-lg">
                <span className="text-sm !text-black">Preço Unitário: </span>
                <span className="font-bold text-primary">R$ {formatCurrency(precoUnitario)}</span>
              </div>
            </div>
          </div>

          {/* Valor Total da Venda */}
          <div className="bg-[#fff9e6] p-3 rounded-lg text-center">
            <span className="!text-black">Valor Total da Venda: </span>
            <span className="font-bold text-primary text-xl">R$ {formatCurrency(valorTotalVenda)}</span>
          </div>

          {/* Taxas e Comissões */}
          <div className="space-y-2">
            <Label>Taxas e Comissões de Venda (%)</Label>
            <Input 
              type="number" 
              value={taxasComissoes} 
              onChange={(e) => setTaxasComissoes(e.target.value)}
              className="bg-white border-gray-300"
            />
          </div>

          {/* Lucro Final */}
          <div className="bg-[#e8f5e8] p-3 rounded-lg text-center">
            <span className="!text-black">Lucro Final Estimado: </span>
            <span className="font-bold text-primary text-xl">R$ {formatCurrency(lucroFinalEstimado)}</span>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleRegistrarVenda} disabled={salvando}>
            {salvando ? "Registrando..." : vendasExistentes > 0 && !confirmouDuplicata ? "Registrar Venda" : "Registrar Venda"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
