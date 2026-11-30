import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { resolvePostLoginTarget } from "@/lib/postLogin";

import { Logo } from "@/features/split/components/Logo";
import { Button } from "@/components/ui/button";
import {
  Check, Sparkles, Shield, Zap, ImageIcon, Wand2, Layers, Download,
  Smartphone, Infinity as InfinityIcon, Lock, Clock, HeartHandshake, Star,
  ArrowRight, Grid3x3, MousePointerClick, FileImage,
} from "lucide-react";
import tile1 from "@/assets/wise/tile-1.jpg";
import tile2 from "@/assets/wise/tile-2.jpg";
import tile3 from "@/assets/wise/tile-3.jpg";
import tile4 from "@/assets/wise/tile-4.jpg";
import tile5 from "@/assets/wise/tile-5.jpg";
import tile6 from "@/assets/wise/tile-6.jpg";
import tile7 from "@/assets/wise/tile-7.jpg";
import tile8 from "@/assets/wise/tile-8.jpg";

const WISE_TILES = [tile1, tile2, tile3, tile4, tile5, tile6, tile7, tile8];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Magic Split — Separe carrosséis do Instagram em segundos" },
      { name: "description", content: "Ferramenta que corta carrosséis, mosaicos e montagens em imagens individuais automaticamente. 100% no navegador, sem perder qualidade." },
      { property: "og:title", content: "Magic Split — Separe carrosséis em segundos" },
      { property: "og:description", content: "Separe carrosséis e mosaicos em imagens individuais. Rápido, privado e sem instalar nada." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Sales,
});

function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal");
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add("in")),
      { threshold: 0.12 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

function Sales() {
  useReveal();
  const heroRef = useRef<HTMLDivElement>(null);
  const nav = useNavigate();

  // Only forward when actually returning from Google OAuth (URL has token/code).
  // Signed-in users visiting the landing normally should still be able to see it.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash || "";
    const search = window.location.search || "";
    let pendingFlag = false;
    try { pendingFlag = sessionStorage.getItem("oauthPending") === "1"; } catch {}
    const isOAuthReturn =
      pendingFlag ||
      hash.includes("access_token=") ||
      hash.includes("error=") ||
      /[?&]code=/.test(search);
    if (!isOAuthReturn) return;

    let cancelled = false;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const forward = async () => {
      if (cancelled) return;
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (!data.session) {
        // iOS/Safari pode demorar a hidratar a sessão do storage
        if (tries++ < 20) timer = setTimeout(forward, 300);
        else { try { sessionStorage.removeItem("oauthPending"); } catch {} }
        return;
      }
      try {
        sessionStorage.removeItem("postLoginRedirect");
        sessionStorage.removeItem("oauthPending");
      } catch {}
      const target = await resolvePostLoginTarget(data.session.user.id);
      if (cancelled) return;
      nav({ to: target, replace: true });
    };
    forward();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") forward();
    });
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, [nav]);

  return (

    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      {/* Ambient background blobs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 -left-32 h-[520px] w-[520px] rounded-full bg-pink/25 blur-[120px] animate-float-blob" />
        <div className="absolute top-1/3 -right-40 h-[520px] w-[520px] rounded-full bg-purple/25 blur-[120px] animate-float-blob" style={{ animationDelay: "-4s" }} />
        <div className="absolute bottom-0 left-1/3 h-[420px] w-[420px] rounded-full bg-brand-accent/15 blur-[120px] animate-float-blob" style={{ animationDelay: "-8s" }} />
      </div>

      <header className="sticky top-0 z-40 border-b border-white/5 bg-background/60 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Logo />
          <div className="flex items-center gap-2">
            <a href="#beneficios" className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline">Benefícios</a>
            <a href="#como-funciona" className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline">Como funciona</a>
            <a href="#precos" className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline">Preços</a>
            <Link to="/auth" search={{ mode: "signup" } as never}>
              <Button variant="ghost" size="sm">Criar conta</Button>
            </Link>
            <Link to="/auth">
              <Button size="sm" className="bg-gradient-primary shadow-glow">Entrar</Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* HERO */}
        <section ref={heroRef} className="relative mx-auto max-w-5xl px-6 pt-20 pb-24 text-center sm:pt-28 sm:pb-32">
          <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-card/60 px-4 py-1.5 text-xs text-muted-foreground backdrop-blur animate-fade-up">
            <Sparkles className="h-3.5 w-3.5 text-pink" />
            Processamento 100% no navegador · Nada é enviado
          </div>
          <h1 className="animate-fade-up text-5xl font-bold tracking-tight sm:text-7xl" style={{ animationDelay: "0.05s" }}>
            Separe carrosséis em{" "}
            <span className="text-shimmer">segundos</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl animate-fade-up text-base text-muted-foreground sm:text-lg" style={{ animationDelay: "0.15s" }}>
            Envie um mosaico com vários quadros e o Magic Split detecta e recorta cada um automaticamente,
            no tamanho certo, prontos para postar no Instagram.
          </p>
          <div className="mt-9 flex animate-fade-up flex-col items-center justify-center gap-3 sm:flex-row" style={{ animationDelay: "0.25s" }}>
            <Link to="/auth" search={{ mode: "signup" } as never}>
              <Button size="lg" className="group bg-gradient-primary shadow-glow animate-pulse-glow">
                Começar agora — R$ 29,90
                <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Button>
            </Link>
            <a href="#como-funciona">
              <Button size="lg" variant="outline">Ver como funciona</Button>
            </a>
          </div>
          <p className="mt-4 animate-fade-up text-xs text-muted-foreground" style={{ animationDelay: "0.3s" }}>
            💳 Pagamento único · Acesso vitalício · Sem mensalidade
          </p>

          {/* Hero mockup */}
          <div className="relative mx-auto mt-16 max-w-6xl animate-fade-up" style={{ animationDelay: "0.4s" }}>
            <div className="rounded-3xl border border-white/10 bg-card/80 p-4 shadow-glow backdrop-blur">
              {/* Antes / Depois label */}
              <div className="mb-3 flex items-center justify-between px-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-pink animate-pulse" />
                  Cortes gerados automaticamente
                </span>
                <span className="text-pink">→ deslizando</span>
              </div>

              {/* Carrossel de imagens deslizando */}
              <div className="relative overflow-hidden rounded-2xl bg-background/60 py-6">
                <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-background to-transparent" />
                <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-background to-transparent" />
                <div className="flex w-max animate-marquee gap-6 px-6">
                  {Array.from({ length: 2 }).flatMap((_, dup) =>
                    WISE_TILES.map((src, i) => (
                      <div
                        key={`${dup}-${i}`}
                        className="group relative flex h-64 w-64 shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 shadow-card transition-transform hover:-translate-y-1 sm:h-80 sm:w-80 md:h-96 md:w-96"
                      >
                        <img src={src} alt={`Quadro ${i + 1}`} className="h-full w-full object-cover" loading="lazy" />
                        <div className="absolute left-2 top-2 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
                          #{i + 1}
                        </div>
                        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/50 px-2.5 py-1.5 text-[10px] text-white/90 backdrop-blur">
                          <span>1080×1080</span>
                          <span className="text-pink">JPG</span>
                        </div>
                      </div>
                    )),
                  )}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between px-2 py-1 text-xs text-muted-foreground">
                <span>🎨 9 imagens detectadas em 0.4s</span>
                <span className="text-pink">✓ Prontas para download</span>
              </div>
            </div>
          </div>
        </section>


        {/* SOCIAL PROOF STRIP */}
        <section className="border-y border-white/5 bg-card/30 py-6 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-around gap-6 px-6 text-center text-xs text-muted-foreground sm:text-sm">
            {[
              { n: "10k+", l: "imagens cortadas" },
              { n: "< 1s", l: "por imagem" },
              { n: "100%", l: "privado" },
              { n: "★ 4.9", l: "avaliação" },
            ].map((s) => (
              <div key={s.l}>
                <p className="text-lg font-bold text-foreground sm:text-2xl">{s.n}</p>
                <p>{s.l}</p>
              </div>
            ))}
          </div>
        </section>

        {/* BENEFÍCIOS */}
        <section id="beneficios" className="mx-auto max-w-6xl px-6 py-24">
          <div className="reveal mx-auto mb-14 max-w-2xl text-center">
            <p className="text-sm uppercase tracking-wider text-pink">Benefícios</p>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Feito para quem posta muito</h2>
            <p className="mt-3 text-muted-foreground">
              Chega de abrir Photoshop ou app pesado só para dividir um mosaico. O Magic Split faz o trabalho pesado em segundos.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Zap, title: "Rapidíssimo", desc: "Detecção automática de grades e mosaicos em menos de 1 segundo." },
              { icon: ImageIcon, title: "Qualidade original", desc: "Cada corte mantém a resolução exata do arquivo enviado." },
              { icon: Shield, title: "100% privado", desc: "Nada é enviado a servidores. Suas imagens não saem do seu navegador." },
              { icon: Wand2, title: "Detecção inteligente", desc: "Identifica gutters, linhas e contornos mesmo em fundos coloridos." },
              { icon: Layers, title: "Feed ou Story", desc: "Escolha o formato ideal e receba as peças no tamanho certo." },
              { icon: MousePointerClick, title: "Editor manual", desc: "Ajuste as linhas de corte na mão quando quiser controle total." },
              { icon: Download, title: "Download em ZIP", desc: "Baixe todas as imagens de uma vez, já numeradas na ordem correta." },
              { icon: Smartphone, title: "Funciona no celular", desc: "Instale como app (PWA) e use offline. Sem baixar da loja." },
              { icon: InfinityIcon, title: "Sem limite de uso", desc: "Corte quantas imagens quiser, quantas vezes precisar." },
            ].map((f, i) => (
              <div
                key={f.title}
                className="reveal group rounded-2xl border border-white/10 bg-card/60 p-6 shadow-card backdrop-blur transition-all hover:-translate-y-1 hover:border-pink/30 hover:shadow-glow"
                style={{ transitionDelay: `${i * 40}ms` }}
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-soft transition-transform group-hover:scale-110">
                  <f.icon className="h-6 w-6 text-pink" />
                </div>
                <p className="text-lg font-semibold">{f.title}</p>
                <p className="mt-1.5 text-sm text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* COMO FUNCIONA */}
        <section id="como-funciona" className="relative border-y border-white/5 bg-card/20 py-24 backdrop-blur">
          <div className="mx-auto max-w-6xl px-6">
            <div className="reveal mx-auto mb-14 max-w-2xl text-center">
              <p className="text-sm uppercase tracking-wider text-pink">Como funciona</p>
              <h2 className="mt-2 text-3xl font-bold sm:text-4xl">3 passos, zero complicação</h2>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                { icon: FileImage, step: "01", title: "Envie a imagem", desc: "Arraste ou selecione o mosaico. JPG ou PNG, do tamanho que for." },
                { icon: Grid3x3, step: "02", title: "Detecção automática", desc: "O Magic Split encontra os cortes na hora. Se quiser, ajuste no editor." },
                { icon: Download, step: "03", title: "Baixe pronto", desc: "Cada peça numerada e no tamanho certo — individual ou tudo em ZIP." },
              ].map((s, i) => (
                <div key={s.step} className="reveal relative rounded-2xl border border-white/10 bg-card/60 p-8 shadow-card backdrop-blur" style={{ transitionDelay: `${i * 100}ms` }}>
                  <div className="absolute -top-4 left-6 rounded-full bg-gradient-primary px-3 py-1 text-xs font-bold text-white shadow-glow">
                    {s.step}
                  </div>
                  <s.icon className="mb-4 h-10 w-10 text-pink" />
                  <p className="text-xl font-semibold">{s.title}</p>
                  <p className="mt-2 text-sm text-muted-foreground">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* DEPOIMENTOS */}
        <section className="mx-auto max-w-6xl px-6 py-24">
          <div className="reveal mx-auto mb-14 max-w-2xl text-center">
            <p className="text-sm uppercase tracking-wider text-pink">Quem usa aprova</p>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">O que estão dizendo</h2>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              { name: "Ana Ribeiro", role: "Social media", text: "Economizo horas por semana. O corte fica perfeito e não preciso mexer no Photoshop." },
              { name: "Lucas Prado", role: "Designer freelancer", text: "Ferramenta rápida e prática. O editor manual salva quando o mosaico tem detalhes." },
              { name: "Mariana Silva", role: "Empreendedora", text: "Uso todo dia no celular. Instalei como app e nem precisa de internet." },
            ].map((t, i) => (
              <div key={t.name} className="reveal rounded-2xl border border-white/10 bg-card/60 p-6 shadow-card backdrop-blur" style={{ transitionDelay: `${i * 80}ms` }}>
                <div className="mb-3 flex gap-0.5 text-pink">
                  {Array.from({ length: 5 }).map((_, i) => (<Star key={i} className="h-4 w-4 fill-current" />))}
                </div>
                <p className="text-sm text-foreground/90">"{t.text}"</p>
                <div className="mt-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-primary font-bold text-white">
                    {t.name[0]}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* PREÇO */}
        <section id="precos" className="mx-auto max-w-lg px-6 py-16">
          <div className="reveal">
            <div className="relative rounded-3xl border border-pink/30 bg-card/80 p-8 shadow-glow backdrop-blur">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-primary px-4 py-1 text-xs font-bold text-white shadow-glow">
                🎉 OFERTA DE LANÇAMENTO
              </div>
              <p className="mt-2 text-center text-sm text-muted-foreground">Acesso completo</p>
              <div className="mt-3 flex items-baseline justify-center gap-2">
                <p className="text-5xl font-bold text-shimmer">R$ 29,90</p>
              </div>
              <p className="text-center text-xs text-muted-foreground">pagamento único · acesso vitalício</p>
              <ul className="mt-8 space-y-3 text-sm">
                {[
                  "Detecção automática de mosaicos",
                  "Editor manual de cortes",
                  "Download individual ou em ZIP",
                  "Formato Feed e Story",
                  "Instalável como app no celular",
                  "Sem limite de imagens",
                  "Acesso vitalício, sem mensalidade",
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2">
                    <div className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-gradient-primary">
                      <Check className="h-3 w-3 text-white" />
                    </div>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
              <Link to="/auth" search={{ mode: "signup" } as never} className="mt-8 block">
                <Button size="lg" className="w-full bg-gradient-primary shadow-glow animate-pulse-glow">
                  Quero acesso agora
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <div className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Lock className="h-3 w-3" /> Pagamento seguro via Mercado Pago
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl px-6 py-24">
          <div className="reveal mb-10 text-center">
            <p className="text-sm uppercase tracking-wider text-pink">Perguntas frequentes</p>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Dúvidas comuns</h2>
          </div>
          <div className="space-y-3">
            {[
              { q: "Como funciona o pagamento?", a: "Você paga uma única vez R$ 29,90 via Mercado Pago (Pix ou cartão). Após confirmarmos, seu acesso é liberado automaticamente." },
              { q: "Preciso instalar alguma coisa?", a: "Não. Funciona 100% no navegador. Se quiser, dá para instalar como app no celular pelo próprio navegador (PWA)." },
              { q: "Minhas imagens são enviadas para algum servidor?", a: "Nunca. Todo o processamento acontece no seu dispositivo. Suas imagens não saem do seu navegador." },
              { q: "Serve pra dividir em quantos quadros?", a: "Qualquer quantidade. 3, 6, 9, 12... O algoritmo detecta a grade automaticamente." },
              { q: "Posso editar os cortes na mão?", a: "Sim! O editor manual permite mover cada linha de corte para o pixel exato que você quiser." },
              { q: "Funciona offline?", a: "Sim. Depois de instalado como app, o Magic Split funciona sem internet." },
            ].map((f, i) => (
              <details key={i} className="reveal group rounded-2xl border border-white/10 bg-card/60 p-5 backdrop-blur transition-all open:border-pink/30" style={{ transitionDelay: `${i * 40}ms` }}>
                <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-medium">
                  {f.q}
                  <span className="text-pink transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="mx-auto max-w-4xl px-6 py-24">
          <div className="reveal relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-primary p-12 text-center shadow-glow">
            <div className="pointer-events-none absolute inset-0 opacity-30">
              <div className="absolute -top-20 -left-20 h-64 w-64 rounded-full bg-white/30 blur-3xl animate-float-blob" />
              <div className="absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-brand-accent/50 blur-3xl animate-float-blob" style={{ animationDelay: "-6s" }} />
            </div>
            <div className="relative">
              <HeartHandshake className="mx-auto mb-4 h-10 w-10 text-white" />
              <h2 className="text-3xl font-bold text-white sm:text-4xl">Pronto para economizar horas?</h2>
              <p className="mx-auto mt-3 max-w-md text-white/90">
                Junte-se a quem já corta carrosséis em segundos com o Magic Split.
              </p>
              <Link to="/auth" search={{ mode: "signup" } as never} className="mt-8 inline-block">
                <Button size="lg" className="bg-white text-primary hover:bg-white/90">
                  Criar minha conta — R$ 29,90
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-xs text-white/80">
                <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> Acesso na hora</span>
                <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" /> Pagamento seguro</span>
                <span className="inline-flex items-center gap-1"><InfinityIcon className="h-3 w-3" /> Sem mensalidade</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/5 py-8 text-center text-xs text-muted-foreground">
        <div className="mx-auto max-w-6xl px-6">
          © {new Date().getFullYear()} Magic Split · Feito com 💜 para criadores
        </div>
      </footer>
    </div>
  );
}
