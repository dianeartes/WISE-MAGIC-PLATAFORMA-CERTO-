import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/precifique/components/ui/button";
import { Card, CardContent } from "@/components/precifique/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/precifique/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/precifique/components/ui/table";
import { Download, Trash2, TrendingUp, DollarSign, ShoppingBag, Sparkles, Heart, Camera } from "lucide-react";
import { Badge } from "@/components/precifique/components/ui/badge";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import logo from "@/components/precifique/assets/logo.png";
import { supabase } from "@/components/precifique/integrations/supabase/client";
import { toast } from "sonner";
import { downloadElementAsPdf } from "@/components/precifique/lib/pdfHelper";

const db = supabase as any;

interface Venda {
  id: string;
  data: string;
  produtoNome: string;
  clienteNome: string;
  valorTotal: number;
  statusPagamento: string;
  lucro: number;
  quantidade: number;
  formaPagamento: string;
}

const empresaConfig = {
  nome: "Ateliê Diane Artes",
  cnpj: "64179648334",
  endereco: "Quadra x casa 38 Teresina-Piauí",
};

// Espaços para as fotos da artesã (substituir após o upload)
const fotosArtesa = [
  { src: "", legenda: "Meu ateliê" },
  { src: "", legenda: "Bastidores" },
  { src: "", legenda: "Criações" },
];

export default function Vendas() {
  const [vendas, setVendas] = useState<Venda[]>([]);
  const [loading, setLoading] = useState(true);
  const [isReciboDialogOpen, setIsReciboDialogOpen] = useState(false);
  const [vendaAtual, setVendaAtual] = useState<Venda | null>(null);
  const reciboRef = useRef<HTMLDivElement>(null);

  const carregarVendas = async () => {
    setLoading(true);
    const { data, error } = await db
      .from("vendas")
      .select("*")
      .order("data_venda", { ascending: false });
    if (error) {
      toast.error("Erro ao carregar vendas: " + error.message);
      setLoading(false);
      return;
    }
    setVendas(
      (data || []).map((v: any) => ({
        id: v.id,
        data: new Date(v.data_venda).toLocaleDateString("pt-BR"),
        produtoNome: v.produto_nome,
        clienteNome: v.cliente_nome,
        valorTotal: Number(v.valor_total),
        statusPagamento: v.status_pagamento,
        lucro: Number(v.lucro),
        quantidade: Number(v.quantidade),
        formaPagamento: v.forma_pagamento,
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    carregarVendas();
  }, []);

  const handleExcluir = async (id: string) => {
    const { error } = await db.from("vendas").delete().eq("id", id);
    if (error) {
      toast.error("Erro ao excluir: " + error.message);
      return;
    }
    setVendas(vendas.filter((v) => v.id !== id));
    toast.success("Venda excluída");
  };

  const handleGerarRecibo = (venda: Venda) => {
    setVendaAtual(venda);
    setIsReciboDialogOpen(true);
  };

  const handleDownloadRecibo = async () => {
    if (!vendaAtual || !reciboRef.current) return;
    const tId = toast.loading("Gerando PDF do recibo...");

    try {
      await downloadElementAsPdf(
        reciboRef.current,
        `recibo-${vendaAtual.clienteNome.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}.pdf`
      );
      toast.dismiss(tId);
      toast.success("Recibo baixado com sucesso!");
    } catch (err: any) {
      console.error("Erro no html2canvas ao gerar recibo:", err);
      // Fallback garantido direto via jsPDF
      try {
        const pdf = new jsPDF("p", "mm", "a4");
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(18);
        pdf.setTextColor(217, 107, 39);
        pdf.text(empresaConfig.nome, 105, 25, { align: "center" });

        pdf.setFontSize(14);
        pdf.setTextColor(30, 56, 54);
        pdf.text("RECIBO DE VENDA", 105, 33, { align: "center" });

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(10);
        pdf.setTextColor(100, 100, 100);
        pdf.text(`CNPJ/CPF: ${empresaConfig.cnpj}`, 105, 40, { align: "center" });
        pdf.text(empresaConfig.endereco, 105, 45, { align: "center" });

        pdf.setDrawColor(200, 200, 200);
        pdf.line(20, 50, 190, 50);

        let y = 62;
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(12);
        pdf.setTextColor(30, 56, 54);
        pdf.text("DADOS DA VENDA", 20, y); y += 8;

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(11);
        pdf.setTextColor(50, 50, 50);
        pdf.text(`Data: ${vendaAtual.data}`, 20, y); y += 7;
        pdf.text(`Cliente: ${vendaAtual.clienteNome}`, 20, y); y += 7;
        pdf.text(`Produto: ${vendaAtual.produtoNome.toUpperCase()}`, 20, y); y += 7;
        pdf.text(`Quantidade: ${vendaAtual.quantidade}`, 20, y); y += 7;
        pdf.text(`Forma de Pagamento: ${vendaAtual.formaPagamento}`, 20, y); y += 12;

        pdf.setFillColor(232, 245, 243);
        pdf.roundedRect(20, y, 170, 22, 3, 3, "F");
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(14);
        pdf.setTextColor(217, 107, 39);
        pdf.text(`VALOR TOTAL: R$ ${formatCurrency(vendaAtual.valorTotal)}`, 105, y + 10, { align: "center" });
        pdf.setFontSize(11);
        pdf.setTextColor(22, 163, 74);
        pdf.text(`Status: ${vendaAtual.statusPagamento.toUpperCase()}`, 105, y + 17, { align: "center" });

        pdf.save(`recibo-${vendaAtual.clienteNome.toLowerCase().replace(/\s+/g, "-")}.pdf`);
        toast.dismiss(tId);
        toast.success("Recibo baixado com sucesso!");
      } catch (fallbackErr: any) {
        toast.dismiss(tId);
        toast.error("Erro ao baixar recibo: " + (fallbackErr?.message || fallbackErr));
      }
    }
  };

  const formatCurrency = (value: number) =>
    value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Estatísticas
  const totalFaturado = vendas.reduce((s, v) => s + v.valorTotal, 0);
  const totalLucro = vendas.reduce((s, v) => s + v.lucro, 0);
  const totalVendas = vendas.length;

  return (
    <div className="space-y-6 animate-fade-in pb-8">
      {/* HERO */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#4a7c59] via-[#5b8f6a] to-[#7aaf86] p-6 md:p-10 shadow-xl">
        <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-12 -left-12 w-56 h-56 rounded-full bg-amber-200/20 blur-3xl" />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="h-5 w-5 text-amber-200" />
              <span className="text-amber-100 text-sm font-medium tracking-wide uppercase">
                Suas Vendas
              </span>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-1">
              Cada venda, uma conquista 💚
            </h1>
            <p className="text-white/85 text-sm md:text-base max-w-xl">
              Acompanhe o resultado do seu trabalho artesanal e gere recibos profissionais para seus clientes.
            </p>
          </div>
          <div className="hidden md:flex h-24 w-24 rounded-2xl bg-white/15 backdrop-blur items-center justify-center">
            <Heart className="h-12 w-12 text-white" />
          </div>
        </div>
      </div>

      {/* ESTATÍSTICAS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-[#4a7c59] hover:shadow-lg transition-shadow">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                Total Faturado
              </p>
              <p className="text-2xl font-bold text-[#4a7c59] mt-1">
                R$ {formatCurrency(totalFaturado)}
              </p>
            </div>
            <div className="h-12 w-12 rounded-xl bg-[#4a7c59]/10 flex items-center justify-center">
              <DollarSign className="h-6 w-6 text-[#4a7c59]" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500 hover:shadow-lg transition-shadow">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                Lucro Total
              </p>
              <p className="text-2xl font-bold text-amber-600 mt-1">
                R$ {formatCurrency(totalLucro)}
              </p>
            </div>
            <div className="h-12 w-12 rounded-xl bg-amber-100 flex items-center justify-center">
              <TrendingUp className="h-6 w-6 text-amber-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-rose-400 hover:shadow-lg transition-shadow">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                Vendas Realizadas
              </p>
              <p className="text-2xl font-bold text-rose-500 mt-1">{totalVendas}</p>
            </div>
            <div className="h-12 w-12 rounded-xl bg-rose-100 flex items-center justify-center">
              <ShoppingBag className="h-6 w-6 text-rose-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* TABELA DE VENDAS */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-[#4a7c59] to-[#5b8f6a]">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <ShoppingBag className="h-5 w-5" />
            Histórico de Vendas
          </h2>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#e0ede0] hover:bg-[#e0ede0]">
                <TableHead className="font-semibold text-black">Data</TableHead>
                <TableHead className="font-semibold text-black">Produto</TableHead>
                <TableHead className="font-semibold text-black">Cliente</TableHead>
                <TableHead className="font-semibold text-black">Total</TableHead>
                <TableHead className="font-semibold text-black">Status</TableHead>
                <TableHead className="font-semibold text-black">Lucro</TableHead>
                <TableHead className="text-right font-semibold text-black">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                    Carregando vendas...
                  </TableCell>
                </TableRow>
              ) : vendas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-16">
                    <div className="flex flex-col items-center gap-3 text-muted-foreground">
                      <ShoppingBag className="h-12 w-12 opacity-30" />
                      <p className="font-medium">Nenhuma venda registrada ainda</p>
                      <p className="text-sm">As vendas aparecem aqui após você usar "Precificar e Vender" em Produtos.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                vendas.map((venda) => (
                  <TableRow key={venda.id} className="hover:bg-[#f5faf5]">
                    <TableCell className="text-sm">{venda.data}</TableCell>
                    <TableCell className="font-semibold">{venda.produtoNome.toUpperCase()}</TableCell>
                    <TableCell>{venda.clienteNome}</TableCell>
                    <TableCell className="font-semibold">R$ {formatCurrency(venda.valorTotal)}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          venda.statusPagamento === "Pago"
                            ? "text-green-700 border-green-600 bg-green-50"
                            : "text-yellow-700 border-yellow-600 bg-yellow-50"
                        }
                      >
                        {venda.statusPagamento}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-green-600 font-semibold">
                      R$ {formatCurrency(venda.lucro)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button
                          size="sm"
                          className="bg-[#4a7c59] hover:bg-[#3d6549] text-white gap-1 shadow-sm"
                          onClick={() => handleGerarRecibo(venda)}
                        >
                          <Download className="h-4 w-4" />
                          Recibo
                        </Button>
                        <Button
                          size="sm"
                          className="bg-destructive hover:bg-destructive/90 text-white gap-1 shadow-sm"
                          onClick={() => handleExcluir(venda.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                          Excluir
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <Dialog open={isReciboDialogOpen} onOpenChange={setIsReciboDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between pr-8">
              <DialogTitle className="text-xl font-bold !text-[#1e3836]">
                Recibo de Venda
              </DialogTitle>
              <Button
                onClick={handleDownloadRecibo}
                className="bg-[#d96b27] hover:bg-[#c65d1d] text-white font-bold px-4 py-2 rounded-xl shadow-md cursor-pointer flex items-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                <Download className="h-4 w-4" />
                Baixar PDF
              </Button>
            </div>
          </DialogHeader>

          {vendaAtual && (
            <div ref={reciboRef} className="bg-white p-8 space-y-6">
              <div className="flex items-start gap-4 border-b-2 border-primary pb-4">
                <img src={logo} alt="Logo" className="w-20 h-20 object-contain" />
                <div className="text-center flex-1">
                  <h1 className="text-2xl font-serif italic text-gray-800">{empresaConfig.nome}</h1>
                  <h2 className="text-xl text-primary font-semibold underline">RECIBO DE VENDA</h2>
                  <p className="text-sm text-gray-600">CNPJ/CPF: {empresaConfig.cnpj}</p>
                  <p className="text-sm text-gray-600">{empresaConfig.endereco}</p>
                </div>
              </div>

              <div className="border-b-2 border-primary pb-4">
                <h3 className="font-bold text-gray-800 mb-2 underline">DADOS DA VENDA</h3>
                <p className="text-gray-700">Data: {vendaAtual.data}</p>
                <p className="text-gray-700">Cliente: {vendaAtual.clienteNome}</p>
                <p className="text-gray-700">Produto: {vendaAtual.produtoNome.toUpperCase()}</p>
                <p className="text-gray-700">Quantidade: {vendaAtual.quantidade}</p>
                <p className="text-gray-700">Forma de Pagamento: {vendaAtual.formaPagamento}</p>
              </div>

              <div className="border-t-2 border-primary pt-4 text-center space-y-2">
                <p className="text-2xl font-bold text-primary italic">
                  VALOR TOTAL: R$ {formatCurrency(vendaAtual.valorTotal)}
                </p>
                <p className="text-lg font-bold text-green-600">
                  Status: {vendaAtual.statusPagamento.toUpperCase()}
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsReciboDialogOpen(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
