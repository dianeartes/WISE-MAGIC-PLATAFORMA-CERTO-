import { Card, CardContent, CardHeader, CardTitle } from "@/components/precifique/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/precifique/components/ui/select";
import { useState, useEffect } from "react";
import { TrendingUp, Package, Users, DollarSign, ShoppingCart, FileText, Calculator } from "lucide-react";
import { supabase } from "@/components/precifique/integrations/supabase/client";

const db = supabase as any;

type Periodo = "dia" | "semana" | "mes" | "ano";

interface DadosRelatorio {
  vendas: { total: number; quantidade: number; lucroTotal: number };
  produtos: { cadastrados: number; maisVendido: string; vendasMaisVendido: number };
  clientes: { total: number; maisFrequente: string; comprasMaisFrequente: number };
  orcamentos: { total: number; aprovados: number; pendentes: number; valorTotal: number };
  custos: {
    maoDeObra: number;
    materiais: number;
    custosFixos: number;
    custosVariaveis: number;
    outrosGastos: number;
    totalCustos: number;
  };
}

const dadosVazios: DadosRelatorio = {
  vendas: { total: 0, quantidade: 0, lucroTotal: 0 },
  produtos: { cadastrados: 0, maisVendido: "-", vendasMaisVendido: 0 },
  clientes: { total: 0, maisFrequente: "-", comprasMaisFrequente: 0 },
  orcamentos: { total: 0, aprovados: 0, pendentes: 0, valorTotal: 0 },
  custos: { maoDeObra: 0, materiais: 0, custosFixos: 0, custosVariaveis: 0, outrosGastos: 0, totalCustos: 0 },
};

const getPeriodoLabel = (periodo: string, ano: number) => {
  const labels: Record<string, string> = {
    dia: "Hoje",
    semana: "Esta Semana",
    mes: "Este Mês",
    ano: `Ano ${ano}`,
  };
  return labels[periodo] || periodo;
};

const getRangeData = (periodo: Periodo, ano: number): { inicio: Date; fim: Date } => {
  const agora = new Date();
  if (periodo === "dia") {
    const ini = new Date(agora); ini.setHours(0, 0, 0, 0);
    const fim = new Date(agora); fim.setHours(23, 59, 59, 999);
    return { inicio: ini, fim };
  }
  if (periodo === "semana") {
    const ini = new Date(agora); ini.setDate(agora.getDate() - 7); ini.setHours(0,0,0,0);
    return { inicio: ini, fim: agora };
  }
  if (periodo === "mes") {
    const ini = new Date(agora.getFullYear(), agora.getMonth(), 1);
    const fim = new Date(agora.getFullYear(), agora.getMonth() + 1, 0, 23, 59, 59, 999);
    return { inicio: ini, fim };
  }
  return { inicio: new Date(ano, 0, 1), fim: new Date(ano, 11, 31, 23, 59, 59, 999) };
};

export default function Relatorios() {
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [anoSelecionado, setAnoSelecionado] = useState<number>(new Date().getFullYear());
  const [dados, setDados] = useState<DadosRelatorio>(dadosVazios);

  useEffect(() => {
    const carregar = async () => {
      const { inicio, fim } = getRangeData(periodo, anoSelecionado);
      const iniIso = inicio.toISOString();
      const fimIso = fim.toISOString();

      const [vendasRes, produtosRes, orcamentosRes] = await Promise.all([
        db.from("vendas").select("*").gte("data_venda", iniIso).lte("data_venda", fimIso),
        db.from("produtos").select("id, nome"),
        db.from("orcamentos").select("*").gte("created_at", iniIso).lte("created_at", fimIso),
      ]);

      const vendasArr = vendasRes.data || [];
      const totalVendas = vendasArr.reduce((s: number, v: any) => s + Number(v.valor_total || 0), 0);
      const lucroTotal = vendasArr.reduce((s: number, v: any) => s + Number(v.lucro || 0), 0);
      const custoMateriaisTotal = vendasArr.reduce((s: number, v: any) => s + Number(v.custo_total || 0), 0);

      const contagemProd: Record<string, number> = {};
      vendasArr.forEach((v: any) => {
        const k = v.produto_nome || "-";
        contagemProd[k] = (contagemProd[k] || 0) + Number(v.quantidade || 1);
      });
      let maisVendido = "-"; let qtdMais = 0;
      Object.entries(contagemProd).forEach(([k, q]) => { if (q > qtdMais) { maisVendido = k; qtdMais = q; } });

      const contagemCli: Record<string, number> = {};
      vendasArr.forEach((v: any) => {
        const k = v.cliente_nome || "-";
        contagemCli[k] = (contagemCli[k] || 0) + 1;
      });
      let maisFreq = "-"; let qtdFreq = 0;
      Object.entries(contagemCli).forEach(([k, q]) => { if (q > qtdFreq) { maisFreq = k; qtdFreq = q; } });

      const orcArr = orcamentosRes.data || [];

      setDados({
        vendas: { total: totalVendas, quantidade: vendasArr.length, lucroTotal },
        produtos: {
          cadastrados: (produtosRes.data || []).length,
          maisVendido,
          vendasMaisVendido: qtdMais,
        },
        clientes: {
          total: Object.keys(contagemCli).length,
          maisFrequente: maisFreq,
          comprasMaisFrequente: qtdFreq,
        },
        orcamentos: {
          total: orcArr.length,
          aprovados: 0,
          pendentes: orcArr.length,
          valorTotal: orcArr.reduce((s: number, o: any) => s + Number(o.valor_total || 0), 0),
        },
        custos: {
          maoDeObra: 0,
          materiais: custoMateriaisTotal,
          custosFixos: 0,
          custosVariaveis: 0,
          outrosGastos: 0,
          totalCustos: custoMateriaisTotal,
        },
      });
    };
    carregar();
  }, [periodo, anoSelecionado]);

  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const anos = Array.from({ length: 10 }, (_, i) => 2025 + i);

  return (
    <div className="space-y-7 animate-fade-in w-full pb-8">
      {/* Top Header & Period Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-[#1e3836]">Relatórios</h2>
          <p className="text-sm md:text-base text-[#607d7b] mt-0.5">
            Resultados de: <span className="font-semibold text-[#d96b27]">{getPeriodoLabel(periodo, anoSelecionado)}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Select value={periodo} onValueChange={(v) => setPeriodo(v as any)}>
            <SelectTrigger className="flex-1 sm:flex-none sm:w-44 bg-white border-[#cad7cb] text-[#1e3836] font-medium h-11 rounded-xl shadow-xs">
              <SelectValue placeholder="Período" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="dia">Hoje</SelectItem>
              <SelectItem value="semana">Esta Semana</SelectItem>
              <SelectItem value="mes">Este Mês</SelectItem>
              <SelectItem value="ano">Ano</SelectItem>
            </SelectContent>
          </Select>
          {periodo === "ano" && (
            <Select value={anoSelecionado.toString()} onValueChange={(v) => setAnoSelecionado(Number(v))}>
              <SelectTrigger className="flex-1 sm:flex-none sm:w-32 bg-white border-[#cad7cb] text-[#1e3836] font-medium h-11 rounded-xl shadow-xs">
                <SelectValue placeholder="Ano" />
              </SelectTrigger>
              <SelectContent>
                {anos.map((ano) => (
                  <SelectItem key={ano} value={ano.toString()}>{ano}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Top 5 Stat Cards (Matches image_74372597.png) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total em Vendas */}
        <div className="bg-[#fff8f3] border border-[#fed7aa]/60 rounded-2xl p-4 md:p-5 shadow-xs flex items-center gap-3.5 transition-all hover:shadow-sm">
          <div className="h-12 w-12 rounded-full bg-[#ffedd5] flex items-center justify-center shrink-0">
            <DollarSign className="h-6 w-6 text-[#d96b27]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs md:text-sm text-[#738276] font-medium truncate">Total em Vendas</p>
            <p className="text-xl md:text-2xl font-bold text-[#d96b27] truncate">
              R$ {formatCurrency(dados.vendas.total)}
            </p>
          </div>
        </div>

        {/* Lucro Total */}
        <div className="bg-[#f0fdf4] border border-[#bbf7d0]/60 rounded-2xl p-4 md:p-5 shadow-xs flex items-center gap-3.5 transition-all hover:shadow-sm">
          <div className="h-12 w-12 rounded-full bg-[#dcfce7] flex items-center justify-center shrink-0">
            <TrendingUp className="h-6 w-6 text-[#16a34a]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs md:text-sm text-[#738276] font-medium truncate">Lucro Total</p>
            <p className="text-xl md:text-2xl font-bold text-[#16a34a] truncate">
              R$ {formatCurrency(dados.vendas.lucroTotal)}
            </p>
          </div>
        </div>

        {/* Vendas Realizadas */}
        <div className="bg-[#f0f9ff] border border-[#bae6fd]/60 rounded-2xl p-4 md:p-5 shadow-xs flex items-center gap-3.5 transition-all hover:shadow-sm">
          <div className="h-12 w-12 rounded-full bg-[#e0f2fe] flex items-center justify-center shrink-0">
            <ShoppingCart className="h-6 w-6 text-[#0284c7]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs md:text-sm text-[#738276] font-medium truncate">Vendas Realizadas</p>
            <p className="text-xl md:text-2xl font-bold text-[#0284c7] truncate">
              {dados.vendas.quantidade}
            </p>
          </div>
        </div>

        {/* Total de Clientes */}
        <div className="bg-[#faf5ff] border border-[#e9d5ff]/60 rounded-2xl p-4 md:p-5 shadow-xs flex items-center gap-3.5 transition-all hover:shadow-sm">
          <div className="h-12 w-12 rounded-full bg-[#f3e8ff] flex items-center justify-center shrink-0">
            <Users className="h-6 w-6 text-[#9333ea]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs md:text-sm text-[#738276] font-medium truncate">Total de Clientes</p>
            <p className="text-xl md:text-2xl font-bold text-[#9333ea] truncate">
              {dados.clientes.total}
            </p>
          </div>
        </div>

        {/* Total de Custos */}
        <div className="bg-[#fff1f2] border border-[#fecdd3]/60 rounded-2xl p-4 md:p-5 shadow-xs flex items-center gap-3.5 transition-all hover:shadow-sm">
          <div className="h-12 w-12 rounded-full bg-[#ffe4e6] flex items-center justify-center shrink-0">
            <Calculator className="h-6 w-6 text-[#e11d48]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs md:text-sm text-[#738276] font-medium truncate">Total de Custos</p>
            <p className="text-xl md:text-2xl font-bold text-[#e11d48] truncate">
              R$ {formatCurrency(dados.custos.totalCustos)}
            </p>
          </div>
        </div>
      </div>

      {/* 4 Summary Cards (2x2 Grid - Matches image_74372597.png) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Resumo de Vendas */}
        <Card className="bg-white border border-[#e2ebe3] rounded-2xl shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-3 border-b border-[#f0f3f0]">
            <CardTitle className="text-lg md:text-xl font-bold text-[#1e3836] flex items-center gap-2.5">
              <TrendingUp className="h-5 w-5 text-[#d96b27]" />
              Resumo de Vendas - {getPeriodoLabel(periodo, anoSelecionado)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-2 divide-y divide-[#f0f3f0]">
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Total em Vendas</span>
              <span className="font-bold text-sm md:text-base text-[#d96b27]">
                R$ {formatCurrency(dados.vendas.total)}
              </span>
            </div>
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Quantidade de Vendas</span>
              <span className="font-bold text-sm md:text-base text-[#1e3836]">
                {dados.vendas.quantidade}
              </span>
            </div>
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Lucro Total</span>
              <span className="font-bold text-sm md:text-base text-[#16a34a]">
                R$ {formatCurrency(dados.vendas.lucroTotal)}
              </span>
            </div>
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Ticket Médio</span>
              <span className="font-bold text-sm md:text-base text-[#1e3836]">
                R$ {dados.vendas.quantidade > 0 ? formatCurrency(dados.vendas.total / dados.vendas.quantidade) : "0,00"}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Resumo de Produtos */}
        <Card className="bg-white border border-[#e2ebe3] rounded-2xl shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-3 border-b border-[#f0f3f0]">
            <CardTitle className="text-lg md:text-xl font-bold text-[#1e3836] flex items-center gap-2.5">
              <Package className="h-5 w-5 text-[#d96b27]" />
              Resumo de Produtos - {getPeriodoLabel(periodo, anoSelecionado)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-2 divide-y divide-[#f0f3f0]">
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Produtos Cadastrados</span>
              <span className="font-bold text-sm md:text-base text-[#1e3836]">
                {dados.produtos.cadastrados}
              </span>
            </div>
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Produto Mais Vendido</span>
              <span className="font-bold text-sm md:text-base text-[#d96b27]">
                {dados.produtos.maisVendido}
              </span>
            </div>
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Vendas do Mais Vendido</span>
              <span className="font-bold text-sm md:text-base text-[#1e3836]">
                {dados.produtos.vendasMaisVendido} unidades
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Resumo de Clientes */}
        <Card className="bg-white border border-[#e2ebe3] rounded-2xl shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-3 border-b border-[#f0f3f0]">
            <CardTitle className="text-lg md:text-xl font-bold text-[#1e3836] flex items-center gap-2.5">
              <Users className="h-5 w-5 text-[#d96b27]" />
              Resumo de Clientes - {getPeriodoLabel(periodo, anoSelecionado)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-2 divide-y divide-[#f0f3f0]">
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Total de Clientes</span>
              <span className="font-bold text-sm md:text-base text-[#1e3836]">
                {dados.clientes.total}
              </span>
            </div>
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Cliente Mais Frequente</span>
              <span className="font-bold text-sm md:text-base text-[#d96b27]">
                {dados.clientes.maisFrequente}
              </span>
            </div>
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Compras do Mais Frequente</span>
              <span className="font-bold text-sm md:text-base text-[#1e3836]">
                {dados.clientes.comprasMaisFrequente} compras
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Resumo de Orçamentos */}
        <Card className="bg-white border border-[#e2ebe3] rounded-2xl shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-3 border-b border-[#f0f3f0]">
            <CardTitle className="text-lg md:text-xl font-bold text-[#1e3836] flex items-center gap-2.5">
              <FileText className="h-5 w-5 text-[#d96b27]" />
              Resumo de Orçamentos - {getPeriodoLabel(periodo, anoSelecionado)}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-2 divide-y divide-[#f0f3f0]">
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Total de Orçamentos</span>
              <span className="font-bold text-sm md:text-base text-[#1e3836]">
                {dados.orcamentos.total}
              </span>
            </div>
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Orçamentos Aprovados</span>
              <span className="font-bold text-sm md:text-base text-[#16a34a]">
                {dados.orcamentos.aprovados}
              </span>
            </div>
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Orçamentos Pendentes</span>
              <span className="font-bold text-sm md:text-base text-[#d97706]">
                {dados.orcamentos.pendentes}
              </span>
            </div>
            <div className="flex justify-between items-center py-3.5">
              <span className="text-sm md:text-base text-[#607d7b] font-medium">Valor Total Orçado</span>
              <span className="font-bold text-sm md:text-base text-[#d96b27]">
                R$ {formatCurrency(dados.orcamentos.valorTotal)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
