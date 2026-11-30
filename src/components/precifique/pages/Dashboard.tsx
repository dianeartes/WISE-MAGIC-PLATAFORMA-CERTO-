import { useEffect, useState } from "react";
import { StatCard } from "@/components/precifique/components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/precifique/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/precifique/components/ui/table";
import { Package, Calculator, ShoppingCart } from "lucide-react";
import { supabase } from "@/components/precifique/integrations/supabase/client";

type VendaRecente = {
  id: string;
  cliente_nome: string | null;
  produto_nome: string | null;
  valor_total: number | string | null;
  data_venda: string | null;
  created_at: string | null;
};

export default function Dashboard() {
  const [materiaisCount, setMateriaisCount] = useState(0);
  const [produtosCount, setProdutosCount] = useState(0);
  const [vendasCount, setVendasCount] = useState(0);
  const [recentSales, setRecentSales] = useState<VendaRecente[]>([]);

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const [{ count: matCount }, { count: prodCount }, { count: vendasCount }, { data: recent }] = await Promise.all([
        supabase.from("materiais").select("*", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("produtos").select("*", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("vendas").select("*", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("vendas").select("*").eq("user_id", user.id).order("data_venda", { ascending: false }).limit(5),
      ]);

      setMateriaisCount(matCount || 0);
      setProdutosCount(prodCount || 0);
      setVendasCount(vendasCount || 0);
      setRecentSales(recent || []);
    };
    load();
  }, []);

  return (
    <div className="space-y-8 animate-fade-in">
      <section>
        <h2 className="text-2xl font-bold text-center mb-6 text-[#1e3836]">Visão Geral</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard title="Materiais Cadastrados" value={materiaisCount} icon={Package} />
          <StatCard title="Produtos Criados" value={produtosCount} icon={Calculator} />
          <StatCard title="Vendas Realizadas" value={vendasCount} icon={ShoppingCart} />
        </div>
      </section>

      <section>
        <Card className="bg-white border border-[#e2ebe3] rounded-2xl shadow-sm overflow-hidden">
          <CardHeader>
            <CardTitle className="text-center text-[#1e3836] font-bold text-lg">Vendas Recentes</CardTitle>
          </CardHeader>
          <CardContent>
            {recentSales.length === 0 ? (
              <div className="text-center py-12 text-[#607d7b]">
                <p className="font-medium">Nenhuma venda registrada</p>
                <p className="text-sm mt-1">As vendas recentes aparecerão aqui</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#e2ede4] border-b border-[#d2e0d4]">
                    <TableHead className="font-bold text-[#1e3836]">Cliente</TableHead>
                    <TableHead className="font-bold text-[#1e3836]">Descrição</TableHead>
                    <TableHead className="font-bold text-[#1e3836]">Valor</TableHead>
                    <TableHead className="font-bold text-[#1e3836]">Data</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentSales.map((sale) => (
                    <TableRow key={sale.id} className="border-b border-[#edf2ee] hover:bg-[#f8faf8]">
                      <TableCell className="font-medium text-[#1e3836]">{sale.cliente_nome || "-"}</TableCell>
                      <TableCell className="text-[#1e3836]">{sale.produto_nome || "-"}</TableCell>
                      <TableCell className="text-[#d96b27] font-bold">
                        R$ {Number(sale.valor_total).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-[#607d7b]">
                        {new Date(sale.data_venda || sale.created_at || Date.now()).toLocaleDateString("pt-BR")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
