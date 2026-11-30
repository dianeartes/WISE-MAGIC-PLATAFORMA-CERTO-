import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useMutation, useQueryClient, queryOptions } from "@tanstack/react-query";
import { Plus, QrCode, Eye, Star, Trash2, BarChart3, Palette } from "lucide-react";
import { toast } from "sonner";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { listQrCodes, deleteQrCode, toggleFavorito } from "@/lib/qr.functions";

const qrsQuery = queryOptions({ queryKey: ["qrs"], queryFn: () => listQrCodes() });

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard · QR Magic Studio" },
      { name: "description", content: "Painel com métricas, QR Codes recentes e favoritos do QR Magic Studio." },
      { property: "og:title", content: "Dashboard · QR Magic Studio" },
      { property: "og:description", content: "Painel com métricas, QR Codes recentes e favoritos do QR Magic Studio." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(qrsQuery),
  component: Dashboard,
});

function StatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="card-premium card-premium-hover p-5">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="text-3xl font-display font-semibold mt-2 gradient-brand-text">{value}</div>
      {hint && <div className="text-xs text-muted-foreground mt-1">{hint}</div>}
    </div>
  );
}

function Dashboard() {
  const qc = useQueryClient();
  const { data: qrs } = useSuspenseQuery(qrsQuery);

  const delMut = useMutation({
    mutationFn: (id: string) => deleteQrCode({ data: { id } }),
    onSuccess: () => { toast.success("QR excluído"); qc.invalidateQueries({ queryKey: ["qrs"] }); },
    onError: (e: any) => toast.error(e?.message ?? "Falha ao excluir"),
  });
  const favMut = useMutation({
    mutationFn: (id: string) => toggleFavorito({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["qrs"] }),
  });

  const totalQrs = qrs.length;
  const favoritos = qrs.filter((q) => q.favorito);
  const ativos = qrs.filter((q) => q.status === "ativo").length;

  return (
    <AppShell>
      <PageHeader
        eyebrow="QR Magic Studio"
        title="Seu estúdio de QR Codes"
        subtitle="Crie, personalize e acompanhe seus códigos QR com identidade profissional."
        actions={
          <Button asChild variant="premium" size="lg">
            <Link to="/criar"><Plus />Criar novo QR</Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-10">
        <StatCard label="QR Codes criados" value={totalQrs} />
        <StatCard label="Ativos" value={ativos} />
        <StatCard label="Favoritos" value={favoritos.length} />
      </div>

      <div className="flex items-end justify-between mb-4">
        <h2 className="text-xl font-display font-semibold">QR Codes recentes</h2>
        <Link to="/templates" className="text-sm text-muted-foreground hover:text-foreground">Ver templates →</Link>
      </div>

      {qrs.length === 0 ? (
        <div className="card-premium p-12 text-center">
          <div className="w-16 h-16 rounded-2xl gradient-brand-soft grid place-items-center mx-auto mb-4">
            <QrCode className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-lg font-display font-semibold mb-1">Nenhum QR Code ainda</h3>
          <p className="text-sm text-muted-foreground mb-6">Comece criando seu primeiro código.</p>
          <Button asChild variant="premium"><Link to="/criar"><Plus />Criar meu primeiro QR</Link></Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {qrs.map((qr) => (
            <div key={qr.id} className="card-premium card-premium-hover p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{qr.tipo}</div>
                  <h3 className="font-display font-semibold truncate">{qr.titulo}</h3>
                  <p className="text-xs text-muted-foreground truncate">{qr.conteudo_original}</p>
                </div>
                <button
                  onClick={() => favMut.mutate(qr.id)}
                  className={"p-1.5 rounded-md hover:bg-surface-elevated transition-colors " + (qr.favorito ? "text-yellow-400" : "text-muted-foreground")}
                  aria-label="Favoritar"
                >
                  <Star className="w-4 h-4" fill={qr.favorito ? "currentColor" : "none"} />
                </button>
              </div>
              <div className="flex gap-2 mt-auto">
                <Button asChild size="sm" variant="outline" className="flex-1 group hover:border-[#a855f7] hover:text-[#f0abfc] hover:shadow-[0_0_12px_rgba(168,85,247,0.6)] transition-all">
                  <Link to="/editor/$id" params={{ id: qr.id }}><Palette className="w-3.5 h-3.5" />Editar</Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="hover:border-[#22d3ee] hover:text-[#67e8f9] hover:shadow-[0_0_12px_rgba(34,211,238,0.6)] transition-all">
                  <Link to="/analytics/$id" params={{ id: qr.id }}><BarChart3 className="w-3.5 h-3.5" /></Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="hover:border-[#4ade80] hover:text-[#86efac] hover:shadow-[0_0_12px_rgba(74,222,128,0.6)] transition-all">
                  <Link to="/download/$id" params={{ id: qr.id }}><Eye className="w-3.5 h-3.5" /></Link>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => { if (confirm("Excluir este QR?")) delMut.mutate(qr.id); }}
                  className="text-red-500 hover:text-red-400 hover:bg-red-500/10 hover:shadow-[0_0_12px_rgba(239,68,68,0.55)] transition-all"
                  aria-label="Excluir"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>

            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
