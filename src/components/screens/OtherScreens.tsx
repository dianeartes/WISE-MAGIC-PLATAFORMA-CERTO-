import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  PlayCircle,
  Store,
  FolderArchive,
  Crown,
  Heart,
  Headphones,
  Sparkles,
  MessageCircle,
  HelpCircle,
  BookOpen,
} from 'lucide-react';
import { ValueBadges } from '../ValueBadges.tsx';
import { ScreenId } from '../../types.ts';
import { triggerMagicSparkles } from '../../utils/sparkles.ts';
import { useFavorites } from '../../context/FavoritesContext.tsx';
import { TutoriaisClientView } from '../apps/tutoriais/TutoriaisClientView.tsx';


// Links reais dos canais de atendimento da WiseMagic.
const WHATSAPP_SUPORTE_URL = 'https://wa.me/5586999550248';
const WHATSAPP_SUPORTE_NUMERO = '(86) 99955-0248';
const COMUNIDADE_VIP_URL = 'https://chat.whatsapp.com/E94ulNOsAqkC1fjwQlsiGV';

// Perguntas frequentes da Central de Dúvidas (pt-BR).
const FAQ_WISEMAGIC: { pergunta: string; resposta: string }[] = [
  {
    pergunta: 'Como faço login na WiseMagic?',
    resposta: 'Na tela de login, digite seu e-mail e sua senha e toque em "Entrar na plataforma". Você também pode entrar com a sua conta do Google, no botão "Continuar com Google".',
  },
  {
    pergunta: 'Esqueci minha senha. E agora?',
    resposta: 'Na tela de login, toque em "Esqueci minha senha", digite seu e-mail e use o código que chegar no seu e-mail para criar uma senha nova.',
  },
  {
    pergunta: 'Quanto custa a assinatura da WiseMagic?',
    resposta: 'O plano é Mensal, R$ 49,90 por mês, e libera tudo: moldes, precificação, convites, drive, biblioteca premium, galeria story, magic prompts e tutoriais.',
  },
  {
    pergunta: 'Como pago a assinatura?',
    resposta: 'O pagamento é feito pelo Mercado Pago, no botão "Assinar". Depois que o pagamento é confirmado, o Premium é liberado automaticamente, sem precisar avisar ninguém.',
  },
  {
    pergunta: 'Paguei e o Premium ainda não liberou. O que faço?',
    resposta: 'Na sua conta, toque em "Já paguei — verificar agora" para a plataforma conferir o pagamento no Mercado Pago. Se ainda não liberar, fale com o suporte no WhatsApp.',
  },
  {
    pergunta: 'Como uso o Criar Moldes?',
    resposta: 'Abra "Criar Moldes", escolha o modelo da peça, informe as medidas e gere o molde. Você pode baixar o molde em PDF para imprimir em folha A4 e montar.',
  },
  {
    pergunta: 'Como precifico uma peça?',
    resposta: 'Abra o Magic Grafts, em Papelaria, cadastre os materiais com os valores, monte a ficha da peça e o aplicativo calcula o preço de venda, com margem e taxas.',
  },
  {
    pergunta: 'Como crio um convite?',
    resposta: 'Abra o Magic Convite, em Papelaria, escolha um dos 42 modelos, edite os textos, a foto, a data e o local, publique e compartilhe o link ou o PDF clicável com os convidados.',
  },
  {
    pergunta: 'Onde ficam meus arquivos e moldes?',
    resposta: 'No Drive de Arquivos você envia e baixa papéis, elementos e arquivos em ZIP. Na Biblioteca Premium ficam os projetos e moldes salvos, com os links do Google Drive e o vídeo do YouTube.',
  },
  {
    pergunta: 'O que é a Galeria Story?',
    resposta: 'É onde ficam as figurinhas para Instagram, organizadas por categoria, como Bom Dia, Costura Criativa e Vendas. Você baixa a figurinha e posta no seu story.',
  },
  {
    pergunta: 'O que são os Magic Prompts?',
    resposta: 'São textos prontos para criar imagens e conteúdos com inteligência artificial. É só escolher o prompt, ver a foto de exemplo, tocar em "Copiar prompt" e colar no aplicativo de IA que você usa.',
  },
  {
    pergunta: 'Onde vejo os tutoriais de como usar a plataforma?',
    resposta: 'Na tela Tutoriais ficam os vídeos de passo a passo de como usar cada ferramenta da WiseMagic, organizados por categoria.',
  },
  {
    pergunta: 'Posso cancelar minha assinatura?',
    resposta: 'Sim. O cancelamento é feito na sua assinatura do Mercado Pago. Você continua usando a plataforma até o fim do período já pago.',
  },
  {
    pergunta: 'Não achei minha resposta. Com quem eu falo?',
    resposta: 'Fale com o suporte no WhatsApp, no botão "Suporte WhatsApp" desta tela, ou entre na Comunidade VIP para trocar experiências com outras artesãs.',
  },
];

interface OtherScreenProps {
  screenId: ScreenId;
  onOpenTool: (toolTitle: string) => void;
  onNavigate?: (screen: ScreenId) => void;
}

export const OtherScreens: React.FC<OtherScreenProps> = ({
  screenId,
  onOpenTool,
  onNavigate,
}) => {
  const { favorites, toggleFavorite, isFavorite } = useFavorites();
  const [faqAberta, setFaqAberta] = useState(false);
  const [perguntaAberta, setPerguntaAberta] = useState<number | null>(null);

  // Screen meta configuration
  const screenMeta: Record<
    string,
    {
      title: string;
      subtitle: string;
      icon: React.ComponentType<{ className?: string }>;
      borderColor: string;
      shadowColor: string;
      iconColor: string;
      badgeBorder: string;
      emptyMessage: string;
      emptyNote?: string;
    }
  > = {
    tutoriais: {
      title: 'Tutoriais',
      subtitle: 'Aprenda a dominar todas as ferramentas e encantar suas clientes.',
      icon: PlayCircle,
      borderColor: 'border-purple-500/50',
      shadowColor: 'shadow-[0_0_50px_rgba(168,85,247,0.45)]',
      iconColor: 'text-[#d946ef]',
      badgeBorder: 'border-[#d946ef]',
      emptyMessage: 'Vídeos e tutoriais em preparação',
      emptyNote: 'Os módulos e aulas práticas serão adicionados aqui em breve.',
    },
    'meu-atelie': {
      title: 'Meu Ateliê',
      subtitle: 'Sua loja online, catálogo de produtos e controle do seu negócio criativo.',
      icon: Store,
      borderColor: 'border-pink-500/50',
      shadowColor: 'shadow-[0_0_50px_rgba(244,63,94,0.45)]',
      iconColor: 'text-[#f43f5e]',
      badgeBorder: 'border-[#f43f5e]',
      emptyMessage: 'Área da sua Loja e Ateliê em construção',
      emptyNote: 'A ferramenta de loja e gestão está sendo preparada para ser inserida aqui.',
    },
    'drive-arquivos': {
      title: 'Drive de Arquivos',
      subtitle: 'Seus arquivos, moldes e artes na nuvem, acessíveis de qualquer dispositivo.',
      icon: FolderArchive,
      borderColor: 'border-indigo-500/50',
      shadowColor: 'shadow-[0_0_50px_rgba(129,140,248,0.45)]',
      iconColor: 'text-[#818cf8]',
      badgeBorder: 'border-[#818cf8]',
      emptyMessage: 'Área reservada para o Drive de Arquivos',
      emptyNote: 'A ferramenta de armazenamento na nuvem será conectada aqui em breve.',
    },
    'biblioteca-premium': {
      title: 'Biblioteca Premium',
      subtitle: 'Kits exclusivos, vetores, estampas e paletas curadas para artesãs.',
      icon: Crown,
      borderColor: 'border-amber-500/50',
      shadowColor: 'shadow-[0_0_50px_rgba(245,158,11,0.45)]',
      iconColor: 'text-[#fbbf24]',
      badgeBorder: 'border-[#fbbf24]',
      emptyMessage: 'Biblioteca Premium em preparação',
      emptyNote: 'Nenhum item adicionado ainda. Novas ferramentas e packs VIP serão liberados em breve.',
    },
    'meus-favoritos': {
      title: 'Meus Favoritos',
      subtitle: 'Acesse rapidamente as ferramentas e recursos que você mais ama.',
      icon: Heart,
      borderColor: 'border-pink-500/50',
      shadowColor: 'shadow-[0_0_50px_rgba(236,72,153,0.45)]',
      iconColor: 'text-[#ec4899]',
      badgeBorder: 'border-[#ec4899]',
      emptyMessage: 'Nenhuma ferramenta favoritada ainda',
      emptyNote: 'Clique no ícone de coração (♡) em qualquer ferramenta para fixá-la aqui e acessar rapidamente.',
    },
    'ajuda-suporte': {
      title: 'Ajuda e Suporte',
      subtitle: 'Precisa de suporte? Nossa equipe mágica está disponível para te ajudar.',
      icon: Headphones,
      borderColor: 'border-cyan-500/50',
      shadowColor: 'shadow-[0_0_50px_rgba(6,182,212,0.45)]',
      iconColor: 'text-[#06b6d4]',
      badgeBorder: 'border-[#06b6d4]',
      emptyMessage: 'Canais de Atendimento e Ajuda',
      emptyNote: 'Escolha uma das opções abaixo para falar conosco.',
    },
  };

  const meta = screenMeta[screenId] || screenMeta['tutoriais'];
  const Icon = meta.icon;

  const isFavoritosScreen = screenId === 'meus-favoritos';
  const isSuporteScreen = screenId === 'ajuda-suporte';
  const isTutoriaisScreen = screenId === 'tutoriais';

  return (
    <div className="w-full flex-1 flex flex-col justify-between select-none py-1 min-h-[calc(100vh-110px)]">
      {/* 
        HERO CONTAINER - FULL WIDTH & EXPANDED DOWNWARDS
        Consistent mascot banner across all screens
      */}
      <div className="relative w-full flex-1 min-h-[460px] sm:min-h-[560px] lg:min-h-[620px] xl:min-h-[660px] rounded-[22px] sm:rounded-[32px] overflow-hidden border-2 border-purple-500/40 shadow-[0_12px_50px_rgba(168,85,247,0.35)] bg-[#0d021a] flex items-center justify-center p-3 sm:p-7 lg:p-10">
        {/* Background Banner with Magician Hat, WiseMagic Logo, and Mascot */}
        <img
          src="/images/banner_1.png"
          alt="WiseMagic Plataforma Mágica"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
          referrerPolicy="no-referrer"
        />

        {/* Ambient Dark Gradient Overlays for contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#100322]/85 via-transparent to-[#100322]/60 pointer-events-none" />
        <div className="absolute inset-0 bg-purple-950/20 backdrop-blur-[1px] pointer-events-none" />

        {/* Interactive Overlay Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className={`relative z-10 w-full max-w-[420px] sm:max-w-[880px] lg:max-w-[940px] rounded-[22px] sm:rounded-[32px] bg-[#140628]/92 backdrop-blur-xl border-2 ${meta.borderColor} p-4 sm:p-8 lg:p-9 ${meta.shadowColor}`}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-5 sm:mb-8 pb-3 sm:pb-4 border-b border-purple-900/50">
            <div className="flex items-center gap-3 sm:gap-4.5">
              <div
                className={`w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-[#1b0838] border-2 ${meta.badgeBorder} shadow-[0_0_18px_rgba(168,85,247,0.6)] flex items-center justify-center flex-shrink-0`}
              >
                <Icon className={`w-6 h-6 sm:w-8 sm:h-8 ${meta.iconColor}`} />
              </div>
              <div className="flex flex-col">
                <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-wide">
                  {meta.title}
                </h2>
                <p className="text-sm sm:text-lg lg:text-xl text-purple-200/95 font-medium">
                  {meta.subtitle}
                </p>
              </div>
            </div>
          </div>

          {/* Screen-Specific Content */}
          {isTutoriaisScreen ? (
            /* TUTORIAIS — vídeos publicados pelo dono, por categoria */
            <TutoriaisClientView />
          ) : isFavoritosScreen ? (
            /* MEUS FAVORITOS SCREEN */
            <div>
              {favorites.length === 0 ? (
                /* Empty state as requested by user */
                <div className="flex flex-col items-center justify-center py-10 sm:py-14 px-4 text-center">
                  <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-pink-950/60 border-2 border-pink-500/50 flex items-center justify-center mb-4 shadow-[0_0_25px_rgba(236,72,153,0.35)]">
                    <Heart className="w-9 h-9 sm:w-10 sm:h-10 text-pink-400 stroke-[2]" />
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-white mb-2">
                    {meta.emptyMessage}
                  </h3>
                  <p className="text-base sm:text-lg text-purple-200/90 max-w-lg mb-6 leading-relaxed">
                    {meta.emptyNote}
                  </p>
                  {onNavigate && (
                    <div className="flex flex-wrap justify-center gap-3.5">
                      <button
                        onClick={(e) => {
                          triggerMagicSparkles(e);
                          onNavigate('criar-moldes');
                        }}
                        className="px-6 py-3 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white font-black text-base shadow-[0_0_15px_rgba(236,72,153,0.4)] cursor-pointer"
                      >
                        Ver Criar Moldes
                      </button>
                      <button
                        onClick={(e) => {
                          triggerMagicSparkles(e);
                          onNavigate('criar-estampas');
                        }}
                        className="px-6 py-3 rounded-xl bg-purple-900/60 hover:bg-purple-800/60 border border-purple-500/40 text-white font-black text-base cursor-pointer"
                      >
                        Ver Criar Estampas
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                /* Favorited tools grid */
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4.5 sm:gap-6">
                  {favorites.map((tool) => (
                    <motion.div
                      key={tool.id}
                      whileHover={{ scale: 1.035, y: -4 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={(e) => {
                        triggerMagicSparkles(e);
                        onOpenTool(tool.title);
                      }}
                      className={`relative w-full min-h-[140px] sm:min-h-[160px] ${tool.gradient} ${
                        tool.shadow || 'shadow-[0_12px_32px_rgba(255,48,123,0.55)]'
                      } rounded-2xl sm:rounded-[24px] p-5 sm:p-6 cursor-pointer select-none overflow-hidden transition-all duration-200 border border-white/30 flex flex-col justify-center items-center text-center group`}
                    >
                      {/* Glossy sheen */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/25 pointer-events-none rounded-2xl sm:rounded-[24px]" />

                      {/* Favorite Heart Button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerMagicSparkles(e);
                          toggleFavorite(tool);
                        }}
                        className="absolute top-4 right-4 p-1.5 rounded-full text-white/90 hover:text-white hover:bg-black/20 transition-all z-20 cursor-pointer"
                        title="Remover dos favoritos"
                      >
                        <Heart className="w-6 h-6 fill-white text-white scale-110 drop-shadow-[0_0_12px_rgba(255,255,255,0.95)]" />
                      </button>



                      {/* Category badge */}
                      {tool.category && (
                        <span className="absolute top-4 left-4 text-xs font-bold uppercase tracking-wider text-white/90 bg-black/30 px-3 py-1 rounded-full border border-white/20">
                          {tool.category}
                        </span>
                      )}

                      {/* Title */}
                      <div className="relative z-10 px-2 mt-2">
                        <span className="text-white font-black text-xl sm:text-2xl md:text-3xl tracking-wide drop-shadow-[0_2px_5px_rgba(0,0,0,0.5)] leading-tight">
                          {tool.title}
                        </span>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          ) : isSuporteScreen ? (
            faqAberta ? (
              /* CENTRAL DE DÚVIDAS — perguntas frequentes */
              <div>
                <button
                  onClick={(e) => {
                    triggerMagicSparkles(e);
                    setFaqAberta(false);
                    setPerguntaAberta(null);
                  }}
                  className="mb-4 px-5 py-2.5 rounded-xl bg-purple-900/60 hover:bg-purple-800/60 border border-purple-500/40 text-white font-black text-base cursor-pointer"
                >
                  ← Voltar para Ajuda e Suporte
                </button>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-white mb-2">
                  Central de Dúvidas
                </h3>
                <p className="text-base sm:text-lg text-purple-200/90 mb-6 leading-relaxed">
                  Toque em uma pergunta para ver a resposta.
                </p>
                <div className="flex flex-col gap-3">
                  {FAQ_WISEMAGIC.map((item, index) => (
                    <div
                      key={index}
                      className="rounded-2xl border border-purple-500/40 bg-[#1b0838]/80 overflow-hidden"
                    >
                      <button
                        onClick={() => setPerguntaAberta(perguntaAberta === index ? null : index)}
                        className="w-full text-left px-5 py-4 text-white font-bold text-base sm:text-lg cursor-pointer"
                      >
                        {item.pergunta}
                      </button>
                      {perguntaAberta === index && (
                        <p className="px-5 pb-4 text-base text-purple-200/90 leading-relaxed">
                          {item.resposta}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  onClick={(e) => {
                    triggerMagicSparkles(e);
                    window.open(WHATSAPP_SUPORTE_URL, '_blank', 'noopener,noreferrer');
                  }}
                  className="mt-6 px-6 py-3 rounded-xl bg-gradient-to-r from-[#059669] to-[#10b981] text-white font-black text-base shadow-[0_0_15px_rgba(5,150,105,0.4)] cursor-pointer"
                >
                  Ainda ficou dúvida? Falar no WhatsApp
                </button>
              </div>
            ) : (
              /* AJUDA E SUPORTE SCREEN */
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4.5 sm:gap-6">
              <motion.div
                whileHover={{ scale: 1.03, y: -4 }}
                whileTap={{ scale: 0.97 }}
                onClick={(e) => {
                  triggerMagicSparkles(e);
                  window.open(WHATSAPP_SUPORTE_URL, '_blank', 'noopener,noreferrer');
                }}
                className="relative min-h-[140px] sm:min-h-[160px] bg-gradient-to-r from-[#059669] to-[#10b981] rounded-2xl sm:rounded-[24px] p-6 cursor-pointer border border-white/30 shadow-[0_12px_32px_rgba(5,150,105,0.5)] flex flex-col items-center justify-center text-center"
              >
                <MessageCircle className="w-8 h-8 text-white mb-2" />
                <span className="text-white font-black text-xl sm:text-2xl">Suporte WhatsApp</span>
                <span className="text-sm text-white/90 mt-1 font-medium">Atendimento humanizado</span>
                <span className="text-sm text-white font-bold mt-1">{WHATSAPP_SUPORTE_NUMERO}</span>
              </motion.div>

              <motion.div
                whileHover={{ scale: 1.03, y: -4 }}
                whileTap={{ scale: 0.97 }}
                onClick={(e) => {
                  triggerMagicSparkles(e);
                  window.open(COMUNIDADE_VIP_URL, '_blank', 'noopener,noreferrer');
                }}
                className="relative min-h-[140px] sm:min-h-[160px] bg-gradient-to-r from-[#ff307b] to-[#ff5c98] rounded-2xl sm:rounded-[24px] p-6 cursor-pointer border border-white/30 shadow-[0_12px_32px_rgba(255,48,123,0.5)] flex flex-col items-center justify-center text-center"
              >
                <Sparkles className="w-8 h-8 text-white mb-2" />
                <span className="text-white font-black text-xl sm:text-2xl">Comunidade VIP</span>
                <span className="text-sm text-white/90 mt-1 font-medium">Troca de experiências</span>
              </motion.div>

              <motion.div
                whileHover={{ scale: 1.03, y: -4 }}
                whileTap={{ scale: 0.97 }}
                onClick={(e) => {
                  triggerMagicSparkles(e);
                  setPerguntaAberta(null);
                  setFaqAberta(true);
                }}
                className="relative min-h-[140px] sm:min-h-[160px] bg-gradient-to-r from-[#6929df] to-[#914df7] rounded-2xl sm:rounded-[24px] p-6 cursor-pointer border border-white/30 shadow-[0_12px_32px_rgba(105,41,223,0.5)] flex flex-col items-center justify-center text-center"
              >
                <HelpCircle className="w-8 h-8 text-white mb-2" />
                <span className="text-white font-black text-xl sm:text-2xl">Central de Dúvidas</span>
                <span className="text-sm text-white/90 mt-1 font-medium">Perguntas frequentes</span>
              </motion.div>
              </div>
            )
          ) : (
            /* EMPTY SCREENS AS REQUESTED (Meu Ateliê, Drive de Arquivos, Biblioteca Premium) */
            <div className="flex flex-col items-center justify-center py-12 sm:py-16 px-4 text-center">
              <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-purple-950/70 border-2 border-purple-500/40 flex items-center justify-center mb-4 shadow-[0_0_25px_rgba(168,85,247,0.3)]">
                <Sparkles className="w-9 h-9 sm:w-10 sm:h-10 text-purple-300" />
              </div>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-white mb-2">
                {meta.emptyMessage}
              </h3>
              <p className="text-base sm:text-lg text-purple-200/90 max-w-md leading-relaxed font-medium">
                {meta.emptyNote}
              </p>
            </div>
          )}
        </motion.div>
      </div>

      {/* Bottom Glowing Feature Badges - Exclusivo no botão de Tutoriais conforme solicitado */}
      {screenId === 'tutoriais' && (
        <div className="mt-4 sm:mt-5 lg:mt-6 w-full">
          <ValueBadges />
        </div>
      )}
    </div>
  );
};
