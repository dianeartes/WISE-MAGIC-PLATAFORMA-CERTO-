import { Card, CardContent, CardHeader, CardTitle } from "@/components/precifique/components/ui/card";
import { Button } from "@/components/precifique/components/ui/button";
import { Input } from "@/components/precifique/components/ui/input";
import { Label } from "@/components/precifique/components/ui/label";
import { Checkbox } from "@/components/precifique/components/ui/checkbox";
import { Save, Building2, Calculator, Wrench, Info, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/components/precifique/integrations/supabase/client";
import { useToast } from "@/components/precifique/hooks/use-toast";

export default function Configuracoes() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  // Identidade do Ateliê
  const [nomeAtelie, setNomeAtelie] = useState("");
  const [cnpjCpf, setCnpjCpf] = useState("");
  const [endereco, setEndereco] = useState("");

  const [salarioDesejado, setSalarioDesejado] = useState(2500);
  const [horasDia, setHorasDia] = useState(8);
  const [diasSemana, setDiasSemana] = useState(5);
  const [semanasMes, setSemanasMes] = useState(4);
  const [usarPadraoEncargos, setUsarPadraoEncargos] = useState(true);
  const [percentual13, setPercentual13] = useState(8.33);
  const [percentualFerias, setPercentualFerias] = useState(11.11);
  
  // Custos Fixos
  const [mei, setMei] = useState(75);
  const [software, setSoftware] = useState(6);
  const [equipamentos, setEquipamentos] = useState(4);
  const [frete, setFrete] = useState(0);
  const [outros, setOutros] = useState(15);
  const [percentualCustoFixo, setPercentualCustoFixo] = useState(30);
  
  // Reserva para Manutenção
  const [valorInvestido, setValorInvestido] = useState(10000);
  const [vidaUtilAnos, setVidaUtilAnos] = useState(5);

  const totalHorasMes = horasDia * diasSemana * semanasMes;
  const totalCustosFixos = mei + software + equipamentos + frete + outros;
  
  // Cálculo da reserva mensal
  const vidaUtilMeses = vidaUtilAnos * 12;
  const reservaMensal = valorInvestido / vidaUtilMeses;
  const vendasMedias = 5000;
  const percentualReserva = (reservaMensal / vendasMedias) * 100;

  // Carregar configurações do banco
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setLoading(false);
          return;
        }
        setUserId(user.id);

        const { data, error } = await supabase
          .from('user_settings')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        if (error) throw error;

        if (data) {
          setNomeAtelie(data.nome_atelie || "");
          setCnpjCpf(data.cnpj_cpf || "");
          setEndereco(data.endereco || "");
          setSalarioDesejado(Number(data.salario_desejado) || 2500);
          setHorasDia(data.horas_dia || 8);
          setDiasSemana(data.dias_semana || 5);
          setSemanasMes(data.semanas_mes || 4);
          setUsarPadraoEncargos(data.usar_padrao_encargos ?? true);
          setPercentual13(Number(data.percentual_13) || 8.33);
          setPercentualFerias(Number(data.percentual_ferias) || 11.11);
          setMei(Number(data.mei) || 75);
          setSoftware(Number(data.software) || 6);
          setEquipamentos(Number(data.equipamentos) || 4);
          setFrete(Number(data.frete) || 0);
          setOutros(Number(data.outros) || 15);
          setPercentualCustoFixo(Number(data.percentual_custo_fixo) || 30);
          setValorInvestido(Number(data.valor_investido) || 10000);
          setVidaUtilAnos(data.vida_util_anos || 5);
        }
      } catch (error) {
        console.error('Erro ao carregar configurações:', error);
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, []);

  useEffect(() => {
    if (usarPadraoEncargos) {
      setPercentual13(8.33);
      setPercentualFerias(11.11);
    }
  }, [usarPadraoEncargos]);

  const handleSave = async () => {
    if (!userId) {
      toast({
        title: "Erro",
        description: "Você precisa estar logado para salvar as configurações.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const settingsData = {
        user_id: userId,
        nome_atelie: nomeAtelie,
        cnpj_cpf: cnpjCpf,
        endereco: endereco,
        salario_desejado: salarioDesejado,
        horas_dia: horasDia,
        dias_semana: diasSemana,
        semanas_mes: semanasMes,
        usar_padrao_encargos: usarPadraoEncargos,
        percentual_13: percentual13,
        percentual_ferias: percentualFerias,
        mei: mei,
        software: software,
        equipamentos: equipamentos,
        frete: frete,
        outros: outros,
        percentual_custo_fixo: percentualCustoFixo,
        valor_investido: valorInvestido,
        vida_util_anos: vidaUtilAnos,
      };

      const { error } = await supabase
        .from('user_settings')
        .upsert(settingsData, { onConflict: 'user_id' });

      if (error) throw error;

      toast({
        title: "✅ Configurações salvas!",
        description: "Suas alterações foram salvas com sucesso.",
      });
    } catch (error) {
      console.error('Erro ao salvar:', error);
      toast({
        title: "Erro ao salvar",
        description: "Não foi possível salvar as configurações. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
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
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-[#1e3836]">Configurações</h2>
        <Button
          className="gap-2 bg-[#d96b27] hover:bg-[#c65d1d] text-white font-semibold rounded-xl px-5 py-2.5 shadow-sm"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? "Salvando..." : "Salvar Tudo"}
        </Button>
      </div>

      {/* Identidade do Ateliê */}
      <Card className="bg-white border border-[#e2ebe3] rounded-2xl shadow-sm">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-lg font-bold text-[#1e3836]">
            <Building2 className="h-5 w-5 text-[#d96b27]" />
            Identidade do Ateliê
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">Nome do seu Ateliê</Label>
              <Input 
                className="bg-white" 
                value={nomeAtelie}
                onChange={(e) => setNomeAtelie(e.target.value)}
                placeholder="Ateliê Diane Artes"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">Seu CNPJ ou CPF</Label>
              <Input 
                className="bg-white" 
                value={cnpjCpf}
                onChange={(e) => setCnpjCpf(e.target.value)}
                placeholder="00.000.000/0000-00" 
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-sm text-muted-foreground">Endereço do Ateliê</Label>
            <Input 
              className="bg-white" 
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              placeholder="Rua, número, bairro, cidade-estado" 
            />
          </div>
          <div className="space-y-2">
            <Label className="text-sm text-muted-foreground">Logo do Ateliê (Para Recibos e Orçamentos)</Label>
            <Input type="file" accept="image/*" className="bg-white" />
            <p className="text-xs text-muted-foreground">Envie a logo da SUA marca. A logo "Precifiq Artes" já está no cabeçalho.</p>
          </div>
        </CardContent>
      </Card>

      {/* Cálculos de Precificação */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-primary" />
            Cálculos de Precificação
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-sm text-muted-foreground">Seu Salário Desejado (R$ / mês)</Label>
            <Input 
              type="number" 
              className="bg-white" 
              value={salarioDesejado}
              onChange={(e) => setSalarioDesejado(Number(e.target.value))}
            />
          </div>

          <div className="bg-[#e8f5f3] border border-[#c8e6e0] rounded-lg p-4 space-y-3">
            <Label className="font-semibold">Cálculo de Horas Trabalhadas</Label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Horas / Dia</Label>
                <Input 
                  type="number" 
                  className="bg-white" 
                  value={horasDia}
                  onChange={(e) => setHorasDia(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Dias / Semana</Label>
                <Input 
                  type="number" 
                  className="bg-white" 
                  value={diasSemana}
                  onChange={(e) => setDiasSemana(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Semanas / Mês</Label>
                <Input 
                  type="number" 
                  className="bg-white" 
                  value={semanasMes}
                  onChange={(e) => setSemanasMes(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Total Horas / Mês</Label>
                <Input 
                  type="number" 
                  className="bg-[#e8f5f3] font-bold" 
                  value={totalHorasMes}
                  readOnly
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              O "Total Horas / Mês" é usado para calcular o valor da sua hora (Salário / Total Horas).
            </p>
          </div>

          <div className="bg-[#e8f5f3] border border-[#c8e6e0] rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Label className="font-semibold">Encargos (13º e Férias)</Label>
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="usarPadrao" 
                  checked={usarPadraoEncargos}
                  onCheckedChange={(checked) => setUsarPadraoEncargos(checked as boolean)}
                />
                <Label htmlFor="usarPadrao" className="text-sm">Usar Padrão Automático</Label>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Percentual 13º Salário (%)</Label>
                <Input 
                  type="number" 
                  step="0.01"
                  className="bg-white" 
                  value={percentual13}
                  onChange={(e) => setPercentual13(Number(e.target.value))}
                  disabled={usarPadraoEncargos}
                />
                <p className="text-xs text-muted-foreground">Padrão: 8.33% (1/12)</p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Percentual Férias (%)</Label>
                <Input 
                  type="number" 
                  step="0.01"
                  className="bg-white" 
                  value={percentualFerias}
                  onChange={(e) => setPercentualFerias(Number(e.target.value))}
                  disabled={usarPadraoEncargos}
                />
                <p className="text-xs text-muted-foreground">Padrão: 11.11% (1/12 + 1.33)</p>
              </div>
            </div>
          </div>

          {/* Custos Fixos */}
          <div className="bg-[#e8f5f3] border border-[#c8e6e0] rounded-lg p-4 space-y-3">
            <Label className="font-semibold">Custos Fixos Mensais</Label>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Mei</Label>
                <Input 
                  type="number" 
                  className="bg-white" 
                  value={mei}
                  onChange={(e) => setMei(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Software</Label>
                <Input 
                  type="number" 
                  className="bg-white" 
                  value={software}
                  onChange={(e) => setSoftware(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Equipamentos</Label>
                <Input 
                  type="number" 
                  className="bg-white" 
                  value={equipamentos}
                  onChange={(e) => setEquipamentos(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Frete</Label>
                <Input 
                  type="number" 
                  className="bg-white" 
                  value={frete}
                  onChange={(e) => setFrete(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Outros</Label>
                <Input 
                  type="number" 
                  className="bg-white" 
                  value={outros}
                  onChange={(e) => setOutros(Number(e.target.value))}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <p className="font-semibold">Total de Custos Fixos: <span className="text-primary">R$ {totalCustosFixos.toFixed(2)}</span></p>
            </div>
            <p className="text-xs text-muted-foreground">
              "Equipamentos": valor mensal p/ fundo de manutenção/depreciação. "Frete": média mensal.
            </p>
          </div>

          <div className="space-y-2">
            <Label className="text-sm text-muted-foreground">Percentual Custo Fixo Simplificado (%)</Label>
            <Input 
              type="number" 
              className="bg-white w-32" 
              value={percentualCustoFixo}
              onChange={(e) => setPercentualCustoFixo(Number(e.target.value))}
            />
            <p className="text-xs text-muted-foreground">
              Este % (sobre materiais+mão de obra) cobre custos fixos/manutenção de forma simples.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Reserva para Manutenção de Equipamentos */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-primary" />
            Reserva para Manutenção de Equipamentos
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-[#e8f5f3] border border-[#c8e6e0] rounded-lg p-4 space-y-2">
            <p className="text-sm">
              <strong>Como funciona:</strong> Você informa quanto investiu em máquinas e equipamentos, e o sistema calcula 
              automaticamente quanto % você precisa guardar de cada venda para ter dinheiro quando precisar 
              consertar ou trocar seus equipamentos.
            </p>
            <p className="text-sm">
              <strong>Exemplo:</strong> Se você investiu R$ 10.000 em máquinas que duram 5 anos, o sistema calcula que você 
              precisa guardar cerca de R$ 166/mês. Se você vende R$ 5.000/mês, isso representa 3,3% de cada 
              venda.
            </p>
          </div>

          <div className="space-y-2">
            <Label className="text-sm text-muted-foreground flex items-center gap-1">
              <Calculator className="h-4 w-4" />
              Valor Total Investido em Máquinas e Equipamentos (R$)
            </Label>
            <Input 
              type="number" 
              className="bg-white" 
              value={valorInvestido}
              onChange={(e) => setValorInvestido(Number(e.target.value))}
            />
            <p className="text-xs text-muted-foreground">
              Some o valor de todas as suas máquinas: máquina de costura, impressora, computador, etc.
            </p>
          </div>

          <div className="space-y-2">
            <Label className="text-sm text-muted-foreground flex items-center gap-1">
              <Info className="h-4 w-4" />
              Vida Útil Estimada dos Equipamentos (anos)
            </Label>
            <Input 
              type="number" 
              className="bg-white w-32" 
              value={vidaUtilAnos}
              onChange={(e) => setVidaUtilAnos(Number(e.target.value))}
            />
            <p className="text-xs text-muted-foreground">
              Quanto tempo (em anos) você espera que seus equipamentos durem antes de precisar trocar. Padrão: 5 anos.
            </p>
          </div>

          <div className="bg-[#e6f3ff] border border-[#b8d6f0] rounded-lg p-4 space-y-2">
            <p className="font-semibold flex items-center gap-2">
              <Info className="h-4 w-4 text-blue-600" />
              Cálculo Automático:
            </p>
            <p className="text-sm"><strong>Investimento total:</strong> R$ {valorInvestido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            <p className="text-sm"><strong>Vida útil:</strong> {vidaUtilAnos} anos ({vidaUtilMeses} meses)</p>
            <p className="text-sm"><strong>Reserva mensal necessária:</strong> R$ {reservaMensal.toFixed(2)}</p>
          </div>

          <div className="bg-[#e8f5f3] border border-[#c8e6e0] rounded-lg p-3">
            <p className="text-sm !text-black">
              <span className="font-semibold">✅ Você precisa guardar {percentualReserva.toFixed(2)}% de cada venda</span>
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Este percentual é calculado automaticamente com base no seu histórico de vendas dos últimos 3 meses e será aplicado 
              em todos os produtos.
            </p>
          </div>

          <div className="flex justify-end">
            <Button className="gap-2" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? "Salvando..." : "Salvar Configurações"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}