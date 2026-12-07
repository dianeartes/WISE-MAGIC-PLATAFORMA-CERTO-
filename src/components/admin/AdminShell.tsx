// ---------------------------------------------------------------------------
// Painel do dono (Admin CMS) — só o dono (role "owner") entra aqui.
// O botão "Admin CMS" do Header dispara o evento 'wisemagic_open_admin' e o
// App renderiza este shell no lugar da plataforma. Cada cartão abre o admin
// portado do Muse; "Configurações" abre o painel do dono do login (contas,
// Mercado Pago, Resend e Google). Nada aqui é visível para o cliente.
// ---------------------------------------------------------------------------
import React, { useState } from "react";
import {
  BookOpen,
  Clapperboard,
  Crown,
  FileArchive,
  Images,
  KeyRound,
  LayoutGrid,
  Settings,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useAuth } from "../../auth/AuthContext";
import { OwnerPanel } from "../../auth/OwnerSettings";

const GaleriaStoryAdmin = React.lazy(() =>
  import("./galeria-story/App.tsx").then((m) => ({ default: m.App })),
);
const BibliotecaPremiumAdmin = React.lazy(() =>
  import("./biblioteca-premium/App.tsx").then((m) => ({ default: m.App })),
);
const MagicPromptsAdmin = React.lazy(() =>
  import("./magic-prompts/App.tsx").then((m) => ({ default: m.App })),
);
const DriveArquivosAdmin = React.lazy(() =>
  import("./drive-arquivos/App.tsx").then((m) => ({ default: m.App })),
);
const FinanceiroAdmin = React.lazy(() =>
  import("./financeiro/App.tsx").then((m) => ({ default: m.App })),
);
const TutoriaisAdmin = React.lazy(() =>
  import("./tutoriais/App.tsx").then((m) => ({ default: m.App })),
);
const ApiWisemagicAdmin = React.lazy(() =>
  import("./api-wisemagic/App.tsx").then((m) => ({ default: m.App })),
);

type AdminId =
  | "galeria-story"
  | "biblioteca-premium"
  | "magic-prompts"
  | "api-wisemagic"
  | "drive-arquivos"
  | "financeiro"
  | "tutoriais"
  | "configuracoes";

const ADMINS: Array<{
  id: AdminId;
  title: string;
  subtitle: string;
  icon: typeof Images;
  gradient: string;
}> = [
  {
    id: "galeria-story",
    title: "Galeria Story",
    subtitle: "Figurinhas para Instagram, por categoria",
    icon: Images,
    gradient: "from-[#009de8] to-[#38bdf8]",
  },
  {
    id: "biblioteca-premium",
    title: "Biblioteca Premium",
    subtitle: "Projetos com moldes, artes e vídeos",
    icon: BookOpen,
    gradient: "from-[#f59e0b] to-[#fbbf24]",
  },
  {
    id: "magic-prompts",
    title: "Magic Prompts",
    subtitle: "Prompts com foto, para copiar e colar",
    icon: Sparkles,
    gradient: "from-[#ec4899] to-[#f43f5e]",
  },
  {
    id: "api-wisemagic",
    title: "API WiseMagic",
    subtitle: "Chave do Gemini para os apps de IA",
    icon: KeyRound,
    gradient: "from-[#a855f7] to-[#ec4899]",
  },
  {
    id: "drive-arquivos",
    title: "Drive de Arquivos",
    subtitle: "Papéis, elementos e ZIPs para baixar",
    icon: FileArchive,
    gradient: "from-[#6366f1] to-[#8b5cf6]",
  },
  {
    id: "financeiro",
    title: "Financeiro",
    subtitle: "Clientes, assinaturas, pagamentos e retiradas",
    icon: Wallet,
    gradient: "from-[#059669] to-[#10b981]",
  },
  {
    id: "tutoriais",
    title: "Tutoriais",
    subtitle: "Vídeos de passo a passo do YouTube",
    icon: Clapperboard,
    gradient: "from-[#8b3df5] to-[#a855f7]",
  },
  {
    id: "configuracoes",
    title: "Configurações",
    subtitle: "Contas, Mercado Pago, Google e e-mail",
    icon: Settings,
    gradient: "from-[#475569] to-[#64748b]",
  },
];

function LoadingAdmin({ name }: { name: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#100420] text-white">
      <div className="size-10 animate-spin rounded-full border-4 border-pink-500 border-t-transparent" />
      <p className="text-sm lg:text-base font-bold text-purple-300">Carregando {name}...</p>
    </div>
  );
}

export default function AdminShell({ onClose }: { onClose: () => void }) {
  const { user, token } = useAuth();
  const [active, setActive] = useState<AdminId | null>(null);

  if (user?.role !== "owner") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#100420] px-4 text-center text-white">
        <Crown className="h-10 w-10 text-amber-400" />
        <h1 className="text-2xl font-black">Painel do dono</h1>
        <p className="max-w-sm text-purple-200/90">
          Só o dono da plataforma vê o admin. Entre com a conta do dono para
          continuar.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-white/20 px-5 py-3 font-bold hover:bg-white/10"
        >
          ← Voltar para a WiseMagic
        </button>
      </div>
    );
  }

  if (active === "configuracoes" && token) {
    return (
      <div className="min-h-screen bg-[#100420] px-4 py-6 text-white">
        <div className="mx-auto w-full max-w-3xl md:max-w-4xl lg:max-w-[1600px]">
          <button
            type="button"
            onClick={() => setActive(null)}
            className="mb-4 rounded-xl border border-white/20 px-4 py-2 text-sm lg:text-base font-bold text-white/90 hover:bg-white/10"
          >
            ← Voltar ao painel do dono
          </button>
          <OwnerPanel token={token} />
        </div>
      </div>
    );
  }

  if (active) {
    const onBack = () => setActive(null);
    return (
      <React.Suspense fallback={<LoadingAdmin name={active} />}>
        {active === "galeria-story" && <GaleriaStoryAdmin onClose={onBack} />}
        {active === "biblioteca-premium" && (
          <BibliotecaPremiumAdmin onClose={onBack} />
        )}
        {active === "magic-prompts" && <MagicPromptsAdmin onClose={onBack} />}
        {active === "api-wisemagic" && <ApiWisemagicAdmin onClose={onBack} />}
        {active === "drive-arquivos" && <DriveArquivosAdmin onClose={onBack} />}
        {active === "financeiro" && <FinanceiroAdmin onClose={onBack} />}
        {active === "tutoriais" && <TutoriaisAdmin onClose={onBack} />}
      </React.Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-[#100420] px-4 py-6 text-white sm:px-8">
      <div className="mx-auto w-full max-w-5xl lg:max-w-[1600px]">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-pink-500 bg-[#1b0838] shadow-[0_0_18px_rgba(236,72,153,0.8)]">
              <Crown className="h-6 w-6 text-amber-300" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-wide sm:text-3xl">
                Painel do dono
              </h1>
              <p className="text-sm lg:text-base text-purple-200/90">
                Olá, {user?.name?.split(" ")[0] ?? "dono"} — só você vê esta
                área. O cliente nunca entra aqui.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 px-4 py-2 text-sm lg:text-base font-bold text-white/90 hover:bg-white/10"
          >
            ← Voltar
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ADMINS.map((admin) => {
            const Icon = admin.icon;
            return (
              <button
                key={admin.id}
                type="button"
                onClick={() => setActive(admin.id)}
                className={`relative min-h-[140px] overflow-hidden rounded-2xl bg-gradient-to-r ${admin.gradient} p-6 text-left shadow-lg transition-all hover:scale-[1.02] border border-white/30`}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/25 pointer-events-none" />
                <div className="relative z-10">
                  <Icon className="mb-3 h-8 w-8 text-white drop-shadow" />
                  <div className="text-xl font-black text-white drop-shadow lg:text-2xl">
                    {admin.title}
                  </div>
                  <div className="mt-1 text-sm lg:text-base font-medium text-white/90">
                    {admin.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <p className="mt-6 flex items-center gap-2 text-sm lg:text-base text-purple-200/80">
          <LayoutGrid className="h-4 w-4" />
          Cada admin guarda seus próprios dados. A chave do Gemini fica em
          API WiseMagic; as chaves do Mercado Pago, do Google e do e-mail
          ficam em Configurações — nunca aparecem para o cliente.
        </p>
      </div>
    </div>
  );
}
