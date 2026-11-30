import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/precifique/components/ui/card";
import { Input } from "@/components/precifique/components/ui/input";
import { Slider } from "@/components/precifique/components/ui/slider";
import { Label } from "@/components/precifique/components/ui/label";
import { Package, Percent, Calculator, TrendingUp, Clock } from "lucide-react";
import { supabase } from "@/components/precifique/integrations/supabase/client";

export default function Calculadora() {
  const [productName, setProductName] = useState("");
  const [materialCost, setMaterialCost] = useState(0);
  const [laborHours, setLaborHours] = useState(0);
  const [hourlyRate, setHourlyRate] = useState(15.63);
  const [otherCosts, setOtherCosts] = useState(0);
  const [profitMargin, setProfitMargin] = useState(30);
  const [taxRate, setTaxRate] = useState(18);

  // Sincroniza o valor da hora com as Configurações (mesmo usado no cadastro de produtos)
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("user_settings")
        .select("salario_desejado, horas_dia, dias_semana, semanas_mes")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) {
        const salario = Number(data.salario_desejado) || 2500;
        const horasDia = data.horas_dia || 8;
        const diasSemana = data.dias_semana || 5;
        const semanasMes = data.semanas_mes || 4;
        const totalHorasMes = horasDia * diasSemana * semanasMes;
        if (totalHorasMes > 0) {
          setHourlyRate(Number((salario / totalHorasMes).toFixed(2)));
        }
      }
    })();
  }, []);

  const calculations = useMemo(() => {
    const laborCost = laborHours * hourlyRate;
    const totalCost = materialCost + laborCost + otherCosts;
    const profitAmount = totalCost * (profitMargin / 100);
    const subtotal = totalCost + profitAmount;
    const taxAmount = subtotal * (taxRate / 100);
    const finalPrice = subtotal + taxAmount;

    return {
      laborCost,
      totalCost,
      profitAmount,
      subtotal,
      taxAmount,
      finalPrice,
    };
  }, [materialCost, laborHours, hourlyRate, otherCosts, profitMargin, taxRate]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="text-center">
        <h2 className="text-2xl md:text-3xl font-bold mb-2 text-[#1e3836]">Calculadora de Preços</h2>
        <p className="text-[#607d7b]">Calcule o preço ideal para seus produtos</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Inputs */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Package className="h-5 w-5 text-primary" />
                Produto
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Input
                placeholder="Nome do produto"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Calculator className="h-5 w-5 text-primary" />
                Custos
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Custo de Materiais (R$)</Label>
                <Input
                  type="number"
                  placeholder="0,00"
                  value={materialCost || ""}
                  onChange={(e) => setMaterialCost(parseFloat(e.target.value) || 0)}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Horas de Trabalho
                  </Label>
                  <Input
                    type="number"
                    placeholder="0"
                    value={laborHours || ""}
                    onChange={(e) => setLaborHours(parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Valor/Hora (R$)</Label>
                  <Input
                    type="number"
                    placeholder="25,00"
                    value={hourlyRate || ""}
                    onChange={(e) => setHourlyRate(parseFloat(e.target.value) || 0)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Outros Custos (R$)</Label>
                <Input
                  type="number"
                  placeholder="0,00"
                  value={otherCosts || ""}
                  onChange={(e) => setOtherCosts(parseFloat(e.target.value) || 0)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Percent className="h-5 w-5 text-primary" />
                Margem e Impostos
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <div className="flex justify-between">
                  <Label>Margem de Lucro</Label>
                  <span className="font-bold text-primary">{profitMargin}%</span>
                </div>
                <Slider
                  value={[profitMargin]}
                  onValueChange={(v) => setProfitMargin(v[0])}
                  max={100}
                  step={1}
                />
              </div>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <Label>Impostos</Label>
                  <span className="font-bold text-secondary">{taxRate}%</span>
                </div>
                <Slider
                  value={[taxRate]}
                  onValueChange={(v) => setTaxRate(v[0])}
                  max={50}
                  step={0.5}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Result */}
        <div className="space-y-4">
          <Card className="border-2 border-primary">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary" />
                Preço Sugerido
              </CardTitle>
              <CardDescription>{productName || "Seu Produto"}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-5xl font-bold text-primary text-center">
                {formatCurrency(calculations.finalPrice)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Composição do Preço</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { label: "Materiais", value: materialCost },
                { label: "Mão de Obra", value: calculations.laborCost },
                { label: "Outros Custos", value: otherCosts },
                { label: "Custo Total", value: calculations.totalCost, highlight: true },
                { label: "Lucro", value: calculations.profitAmount },
                { label: "Impostos", value: calculations.taxAmount },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`flex justify-between py-2 px-3 rounded-lg ${
                    item.highlight ? "bg-muted font-semibold" : ""
                  }`}
                >
                  <span className="text-muted-foreground">{item.label}</span>
                  <span className={item.highlight ? "text-foreground" : ""}>
                    {formatCurrency(item.value)}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}