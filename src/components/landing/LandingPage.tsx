import "./landing.css";

// Página de apresentação da WiseMagic, mostrada para quem chega sem
// login (ex.: pelo link do Instagram) antes da tela de entrar/criar
// conta. Não mexe no login, no cadastro nem no pagamento: os botões
// só levam para as telas que já existem.
export function LandingPage({
  onLogin,
  onRegister,
}: {
  onLogin: () => void;
  onRegister: () => void;
}) {
  return (
    <div className="landing-page min-h-screen">
      {/* Topo: nome e botão Entrar */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <p className="text-xl font-extrabold tracking-wide sm:text-2xl">
          Wise<span className="landing-gradient-text">Magic</span>
          <span className="ml-2 hidden text-sm font-semibold text-white/60 sm:inline">
            Plataforma Mágica
          </span>
        </p>
        <button
          type="button"
          onClick={onLogin}
          className="rounded-xl border border-purple-400/60 px-5 py-2.5 text-base font-bold text-white hover:bg-purple-500/20"
        >
          Entrar
        </button>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
        {/* Hero: banner da mascote em cima, em destaque na largura toda,
            e o título, o texto, o preço e os botões abaixo dele */}
        <section className="py-8 sm:py-12">
          <div className="landing-hero-banner overflow-hidden rounded-3xl">
            <img
              src="/images/landing/banner-wisemagic.jpg"
              alt="Banner WiseMagic Plataforma Mágica"
              className="h-auto w-full"
            />
          </div>
          <div className="mx-auto mt-10 max-w-3xl text-center">
            <p className="inline-block rounded-full border border-pink-400/50 bg-pink-500/10 px-4 py-1.5 text-sm font-bold text-pink-200">
              Para artesãs de sublimação, costura criativa e papelaria
            </p>
            <h1 className="landing-hero-title mt-5 text-3xl font-extrabold leading-tight sm:text-4xl">
              Crie, organize e venda suas artes em{" "}
              <span className="landing-gradient-text">um só lugar</span>
            </h1>
            <p className="landing-hero-sub mt-4 text-base leading-relaxed text-white/80 sm:text-lg">
              A WiseMagic reúne ferramentas de inteligência artificial,
              moldes de bolsas, precificação, mockups, convites, etiquetas,
              drive de arquivos e muito mais — tudo pensado para a rotina da
              artesã, sem complicação.
            </p>
            <p className="mt-6 flex flex-wrap items-baseline justify-center gap-2">
              <span className="landing-price text-4xl font-extrabold text-pink-300">
                R$ 49,90
              </span>
              <span className="text-lg font-semibold text-white/80">
                por mês
              </span>
              <span className="text-base text-white/60">
                — todas as ferramentas liberadas
              </span>
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onRegister}
                className="landing-gradient-btn rounded-2xl px-8 py-4 text-lg font-extrabold text-white shadow-lg shadow-pink-500/30"
              >
                Criar minha conta
              </button>
              <button
                type="button"
                onClick={onLogin}
                className="rounded-2xl border border-purple-400/60 px-8 py-4 text-lg font-bold text-white hover:bg-purple-500/20"
              >
                Já tenho conta — Entrar
              </button>
            </div>
            <p className="mt-4 text-sm text-white/60">
              Você cria a conta e assina no Mercado Pago. Sem fidelidade.
            </p>
          </div>
        </section>

        {/* O que tem dentro */}
        <section className="py-8">
          <h2 className="landing-section-title text-center text-2xl font-extrabold sm:text-3xl">
            O que tem dentro da WiseMagic
          </h2>
          <p className="landing-card-text mx-auto mt-3 max-w-2xl text-center text-base text-white/70">
            Tudo num só lugar, para você não precisar de vários aplicativos
            nem de drive cheio de arquivos soltos.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="landing-tool-card">
              <p className="landing-card-icon"><img src="/images/landing/ia.png" alt="Criar com IA" /></p>
              <h3 className="mt-3 text-xl font-extrabold">Criar com IA</h3>
              <p className="landing-card-text mt-2 text-base text-white/75">
                Fotos de produtos, vídeos, posts e carrosséis com a foto do
                seu produto preservada — PostMagic AI, Influencer Elite
                Premium, Viral Motion IA e Magic Studio.
              </p>
            </div>
            <div className="landing-tool-card">
              <p className="landing-card-icon"><img src="/images/landing/bolsa.png" alt="Moldes de bolsas" /></p>
              <h3 className="mt-3 text-xl font-extrabold">Moldes de bolsas</h3>
              <p className="landing-card-text mt-2 text-base text-white/75">
                Studio de Moldes e Moldes Box Sob Medida: bolsas,
                necessaires, estojos e porta-moedas, com molde editável e
                impressão.
              </p>
            </div>
            <div className="landing-tool-card">
              <p className="landing-card-icon"><img src="/images/landing/preco.png" alt="Precificação" /></p>
              <h3 className="mt-3 text-xl font-extrabold">Precificação</h3>
              <p className="landing-card-text mt-2 text-base text-white/75">
                Precifique Artes e Precifique Bordado: calcule o preço certo
                das suas peças e monte orçamentos e fichas técnicas.
              </p>
            </div>
            <div className="landing-tool-card">
              <p className="landing-card-icon"><img src="/images/landing/mockup.png" alt="Mockups" /></p>
              <h3 className="mt-3 text-xl font-extrabold">Mockups</h3>
              <p className="landing-card-text mt-2 text-base text-white/75">
                Mockup Pro, MockupAI Studio e Mockup Necessaire: mostre seu
                produto em cenas bonitas antes de vender.
              </p>
            </div>
            <div className="landing-tool-card">
              <p className="landing-card-icon"><img src="/images/landing/papelaria.png" alt="Papelaria" /></p>
              <h3 className="mt-3 text-xl font-extrabold">Papelaria</h3>
              <p className="landing-card-text mt-2 text-base text-white/75">
                Magic Convite, Magic Grafts e Etiqueta Mágica: convites,
                artes e etiquetas para personalizar tudo.
              </p>
            </div>
            <div className="landing-tool-card">
              <p className="landing-card-icon"><img src="/images/landing/divulg.png" alt="Divulgação" /></p>
              <h3 className="mt-3 text-xl font-extrabold">Divulgação</h3>
              <p className="landing-card-text mt-2 text-base text-white/75">
                Galeria Story, figurinhas, thumbnails, Impulso Criativo e
                Fábrica de Criativo para divulgar todos os dias.
              </p>
            </div>
            <div className="landing-tool-card">
              <p className="landing-card-icon"><img src="/images/landing/organiz.png" alt="Organização" /></p>
              <h3 className="mt-3 text-xl font-extrabold">Organização</h3>
              <p className="landing-card-text mt-2 text-base text-white/75">
                Drive de Arquivos, Biblioteca Premium e Meu Ateliê com loja
                própria: seus arquivos, projetos e pedidos organizados.
              </p>
            </div>
            <div className="landing-tool-card">
              <p className="landing-card-icon"><img src="/images/landing/costura.png" alt="Magic Costura" /></p>
              <h3 className="mt-3 text-xl font-extrabold">Magic Costura</h3>
              <p className="landing-card-text mt-2 text-base text-white/75">
                Calcule o material de cada peça e de cada lote, na
                quantidade certa, sem desperdício.
              </p>
            </div>
            <div className="landing-tool-card">
              <p className="landing-card-icon"><img src="/images/landing/loja.png" alt="Feito para você" /></p>
              <h3 className="mt-3 text-xl font-extrabold">Feito para você</h3>
              <p className="landing-card-text mt-2 text-base text-white/75">
                Simples e prática, mesmo para quem não tem experiência com
                tecnologia. Crie. Encante. Venda.
              </p>
            </div>
          </div>
        </section>

        {/* Sua própria loja */}
        <section className="py-8">
          <div className="landing-store-highlight">
            <p className="landing-store-icon" aria-hidden="true"><img src="/images/landing/loja.png" alt="" /></p>
            <div>
              <h2 className="landing-section-title text-2xl font-extrabold sm:text-3xl">
                Sua própria loja para vender suas artes
              </h2>
              <p className="landing-card-text mt-2 text-base text-white/80 sm:text-lg">
                No Meu Ateliê você cria a sua loja com o seu link, mostra
                seus produtos e vende por ali — o pedido fecha no seu
                WhatsApp, sem taxa por venda.
              </p>
            </div>
          </div>
        </section>

        {/* Como funciona */}
        <section className="py-8">
          <div className="flex items-center gap-4">
            <span className="landing-pill-line" aria-hidden="true" />
            <h2 className="landing-pill-title landing-section-title text-2xl font-extrabold sm:text-3xl">
              Como funciona
            </h2>
            <span className="landing-pill-line" aria-hidden="true" />
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            <div className="landing-tool-card landing-step-card">
              <span className="landing-step-num">1</span>
              <p className="landing-card-icon"><img src="/images/landing/passo1.png" alt="Crie sua conta" /></p>
              <h3 className="mt-3 text-xl font-extrabold">Crie sua conta</h3>
              <p className="landing-card-text mt-2 text-base text-white/75">
                Nome, WhatsApp, e-mail e senha. Leva menos de um minuto.
              </p>
            </div>
            <div className="landing-tool-card landing-step-card">
              <span className="landing-step-num">2</span>
              <p className="landing-card-icon"><img src="/images/landing/passo2.png" alt="Assine o plano mensal" /></p>
              <h3 className="mt-3 text-xl font-extrabold">Assine o plano mensal</h3>
              <p className="landing-card-text mt-2 text-base text-white/75">
                R$ 49,90 por mês, pago no Mercado Pago. A assinatura libera
                tudo sozinha.
              </p>
            </div>
            <div className="landing-tool-card landing-step-card">
              <span className="landing-step-num">3</span>
              <p className="landing-card-icon"><img src="/images/landing/passo3.png" alt="Use tudo" /></p>
              <h3 className="mt-3 text-xl font-extrabold">Use tudo</h3>
              <p className="landing-card-text mt-2 text-base text-white/75">
                Crie com IA, faça moldes, precifique, monte sua loja e
                divulgue todos os dias.
              </p>
            </div>
          </div>
        </section>

        {/* Preço final + chamada */}
        <section className="py-8">
          <div className="rounded-3xl border border-pink-500/40 bg-gradient-to-br from-purple-900/60 to-pink-900/40 p-8 text-center">
            <h2 className="landing-section-title text-2xl font-extrabold sm:text-3xl">
              Tudo isso por R$ 49,90 por mês
            </h2>
            <p className="landing-card-text mx-auto mt-3 max-w-2xl text-base text-white/80">
              Um só plano, todas as ferramentas liberadas. Sem pagar por
              aplicativo separado e sem taxa por venda na sua loja — o
              pedido fecha no seu WhatsApp.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onRegister}
                className="landing-gradient-btn rounded-2xl px-8 py-4 text-lg font-extrabold text-white shadow-lg shadow-pink-500/30"
              >
                Criar minha conta
              </button>
              <button
                type="button"
                onClick={onLogin}
                className="rounded-2xl border border-purple-400/60 px-8 py-4 text-lg font-bold text-white hover:bg-purple-500/20"
              >
                Já tenho conta — Entrar
              </button>
            </div>
          </div>
        </section>

        <footer className="border-t border-white/10 pt-6 text-center">
          <p className="text-sm text-white/50">
            WiseMagic — Plataforma Mágica para artesãs criativas.
          </p>
        </footer>
      </main>
    </div>
  );
}
