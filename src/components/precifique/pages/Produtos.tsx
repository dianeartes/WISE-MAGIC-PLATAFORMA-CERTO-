import { useState, useEffect } from "react";
import { supabase } from "@/components/precifique/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/precifique/components/ui/card";
import { Button } from "@/components/precifique/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/precifique/components/ui/dialog";
import { Input } from "@/components/precifique/components/ui/input";
import { Label } from "@/components/precifique/components/ui/label";
import { Textarea } from "@/components/precifique/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/precifique/components/ui/select";
import { Plus, Trash2 } from "lucide-react";
import { ProductCard } from "@/components/precifique/components/produtos/ProductCard";
import { PrecificarVenderDialog } from "@/components/precifique/components/produtos/PrecificarVenderDialog";
import { RelatorioDialog } from "@/components/precifique/components/produtos/RelatorioDialog";
import { InfoDialog } from "@/components/precifique/components/produtos/InfoDialog";
import { Produto, Material, Componente } from "@/components/precifique/types/produto";
import { lerImportacaoPendente, descartarImportacaoPendente, importarDoCostura } from "@/components/precifique/lib/importarDoCostura";
import { toast } from "sonner";

const db = supabase as any;

export default function Produtos() {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [materiaisDisponiveis, setMateriaisDisponiveis] = useState<Material[]>([]);
  const [loadingProdutos, setLoadingProdutos] = useState(true);

  const getUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) toast.error("Você precisa estar logado para salvar produtos");
    return user;
  };

  const getFotoAssinada = async (fotoPath?: string | null) => {
    if (!fotoPath) return "";
    if (fotoPath.startsWith("blob:") || fotoPath.startsWith("http")) return fotoPath;

    const { data } = await supabase.storage
      .from("product-images")
      .createSignedUrl(fotoPath, 60 * 60);

    return data?.signedUrl || "";
  };

  const mapProduto = async (row: any): Promise<Produto> => {
    const componentes = Array.isArray(row.componentes) ? row.componentes : [];

    return {
      id: row.id,
      nome: row.nome,
      descricao: row.descricao || "",
      horasProd: Number(row.horas_prod) || 0,
      comprimento: Number(row.comprimento) || 0,
      largura: Number(row.largura) || 0,
      altura: Number(row.altura) || 0,
      peso: Number(row.peso) || 0,
      foto: await getFotoAssinada(row.foto_url),
      fotoPath: row.foto_url || "",
      componentes: componentes.map((comp: any) => ({
        id: Number(comp.id),
        materialId: String(comp.materialId),
        materialNome: String(comp.materialNome),
        quantidade: Number(comp.quantidade) || 0,
        unidade: typeof comp.unidade === "string" ? comp.unidade : undefined,
        custoUnitario: Number(comp.custoUnitario) || 0,
        custoTotal: Number(comp.custoTotal) || 0,
      })),
      custoTotal: Number(row.custo_total) || 0,
    };
  };

  const uploadFotoProduto = async (userId: string, produtoId: string, foto: File) => {
    const extensao = foto.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${userId}/${produtoId}-${Date.now()}.${extensao}`;
    const { error } = await supabase.storage.from("product-images").upload(path, foto, { upsert: true });
    if (error) throw error;
    return path;
  };

  const salvarProdutoNoBanco = async (produto: Produto) => {
    // Nunca gravar URL temporária (blob:) como foto: ela morre ao recarregar
    // a página e a foto some. Só vale o caminho do armazenamento.
    const fotoCandidata = produto.fotoPath || produto.foto || "";
    const finalFotoUrl =
      produto.foto === "" || fotoCandidata.startsWith("blob:")
        ? ""
        : fotoCandidata;
    const { error } = await db
      .from("produtos")
      .update({
        nome: produto.nome,
        descricao: produto.descricao,
        horas_prod: produto.horasProd,
        comprimento: produto.comprimento,
        largura: produto.largura,
        altura: produto.altura,
        peso: produto.peso,
        foto_url: finalFotoUrl,
        componentes: produto.componentes,
        custo_total: produto.custoTotal,
      })
      .eq("id", produto.id);

    if (error) throw error;
  };

  const loadMateriais = async () => {
    const user = await getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from("materiais")
      .select("id, nome, tipo, custo_calculado, unidade")
      .eq("user_id", user.id)
      .order("nome");

    if (error) {
      toast.error("Erro ao carregar materiais");
      return;
    }

    setMateriaisDisponiveis(
      (data || []).map((m: any) => ({
        id: m.id,
        nome: m.nome,
        tipo: m.tipo,
        custoCalculado: Number(m.custo_calculado),
        unidade: m.unidade,
      }))
    );
  };

  const loadProdutos = async () => {
    setLoadingProdutos(true);
    const user = await getUser();
    if (!user) {
      setLoadingProdutos(false);
      return;
    }

    const { data, error } = await db
      .from("produtos")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      toast.error("Erro ao carregar produtos");
    } else {
      setProdutos(await Promise.all((data || []).map(mapProduto)));
    }

    setLoadingProdutos(false);
  };

  useEffect(() => {
    const init = async () => {
      await loadMateriais();
      await loadProdutos();
      // Entrega do Magic Costura: a peça calculada chega como um produto
      // novo, com os materiais nas quantidades certas. Abre direto a tela
      // de componentes para a pessoa colocar o preço de cada material.
      const pendente = lerImportacaoPendente();
      if (!pendente) return;
      try {
        const resultado = await importarDoCostura(pendente);
        descartarImportacaoPendente();
        if (!resultado) return; // entrega de outra conta: descarta sem importar
        const produto = await mapProduto(resultado.produto);
        setProdutos((prev) => [produto, ...prev.filter((p) => p.id !== produto.id)]);
        setProdutoAtual(produto);
        setIsComponentesDialogOpen(true);
        toast.success(
          `Materiais de "${pendente.produtoNome}" chegaram do Magic Costura. Coloque o preço de cada material para precificar.`,
        );
      } catch (error) {
        console.error("Erro ao importar materiais do Costura:", error);
        descartarImportacaoPendente();
        toast.error("Não deu certo trazer os materiais do Costura. Toque no botão de novo no Magic Costura.");
      }
    };
    init();
  }, []);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isComponentesDialogOpen, setIsComponentesDialogOpen] = useState(false);
  const [isCalculadoraOpen, setIsCalculadoraOpen] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [isPrecificarOpen, setIsPrecificarOpen] = useState(false);
  const [isRelatorioOpen, setIsRelatorioOpen] = useState(false);
  const [margemEscolhida, setMargemEscolhida] = useState<number>(100);
  
  const [produtoAtual, setProdutoAtual] = useState<Produto | null>(null);
  const [materialSelecionado, setMaterialSelecionado] = useState<Material | null>(null);
  const [quantidade, setQuantidade] = useState("");
  
  const [calcComprimento, setCalcComprimento] = useState("");
  const [calcLargura, setCalcLargura] = useState("");

  const [formData, setFormData] = useState({
    nome: "",
    descricao: "",
    horasProd: "0",
    comprimento: "",
    largura: "",
    altura: "",
    peso: "",
    foto: null as File | null,
  });

  const resetForm = () => {
    setFormData({
      nome: "",
      descricao: "",
      horasProd: "0",
      comprimento: "",
      largura: "",
      altura: "",
      peso: "",
      foto: null,
    });
  };

  const handleOpenDialog = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const handleSalvarProduto = async () => {
    if (!formData.nome.trim()) return;

    const user = await getUser();
    if (!user) return;

    try {
      const produtoId = crypto.randomUUID();
      const fotoPath = formData.foto ? await uploadFotoProduto(user.id, produtoId, formData.foto) : "";

      const { data, error } = await db
        .from("produtos")
        .insert({
          id: produtoId,
          user_id: user.id,
          nome: formData.nome.trim(),
          descricao: formData.descricao,
          horas_prod: parseFloat(formData.horasProd) || 0,
          comprimento: parseFloat(formData.comprimento) || 0,
          largura: parseFloat(formData.largura) || 0,
          altura: parseFloat(formData.altura) || 0,
          peso: parseFloat(formData.peso) || 0,
          foto_url: fotoPath,
          componentes: [],
          custo_total: 0,
        })
        .select("*")
        .single();

      if (error) throw error;

      const novoProduto = await mapProduto(data);

      setProdutos([novoProduto, ...produtos]);
      setIsDialogOpen(false);
      resetForm();
      setProdutoAtual(novoProduto);
      setIsComponentesDialogOpen(true);
      toast.success("Produto salvo!");
    } catch (error) {
      console.error("Erro ao salvar produto:", error);
      toast.error(
        "Erro ao salvar produto" +
          (error instanceof Error && error.message ? ": " + error.message : "")
      );
    }
  };

  const handleAdicionarComponente = async () => {
    if (!materialSelecionado || !quantidade || !produtoAtual) return;

    const qtd = parseFloat(quantidade);
    const custoTotal = qtd * materialSelecionado.custoCalculado;

    const novoComponente: Componente = {
      id: Date.now(),
      materialId: materialSelecionado.id,
      materialNome: materialSelecionado.nome,
      quantidade: qtd,
      unidade: materialSelecionado.unidade,
      custoUnitario: materialSelecionado.custoCalculado,
      custoTotal: custoTotal,
    };

    const produtoAtualizado = {
      ...produtoAtual,
      componentes: [...produtoAtual.componentes, novoComponente],
      custoTotal: produtoAtual.custoTotal + custoTotal,
    };

    try {
      await salvarProdutoNoBanco(produtoAtualizado);
      setProdutoAtual(produtoAtualizado);
      setProdutos(produtos.map(p => p.id === produtoAtual.id ? produtoAtualizado : p));
      setMaterialSelecionado(null);
      setQuantidade("");
      toast.success("Componente salvo!");
    } catch (error) {
      console.error("Erro ao salvar componente:", error);
      toast.error(
        "Erro ao salvar componente" +
          (error instanceof Error && error.message ? ": " + error.message : "")
      );
    }
  };

  const handleRemoverComponente = async (componenteId: number) => {
    if (!produtoAtual) return;

    const componente = produtoAtual.componentes.find(c => c.id === componenteId);
    if (!componente) return;

    const produtoAtualizado = {
      ...produtoAtual,
      componentes: produtoAtual.componentes.filter(c => c.id !== componenteId),
      custoTotal: produtoAtual.custoTotal - componente.custoTotal,
    };

    try {
      await salvarProdutoNoBanco(produtoAtualizado);
      setProdutoAtual(produtoAtualizado);
      setProdutos(produtos.map(p => p.id === produtoAtual.id ? produtoAtualizado : p));
      toast.success("Componente removido!");
    } catch (error) {
      console.error("Erro ao remover componente:", error);
      toast.error(
        "Erro ao remover componente" +
          (error instanceof Error && error.message ? ": " + error.message : "")
      );
    }
  };

  // Preço unitário do material dentro do produto: é aqui que a pessoa
  // preenche o preço dos materiais que vieram do Magic Costura (o Costura
  // não tem valor). O total do componente e do produto recalculam sozinhos.
  const handleEditarPrecoComponente = async (componenteId: number, novoPreco: number) => {
    if (!produtoAtual) return;
    const preco = Math.max(0, novoPreco || 0);
    const componentes = produtoAtual.componentes.map(c =>
      c.id === componenteId ? { ...c, custoUnitario: preco, custoTotal: c.quantidade * preco } : c
    );
    const produtoAtualizado = {
      ...produtoAtual,
      componentes,
      custoTotal: componentes.reduce((acc, c) => acc + c.custoTotal, 0),
    };

    try {
      await salvarProdutoNoBanco(produtoAtualizado);
      setProdutoAtual(produtoAtualizado);
      setProdutos(produtos.map(p => p.id === produtoAtual.id ? produtoAtualizado : p));
    } catch (error) {
      console.error("Erro ao salvar preço do componente:", error);
      toast.error("Erro ao salvar o preço");
    }
  };

  const handleAbrirCalculadora = () => {
    setCalcComprimento("");
    setCalcLargura("");
    setIsCalculadoraOpen(true);
  };

  const handleUsarQuantidadeCalculada = () => {
    const comp = parseFloat(calcComprimento) || 0;
    const larg = parseFloat(calcLargura) || 0;
    if (comp > 0 && larg > 0) {
      const areaM2 = (comp * larg) / 10000;
      setQuantidade(areaM2.toFixed(4));
    }
    setIsCalculadoraOpen(false);
  };

  const handleExcluir = async (id: string) => {
    const produto = produtos.find(p => p.id === id);
    const nome = produto?.nome || "este produto";

    if (!window.confirm(`Tem certeza que deseja excluir o produto "${nome}"? Esta ação não pode ser desfeita.`)) {
      return;
    }

    const { error } = await db.from("produtos").delete().eq("id", id);

    if (error) {
      toast.error("Erro ao excluir produto");
      return;
    }

    if (produto?.fotoPath) {
      try {
        await supabase.storage.from("product-images").remove([produto.fotoPath]);
      } catch {
        // ignore
      }
    }

    setProdutos(prev => prev.filter(p => p.id !== id));
    toast.success("Produto excluído com sucesso!");
  };

  const handleInfo = (produto: Produto) => {
    setProdutoAtual(produto);
    setIsInfoOpen(true);
  };

  const handleSaveProduto = async (produtoAtualizado: Produto) => {
    const user = await getUser();
    if (!user) return;

    try {
      let produtoParaSalvar = produtoAtualizado;

      if (produtoAtualizado.fotoFile) {
        // Apaga a foto antiga antes de subir a nova, para não acumular
        // arquivos órfãos ocupando o armazenamento do navegador.
        if (produtoAtualizado.fotoPath) {
          try {
            await supabase.storage.from("product-images").remove([produtoAtualizado.fotoPath]);
          } catch {
            // ignore
          }
        }
        const fotoPath = await uploadFotoProduto(user.id, produtoAtualizado.id, produtoAtualizado.fotoFile);
        const foto = await getFotoAssinada(fotoPath);
        produtoParaSalvar = { ...produtoAtualizado, foto, fotoPath, fotoFile: null };
      } else if (produtoAtualizado.foto === "") {
        produtoParaSalvar = { ...produtoAtualizado, foto: "", fotoPath: "", fotoFile: null };
      }

      await salvarProdutoNoBanco(produtoParaSalvar);
      setProdutoAtual(produtoParaSalvar);
      setProdutos(prev => prev.map(p => p.id === produtoParaSalvar.id ? produtoParaSalvar : p));
      toast.success("Produto atualizado com sucesso!");
    } catch (error) {
      console.error("Erro ao atualizar produto:", error);
      toast.error(
        "Erro ao atualizar produto" +
          (error instanceof Error && error.message ? ": " + error.message : "")
      );
    }
  };

  const handleEditarComponentes = (produto: Produto) => {
    setProdutoAtual(produto);
    setIsComponentesDialogOpen(true);
  };

  const handlePrecificar = (produto: Produto) => {
    setProdutoAtual(produto);
    setIsPrecificarOpen(true);
  };

  const handleRelatorio = (produto: Produto) => {
    setProdutoAtual(produto);
    setIsRelatorioOpen(true);
  };

  const handleVenda = async (venda: any) => {
    if (typeof venda?.margemLucro === "number") {
      setMargemEscolhida(venda.margemLucro);
    }
    const user = await getUser();
    if (!user) return;
    const { error } = await db.from("vendas").insert({
      user_id: user.id,
      produto_id: venda.produtoId ?? null,
      produto_nome: venda.produtoNome ?? "",
      cliente_nome: venda.cliente ?? "",
      quantidade: venda.quantidade ?? 1,
      valor_total: venda.valorTotal ?? 0,
      custo_total: venda.custoTotal ?? 0,
      lucro: venda.lucro ?? 0,
      margem_lucro: venda.margemLucro ?? null,
      forma_pagamento: venda.formaPagamento ?? "",
      status_pagamento: "Pago",
    });
    if (error) {
      console.error(error);
      toast.error("Erro ao registrar venda: " + error.message);
    } else {
      toast.success("Venda registrada com sucesso!");
    }
  };

  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const tipoNormalizado = materialSelecionado?.tipo
    ?.toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") || "";
  const materialUsaArea = !!materialSelecionado && (
    tipoNormalizado.includes("area") || tipoNormalizado.includes("sublima")
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-[#1e3836]">Produtos</h2>
        <Button className="gap-2 bg-[#d96b27] hover:bg-[#c65d1d] text-white font-semibold rounded-xl px-5 py-2.5 shadow-sm" onClick={handleOpenDialog}>
          <Plus className="h-4 w-4" />
          Novo Produto
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Produtos Cadastrados</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingProdutos ? (
            <div className="text-center py-12 text-muted-foreground">
              <p>Carregando produtos...</p>
            </div>
          ) : produtos.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p>Nenhum produto cadastrado</p>
              <p className="text-sm mt-1">Clique em "Novo Produto" para começar</p>
            </div>
          ) : (
            <div className="space-y-3">
              {produtos.map((produto) => (
                <ProductCard
                  key={produto.id}
                  produto={produto}
                  onInfo={() => handleInfo(produto)}
                  onComponentes={() => handleEditarComponentes(produto)}
                  onRelatorio={() => handleRelatorio(produto)}
                  onPrecificar={() => handlePrecificar(produto)}
                  onExcluir={() => handleExcluir(produto.id)}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog de Novo Produto */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[550px] bg-[#e8f5f3] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold !text-black">Novo Produto</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nome do Produto</Label>
              <Input
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                className="bg-white border-gray-300"
              />
            </div>

            <div className="space-y-2">
              <Label>Descrição</Label>
              <Textarea
                value={formData.descricao}
                onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                className="bg-white border-gray-300"
              />
            </div>

            <div className="grid grid-cols-4 gap-3">
              <div className="space-y-2">
                <Label>Horas Prod.</Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={formData.horasProd}
                  onChange={(e) => setFormData({ ...formData, horasProd: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
              <div className="space-y-2">
                <Label>Compr. (cm)</Label>
                <Input
                  type="number"
                  placeholder="Ex: 30"
                  value={formData.comprimento}
                  onChange={(e) => setFormData({ ...formData, comprimento: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
              <div className="space-y-2">
                <Label>Largura (cm)</Label>
                <Input
                  type="number"
                  placeholder="Ex: 20"
                  value={formData.largura}
                  onChange={(e) => setFormData({ ...formData, largura: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
              <div className="space-y-2">
                <Label>Altura (cm)</Label>
                <Input
                  type="number"
                  placeholder="Ex: 10"
                  value={formData.altura}
                  onChange={(e) => setFormData({ ...formData, altura: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Peso (g)</Label>
              <Input
                type="number"
                placeholder="Ex: 150"
                value={formData.peso}
                onChange={(e) => setFormData({ ...formData, peso: e.target.value })}
                className="bg-white border-gray-300"
              />
            </div>

            <div className="space-y-2">
              <Label>Foto do Produto</Label>
              {formData.foto ? (
                <div className="flex items-center gap-3 p-2.5 bg-white rounded-xl border border-gray-200">
                  <img
                    src={URL.createObjectURL(formData.foto)}
                    alt="Prévia da foto"
                    className="w-16 h-16 object-contain rounded-lg border border-gray-200 bg-gray-50 shrink-0"
                  />
                  <div className="flex-1 space-y-1">
                    <p className="text-xs font-semibold text-gray-700 truncate">{formData.foto.name}</p>
                    <p className="text-[11px] lg:text-sm text-gray-500">Foto selecionada para o produto.</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setFormData({ ...formData, foto: null })}
                      className="border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700 h-7 text-xs font-bold gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remover / Trocar Foto
                    </Button>
                  </div>
                </div>
              ) : (
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setFormData({ ...formData, foto: e.target.files?.[0] || null })}
                  className="cursor-pointer bg-white border-gray-300"
                />
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSalvarProduto}>Salvar e Add Materiais</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Editar Componentes */}
      <Dialog open={isComponentesDialogOpen} onOpenChange={setIsComponentesDialogOpen}>
        <DialogContent className="sm:max-w-[500px] bg-[#e8f5f3] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold !text-black">
              Editar Componentes de <span className="text-primary">{produtoAtual?.nome}</span>
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="flex gap-3 items-end">
              <div className="flex-1 space-y-2">
                <Label>Material</Label>
                <Select 
                  value={materialSelecionado?.id || ""} 
                  onValueChange={(value) => {
                    const material = materiaisDisponiveis.find(m => m.id === value);
                    setMaterialSelecionado(material || null);
                    setQuantidade("");
                  }}
                >
                  <SelectTrigger className="bg-white border-gray-300">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {materiaisDisponiveis.length === 0 ? (
                      <div className="px-3 py-2 text-sm text-muted-foreground">Nenhum material cadastrado</div>
                    ) : materiaisDisponiveis.map((material) => (
                      <SelectItem key={material.id} value={material.id}>
                        {material.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="w-24 space-y-2">
                <Label>Quantidade</Label>
                <Input
                  type="number"
                  step="0.0001"
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                  className="bg-white border-gray-300"
                />
              </div>
              <Button onClick={handleAdicionarComponente}>Adicionar</Button>
            </div>

            {materialUsaArea && (
              <Button 
                variant="default" 
                className="w-full"
                onClick={handleAbrirCalculadora}
              >
                Calcular Corte (Área)
              </Button>
            )}

            <div className="mt-4">
              {produtoAtual?.componentes.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Nenhum componente.</p>
              ) : (
                <div className="space-y-2">
                  {produtoAtual?.componentes.map((comp) => (
                    <div key={comp.id} className="flex justify-between items-start bg-white p-3 rounded-lg border border-gray-200">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium !text-black">{comp.materialNome}</p>
                        <p className="text-sm text-gray-500">{comp.quantidade}{comp.unidade ? ` ${comp.unidade}` : ""} x R$ {formatCurrency(comp.custoUnitario)}</p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <Label className="text-xs shrink-0">Preço por {comp.unidade || "unidade"} (R$)</Label>
                          <Input
                            type="number"
                            min={0}
                            step={0.01}
                            aria-label={`Preço unitário de ${comp.materialNome}`}
                            defaultValue={comp.custoUnitario}
                            onBlur={(e) => handleEditarPrecoComponente(comp.id, parseFloat(e.target.value) || 0)}
                            className="h-8 w-28 bg-white border-gray-300"
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-semibold text-primary">R$ {formatCurrency(comp.custoTotal)}</span>
                        <Button variant="ghost" size="icon" onClick={() => handleRemoverComponente(comp.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsComponentesDialogOpen(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Calculadora de Área */}
      <Dialog open={isCalculadoraOpen} onOpenChange={setIsCalculadoraOpen}>
        <DialogContent className="sm:max-w-[400px] bg-[#e8f5f3] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold !text-black">Calcular Corte (Área)</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <p className="text-sm text-gray-600">
              Calcule a quantidade (m²) e o custo de um pedaço de material.
            </p>

            <div className="space-y-2">
              <Label>Material Selecionado</Label>
              <div className="p-3 bg-white border border-gray-200 rounded-lg">
                <p className="font-medium !text-black">{materialSelecionado?.nome}</p>
                <p className="text-sm text-gray-500">Custo base: R$ {formatCurrency(materialSelecionado?.custoCalculado || 0)} / m²</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Comprimento (cm)</Label>
                <Input
                  type="number"
                  value={calcComprimento}
                  onChange={(e) => setCalcComprimento(e.target.value)}
                  className="bg-white border-gray-300"
                />
              </div>
              <div className="space-y-2">
                <Label>Largura (cm)</Label>
                <Input
                  type="number"
                  value={calcLargura}
                  onChange={(e) => setCalcLargura(e.target.value)}
                  className="bg-white border-gray-300"
                />
              </div>
            </div>

            {calcComprimento && calcLargura && (
              <div className="bg-muted p-3 rounded-lg text-center">
                <p className="text-sm text-gray-600">Área calculada</p>
                <p className="text-xl font-bold text-primary">
                  {((parseFloat(calcComprimento) * parseFloat(calcLargura)) / 10000).toFixed(4)} m²
                </p>
                <p className="text-sm text-gray-500">
                  Custo: R$ {formatCurrency(((parseFloat(calcComprimento) * parseFloat(calcLargura)) / 10000) * (materialSelecionado?.custoCalculado || 0))}
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCalculadoraOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleUsarQuantidadeCalculada}>
              Usar Quantidade (m²)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <InfoDialog 
        produto={produtoAtual} 
        open={isInfoOpen} 
        onOpenChange={setIsInfoOpen}
        onSave={handleSaveProduto}
        onExcluir={handleExcluir}
      />
      
      <PrecificarVenderDialog 
        produto={produtoAtual} 
        open={isPrecificarOpen} 
        onOpenChange={setIsPrecificarOpen}
        onVenda={handleVenda}
      />
      
      <RelatorioDialog 
        produto={produtoAtual} 
        open={isRelatorioOpen} 
        onOpenChange={setIsRelatorioOpen}
        margem={margemEscolhida}
      />
    </div>
  );
}
