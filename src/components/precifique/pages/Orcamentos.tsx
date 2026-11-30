import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/precifique/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/precifique/components/ui/dialog";
import { Input } from "@/components/precifique/components/ui/input";
import { Label } from "@/components/precifique/components/ui/label";
import { Textarea } from "@/components/precifique/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/precifique/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/precifique/components/ui/table";
import { Card, CardContent } from "@/components/precifique/components/ui/card";
import { Download, AlertTriangle } from "lucide-react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import logo from "@/components/precifique/assets/logo.png";
import { supabase } from "@/components/precifique/integrations/supabase/client";
import { toast } from "sonner";
import { downloadElementAsPdf } from "@/components/precifique/lib/pdfHelper";

interface Orcamento {
  id: string;
  cliente_nome: string;
  cliente_telefone: string | null;
  cliente_email: string | null;
  descricao: string | null;
  medidas: string | null;
  cores: string | null;
  personalizacao: string | null;
  data_entrega: string | null;
  forma_pagamento: string | null;
  valor_total: number;
  observacoes: string | null;
  created_at: string;
  foto_url?: string | null;
}

interface ProdutoOption {
  id: string;
  nome: string;
  descricao: string;
  medidas: string;
  valor: number;
  foto: string;
  foto_url: string;
}

interface ClienteOption {
  id: string;
  nome: string;
  telefone: string;
  email: string;
}

// Configurações da empresa
const empresaConfig = {
  nome: "Ateliê Diane Artes",
  cnpj: "64179648334",
  endereco: "Quadra x casa 38 Teresina-Piauí",
};

const LIMITE_ORCAMENTOS_BASICO = 50;

export default function Orcamentos() {
  const [orcamentos, setOrcamentos] = useState<Orcamento[]>([]);
  const [produtosList, setProdutosList] = useState<ProdutoOption[]>([]);
  const [clientesList, setClientesList] = useState<ClienteOption[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isPdfDialogOpen, setIsPdfDialogOpen] = useState(false);
  const [orcamentoAtual, setOrcamentoAtual] = useState<Orcamento | null>(null);
  const [orcamentoEditando, setOrcamentoEditando] = useState<Orcamento | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPlanoBasico, setIsPlanoBasico] = useState(false);
  const [orcamentosEsteMes, setOrcamentosEsteMes] = useState(0);
  const [limiteAtingido, setLimiteAtingido] = useState(false);
  const pdfRef = useRef<HTMLDivElement>(null);

  const [formData, setFormData] = useState({
    produtoSelecionado: "",
    produtoFoto: "",
    clienteSelecionado: "",
    clienteNome: "",
    clienteTelefone: "",
    clienteEmail: "",
    descricao: "",
    medidas: "",
    cores: "",
    personalizacao: "",
    dataEntrega: "",
    formaPagamento: "",
    valorTotal: "0.00",
    observacoes: "",
  });

  useEffect(() => {
    fetchOrcamentos();
    fetchProdutos();
    fetchClientes();
    checkPlanoUsuario();
  }, []);

  const fetchProdutos = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const { data } = await supabase
      .from("produtos")
      .select("id, nome, descricao, largura, altura, comprimento, custo_total, foto_url")
      .eq("user_id", session.user.id)
      .order("nome");
    if (data) {
      const resolved = await Promise.all(
        data.map(async (p: any) => {
          let foto = "";
          const fUrl = p.foto_url || p.foto;
          if (fUrl) {
            if (fUrl.startsWith("blob:") || fUrl.startsWith("http") || fUrl.startsWith("data:") || fUrl.startsWith("/src/") || fUrl.startsWith("/")) {
              foto = fUrl;
            } else {
              try {
                const { data: sData } = await supabase.storage
                  .from("product-images")
                  .createSignedUrl(fUrl, 60 * 60);
                foto = sData?.signedUrl || "";
              } catch {
                foto = "";
              }
            }
          }
          return {
            id: p.id,
            nome: p.nome,
            descricao: p.descricao || "",
            medidas: [p.largura, p.altura, p.comprimento].filter((v: any) => Number(v) > 0).join("x") + (p.largura ? " cm" : ""),
            valor: Number(p.custo_total) || 0,
            foto,
            foto_url: fUrl || "",
          };
        })
      );
      setProdutosList(resolved);
    }
  };

  const fetchClientes = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const [{ data: orcs }, { data: vds }] = await Promise.all([
      supabase.from("orcamentos").select("cliente_nome, cliente_telefone, cliente_email").eq("user_id", session.user.id),
      supabase.from("vendas").select("cliente_nome").eq("user_id", session.user.id),
    ]);
    const map = new Map<string, ClienteOption>();
    (orcs || []).forEach((o: any) => {
      const nome = (o.cliente_nome || "").trim();
      if (nome && !map.has(nome.toLowerCase())) {
        map.set(nome.toLowerCase(), { id: nome, nome, telefone: o.cliente_telefone || "", email: o.cliente_email || "" });
      }
    });
    (vds || []).forEach((v: any) => {
      const nome = (v.cliente_nome || "").trim();
      if (nome && !map.has(nome.toLowerCase())) {
        map.set(nome.toLowerCase(), { id: nome, nome, telefone: "", email: "" });
      }
    });
    setClientesList(Array.from(map.values()));
  };

  const checkPlanoUsuario = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    // Check subscription
    const { data: subData } = await supabase
      .from("subscriptions")
      .select("plano")
      .eq("user_id", session.user.id)
      .eq("status", "active")
      .maybeSingle();

    const isBasico = subData?.plano?.includes("Básico") || false;
    setIsPlanoBasico(isBasico);

    if (isBasico) {
      // Count this month's orçamentos
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const { count } = await supabase
        .from("orcamentos")
        .select("*", { count: "exact", head: true })
        .eq("user_id", session.user.id)
        .gte("created_at", startOfMonth.toISOString());

      const total = count || 0;
      setOrcamentosEsteMes(total);
      setLimiteAtingido(total >= LIMITE_ORCAMENTOS_BASICO);
    }
  };

  const fetchOrcamentos = async () => {
    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("orcamentos")
      .select("*")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false });

    if (error) {
      toast.error("Erro ao carregar orçamentos");
    } else {
      setOrcamentos(data || []);
    }
    setLoading(false);
  };

  const resetForm = () => {
    setFormData({
      produtoSelecionado: "",
      produtoFoto: "",
      clienteSelecionado: "",
      clienteNome: "",
      clienteTelefone: "",
      clienteEmail: "",
      descricao: "",
      medidas: "",
      cores: "",
      personalizacao: "",
      dataEntrega: "",
      formaPagamento: "",
      valorTotal: "0.00",
      observacoes: "",
    });
    setOrcamentoEditando(null);
  };

  const handleOpenDialog = () => {
    if (limiteAtingido) {
      toast.error("Você atingiu o limite de 50 orçamentos por mês do Plano Básico. Faça upgrade para o Plano Profissional para orçamentos ilimitados!");
      return;
    }
    resetForm();
    setIsDialogOpen(true);
  };

  const handleProdutoChange = (produtoId: string) => {
    const produto = produtosList.find(p => p.id === produtoId);
    if (produto) {
      setFormData({
        ...formData,
        produtoSelecionado: produtoId,
        produtoFoto: produto.foto || produto.foto_url || "",
        descricao: produto.descricao || produto.nome,
        medidas: produto.medidas,
        valorTotal: produto.valor.toFixed(2),
      });
    }
  };

  const handleClienteChange = (clienteId: string) => {
    const cliente = clientesList.find(c => c.id === clienteId);
    if (cliente) {
      setFormData({
        ...formData,
        clienteSelecionado: clienteId,
        clienteNome: cliente.nome,
        clienteTelefone: cliente.telefone,
        clienteEmail: cliente.email,
      });
    }
  };

  const getOrcamentoFoto = (orc: Orcamento | null): string => {
    if (!orc) return "";
    if (orc.foto_url) return orc.foto_url;
    const match = produtosList.find(
      (p) =>
        p.nome.toLowerCase() === (orc.descricao || "").toLowerCase() ||
        p.descricao.toLowerCase() === (orc.descricao || "").toLowerCase() ||
        (orc.descricao && orc.descricao.toLowerCase().includes(p.nome.toLowerCase()))
    );
    return match?.foto || match?.foto_url || "";
  };

  const handleSalvar = async () => {
    if (!formData.clienteNome.trim()) {
      toast.error("Selecione um cliente");
      return;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error("Você precisa estar logado");
      return;
    }

    if (orcamentoEditando) {
      const { error } = await supabase
        .from("orcamentos")
        .update({
          cliente_nome: formData.clienteNome,
          cliente_telefone: formData.clienteTelefone || null,
          cliente_email: formData.clienteEmail || null,
          descricao: formData.descricao || null,
          medidas: formData.medidas || null,
          cores: formData.cores || null,
          personalizacao: formData.personalizacao || null,
          data_entrega: formData.dataEntrega || null,
          forma_pagamento: formData.formaPagamento || null,
          valor_total: parseFloat(formData.valorTotal) || 0,
          observacoes: formData.observacoes || null,
          foto_url: formData.produtoFoto || null,
        })
        .eq("id", orcamentoEditando.id);

      if (error) {
        toast.error("Erro ao atualizar orçamento");
      } else {
        toast.success("Orçamento atualizado!");
        fetchOrcamentos();
      }
    } else {
      // Check limit again before insert
      if (isPlanoBasico && orcamentosEsteMes >= LIMITE_ORCAMENTOS_BASICO) {
        toast.error("Limite de 50 orçamentos atingido! Faça upgrade para continuar.");
        return;
      }

      const { error } = await supabase
        .from("orcamentos")
        .insert({
          user_id: session.user.id,
          cliente_nome: formData.clienteNome,
          cliente_telefone: formData.clienteTelefone || null,
          cliente_email: formData.clienteEmail || null,
          descricao: formData.descricao || null,
          medidas: formData.medidas || null,
          cores: formData.cores || null,
          personalizacao: formData.personalizacao || null,
          data_entrega: formData.dataEntrega || null,
          forma_pagamento: formData.formaPagamento || null,
          valor_total: parseFloat(formData.valorTotal) || 0,
          observacoes: formData.observacoes || null,
          foto_url: formData.produtoFoto || null,
        });

      if (error) {
        toast.error("Erro ao criar orçamento");
      } else {
        toast.success("Orçamento criado!");
        fetchOrcamentos();
        checkPlanoUsuario(); // Update count
      }
    }

    setIsDialogOpen(false);
    resetForm();
  };

  const handleEditar = (orcamento: Orcamento) => {
    setOrcamentoEditando(orcamento);
    const matchedFoto = orcamento.foto_url ||
      produtosList.find(
        (p) =>
          p.nome.toLowerCase() === (orcamento.descricao || "").toLowerCase() ||
          p.descricao.toLowerCase() === (orcamento.descricao || "").toLowerCase() ||
          (orcamento.descricao && orcamento.descricao.toLowerCase().includes(p.nome.toLowerCase()))
      )?.foto || "";

    setFormData({
      produtoSelecionado: "",
      produtoFoto: matchedFoto,
      clienteSelecionado: "",
      clienteNome: orcamento.cliente_nome,
      clienteTelefone: orcamento.cliente_telefone || "",
      clienteEmail: orcamento.cliente_email || "",
      descricao: orcamento.descricao || "",
      medidas: orcamento.medidas || "",
      cores: orcamento.cores || "",
      personalizacao: orcamento.personalizacao || "",
      dataEntrega: orcamento.data_entrega || "",
      formaPagamento: orcamento.forma_pagamento || "",
      valorTotal: orcamento.valor_total.toFixed(2),
      observacoes: orcamento.observacoes || "",
    });
    setIsDialogOpen(true);
  };

  const handleExcluir = async (id: string) => {
    const { error } = await supabase
      .from("orcamentos")
      .delete()
      .eq("id", id);

    if (error) {
      toast.error("Erro ao excluir orçamento");
    } else {
      toast.success("Orçamento excluído");
      fetchOrcamentos();
      checkPlanoUsuario(); // Update count
    }
  };

  const handleGerarPdf = (orcamento: Orcamento) => {
    setOrcamentoAtual(orcamento);
    setIsPdfDialogOpen(true);
  };

  const handleDownloadPdf = async () => {
    if (!orcamentoAtual || !pdfRef.current) return;
    const tId = toast.loading("Gerando PDF do orçamento...");

    try {
      await downloadElementAsPdf(
        pdfRef.current,
        `orcamento-${orcamentoAtual.cliente_nome.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}.pdf`,
        { targetWidthPx: 750 }
      );
      toast.dismiss(tId);
      toast.success("PDF baixado com sucesso!");
      return;
    } catch (err) {
      console.warn("html2canvas falhou, gerando PDF direto:", err);
    }

    // Fallback: geração direta via jsPDF
    try {
      const pdf = new jsPDF("p", "mm", "a4");
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(18);
      pdf.setTextColor(217, 107, 39);
      pdf.text(empresaConfig.nome, 15, 20);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.setTextColor(100, 100, 100);
      pdf.text(`CNPJ/CPF: ${empresaConfig.cnpj}`, 15, 27);
      pdf.text(empresaConfig.endereco, 15, 32);

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(14);
      pdf.setTextColor(30, 56, 54);
      pdf.text("ORÇAMENTO", 140, 20);
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text(`Data: ${formatDate(orcamentoAtual.created_at)}`, 140, 27);

      pdf.setDrawColor(200, 200, 200);
      pdf.line(15, 38, 195, 38);

      let y = 48;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.setTextColor(30, 56, 54);
      pdf.text("Dados do Cliente", 15, y);
      y += 7;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text(`Nome: ${orcamentoAtual.cliente_nome}`, 15, y);
      y += 6;
      pdf.text(`Telefone: ${orcamentoAtual.cliente_telefone || "-"}`, 15, y);
      y += 6;
      pdf.text(`E-mail: ${orcamentoAtual.cliente_email || "-"}`, 15, y);
      y += 10;

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text("Detalhes do Produto / Serviço", 15, y);
      y += 7;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text(`Descrição: ${orcamentoAtual.descricao || "-"}`, 15, y);
      y += 6;
      pdf.text(`Medidas: ${orcamentoAtual.medidas || "-"}`, 15, y);
      y += 6;
      pdf.text(`Cores: ${orcamentoAtual.cores || "-"}`, 15, y);
      if (orcamentoAtual.personalizacao) {
        y += 6;
        pdf.text(`Personalização: ${orcamentoAtual.personalizacao}`, 15, y);
      }
      y += 10;

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text("Condições", 15, y);
      y += 7;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text(`Data de Entrega: ${orcamentoAtual.data_entrega ? new Date(orcamentoAtual.data_entrega).toLocaleDateString("pt-BR") : "-"}`, 15, y);
      y += 6;
      pdf.text(`Forma de Pagamento: ${orcamentoAtual.forma_pagamento || "-"}`, 15, y);
      y += 12;

      // Valor Total box
      pdf.setFillColor(232, 245, 243);
      pdf.roundedRect(15, y, 180, 16, 3, 3, "F");
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.setTextColor(30, 56, 54);
      pdf.text("Valor Total:", 20, y + 10);
      pdf.setTextColor(217, 107, 39);
      pdf.setFontSize(14);
      pdf.text(`R$ ${formatCurrency(orcamentoAtual.valor_total)}`, 140, y + 10);
      y += 24;

      if (orcamentoAtual.observacoes) {
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(11);
        pdf.setTextColor(30, 56, 54);
        pdf.text("Observações:", 15, y);
        y += 6;
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(9);
        pdf.setTextColor(100, 100, 100);
        pdf.text(orcamentoAtual.observacoes, 15, y);
        y += 14;
      }

      pdf.line(15, y, 195, y);
      y += 8;
      pdf.setFontSize(8);
      pdf.setTextColor(130, 130, 130);
      pdf.text("Este orçamento é válido por 7 dias a partir da data de emissão.", 15, y);
      pdf.text("Obrigado pela preferência!", 15, y + 5);

      pdf.save(`orcamento-${orcamentoAtual.cliente_nome.toLowerCase().replace(/\s+/g, "-")}.pdf`);
      toast.dismiss(tId);
      toast.success("PDF gerado e baixado com sucesso!");
    } catch (e: any) {
      toast.dismiss(tId);
      toast.error("Erro ao gerar PDF: " + (e?.message || e));
    }
  };

  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("pt-BR");
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-[#1e3836]">Gerenciar Orçamentos</h2>
        <Button className="gap-2 bg-[#d96b27] hover:bg-[#c65d1d] text-white font-semibold rounded-xl px-5 py-2.5 shadow-sm" onClick={handleOpenDialog}>
          Novo Orçamento
        </Button>
      </div>

      {/* Limite warning for Plano Básico */}
      {isPlanoBasico && (
        <Card className={`${limiteAtingido ? 'border-red-400 bg-red-50' : 'border-amber-400 bg-amber-50'} rounded-2xl`}>
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className={`h-5 w-5 ${limiteAtingido ? 'text-red-600' : 'text-amber-600'}`} />
            <div>
              <p className={`font-medium ${limiteAtingido ? 'text-red-800' : 'text-amber-800'}`}>
                {limiteAtingido 
                  ? "Limite de orçamentos atingido!" 
                  : `Plano Básico: ${orcamentosEsteMes}/${LIMITE_ORCAMENTOS_BASICO} orçamentos este mês`
                }
              </p>
              {limiteAtingido && (
                <p className="text-red-700 text-sm">
                  Faça upgrade para o Plano Profissional para orçamentos ilimitados.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Lista de Orçamentos */}
      <div className="rounded-2xl border border-[#e2ebe3] bg-white overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-[#e2ede4] border-b border-[#d2e0d4]">
              <TableHead className="font-bold text-[#1e3836]">Data</TableHead>
              <TableHead className="font-bold text-[#1e3836]">Cliente</TableHead>
              <TableHead className="font-bold text-[#1e3836]">Descrição</TableHead>
              <TableHead className="font-bold text-[#1e3836]">Total</TableHead>
              <TableHead className="text-right font-bold text-[#1e3836]">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                  Carregando...
                </TableCell>
              </TableRow>
            ) : orcamentos.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                  Nenhum orçamento cadastrado
                </TableCell>
              </TableRow>
            ) : (
              orcamentos.map((orc) => (
                <TableRow key={orc.id}>
                  <TableCell>{formatDate(orc.created_at)}</TableCell>
                  <TableCell className="font-semibold">{orc.cliente_nome.toUpperCase()}</TableCell>
                  <TableCell className="text-muted-foreground max-w-md truncate">
                    {orc.descricao?.toUpperCase() || "-"}
                  </TableCell>
                  <TableCell className="font-semibold">R$ {formatCurrency(orc.valor_total)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-2 justify-end">
                      <Button 
                        size="sm" 
                        className="bg-[#5a7a6b] hover:bg-[#4a6a5b] text-white gap-1"
                        onClick={() => handleGerarPdf(orc)}
                      >
                        <Download className="h-4 w-4" />
                        PDF
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleEditar(orc)}
                      >
                        Editar
                      </Button>
                      <Button 
                        size="sm" 
                        className="bg-destructive hover:bg-destructive/90 text-white"
                        onClick={() => handleExcluir(orc.id)}
                      >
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

      {/* Dialog de Novo/Editar Orçamento */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[550px] bg-[#eaf3ed] border border-[#cedbcf] rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto text-[#1e3836]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-[#1e3836]">
              {orcamentoEditando ? "Editar Orçamento" : "Novo Orçamento"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Puxar Dados de Produto */}
            <div className="bg-[#f5f0e8] p-4 rounded-lg space-y-3">
              <Label className="font-semibold text-[#1e3836]">Puxar Dados de um Produto Cadastrado</Label>
              <Select value={formData.produtoSelecionado} onValueChange={handleProdutoChange}>
                <SelectTrigger className="bg-white border-gray-300">
                  <SelectValue placeholder="Selecione um produto..." />
                </SelectTrigger>
                <SelectContent>
                  {produtosList.map((produto) => (
                    <SelectItem key={produto.id} value={produto.id}>
                      {produto.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-primary">Isso vai preencher automaticamente a foto, descrição, medidas e valor sugerido</p>

              {formData.produtoFoto ? (
                <div className="flex items-center gap-3 p-2.5 bg-white border border-[#cedbcf] rounded-xl mt-2">
                  <img
                    src={formData.produtoFoto}
                    alt="Foto do Produto"
                    className="w-14 h-14 object-contain rounded-lg border bg-[#fafafa] shrink-0"
                  />
                  <div className="flex-1 text-xs">
                    <p className="font-semibold text-[#1e3836]">Foto do produto vinculada</p>
                    <p className="text-[#607d7b]">Aparecerá no PDF e no relatório do orçamento.</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setFormData({ ...formData, produtoFoto: "" })}
                    className="text-destructive text-xs hover:bg-destructive/10 h-8 px-2"
                  >
                    Remover
                  </Button>
                </div>
              ) : (
                <div className="pt-1">
                  <Label className="text-xs text-[#1e3836] font-medium">Ou adicione uma foto para este orçamento:</Label>
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onloadend = () => {
                          if (typeof reader.result === "string") {
                            setFormData((prev) => ({ ...prev, produtoFoto: reader.result as string }));
                          }
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                    className="bg-white border-gray-300 text-xs mt-1 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:bg-[#e2ede4] file:text-[#1e3836]"
                  />
                </div>
              )}
            </div>

            {/* Cliente */}
            <div className="space-y-2">
              <Label>Cliente</Label>
              <Select value={formData.clienteSelecionado} onValueChange={handleClienteChange}>
                <SelectTrigger className="bg-white border-gray-300">
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {clientesList.map((cliente) => (
                    <SelectItem key={cliente.id} value={cliente.id}>
                      {cliente.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Telefone / Email */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Telefone</Label>
                <Input
                  value={formData.clienteTelefone}
                  onChange={(e) => setFormData({ ...formData, clienteTelefone: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
              <div className="space-y-2">
                <Label>E-mail</Label>
                <Input
                  value={formData.clienteEmail}
                  onChange={(e) => setFormData({ ...formData, clienteEmail: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
            </div>

            {/* Descrição */}
            <div className="space-y-2">
              <Label>Descrição do Produto/Serviço</Label>
              <Textarea
                value={formData.descricao}
                onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                className="bg-white border-gray-300"
              />
            </div>

            {/* Medidas / Cores */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Medidas</Label>
                <Input
                  placeholder="Ex: 42×42 cm"
                  value={formData.medidas}
                  onChange={(e) => setFormData({ ...formData, medidas: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
              <div className="space-y-2">
                <Label>Cores</Label>
                <Input
                  placeholder="Ex: rosa"
                  value={formData.cores}
                  onChange={(e) => setFormData({ ...formData, cores: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
            </div>

            {/* Personalização */}
            <div className="space-y-2">
              <Label>Personalização</Label>
              <Textarea
                placeholder="Detalhes da personalização..."
                value={formData.personalizacao}
                onChange={(e) => setFormData({ ...formData, personalizacao: e.target.value })}
                className="bg-white border-gray-300"
              />
            </div>

            {/* Data Entrega / Forma Pagamento */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Data de Entrega Desejada</Label>
                <Input
                  type="date"
                  value={formData.dataEntrega}
                  onChange={(e) => setFormData({ ...formData, dataEntrega: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
              <div className="space-y-2">
                <Label>Forma de Pagamento</Label>
                <Input
                  placeholder="Ex: dinheiro, PIX"
                  value={formData.formaPagamento}
                  onChange={(e) => setFormData({ ...formData, formaPagamento: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
            </div>

            {/* Valor Total */}
            <div className="space-y-2">
              <Label>Valor Total do Orçamento (R$)</Label>
              <Input
                type="number"
                step="0.01"
                value={formData.valorTotal}
                onChange={(e) => setFormData({ ...formData, valorTotal: e.target.value })}
                className="bg-white border-gray-300"
              />
            </div>

            {/* Observações */}
            <div className="space-y-2">
              <Label>Observações</Label>
              <Textarea
                placeholder="Observações adicionais..."
                value={formData.observacoes}
                onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                className="bg-white border-gray-300"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSalvar}>Salvar Orçamento</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de PDF */}
      <Dialog open={isPdfDialogOpen} onOpenChange={setIsPdfDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between pr-8">
              <DialogTitle className="text-xl font-bold !text-[#1e3836]">
                Visualizar Orçamento
              </DialogTitle>
              <Button
                onClick={handleDownloadPdf}
                className="bg-[#d96b27] hover:bg-[#c65d1d] text-white font-bold px-4 py-2 rounded-xl shadow-md cursor-pointer flex items-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                <Download className="h-4 w-4" />
                Baixar PDF
              </Button>
            </div>
          </DialogHeader>

          {orcamentoAtual && (
            <div ref={pdfRef} className="bg-white p-8 space-y-6">
              {/* Cabeçalho */}
              <div className="flex items-start gap-4 border-b border-gray-300 pb-4">
                <img src={logo} alt="Logo" className="w-20 h-20 object-contain" />
                <div className="flex-1">
                  <h1 className="text-2xl font-bold text-primary">{empresaConfig.nome}</h1>
                  <p className="text-sm text-muted-foreground">CNPJ/CPF: {empresaConfig.cnpj}</p>
                  <p className="text-sm text-muted-foreground">{empresaConfig.endereco}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-primary">ORÇAMENTO</p>
                  <p className="text-sm text-muted-foreground">
                    Data: {formatDate(orcamentoAtual.created_at)}
                  </p>
                </div>
              </div>

              {/* Dados do Cliente */}
              <div className="space-y-2">
                <h3 className="font-semibold text-lg border-b pb-1">Dados do Cliente</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Nome:</span> {orcamentoAtual.cliente_nome}
                  </div>
                  <div>
                    <span className="font-medium">Telefone:</span> {orcamentoAtual.cliente_telefone || "-"}
                  </div>
                  <div className="col-span-2">
                    <span className="font-medium">E-mail:</span> {orcamentoAtual.cliente_email || "-"}
                  </div>
                </div>
              </div>

              {/* Detalhes do Produto */}
              {(() => {
                const foto = getOrcamentoFoto(orcamentoAtual);
                return (
                  <div className="space-y-2">
                    <h3 className="font-semibold text-lg border-b pb-1 text-[#1e3836]">Detalhes do Produto/Serviço</h3>
                    <div className="flex flex-col sm:flex-row gap-4 items-start pt-1">
                      {foto ? (
                        <div className="shrink-0 bg-white border border-gray-200 rounded-xl p-1.5 shadow-sm">
                          <img
                            src={foto}
                            alt="Foto do Produto"
                            crossOrigin="anonymous"
                            style={{ width: "120px", height: "120px", objectFit: "contain", display: "block" }}
                            className="rounded-lg bg-[#fafafa]"
                          />
                        </div>
                      ) : null}
                      <div className="flex-1 space-y-2 text-sm w-full">
                        <div>
                          <span className="font-semibold text-[#1e3836]">Descrição:</span> {orcamentoAtual.descricao || "-"}
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <span className="font-semibold text-[#1e3836]">Medidas:</span> {orcamentoAtual.medidas || "-"}
                          </div>
                          <div>
                            <span className="font-semibold text-[#1e3836]">Cores:</span> {orcamentoAtual.cores || "-"}
                          </div>
                        </div>
                        {orcamentoAtual.personalizacao && (
                          <div>
                            <span className="font-semibold text-[#1e3836]">Personalização:</span> {orcamentoAtual.personalizacao}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Condições */}
              <div className="space-y-2">
                <h3 className="font-semibold text-lg border-b pb-1">Condições</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Data de Entrega:</span>{" "}
                    {orcamentoAtual.data_entrega 
                      ? new Date(orcamentoAtual.data_entrega).toLocaleDateString("pt-BR") 
                      : "-"}
                  </div>
                  <div>
                    <span className="font-medium">Forma de Pagamento:</span> {orcamentoAtual.forma_pagamento || "-"}
                  </div>
                </div>
              </div>

              {/* Valor Total */}
              <div className="bg-[#e8f5f3] p-4 rounded-lg">
                <div className="flex justify-between items-center">
                  <span className="text-lg font-semibold">Valor Total:</span>
                  <span className="text-2xl font-bold text-primary">
                    R$ {formatCurrency(orcamentoAtual.valor_total)}
                  </span>
                </div>
              </div>

              {/* Observações */}
              {orcamentoAtual.observacoes && (
                <div className="space-y-2">
                  <h3 className="font-semibold text-lg border-b pb-1">Observações</h3>
                  <p className="text-sm text-muted-foreground">{orcamentoAtual.observacoes}</p>
                </div>
              )}

              {/* Rodapé */}
              <div className="border-t pt-4 text-center text-xs text-muted-foreground">
                <p>Este orçamento é válido por 7 dias a partir da data de emissão.</p>
                <p className="mt-2">Obrigado pela preferência!</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
