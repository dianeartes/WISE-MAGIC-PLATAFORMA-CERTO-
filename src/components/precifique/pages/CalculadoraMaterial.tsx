import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/precifique/components/ui/card";
import { Input } from "@/components/precifique/components/ui/input";
import { Label } from "@/components/precifique/components/ui/label";
import { Button } from "@/components/precifique/components/ui/button";
import { Plus, Save, Eraser, RefreshCw, Trash2 } from "lucide-react";

interface Pedaco {
  id: string;
  largura: number;
  altura: number;
}

export default function CalculadoraMaterial() {
  const [nomeMaterial, setNomeMaterial] = useState("");
  const [tipoMaterial, setTipoMaterial] = useState("");
  const [larguraMaterial, setLarguraMaterial] = useState<number>(140);
  const [comprimentoComprado, setComprimentoComprado] = useState<number>(200);
  const [valorTotal, setValorTotal] = useState<number>(50);
  
  const [larguraPedaco, setLarguraPedaco] = useState<number>(30);
  const [alturaPedaco, setAlturaPedaco] = useState<number>(40);
  const [pedacos, setPedacos] = useState<Pedaco[]>([]);
  
  const [quantidadePecas, setQuantidadePecas] = useState<number>(5);
  const [margemSeguranca, setMargemSeguranca] = useState<number>(10);

  // Cálculos
  const areaTotal = (larguraMaterial * comprimentoComprado); // cm²
  const areaTotalM2 = areaTotal / 10000; // m²
  const custoPorCm2 = areaTotal > 0 ? valorTotal / areaTotal : 0;
  
  const totalUsado = pedacos.reduce((acc, p) => acc + (p.largura * p.altura), 0);
  const totalUsadoM2 = totalUsado / 10000;
  const porcentagemUsada = areaTotal > 0 ? (totalUsado / areaTotal) * 100 : 0;
  const valorProporcional = totalUsado * custoPorCm2;

  // Cálculo para múltiplas peças
  const areaPorPeca = pedacos.length > 0 ? totalUsado / pedacos.length : 0;
  const areaParaMultiplas = areaPorPeca * quantidadePecas;
  const areaComMargem = areaParaMultiplas * (1 + margemSeguranca / 100);
  const comprimentoNecessario = larguraMaterial > 0 ? areaComMargem / larguraMaterial : 0;

  const adicionarPedaco = () => {
    if (larguraPedaco > 0 && alturaPedaco > 0) {
      setPedacos([...pedacos, {
        id: Date.now().toString(),
        largura: larguraPedaco,
        altura: alturaPedaco
      }]);
    }
  };

  const removerPedaco = (id: string) => {
    setPedacos(pedacos.filter(p => p.id !== id));
  };

  const limpar = () => {
    setNomeMaterial("");
    setTipoMaterial("");
    setLarguraMaterial(140);
    setComprimentoComprado(200);
    setValorTotal(50);
    setLarguraPedaco(30);
    setAlturaPedaco(40);
    setPedacos([]);
    setQuantidadePecas(5);
    setMargemSeguranca(10);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="text-2xl md:text-3xl font-bold mb-2 text-[#1e3836]">Calculadora de Material</h2>
        <p className="text-[#607d7b]">Calcule quanto material você usou em cada peça e quanto custou proporcionalmente</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Novo Cálculo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Dados do Material */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nome do Material *</Label>
              <Input
                placeholder="Ex: Tecido Oxford Azul"
                value={nomeMaterial}
                onChange={(e) => setNomeMaterial(e.target.value)}
                className="bg-white"
              />
            </div>
            <div className="space-y-2">
              <Label>Tipo de Material (opcional)</Label>
              <Input
                placeholder="Ex: Tecido, Feltro, Couro, EVA"
                value={tipoMaterial}
                onChange={(e) => setTipoMaterial(e.target.value)}
                className="bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Largura do Material (cm) *</Label>
              <Input
                type="number"
                placeholder="140"
                value={larguraMaterial || ""}
                onChange={(e) => setLarguraMaterial(parseFloat(e.target.value) || 0)}
                className="bg-white"
              />
              <p className="text-xs text-muted-foreground">Largura do rolo/material</p>
            </div>
            <div className="space-y-2">
              <Label>Comprimento Comprado (cm) *</Label>
              <Input
                type="number"
                placeholder="200"
                value={comprimentoComprado || ""}
                onChange={(e) => setComprimentoComprado(parseFloat(e.target.value) || 0)}
                className="bg-white"
              />
              <p className="text-xs text-muted-foreground">Quanto você comprou</p>
            </div>
            <div className="space-y-2">
              <Label>Valor Total (R$) *</Label>
              <Input
                type="number"
                placeholder="50.00"
                value={valorTotal || ""}
                onChange={(e) => setValorTotal(parseFloat(e.target.value) || 0)}
                className="bg-white"
              />
            </div>
          </div>

          {/* Adicionar Pedaços */}
          <div className="space-y-4">
            <h3 className="font-semibold">Adicionar Pedaços Usados</h3>
            <div className="flex flex-col md:flex-row gap-4 items-end">
              <div className="flex-1 space-y-2">
                <Label>Largura (cm)</Label>
                <Input
                  type="number"
                  placeholder="30"
                  value={larguraPedaco || ""}
                  onChange={(e) => setLarguraPedaco(parseFloat(e.target.value) || 0)}
                  className="bg-white"
                />
              </div>
              <div className="flex-1 space-y-2">
                <Label>Altura (cm)</Label>
                <Input
                  type="number"
                  placeholder="40"
                  value={alturaPedaco || ""}
                  onChange={(e) => setAlturaPedaco(parseFloat(e.target.value) || 0)}
                  className="bg-white"
                />
              </div>
              <Button onClick={adicionarPedaco} className="gap-2">
                <Plus className="h-4 w-4" />
                Adicionar Pedaço
              </Button>
            </div>

            {/* Lista de pedaços */}
            {pedacos.length > 0 && (
              <div className="space-y-2">
                <Label>Pedaços adicionados:</Label>
                <div className="flex flex-wrap gap-2">
                  {pedacos.map((p, index) => (
                    <div key={p.id} className="flex items-center gap-2 bg-muted px-3 py-1.5 rounded-md text-sm">
                      <span>#{index + 1}: {p.largura} x {p.altura} cm ({(p.largura * p.altura).toFixed(0)} cm²)</span>
                      <button onClick={() => removerPedaco(p.id)} className="text-destructive hover:text-destructive/80">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Totalizador de cortes */}
                <div className="mt-3 p-4 bg-primary/10 border border-primary/30 rounded-lg">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <p className="text-sm text-muted-foreground">
                        📐 Total de corte ({pedacos.length} {pedacos.length === 1 ? "peça" : "peças"})
                      </p>
                      <p className="text-2xl font-bold text-primary">
                        {totalUsado.toFixed(0)} cm²
                        <span className="text-base font-normal text-muted-foreground ml-2">
                          ({totalUsadoM2.toFixed(4)} m²)
                        </span>
                      </p>
                    </div>
                    <div className="text-right text-sm">
                      <p className="text-muted-foreground">Soma das medidas:</p>
                      <p className="font-mono text-foreground">
                        {pedacos.map(p => `${p.largura}×${p.altura}`).join(" + ")}
                      </p>
                      <p className="text-muted-foreground mt-1">
                        Equivale a um quadrado de aprox.{" "}
                        <span className="font-bold text-foreground">
                          {Math.sqrt(totalUsado).toFixed(1)} × {Math.sqrt(totalUsado).toFixed(1)} cm
                        </span>
                      </p>
                      {larguraMaterial > 0 && (
                        <p className="text-muted-foreground">
                          Ou {(totalUsado / larguraMaterial).toFixed(1)} cm de comprimento na largura de {larguraMaterial}cm
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Resultados */}
      <Card>
        <CardHeader>
          <CardTitle>Resultados do Cálculo</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-sm text-muted-foreground">Total Usado</p>
              <p className="text-2xl font-bold text-primary">{totalUsado.toFixed(2)} cm²</p>
              <p className="text-sm text-muted-foreground">({totalUsadoM2.toFixed(4)} m²)</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Porcentagem Usada</p>
              <p className="text-2xl font-bold text-primary">
                {porcentagemUsada > 0 ? porcentagemUsada.toFixed(1) : "0"}%
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Valor Proporcional</p>
              <p className="text-2xl font-bold text-primary">{formatCurrency(valorProporcional)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Múltiplas Peças */}
      <Card className="border-primary/30 bg-primary/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5 text-primary" />
            Quer fazer várias peças iguais?
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Calcule quanto material você precisa comprar para fazer múltiplas peças (ex: 5 bolsas, 20 lembrancinhas)
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Quantidade de Peças</Label>
              <Input
                type="number"
                placeholder="Ex: 5"
                value={quantidadePecas || ""}
                onChange={(e) => setQuantidadePecas(parseInt(e.target.value) || 0)}
                className="bg-white"
              />
              <p className="text-xs text-muted-foreground">Quantas peças você quer fazer?</p>
            </div>
            <div className="space-y-2">
              <Label>Margem de Segurança (%)</Label>
              <Input
                type="number"
                placeholder="10"
                value={margemSeguranca || ""}
                onChange={(e) => setMargemSeguranca(parseFloat(e.target.value) || 0)}
                className="bg-white"
              />
              <p className="text-xs text-muted-foreground">Para desperdício/erro (recomendado: 10%)</p>
            </div>
          </div>
          
          {pedacos.length > 0 && (
            <div className="mt-4 p-4 bg-white rounded-lg border">
              <p className="text-sm text-muted-foreground">Para fazer {quantidadePecas} peças, você precisará de aproximadamente:</p>
              <p className="text-xl font-bold text-primary mt-1">
                {comprimentoNecessario.toFixed(1)} cm de comprimento
              </p>
              <p className="text-sm text-muted-foreground">
                (considerando largura de {larguraMaterial}cm e margem de {margemSeguranca}%)
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Ações */}
      <div className="flex gap-4">
        <Button className="flex-1 gap-2" disabled={!nomeMaterial || pedacos.length === 0}>
          <Save className="h-4 w-4" />
          Salvar Cálculo
        </Button>
        <Button variant="outline" onClick={limpar} className="gap-2">
          <Eraser className="h-4 w-4" />
          Limpar
        </Button>
      </div>

      {(!nomeMaterial || pedacos.length === 0) && (
        <p className="text-sm text-muted-foreground flex items-center gap-2">
          ⚠️ Para salvar, preencha todos os campos obrigatórios (*) e adicione pelo menos um pedaço
        </p>
      )}
    </div>
  );
}
