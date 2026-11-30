import { useRef, useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/precifique/components/ui/dialog";
import { Button } from "@/components/precifique/components/ui/button";
import { Input } from "@/components/precifique/components/ui/input";
import { Label } from "@/components/precifique/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/precifique/components/ui/table";
import { Download, Package, Scale, Clock, DollarSign } from "lucide-react";
import { Produto, configuracoesPadrao } from "@/components/precifique/types/produto";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import logo from "@/components/precifique/assets/logo.png";
import { toast } from "sonner";
import { downloadElementAsPdf, inlineAllImages } from "@/components/precifique/lib/pdfHelper";

interface RelatorioDialogProps {
  produto: Produto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  margem?: number;
}

export function RelatorioDialog({ produto, open, onOpenChange, margem }: RelatorioDialogProps) {
  const reportRef = useRef<HTMLDivElement>(null);
  const config = configuracoesPadrao;
  const margemInicial = typeof margem === "number" && !isNaN(margem) ? margem : 100;
  const [margemInput, setMargemInput] = useState<string>(String(margemInicial));

  useEffect(() => {
    setMargemInput(String(typeof margem === "number" && !isNaN(margem) ? margem : 100));
  }, [margem, produto?.id]);

  if (!produto) return null;

  const custoMateriais = produto.custoTotal;
  const maoObraBase = produto.horasProd * config.valorHora;
  const reserva13 = maoObraBase * (config.percentualReserva13 / 100);
  const reservaFerias = maoObraBase * (config.percentualReservaFerias / 100);
  const baseCustosFixos = custoMateriais + maoObraBase;
  const custosFixos = baseCustosFixos * (config.percentualCustosFixos / 100);
  const reservaManutencao = baseCustosFixos * (config.percentualReservaManutencao / 100);
  const custoTotalProduto = custoMateriais + maoObraBase + reserva13 + reservaFerias + custosFixos + reservaManutencao;

  // Cálculos de lucro sugerido
  const margemSugerida = parseFloat(margemInput.replace(",", ".")) || 0;
  const precoVendaSugerido = custoTotalProduto * (1 + margemSugerida / 100);
  const lucroLiquido = precoVendaSugerido - custoTotalProduto;
  const totalGuardarInvestir = reservaFerias + reserva13 + reservaManutencao;

  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const handleDownloadPDF = async () => {
    if (!reportRef.current || !produto) return;
    const tId = toast.loading("Gerando PDF da ficha técnica completa...");

    try {
      await downloadElementAsPdf(
        reportRef.current,
        `ficha-tecnica-${produto.nome.toLowerCase().replace(/\s+/g, "-")}.pdf`,
        { targetWidthPx: 800 }
      );
      toast.dismiss(tId);
      toast.success("Ficha técnica completa baixada com sucesso!");
    } catch (err: any) {
      console.error("Falha ao gerar PDF:", err);
      toast.dismiss(tId);
      toast.error("Erro ao gerar PDF: " + (err?.message || err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto bg-white text-[#1e3836]">
        <DialogHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pr-8">
            <DialogTitle className="text-xl md:text-2xl font-bold !text-[#1e3836]">
              Ficha Técnica Completa do Produto
            </DialogTitle>
            <Button
              onClick={handleDownloadPDF}
              className="bg-[#d96b27] hover:bg-[#c65d1d] text-white font-bold px-4 py-2 rounded-xl shadow-md cursor-pointer flex items-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-all shrink-0"
            >
              <Download className="h-4 w-4" />
              Baixar PDF
            </Button>
          </div>
        </DialogHeader>

        <div className="border border-[#e2ebe3] rounded-xl p-3.5 bg-[#f5f8f5]">
          <Label className="!text-[#1e3836] font-semibold text-sm">Margem de Lucro (%) usada no PDF</Label>
          <Input
            type="number"
            inputMode="decimal"
            value={margemInput}
            onChange={(e) => setMargemInput(e.target.value)}
            className="bg-white border-[#cedbcf] mt-1 text-[#1e3836]"
          />
          <p className="text-xs text-[#607d7b] mt-1">
            Altere a margem aqui antes de baixar o PDF (ex: 70, 100, 150).
          </p>
        </div>

        <div ref={reportRef} className="space-y-6 py-4 bg-white p-4">
          {/* Cabeçalho com logo */}
          <div data-pdf-section className="flex items-center justify-between border-b-2 border-primary pb-3">
            <img
              src={logo}
              alt="Precifiq Artes"
              crossOrigin="anonymous"
              style={{ width: "70px", height: "70px", objectFit: "contain" }}
            />
            <div className="text-right">
              <h1 className="text-xl font-bold text-primary">Precifiq Artes</h1>
              <p className="text-xs text-gray-600">Ficha Técnica do Produto</p>
              <p className="text-xs text-gray-500">{new Date().toLocaleDateString("pt-BR")}</p>
            </div>
          </div>

          {/* Info do Produto */}
          <div data-pdf-section className="flex gap-6">
            {produto.foto ? (
              <img
                src={produto.foto}
                alt={produto.nome}
                crossOrigin="anonymous"
                className="rounded-lg flex-shrink-0 border border-gray-200 bg-white"
                style={{
                  width: "160px",
                  height: "160px",
                  objectFit: "contain",
                  objectPosition: "center",
                  display: "block",
                  padding: "6px",
                  boxSizing: "border-box",
                }}
              />
            ) : (
              <div style={{ width: "160px", height: "160px" }} className="bg-muted rounded-lg flex items-center justify-center text-muted-foreground flex-shrink-0">
                Sem foto
              </div>
            )}
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-primary">{produto.nome}</h2>
              <p className="text-muted-foreground bg-gray-100 p-2 rounded mt-2 uppercase text-sm">
                {produto.descricao || "Sem descrição"}
              </p>
              
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="bg-[#e8f5f3] p-3 rounded-lg">
                  <div className="flex items-center gap-2 text-primary text-sm">
                    <Package className="h-4 w-4" />
                    DIMENSÕES (C x L x A)
                  </div>
                  <p className="font-bold text-lg !text-black">
                    {produto.comprimento} × {produto.largura} × {produto.altura} cm
                  </p>
                </div>
                <div className="bg-[#e8f5f3] p-3 rounded-lg">
                  <div className="flex items-center gap-2 text-primary text-sm">
                    <Scale className="h-4 w-4" />
                    PESO
                  </div>
                  <p className="font-bold text-lg !text-black">{produto.peso}g</p>
                </div>
                <div className="bg-[#e8f5f3] p-3 rounded-lg">
                  <div className="flex items-center gap-2 text-primary text-sm">
                    <Clock className="h-4 w-4" />
                    TEMPO DE PRODUÇÃO
                  </div>
                  <p className="font-bold text-lg !text-black">{produto.horasProd}h</p>
                </div>
                <div className="bg-[#e8f5f3] p-3 rounded-lg">
                  <div className="flex items-center gap-2 text-primary text-sm">
                    <DollarSign className="h-4 w-4" />
                    VALOR HORA
                  </div>
                  <p className="font-bold text-lg text-primary">R$ {formatCurrency(config.valorHora)}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Materiais Utilizados */}
          <div data-pdf-section>
            <h3 className="text-lg font-bold !text-black mb-3">Materiais Utilizados</h3>
            <Table>
              <TableHeader>
                <TableRow className="bg-[#e8f5f3]">
                  <TableHead className="!text-black font-semibold">Material</TableHead>
                  <TableHead className="text-center !text-black font-semibold">Quantidade</TableHead>
                  <TableHead className="text-center !text-black font-semibold">Preço Unit.</TableHead>
                  <TableHead className="text-right !text-black font-semibold">Custo Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {produto.componentes.map((comp, index) => (
                  <TableRow key={comp.id} className={index % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                    <TableCell className="!text-black font-medium">{comp.materialNome}</TableCell>
                    <TableCell className="text-center !text-black">{comp.quantidade.toFixed(2)}</TableCell>
                    <TableCell className="text-center !text-black">R$ {formatCurrency(comp.custoUnitario)}</TableCell>
                    <TableCell className="text-right text-primary font-semibold">R$ {formatCurrency(comp.custoTotal)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Análise de Custos */}
          <div data-pdf-section>
            <h3 className="text-lg font-bold !text-black mb-3">Análise de Custos</h3>
            <div className="space-y-2">
              <div className="flex justify-between p-3 bg-gray-50 rounded">
                <span className="!text-black font-medium">Custo de Materiais</span>
                <span className="font-bold !text-black">R$ {formatCurrency(custoMateriais)}</span>
              </div>
              <div className="flex justify-between p-3 bg-gray-50 rounded">
                <span className="!text-black font-medium">Mão de Obra (Base)</span>
                <span className="font-bold !text-black">R$ {formatCurrency(maoObraBase)}</span>
              </div>
              <div className="flex justify-between p-3 bg-white rounded pl-8">
                <span className="!text-black">+ Reserva 13º ({config.percentualReserva13}%)</span>
                <span className="!text-black">R$ {formatCurrency(reserva13)}</span>
              </div>
              <div className="flex justify-between p-3 bg-white rounded pl-8">
                <span className="!text-black">+ Reserva Férias ({config.percentualReservaFerias}%)</span>
                <span className="!text-black">R$ {formatCurrency(reservaFerias)}</span>
              </div>
              
              {/* Custos Fixos explicação */}
              <div className="bg-[#fff5e6] p-4 rounded-lg border-l-4 border-orange-400">
                <p className="font-semibold !text-black mb-2">📊 Como são calculados os Custos Fixos:</p>
                <ul className="text-sm !text-black space-y-1">
                  <li>• Base de cálculo = Materiais + Mão de Obra</li>
                  <li>• Base = R$ {formatCurrency(custoMateriais)} + R$ {formatCurrency(maoObraBase)} = R$ {formatCurrency(baseCustosFixos)}</li>
                  <li>• Custos Fixos = Base × {config.percentualCustosFixos}%</li>
                  <li>• Custos Fixos = R$ {formatCurrency(baseCustosFixos)} × {config.percentualCustosFixos}% = <strong>R$ {formatCurrency(custosFixos)}</strong></li>
                </ul>
                <p className="text-xs text-gray-600 mt-2">💡 Este percentual ({config.percentualCustosFixos}%) cobre luz, água, internet, aluguel, equipamentos, etc. de forma simplificada.</p>
              </div>

              <div className="flex justify-between p-3 bg-[#e8f5f3] rounded">
                <span className="!text-black font-medium">Custos Fixos ({config.percentualCustosFixos}% sobre materiais+mão de obra)</span>
                <span className="font-bold text-primary">R$ {formatCurrency(custosFixos)}</span>
              </div>

              <div className="flex justify-between p-3 bg-gray-50 rounded">
                <span className="!text-black font-medium">Reserva Manutenção ({config.percentualReservaManutencao}% sobre materiais+mão de obra)</span>
                <span className="font-bold !text-black">R$ {formatCurrency(reservaManutencao)}</span>
              </div>

              {/* Custo Total */}
              <div className="flex justify-between p-4 bg-[#e07d4f] rounded-lg">
                <span className="text-white font-bold text-lg">CUSTO TOTAL</span>
                <span className="text-white font-bold text-lg">R$ {formatCurrency(custoTotalProduto)}</span>
              </div>
            </div>
          </div>

          {/* O que você vai ganhar */}
          <div data-pdf-section className="bg-[#fffbe6] p-4 rounded-lg">
            <h3 className="text-center font-bold text-primary mb-4">💰 O QUE VOCÊ VAI GANHAR E GUARDAR</h3>
            <div className="grid grid-cols-4 gap-3 mb-4">
              <div className="bg-white p-3 rounded-lg text-center border border-gray-200">
                <p className="text-xs text-gray-500 mb-1">💵 LUCRO LÍQUIDO</p>
                <p className="font-bold text-primary text-lg">R$ {formatCurrency(lucroLiquido)}</p>
              </div>
              <div className="bg-white p-3 rounded-lg text-center border border-gray-200">
                <p className="text-xs text-gray-500 mb-1">🏖️ RESERVA FÉRIAS</p>
                <p className="font-bold text-primary text-lg">R$ {formatCurrency(reservaFerias)}</p>
              </div>
              <div className="bg-white p-3 rounded-lg text-center border border-gray-200">
                <p className="text-xs text-gray-500 mb-1">🎁 RESERVA 13º</p>
                <p className="font-bold text-primary text-lg">R$ {formatCurrency(reserva13)}</p>
              </div>
              <div className="bg-white p-3 rounded-lg text-center border border-gray-200">
                <p className="text-xs text-gray-500 mb-1">🔧 RESERVA MANUTENÇÃO</p>
                <p className="font-bold text-primary text-lg">R$ {formatCurrency(reservaManutencao)}</p>
              </div>
            </div>

            <div className="bg-[#e8f5f3] p-3 rounded-lg flex justify-between items-center mb-3">
              <span className="font-semibold !text-black">💼 TOTAL PARA GUARDAR E INVESTIR</span>
              <span className="font-bold text-primary text-lg">R$ {formatCurrency(totalGuardarInvestir)}</span>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="!text-black">Preço de Venda Sugerido:</span>
                <span className="!text-black">R$ {formatCurrency(precoVendaSugerido)}</span>
              </div>
              <div className="flex justify-between">
                <span className="!text-black">(-) Custo Total:</span>
                <span className="text-destructive">R$ {formatCurrency(custoTotalProduto)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span className="!text-black">= LUCRO TOTAL:</span>
                <span className="text-primary">R$ {formatCurrency(lucroLiquido)}</span>
              </div>
            </div>
          </div>

          {/* Sugestão de Precificação */}
          <div data-pdf-section className="bg-[#e8f5f3] p-4 rounded-lg">
            <h3 className="font-bold !text-black mb-3">✨ Sugestão de Precificação</h3>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="!text-black">Custo Total</span>
                <span className="font-bold !text-black">R$ {formatCurrency(custoTotalProduto)}</span>
              </div>
              <div className="flex justify-between">
                <span className="!text-black">Margem de Lucro Sugerida</span>
                <span className="!text-black">{margemSugerida}%</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-gray-300">
                <span className="font-bold !text-black">Preço de Venda Sugerido</span>
                <span className="font-bold text-primary text-xl">R$ {formatCurrency(precoVendaSugerido)}</span>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
