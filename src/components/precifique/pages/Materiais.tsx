import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/precifique/components/ui/card";
import { Button } from "@/components/precifique/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/precifique/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/precifique/components/ui/dialog";
import { Input } from "@/components/precifique/components/ui/input";
import { Label } from "@/components/precifique/components/ui/label";
import { Textarea } from "@/components/precifique/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/precifique/components/ui/select";
import { Plus, Edit, Trash2, Loader2 } from "lucide-react";
import { supabase } from "@/components/precifique/integrations/supabase/client";
import { useToast } from "@/components/precifique/hooks/use-toast";

interface Material {
  id: string;
  nome: string;
  tipo: string;
  custo_calculado: number;
  unidade: string;
  observacoes: string | null;
  custo_simples?: number | null;
  unidade_simples?: string | null;
  custo_total_area?: number | null;
  comprimento?: number | null;
  largura?: number | null;
  custo_kit_tinta?: number | null;
  rendimento_tinta?: number | null;
  custo_pacote_papel?: number | null;
  area_pacote_papel?: number | null;
  gasto_energia_m?: number | null;
  producao_mensal_m?: number | null;
}

export default function Materiais() {
  const { toast } = useToast();
  const [materiais, setMateriais] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
  const [tipoMaterial, setTipoMaterial] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  
  // Form states for each type
  const [formData, setFormData] = useState({
    nome: "",
    observacoes: "",
    // Simples
    custoSimples: "",
    unidadeSimples: "",
    // Por Área
    custoTotalArea: "",
    comprimento: "",
    largura: "",
    // Sublimação
    custoKitTinta: "",
    rendimentoTinta: "",
    custoPacotePapel: "",
    areaPacotePapel: "",
    gastoEnergiaM: "",
    producaoMensalM: "",
  });

  // Carregar materiais do banco
  useEffect(() => {
    const loadMateriais = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setLoading(false);
          return;
        }
        setUserId(user.id);

        const { data, error } = await supabase
          .from('materiais')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (error) throw error;

        setMateriais(data || []);
      } catch (error) {
        console.error('Erro ao carregar materiais:', error);
        toast({
          title: "Erro",
          description: "Não foi possível carregar os materiais.",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    loadMateriais();
  }, [toast]);

  const resetForm = () => {
    setTipoMaterial("");
    setEditingMaterial(null);
    setFormData({
      nome: "",
      observacoes: "",
      custoSimples: "",
      unidadeSimples: "",
      custoTotalArea: "",
      comprimento: "",
      largura: "",
      custoKitTinta: "",
      rendimentoTinta: "",
      custoPacotePapel: "",
      areaPacotePapel: "",
      gastoEnergiaM: "",
      producaoMensalM: "",
    });
  };

  const handleOpenDialog = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const handleEdit = (material: Material) => {
    setEditingMaterial(material);
    setTipoMaterial(
      material.tipo === "Simples" ? "simples" : 
      material.tipo === "Por Área" ? "area" : "sublimacao"
    );
    setFormData({
      nome: material.nome,
      observacoes: material.observacoes || "",
      custoSimples: material.custo_simples?.toString() || "",
      unidadeSimples: material.unidade_simples || "",
      custoTotalArea: material.custo_total_area?.toString() || "",
      comprimento: material.comprimento?.toString() || "",
      largura: material.largura?.toString() || "",
      custoKitTinta: material.custo_kit_tinta?.toString() || "",
      rendimentoTinta: material.rendimento_tinta?.toString() || "",
      custoPacotePapel: material.custo_pacote_papel?.toString() || "",
      areaPacotePapel: material.area_pacote_papel?.toString() || "",
      gastoEnergiaM: material.gasto_energia_m?.toString() || "",
      producaoMensalM: material.producao_mensal_m?.toString() || "",
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase
        .from('materiais')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setMateriais(materiais.filter(m => m.id !== id));
      toast({
        title: "✅ Material excluído!",
        description: "O material foi removido com sucesso.",
      });
    } catch (error) {
      console.error('Erro ao excluir:', error);
      toast({
        title: "Erro",
        description: "Não foi possível excluir o material.",
        variant: "destructive",
      });
    }
  };

  // Cálculos para Por Área
  const custoAreaCalculado = useMemo(() => {
    const custo = parseFloat(formData.custoTotalArea) || 0;
    const comp = parseFloat(formData.comprimento) || 0;
    const larg = parseFloat(formData.largura) || 0;
    if (comp > 0 && larg > 0) {
      const areaM2 = (comp * larg) / 10000;
      return custo / areaM2;
    }
    return 0;
  }, [formData.custoTotalArea, formData.comprimento, formData.largura]);

  // Cálculos para Sublimação
  const custoTintaM2 = useMemo(() => {
    const custo = parseFloat(formData.custoKitTinta) || 0;
    const rendimento = parseFloat(formData.rendimentoTinta) || 0;
    return rendimento > 0 ? custo / rendimento : 0;
  }, [formData.custoKitTinta, formData.rendimentoTinta]);

  const custoPapelM2 = useMemo(() => {
    const custo = parseFloat(formData.custoPacotePapel) || 0;
    const area = parseFloat(formData.areaPacotePapel) || 0;
    return area > 0 ? custo / area : 0;
  }, [formData.custoPacotePapel, formData.areaPacotePapel]);

  const custoEnergiaM2 = useMemo(() => {
    const gasto = parseFloat(formData.gastoEnergiaM) || 0;
    const producao = parseFloat(formData.producaoMensalM) || 0;
    return producao > 0 ? gasto / producao : 0;
  }, [formData.gastoEnergiaM, formData.producaoMensalM]);

  const custoTotalSublimacao = custoTintaM2 + custoPapelM2 + custoEnergiaM2;

  const handleSave = async () => {
    if (!formData.nome || !tipoMaterial) {
      toast({
        title: "Campos obrigatórios",
        description: "Preencha o nome e selecione o tipo do material.",
        variant: "destructive",
      });
      return;
    }

    if (!userId) {
      toast({
        title: "Erro",
        description: "Você precisa estar logado para salvar materiais.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      let custoCalculado = 0;
      let unidade = "";

      if (tipoMaterial === "simples") {
        custoCalculado = parseFloat(formData.custoSimples) || 0;
        unidade = formData.unidadeSimples;
      } else if (tipoMaterial === "area") {
        custoCalculado = custoAreaCalculado;
        unidade = "m²";
      } else if (tipoMaterial === "sublimacao") {
        custoCalculado = custoTotalSublimacao;
        unidade = "m²";
      }

      const materialData = {
        user_id: userId,
        nome: formData.nome,
        tipo: tipoMaterial === "simples" ? "Simples" : tipoMaterial === "area" ? "Por Área" : "Sublimação",
        custo_calculado: custoCalculado,
        unidade,
        observacoes: formData.observacoes || null,
        custo_simples: parseFloat(formData.custoSimples) || null,
        unidade_simples: formData.unidadeSimples || null,
        custo_total_area: parseFloat(formData.custoTotalArea) || null,
        comprimento: parseFloat(formData.comprimento) || null,
        largura: parseFloat(formData.largura) || null,
        custo_kit_tinta: parseFloat(formData.custoKitTinta) || null,
        rendimento_tinta: parseFloat(formData.rendimentoTinta) || null,
        custo_pacote_papel: parseFloat(formData.custoPacotePapel) || null,
        area_pacote_papel: parseFloat(formData.areaPacotePapel) || null,
        gasto_energia_m: parseFloat(formData.gastoEnergiaM) || null,
        producao_mensal_m: parseFloat(formData.producaoMensalM) || null,
      };

      if (editingMaterial) {
        const { data, error } = await supabase
          .from('materiais')
          .update(materialData)
          .eq('id', editingMaterial.id)
          .select()
          .single();

        if (error) throw error;

        setMateriais(materiais.map(m => m.id === editingMaterial.id ? data : m));
        toast({
          title: "✅ Material atualizado!",
          description: `"${formData.nome}" foi atualizado com sucesso.`,
        });
      } else {
        const { data, error } = await supabase
          .from('materiais')
          .insert(materialData)
          .select()
          .single();

        if (error) throw error;

        setMateriais([data, ...materiais]);
        toast({
          title: "✅ Material salvo!",
          description: `"${formData.nome}" foi cadastrado com sucesso.`,
        });
      }

      setIsDialogOpen(false);
      resetForm();
    } catch (error) {
      console.error('Erro ao salvar:', error);
      toast({
        title: "Erro ao salvar",
        description: "Não foi possível salvar o material. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-[#1e3836]">Materiais</h2>
        <Button
          className="gap-2 bg-[#d96b27] hover:bg-[#c65d1d] text-white font-semibold rounded-xl px-5 py-2.5 shadow-sm"
          onClick={handleOpenDialog}
        >
          <Plus className="h-4 w-4" />
          Novo Material
        </Button>
      </div>

      <Card className="bg-white border border-[#e2ebe3] rounded-2xl shadow-sm overflow-hidden">
        <CardHeader>
          <CardTitle className="text-[#1e3836] font-bold text-lg">Materiais Cadastrados</CardTitle>
        </CardHeader>
        <CardContent>
          {materiais.length === 0 ? (
            <div className="text-center py-12 text-[#607d7b]">
              <p className="font-medium">Nenhum material cadastrado</p>
              <p className="text-sm mt-1">Clique em "Novo Material" para começar</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-[#e2ede4] border-b border-[#d2e0d4]">
                  <TableHead className="font-bold text-[#1e3836]">Nome</TableHead>
                  <TableHead className="font-bold text-[#1e3836]">Tipo</TableHead>
                  <TableHead className="font-bold text-[#1e3836]">Custo</TableHead>
                  <TableHead className="font-bold text-[#1e3836]">Unidade</TableHead>
                  <TableHead className="text-right font-bold text-[#1e3836]">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {materiais.map((material) => (
                  <TableRow key={material.id} className="border-b border-[#edf2ee] hover:bg-[#f8faf8]">
                    <TableCell className="font-medium text-[#1e3836]">{material.nome}</TableCell>
                    <TableCell className="text-[#1e3836]">{material.tipo}</TableCell>
                    <TableCell className="text-[#d96b27] font-bold">
                      R$ {formatCurrency(Number(material.custo_calculado))}
                    </TableCell>
                    <TableCell className="text-[#1e3836]">{material.unidade}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(material)} className="text-[#1e3836] hover:text-[#d96b27]">
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(material.id)} className="text-[#dc2626] hover:text-red-700">
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog de Novo/Editar Material */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              {editingMaterial ? "Editar Material" : "Novo Material"}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input
                placeholder="Ex: Tecido Algodão Azul"
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label>Tipo de Material</Label>
              <Select value={tipoMaterial} onValueChange={setTipoMaterial}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent className="bg-card border border-border">
                  <SelectItem value="simples">Simples (por unidade, metro, kg)</SelectItem>
                  <SelectItem value="area">Por Área (Tecidos, mantas, etc.)</SelectItem>
                  <SelectItem value="sublimacao">Cálculo de Sublimação (Tinta+Papel+Energia)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Campos para tipo Simples */}
            {tipoMaterial === "simples" && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Custo (R$)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="Ex: 15.50"
                    value={formData.custoSimples}
                    onChange={(e) => setFormData({ ...formData, custoSimples: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Unidade</Label>
                  <Input
                    placeholder="m, kg, unid"
                    value={formData.unidadeSimples}
                    onChange={(e) => setFormData({ ...formData, unidadeSimples: e.target.value })}
                  />
                </div>
              </div>
            )}

            {/* Campos para tipo Por Área */}
            {tipoMaterial === "area" && (
              <div className="space-y-4">
                <p className="text-sm text-[#607d7b]">
                  Informe as medidas da peça que você comprou e o valor pago por ela.
                </p>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-2">
                    <Label className="text-[#1e3836] font-semibold">Custo Total (R$)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="Ex: 50"
                      value={formData.custoTotalArea}
                      onChange={(e) => setFormData({ ...formData, custoTotalArea: e.target.value })}
                      className="bg-white border-[#cedbcf] text-[#1e3836]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[#1e3836] font-semibold">Compr. (cm)</Label>
                    <Input
                      type="number"
                      placeholder="Ex: 200"
                      value={formData.comprimento}
                      onChange={(e) => setFormData({ ...formData, comprimento: e.target.value })}
                      className="bg-white border-[#cedbcf] text-[#1e3836]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[#1e3836] font-semibold">Largura (cm)</Label>
                    <Input
                      type="number"
                      placeholder="Ex: 150"
                      value={formData.largura}
                      onChange={(e) => setFormData({ ...formData, largura: e.target.value })}
                      className="bg-white border-[#cedbcf] text-[#1e3836]"
                    />
                  </div>
                </div>
                <div className="bg-white border-2 border-[#d96b27] rounded-xl p-4 text-center shadow-sm">
                  <p className="text-xs uppercase tracking-wider font-bold text-[#607d7b]">Custo Calculado por Área</p>
                  <p className="text-3xl font-black text-[#d96b27] mt-1">
                    R$ {formatCurrency(custoAreaCalculado)} <span className="text-base font-semibold text-[#1e3836]">/ m²</span>
                  </p>
                </div>
              </div>
            )}

            {/* Campos para tipo Sublimação */}
            {tipoMaterial === "sublimacao" && (
              <div className="space-y-4">
                {/* 1. Custo da Tinta */}
                <div className="bg-white border border-[#cedbcf] rounded-xl p-4 space-y-3 shadow-xs">
                  <h4 className="font-bold text-[#1e3836] text-base">1. Custo da Tinta</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label className="text-sm text-[#1e3836] font-medium">Custo Kit Tinta (R$)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Ex: 200"
                        value={formData.custoKitTinta}
                        onChange={(e) => setFormData({ ...formData, custoKitTinta: e.target.value })}
                        className="bg-white border-[#cedbcf] text-[#1e3836]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm text-[#1e3836] font-medium">Rendimento (m²)</Label>
                      <Input
                        type="number"
                        placeholder="Ex: 50"
                        value={formData.rendimentoTinta}
                        onChange={(e) => setFormData({ ...formData, rendimentoTinta: e.target.value })}
                        className="bg-white border-[#cedbcf] text-[#1e3836]"
                      />
                    </div>
                  </div>
                  <div className="flex justify-between items-center pt-1 border-t border-[#f0f3f0] text-sm">
                    <span className="text-[#607d7b]">Custo da Tinta:</span>
                    <span className="font-extrabold text-base text-[#d96b27]">
                      R$ {formatCurrency(custoTintaM2)} / m²
                    </span>
                  </div>
                </div>

                {/* 2. Custo do Papel */}
                <div className="bg-white border border-[#cedbcf] rounded-xl p-4 space-y-3 shadow-xs">
                  <h4 className="font-bold text-[#1e3836] text-base">2. Custo do Papel</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label className="text-sm text-[#1e3836] font-medium">Custo Pacote (R$)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Ex: 150"
                        value={formData.custoPacotePapel}
                        onChange={(e) => setFormData({ ...formData, custoPacotePapel: e.target.value })}
                        className="bg-white border-[#cedbcf] text-[#1e3836]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm text-[#1e3836] font-medium">Área Total Pacote (m²)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Ex: 31.18"
                        value={formData.areaPacotePapel}
                        onChange={(e) => setFormData({ ...formData, areaPacotePapel: e.target.value })}
                        className="bg-white border-[#cedbcf] text-[#1e3836]"
                      />
                    </div>
                  </div>
                  <div className="flex justify-between items-center pt-1 border-t border-[#f0f3f0] text-sm">
                    <span className="text-[#607d7b]">Custo do Papel:</span>
                    <span className="font-extrabold text-base text-[#d96b27]">
                      R$ {formatCurrency(custoPapelM2)} / m²
                    </span>
                  </div>
                  <p className="text-xs text-[#607d7b]">
                    Dica: Um pacote A4 com 500 folhas tem aprox. 31.18 m².
                  </p>
                </div>

                {/* 3. Custo da Energia */}
                <div className="bg-white border border-[#cedbcf] rounded-xl p-4 space-y-3 shadow-xs">
                  <h4 className="font-bold text-[#1e3836] text-base">3. Custo da Energia (Prensa)</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label className="text-sm text-[#1e3836] font-medium">Gasto Mensal (R$)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Ex: 100"
                        value={formData.gastoEnergiaM}
                        onChange={(e) => setFormData({ ...formData, gastoEnergiaM: e.target.value })}
                        className="bg-white border-[#cedbcf] text-[#1e3836]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm text-[#1e3836] font-medium">Produção Mensal (m²)</Label>
                      <Input
                        type="number"
                        placeholder="Ex: 200"
                        value={formData.producaoMensalM}
                        onChange={(e) => setFormData({ ...formData, producaoMensalM: e.target.value })}
                        className="bg-white border-[#cedbcf] text-[#1e3836]"
                      />
                    </div>
                  </div>
                  <div className="flex justify-between items-center pt-1 border-t border-[#f0f3f0] text-sm">
                    <span className="text-[#607d7b]">Custo de Energia:</span>
                    <span className="font-extrabold text-base text-[#d96b27]">
                      R$ {formatCurrency(custoEnergiaM2)} / m²
                    </span>
                  </div>
                </div>

                {/* Total Sublimação */}
                <div className="bg-white border-2 border-[#d96b27] rounded-xl p-5 text-center shadow-sm">
                  <p className="text-xs uppercase tracking-wider font-bold text-[#607d7b]">Custo Total da Sublimação</p>
                  <p className="text-3xl font-black text-[#d96b27] mt-1">
                    R$ {formatCurrency(custoTotalSublimacao)} <span className="text-base font-semibold text-[#1e3836]">/ m²</span>
                  </p>
                  <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-[#f0f3f0] text-xs">
                    <div className="bg-[#f5f8f5] p-2 rounded-lg">
                      <span className="text-[#607d7b] block">Tinta</span>
                      <span className="font-bold text-[#1e3836]">R$ {formatCurrency(custoTintaM2)}/m²</span>
                    </div>
                    <div className="bg-[#f5f8f5] p-2 rounded-lg">
                      <span className="text-[#607d7b] block">Papel</span>
                      <span className="font-bold text-[#1e3836]">R$ {formatCurrency(custoPapelM2)}/m²</span>
                    </div>
                    <div className="bg-[#f5f8f5] p-2 rounded-lg">
                      <span className="text-[#607d7b] block">Energia</span>
                      <span className="font-bold text-[#1e3836]">R$ {formatCurrency(custoEnergiaM2)}/m²</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Observações</Label>
              <Textarea
                placeholder="Informações adicionais sobre o material"
                value={formData.observacoes}
                onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                rows={3}
              />
            </div>
          </div>

          <DialogFooter className="flex justify-end gap-3 pt-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsDialogOpen(false)}
              className="text-[#234543] hover:text-[#1e3836] font-medium"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="bg-[#d96b27] hover:bg-[#c65d1d] text-white font-semibold rounded-xl px-6 py-2 shadow-sm"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}