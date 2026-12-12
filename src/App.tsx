/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sidebar } from './components/Sidebar.tsx';
import { Header } from './components/Header.tsx';
import { InicioScreen } from './components/screens/InicioScreen.tsx';
import { CriarMoldesScreen } from './components/screens/CriarMoldesScreen.tsx';
import { CriarEstampasScreen } from './components/screens/CriarEstampasScreen.tsx';
import { CalcularPrecoScreen } from './components/screens/CalcularPrecoScreen.tsx';
import { CriarIAScreen } from './components/screens/CriarIAScreen.tsx';
import { PapelariaScreen } from './components/screens/PapelariaScreen.tsx';
import { DesignDivulgacaoScreen } from './components/screens/DesignDivulgacaoScreen.tsx';
import { OtherScreens } from './components/screens/OtherScreens.tsx';
import { ToolModal } from './components/ToolModal.tsx';
import { ScreenId } from './types.ts';
import { FavoritesProvider } from './context/FavoritesContext.tsx';
import { AuthProvider, useAuth } from './auth/AuthContext.tsx';
import { isValidPhone } from './meu-atelie/utils/phoneMask.ts';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/space-client.ts';
import MeuAtelieApp from './meu-atelie/App.tsx';
import { RapportMagicProApp } from './components/rapport/RapportMagicProApp.tsx';
import { StudioMoldesApp } from './components/studio/StudioMoldesApp.tsx';
import { MoldesBoxApp } from './components/moldes-box/MoldesBoxApp.tsx';
import { PrecifiqueArtesApp } from './components/precifique/App.tsx';
import { AmorEmFocoApp } from './components/amor-em-foco/AmorEmFocoApp.tsx';

const PrecifiqueBordadoApp = React.lazy(() => import('./components/precifique-bordado/PrecifiqueBordadoApp.tsx'));
const BibliotecaPremiumApp = React.lazy(() => import('./components/biblioteca-premium/BibliotecaPremiumApp.tsx'));
const DriveArquivosApp = React.lazy(() => import('./components/drive-arquivos/DriveArquivosApp.tsx'));
const MockupAiStudioApp = React.lazy(() => import('./components/mockupai-studio/MockupAiStudioApp.tsx'));
const MockupNecessaireApp = React.lazy(() => import('./components/mockup-necessaire/MockupNecessaireApp.tsx'));
const MockupProApp = React.lazy(() => import('./components/mockup-pro/MockupProApp.tsx'));
const RemoveFundoApp = React.lazy(() => import('./components/remove-fundo/RemoveFundoApp.tsx').then((m) => ({ default: m.RemoveFundoApp })));
const ArteMagicaApp = React.lazy(() => import('./components/arte-magica/ArteMagicaApp.tsx'));
const InfluencerProApp = React.lazy(() => import('./components/influencer-pro/InfluencerProApp.tsx'));
const InfluencerElitePremiumApp = React.lazy(() => import('./components/influencer-elite-premium/InfluencerElitePremiumApp.tsx').then((m) => ({ default: m.InfluencerElitePremiumApp })));
const ImpulsoCriativoApp = React.lazy(() => import('./components/influencer-pro/ImpulsoCriativoApp.tsx').then((m) => ({ default: m.ImpulsoCriativoApp })));
const LuminaStudioApp = React.lazy(() => import('./components/lumina-studio/LuminaStudioApp.tsx'));
const MagicIAApp = React.lazy(() => import('./components/magicia/MagicIAApp.tsx'));
const MagicStudioApp = React.lazy(() => import('./components/magic-studio/Magic_Studio.tsx'));
const MagicFlowStudioApp = React.lazy(() => import('./components/magic-flow-studio/MagicFlowStudioApp.tsx'));
const MagicPromptsApp = React.lazy(() => import('./components/magic-prompts/MagicPromptsApp.tsx'));
const GaleriaStoryApp = React.lazy(() => import('./components/galeria-story/GaleriaStoryApp.tsx'));
const FigurinhasApp = React.lazy(() => import('./components/figurinhas/FigurinhasApp.tsx'));
const GeradorThumbnailApp = React.lazy(() => import('./components/gerador-thumbnail/GeradorThumbnailApp.tsx'));
const FabricaDeCriativosApp = React.lazy(() => import('./components/fabrica-criativos/FabricaDeCriativosApp.tsx').then((m) => ({ default: m.FabricaDeCriativosApp })));
const MagicArtMakerApp = React.lazy(() => import('./components/magic-art-maker/MagicArtMakerApp.tsx').then((m) => ({ default: m.MagicArtMakerApp })));
const ViralMotionApp = React.lazy(() => import('./components/viral-motion/ViralMotionApp.tsx').then((m) => ({ default: m.ViralMotionApp })));
const PostMagicApp = React.lazy(() => import('./components/postmagic/PostMagicApp.tsx').then((m) => ({ default: m.PostMagicApp })));
const AdsStudioProApp = React.lazy(() => import('./components/ads-studio-pro/AdsStudioProApp.tsx').then((m) => ({ default: m.AdsStudioProApp })));
const MagicSplitApp = React.lazy(() => import('./components/magic-split/MagicSplitApp.tsx').then((m) => ({ default: m.MagicSplitApp })));
const QrMagicStudioApp = React.lazy(() => import('./components/qr-magic-studio/QrMagicStudioApp.tsx').then((m) => ({ default: m.QrMagicStudioApp })));
// Aplicativos portados do Muse (um por vez, começando pelo login).
const LoginScreen = React.lazy(() => import('./auth/LoginScreen.tsx').then((m) => ({ default: m.LoginScreen })));
const LandingPage = React.lazy(() => import('./components/landing/LandingPage.tsx').then((m) => ({ default: m.LandingPage })));
const AccountScreen = React.lazy(() => import('./auth/LoginScreen.tsx').then((m) => ({ default: m.AccountScreen })));
const TelefoneGateScreen = React.lazy(() => import('./auth/LoginScreen.tsx').then((m) => ({ default: m.TelefoneGateScreen })));
const MagicGraftsApp = React.lazy(() => import('./components/apps/grafts/App.tsx').then((m) => ({ default: m.App })));
const MagicConviteApp = React.lazy(() => import('./components/apps/convite/App.tsx').then((m) => ({ default: m.App })));
const MascotinhoEscolarApp = React.lazy(() => import('./components/apps/mascotinho-escolar/App.tsx').then((m) => ({ default: m.MascotinhoEscolarApp })));
const MagicCosturaApp = React.lazy(() => import('./components/apps/costura/App.tsx').then((m) => ({ default: m.App })));
const EtiquetaMagicaApp = React.lazy(() => import('./components/apps/etiqueta-magica/App.tsx').then((m) => ({ default: m.App })));
const AdminShell = React.lazy(() => import('./components/admin/AdminShell.tsx'));

// F5 sem voltar para o início: a tela e o aplicativo abertos ficam
// guardados na sessão do navegador (a mesma marca que o PR #111 criou
// só para o Mockup de Caneca, agora para a plataforma inteira). Fechar
// a aba apaga a marca; os portões de login, WhatsApp e pagamento
// continuam valendo antes de qualquer aplicativo aparecer.
const PLACE_KEY = "wisemagic_open_app";
const SCREEN_IDS: ScreenId[] = [
  'inicio', 'tutoriais', 'meu-atelie', 'criar-moldes', 'criar-estampas',
  'calcular-preco', 'criar-com-ia', 'design-divulgacao', 'papelaria',
  'drive-arquivos', 'biblioteca-premium', 'meus-favoritos', 'ajuda-suporte',
];
type SavedPlace = { screen: ScreenId; app: string | null };
function readSavedPlace(): SavedPlace | null {
  try {
    const raw = sessionStorage.getItem(PLACE_KEY);
    if (!raw) return null;
    // Formato antigo (PR #111): só o nome do Mockup de Caneca.
    if (raw === "mockupai-studio") return { screen: 'inicio', app: 'mockupai-studio' };
    const parsed = JSON.parse(raw);
    const screen = SCREEN_IDS.includes(parsed?.screen) ? parsed.screen : 'inicio';
    const app = typeof parsed?.app === 'string' ? parsed.app : null;
    return { screen, app };
  } catch {
    return null;
  }
}

function AppShell() {
  // Check if URL directly targets client storefront
  const isDirectStore = typeof window !== 'undefined' && (
    window.location.search.includes('loja') ||
    window.location.search.includes('atelie') ||
    window.location.search.includes('mode=loja') ||
    window.location.pathname.startsWith('/loja')
  );

  // Onde a pessoa estava antes do F5 (a vitrine pública da loja pelo
  // link direto não usa a marca: abre a loja, como sempre).
  const [savedPlace] = useState<SavedPlace | null>(() =>
    isDirectStore ? null : readSavedPlace()
  );

  // Set default activeScreen to 'meu-atelie' if URL requested store,
  // otherwise volta para a tela em que a pessoa estava antes do F5.
  const [activeScreen, setActiveScreen] = useState<ScreenId>(() => {
    if (isDirectStore) return 'meu-atelie';
    return savedPlace?.screen ?? 'inicio';
  });
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [activeToolPreview, setActiveToolPreview] = useState<string | null>(null);
  const [isRapportOpen, setIsRapportOpen] = useState(() => savedPlace?.app === 'rapport');
  const [isStudioMoldesOpen, setIsStudioMoldesOpen] = useState(() => savedPlace?.app === 'studio-moldes');
  const [isMoldesBoxOpen, setIsMoldesBoxOpen] = useState(() => savedPlace?.app === 'moldes-box');
  const [isPrecifiqueArtesOpen, setIsPrecifiqueArtesOpen] = useState(() => savedPlace?.app === 'precifique-artes');
  const [isPrecifiqueBordadoOpen, setIsPrecifiqueBordadoOpen] = useState(() => savedPlace?.app === 'precifique-bordado');
  const [isMockupAiStudioOpen, setIsMockupAiStudioOpen] = useState(
    () => savedPlace?.app === 'mockupai-studio'
  );
  const [isMockupNecessaireOpen, setIsMockupNecessaireOpen] = useState(() => savedPlace?.app === 'mockup-necessaire');
  const [isMockupProOpen, setIsMockupProOpen] = useState(() => savedPlace?.app === 'mockup-pro');
  const [isRemoveFundoOpen, setIsRemoveFundoOpen] = useState(() => savedPlace?.app === 'remove-fundo');
  const [isArteMagicaOpen, setIsArteMagicaOpen] = useState(() => savedPlace?.app === 'arte-magica');
  const [isInfluencerProOpen, setIsInfluencerProOpen] = useState(() => savedPlace?.app === 'influencer-pro');
  const [isInfluencerElitePremiumOpen, setIsInfluencerElitePremiumOpen] = useState(() => savedPlace?.app === 'influencer-elite-premium');
  const [isImpulsoCriativoOpen, setIsImpulsoCriativoOpen] = useState(() => savedPlace?.app === 'impulso-criativo');
  const [isLuminaStudioOpen, setIsLuminaStudioOpen] = useState(() => savedPlace?.app === 'lumina-studio');
  const [isMagicIAOpen, setIsMagicIAOpen] = useState(() => savedPlace?.app === 'magicia');
  const [isMagicStudioOpen, setIsMagicStudioOpen] = useState(() => savedPlace?.app === 'magic-studio');
  const [isMagicFlowStudioOpen, setIsMagicFlowStudioOpen] = useState(() => savedPlace?.app === 'magic-flow-studio');
  const [isMagicPromptsOpen, setIsMagicPromptsOpen] = useState(() => savedPlace?.app === 'magic-prompts');
  const [isGaleriaStoryOpen, setIsGaleriaStoryOpen] = useState(() => savedPlace?.app === 'galeria-story');
  const [isFigurinhasOpen, setIsFigurinhasOpen] = useState(() => savedPlace?.app === 'figurinhas');
  const [isGeradorThumbnailOpen, setIsGeradorThumbnailOpen] = useState(() => savedPlace?.app === 'gerador-thumbnail');
  const [isAmorEmFocoOpen, setIsAmorEmFocoOpen] = useState(() => savedPlace?.app === 'amor-em-foco');
  const [isFabricaCriativosOpen, setIsFabricaCriativosOpen] = useState(() => savedPlace?.app === 'fabrica-criativos');
  const [isMagicArtMakerOpen, setIsMagicArtMakerOpen] = useState(() => savedPlace?.app === 'magic-art-maker');
  const [isViralMotionOpen, setIsViralMotionOpen] = useState(() => savedPlace?.app === 'viral-motion');
  const [isPostMagicOpen, setIsPostMagicOpen] = useState(() => savedPlace?.app === 'postmagic');
  const [isAdsStudioProOpen, setIsAdsStudioProOpen] = useState(() => savedPlace?.app === 'ads-studio-pro');
  const [isMagicSplitOpen, setIsMagicSplitOpen] = useState(() => savedPlace?.app === 'magic-split');
  const [isQrMagicStudioOpen, setIsQrMagicStudioOpen] = useState(() => savedPlace?.app === 'qr-magic-studio');
  const [isMagicGraftsOpen, setIsMagicGraftsOpen] = useState(() => savedPlace?.app === 'magic-grafts');
  const [isMagicConviteOpen, setIsMagicConviteOpen] = useState(() => savedPlace?.app === 'magic-convite');
  const [isMascotinhoEscolarOpen, setIsMascotinhoEscolarOpen] = useState(() => savedPlace?.app === 'mascotinho-escolar');
  const [isMagicCosturaOpen, setIsMagicCosturaOpen] = useState(() => savedPlace?.app === 'magic-costura');
  const [isEtiquetaMagicaOpen, setIsEtiquetaMagicaOpen] = useState(() => savedPlace?.app === 'etiqueta-magica');
  const [isAdminOpen, setIsAdminOpen] = useState(() => savedPlace?.app === 'admin');
  const [isAccountOpen, setIsAccountOpen] = useState(() => savedPlace?.app === 'account');
  // Página de apresentação: visitante sem login vê a landing primeiro;
  // ao clicar em "Criar minha conta" ou "Entrar", abre o login na aba
  // certa. Nulo = mostrar a landing; quem já está logado nem chega aqui.
  const [authTab, setAuthTab] = useState<"login" | "register" | null>(null);
  const { token, user, isPending, logout } = useAuth();

  // Sem assinatura ativa, cliente não entra: só a dona passa sem pagar.
  // (A vitrine pública da loja, isDirectStore, não passa por este portão.)
  const needsPaywall =
    !!token &&
    !!user &&
    user.role !== "owner" &&
    user.subscription?.status !== "active";

  // Portão do WhatsApp: cliente sem WhatsApp válido não entra — nem na
  // tela de assinatura. A dona é isenta (a conta dela pode não ter
  // telefone salvo e não pode ficar travada fora do próprio admin).
  const needsTelefone =
    !!token &&
    !!user &&
    user.role !== "owner" &&
    !isValidPhone(user.telefone);

  const handleOpenTool = (tool: string) => {
    if (
      tool === 'Galeria Story' ||
      tool === 'galeria-story' ||
      tool === 'galeria_story' ||
      tool.toLowerCase().includes('galeria story')
    ) {
      setIsGaleriaStoryOpen(true);
    } else if (
      tool === 'Figurinhas' ||
      tool === 'figurinhas' ||
      tool.toLowerCase().includes('figurinha')
    ) {
      setIsFigurinhasOpen(true);
    } else if (
      tool === 'Gerador Thumbnail' ||
      tool === 'gerador-thumbnail' ||
      tool === 'gerador_thumbnail' ||
      tool.toLowerCase().includes('thumbnail')
    ) {
      setIsGeradorThumbnailOpen(true);
    } else if (
      tool === 'Amor em foco' ||
      tool === 'amor-em-foco' ||
      tool === 'amor_em_foco' ||
      tool.toLowerCase().includes('amor em foco')
    ) {
      setIsAmorEmFocoOpen(true);
    } else if (
      tool === 'Magic Prompts' ||
      tool === 'magic-prompts' ||
      tool === 'magic_prompts' ||
      tool.toLowerCase().includes('magic prompt')
    ) {
      setIsMagicPromptsOpen(true);
    } else if (
      tool === 'Magic Flow Studio' ||
      tool === 'magic-flow-studio' ||
      tool === 'magic_flow_studio' ||
      tool.toLowerCase().includes('magic flow')
    ) {
      setIsMagicFlowStudioOpen(true);
    } else if (
      tool === 'QR Magic Studio' ||
      tool === 'qr-magic' ||
      tool.toLowerCase().includes('qr magic')
    ) {
      setIsQrMagicStudioOpen(true);
    } else if (
      tool === 'MAGIC STUDIO' ||
      tool === 'Magic Studio' ||
      tool === 'magic-studio' ||
      tool === 'magic_studio' ||
      tool === 'magiccarte meker' ||
      tool === 'magiccarte-meker' ||
      tool.toLowerCase().includes('magic studio')
    ) {
      setIsMagicStudioOpen(true);
    } else if (
      tool === 'Arte Mágica' ||
      tool === 'arte-magica' ||
      tool === 'arte_magica' ||
      tool.toLowerCase().includes('arte mágica') ||
      tool.toLowerCase().includes('arte magica')
    ) {
      setIsArteMagicaOpen(true);
    } else if (
      tool === 'MagicIA Gerador Mágico' ||
      tool === 'magicia-gerador-magico' ||
      tool === 'magicia_gerador_magico' ||
      tool.toLowerCase().includes('magicia')
    ) {
      setIsMagicIAOpen(true);
    } else if (
      tool === 'Impulso Criativo' ||
      tool === 'impulso-criativo' ||
      tool === 'impulso_criativo' ||
      tool.toLowerCase().includes('impulso criativo')
    ) {
      setIsImpulsoCriativoOpen(true);
    } else if (
      tool === 'Fábrica de Criativo' ||
      tool === 'fabrica-criativo' ||
      tool === 'fabrica_criativo' ||
      tool.toLowerCase().includes('fábrica de criativo') ||
      tool.toLowerCase().includes('fabrica de criativo')
    ) {
      setIsFabricaCriativosOpen(true);
    } else if (
      tool === 'MagicArt Maker' ||
      tool === 'magic-art-maker' ||
      tool === 'magic_art_maker' ||
      tool.toLowerCase().includes('magicart maker') ||
      tool.toLowerCase().includes('magic art maker')
    ) {
      setIsMagicArtMakerOpen(true);
    } else if (
      tool === 'Viral Motion IA' ||
      tool === 'viral-motion' ||
      tool === 'viral_motion' ||
      tool.toLowerCase().includes('viral motion')
    ) {
      setIsViralMotionOpen(true);
    } else if (
      tool === 'PostMagic AI' ||
      tool === 'postmagic' ||
      tool === 'postmagic-ai' ||
      tool === 'postmagic_ai' ||
      tool.toLowerCase().includes('postmagic')
    ) {
      setIsPostMagicOpen(true);
    } else if (
      tool === 'ADS Studio Pro' ||
      tool === 'ads-studio-pro' ||
      tool === 'ads_studio_pro' ||
      tool.toLowerCase().includes('ads studio')
    ) {
      setIsAdsStudioProOpen(true);
    } else if (
      tool === 'Magic Split' ||
      tool === 'magic-split' ||
      tool === 'magic_split' ||
      tool.toLowerCase().includes('magic split')
    ) {
      setIsMagicSplitOpen(true);
    } else if (
      tool === 'Influencer Elite Premium' ||
      tool === 'influencer-elite-premium' ||
      tool.toLowerCase().includes('influencer elite premium')
    ) {
      // Antes do "influencer" genérico abaixo: o Premium é o aplicativo
      // completo (foto + vídeo); o influencer_pro antigo só faz foto.
      setIsInfluencerElitePremiumOpen(true);
    } else if (
      tool === 'influencer_pro' ||
      tool === 'influencer-pro' ||
      tool.toLowerCase().includes('influencer')
    ) {
      setIsInfluencerProOpen(true);
    } else if (
      tool === 'Lumina Studio' ||
      tool === 'lumina-studio' ||
      tool === 'lumina_studio' ||
      tool.toLowerCase().includes('lumina')
    ) {
      setIsLuminaStudioOpen(true);
    } else if (
      tool === 'remove_imagem' ||
      tool === 'remove-imagem' ||
      tool.toLowerCase().includes('remove_imagem') ||
      tool.toLowerCase().includes('remove fundo') ||
      tool.toLowerCase().includes('removedor')
    ) {
      setIsRemoveFundoOpen(true);
    } else if (
      tool === 'mockup_necessaire' ||
      tool === 'mockup-necessaire' ||
      tool.toLowerCase().includes('necessaire')
    ) {
      setIsMockupNecessaireOpen(true);
    } else if (
      tool === 'Mockup Pro' ||
      tool === 'mockup-pro' ||
      tool.toLowerCase().includes('mockup pro')
    ) {
      setIsMockupProOpen(true);
    } else if (
      tool === 'MockupAI Studio' ||
      tool === 'mockupai-studio' ||
      tool.toLowerCase().includes('mockupai') ||
      tool.toLowerCase().includes('mockup ai')
    ) {
      setIsMockupAiStudioOpen(true);
    } else if (
      tool === 'Rapport Magic Pro' ||
      tool === 'Rapport' ||
      tool.toLowerCase().includes('rapport')
    ) {
      setIsRapportOpen(true);
    } else if (
      tool === 'Studio de Moldes' ||
      tool === 'studio-moldes' ||
      tool.toLowerCase().includes('studio de moldes')
    ) {
      setIsStudioMoldesOpen(true);
    } else if (
      tool === 'Moldes Box Sob Medida' ||
      tool === 'moldes-box' ||
      tool.toLowerCase().includes('moldes box') ||
      tool.toLowerCase().includes('box sob medida') ||
      tool.toLowerCase().includes('calculadora')
    ) {
      setIsMoldesBoxOpen(true);
    } else if (
      tool === 'Precifique Bordado' ||
      tool === 'precifique-bordado' ||
      tool.toLowerCase().includes('bordado')
    ) {
      setIsPrecifiqueBordadoOpen(true);
    } else if (
      tool === 'Precifique Artes' ||
      tool === 'precifique-artes' ||
      tool.toLowerCase().includes('precifique')
    ) {
      setIsPrecifiqueArtesOpen(true);
    } else if (
      tool === 'Biblioteca Premium' ||
      tool === 'biblioteca-premium' ||
      tool.toLowerCase().includes('biblioteca')
    ) {
      setActiveScreen('biblioteca-premium');
    } else if (
      tool === 'Drive de Arquivos' ||
      tool === 'drive-arquivos' ||
      tool.toLowerCase().includes('drive')
    ) {
      setActiveScreen('drive-arquivos');
    } else if (
      tool === 'Magic Grafts' ||
      tool === 'magic-grafts' ||
      tool.toLowerCase().includes('magic grafts')
    ) {
      setIsMagicGraftsOpen(true);
    } else if (
      tool === 'Magic Convite' ||
      tool === 'magic-convite' ||
      tool.toLowerCase().includes('magic convite')
    ) {
      setIsMagicConviteOpen(true);
    } else if (
      tool === 'Mascotinho Escolar' ||
      tool === 'mascotinho-escolar' ||
      tool.toLowerCase().includes('mascotinho')
    ) {
      setIsMascotinhoEscolarOpen(true);
    } else if (
      tool === 'Magic Costura' ||
      tool === 'magic-costura' ||
      tool.toLowerCase().includes('magic costura')
    ) {
      setIsMagicCosturaOpen(true);
    } else if (
      tool === 'Criar Etiquetas' ||
      tool === 'criar-etiquetas' ||
      tool.toLowerCase().includes('criar etiqueta')
    ) {
      setIsEtiquetaMagicaOpen(true);
    } else if (
      tool === 'Tutoriais' ||
      tool === 'tutoriais' ||
      tool.toLowerCase().includes('tutorial')
    ) {
      setActiveScreen('tutoriais');
    } else {
      setActiveToolPreview(tool);
    }
  };

  React.useEffect(() => {
    const handleOpenToolEvent = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent.detail) {
        handleOpenTool(customEvent.detail);
      }
    };
    window.addEventListener('wisemagic_open_tool', handleOpenToolEvent);
    // O botão Admin CMS do Header dispara este evento; a tela Minha Conta
    // (Header > Cliente) dispara 'wisemagic_open_account'.
    const handleOpenAdmin = () => setIsAdminOpen(true);
    const handleOpenAccount = () => setIsAccountOpen(true);
    window.addEventListener('wisemagic_open_admin', handleOpenAdmin);
    window.addEventListener('wisemagic_open_account', handleOpenAccount);
    return () => {
      window.removeEventListener('wisemagic_open_tool', handleOpenToolEvent);
      window.removeEventListener('wisemagic_open_admin', handleOpenAdmin);
      window.removeEventListener('wisemagic_open_account', handleOpenAccount);
    };
  }, []);

  // Guarda onde a pessoa está (tela + aplicativo aberto) na sessão: o
  // F5 volta para o mesmo lugar em vez do início da plataforma. A
  // ordem abaixo é a mesma da renderização (o primeiro aberto é o que
  // aparece); Meu Ateliê, Biblioteca Premium e Drive são telas que
  // aparecem antes dos aplicativos. A sessão morre ao fechar a aba.
  React.useEffect(() => {
    try {
      if (isDirectStore) return;
      let app: string | null = null;
      if (activeScreen === 'meu-atelie') app = null;
      else if (isRapportOpen) app = 'rapport';
      else if (isAmorEmFocoOpen) app = 'amor-em-foco';
      else if (isFabricaCriativosOpen) app = 'fabrica-criativos';
      else if (isMagicArtMakerOpen) app = 'magic-art-maker';
      else if (isViralMotionOpen) app = 'viral-motion';
      else if (isPostMagicOpen) app = 'postmagic';
      else if (isAdsStudioProOpen) app = 'ads-studio-pro';
      else if (isMagicSplitOpen) app = 'magic-split';
      else if (isQrMagicStudioOpen) app = 'qr-magic-studio';
      else if (isStudioMoldesOpen) app = 'studio-moldes';
      else if (isMoldesBoxOpen) app = 'moldes-box';
      else if (isPrecifiqueBordadoOpen) app = 'precifique-bordado';
      else if (isPrecifiqueArtesOpen) app = 'precifique-artes';
      else if (activeScreen === 'biblioteca-premium' || activeScreen === 'drive-arquivos') app = null;
      else if (isMockupAiStudioOpen) app = 'mockupai-studio';
      else if (isMockupNecessaireOpen) app = 'mockup-necessaire';
      else if (isMockupProOpen) app = 'mockup-pro';
      else if (isRemoveFundoOpen) app = 'remove-fundo';
      else if (isArteMagicaOpen) app = 'arte-magica';
      else if (isImpulsoCriativoOpen) app = 'impulso-criativo';
      else if (isInfluencerProOpen) app = 'influencer-pro';
      else if (isInfluencerElitePremiumOpen) app = 'influencer-elite-premium';
      else if (isLuminaStudioOpen) app = 'lumina-studio';
      else if (isMagicIAOpen) app = 'magicia';
      else if (isMagicStudioOpen) app = 'magic-studio';
      else if (isMagicFlowStudioOpen) app = 'magic-flow-studio';
      else if (isMagicPromptsOpen) app = 'magic-prompts';
      else if (isGaleriaStoryOpen) app = 'galeria-story';
      else if (isFigurinhasOpen) app = 'figurinhas';
      else if (isGeradorThumbnailOpen) app = 'gerador-thumbnail';
      else if (isMagicGraftsOpen) app = 'magic-grafts';
      else if (isMagicConviteOpen) app = 'magic-convite';
      else if (isMascotinhoEscolarOpen) app = 'mascotinho-escolar';
      else if (isMagicCosturaOpen) app = 'magic-costura';
      else if (isEtiquetaMagicaOpen) app = 'etiqueta-magica';
      else if (isAdminOpen) app = 'admin';
      else if (isAccountOpen) app = 'account';
      sessionStorage.setItem(PLACE_KEY, JSON.stringify({ screen: activeScreen, app }));
    } catch { /* sessão indisponível */ }
  }, [activeScreen, isRapportOpen, isAmorEmFocoOpen, isFabricaCriativosOpen, isMagicArtMakerOpen, isViralMotionOpen, isPostMagicOpen, isAdsStudioProOpen, isMagicSplitOpen, isQrMagicStudioOpen, isStudioMoldesOpen, isMoldesBoxOpen, isPrecifiqueBordadoOpen, isPrecifiqueArtesOpen, isMockupAiStudioOpen, isMockupNecessaireOpen, isMockupProOpen, isRemoveFundoOpen, isArteMagicaOpen, isImpulsoCriativoOpen, isInfluencerProOpen, isInfluencerElitePremiumOpen, isLuminaStudioOpen, isMagicIAOpen, isMagicStudioOpen, isMagicFlowStudioOpen, isMagicPromptsOpen, isGaleriaStoryOpen, isFigurinhasOpen, isGeradorThumbnailOpen, isMagicGraftsOpen, isMagicConviteOpen, isMascotinhoEscolarOpen, isMagicCosturaOpen, isEtiquetaMagicaOpen, isAdminOpen, isAccountOpen]);

  // No celular, ao trocar de tela, voltar para o topo da página: sem isso
  // a tela nova abre na posição de rolagem da tela anterior, com a parte
  // de cima cortada e os botões de cima fora de alcance. Só no celular
  // (menos de 1024 px); no computador nada muda.
  React.useEffect(() => {
    if (window.innerWidth < 1024) {
      window.scrollTo({ top: 0 });
    }
  }, [activeScreen]);

  // Portão de login: sem sessão, primeiro a página de apresentação
  // (o que é a WiseMagic, o que tem dentro e o preço); os botões dela
  // abrem a tela de entrar/criar conta que já existe. A vitrine pública
  // da loja continua aberta sem login.
  if (!isDirectStore && !token) {
    return (
      <React.Suspense
        fallback={
          <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
            <div className="size-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
            <p className="text-sm font-bold text-purple-300">Abrindo a WiseMagic...</p>
          </div>
        }
      >
        {authTab ? (
          <LoginScreen initialTab={authTab} />
        ) : (
          <LandingPage
            onLogin={() => setAuthTab("login")}
            onRegister={() => setAuthTab("register")}
          />
        )}
      </React.Suspense>
    );
  }

  // Sessão salva, conferindo a conta: espera carregar para não piscar a
  // tela de pagamento para quem já pagou (ou a home para quem não pagou).
  if (!isDirectStore && token && isPending) {
    return (
      <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
        <div className="size-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
        <p className="text-sm font-bold text-purple-300">Abrindo sua conta...</p>
      </div>
    );
  }

  // Sessão inválida (expirou no servidor): volta para o login.
  if (!isDirectStore && token && !user) {
    return (
      <React.Suspense
        fallback={
          <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
            <div className="size-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
            <p className="text-sm font-bold text-purple-300">Abrindo a WiseMagic...</p>
          </div>
        }
      >
        <LoginScreen />
      </React.Suspense>
    );
  }

  // Portão do WhatsApp: cliente sem WhatsApp válido informa o número
  // antes de qualquer outra tela — inclusive antes da tela de assinatura.
  // A dona passa direto. Depois de salvar, a tela some sozinha.
  if (!isDirectStore && needsTelefone && token && user) {
    return (
      <React.Suspense
        fallback={
          <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
            <div className="size-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
            <p className="text-sm font-bold text-purple-300">Abrindo sua conta...</p>
          </div>
        }
      >
        <TelefoneGateScreen token={token} user={user} onLogout={logout} />
      </React.Suspense>
    );
  }

  // Portão de pagamento: cliente sem assinatura ativa não vê home, menu,
  // ferramentas nem botão nenhum — só a tela de assinatura (com o botão
  // "Já paguei — verificar agora" e Sair, da Minha Conta). A dona passa
  // direto. Quando o pagamento confirmar, a tela some sozinha.
  if (!isDirectStore && needsPaywall && token && user) {
    return (
      <React.Suspense
        fallback={
          <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
            <div className="size-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
            <p className="text-sm font-bold text-purple-300">Abrindo sua conta...</p>
          </div>
        }
      >
        <div className="min-h-screen bg-[var(--bg,#100420)] text-[var(--text,#fff)]">
          <main className="mx-auto w-full max-w-xl px-4 pb-10 pt-6">
            <div className="mb-4 rounded-3xl border border-pink-500/40 bg-gradient-to-br from-purple-900/60 to-pink-900/40 p-6 text-center">
              <p className="text-2xl font-extrabold">Assine para entrar na WiseMagic ✨</p>
              <p className="mt-2 text-sm text-white/80">
                O Plano Mensal libera todas as ferramentas: criar com IA,
                moldes, mockups, precificar e organizar seu ateliê, tudo num
                só lugar. Você entra agora e paga no Mercado Pago.
              </p>
              <p className="mt-2 text-lg font-extrabold text-pink-300">
                Mensal R$ 49,90
              </p>
            </div>
            <AccountScreen token={token} user={user} onLogout={logout} />
          </main>
        </div>
      </React.Suspense>
    );
  }

  // When 'meu-atelie' is active, render full-featured store & atelier management workspace
  if (activeScreen === 'meu-atelie') {
    return (
      <FavoritesProvider>
        {/* Vitrine pública sem login (ou sem assinatura): só a loja, sem
            caminho para o painel do ateliê. Quem está logado e pagou (ou é
            a dona) vê o painel normalmente. */}
        <MeuAtelieApp
          storefrontOnly={isDirectStore && (!token || needsPaywall)}
          onBackToWiseMagic={() => setActiveScreen('inicio')}
        />
      </FavoritesProvider>
    );
  }

  // When Rapport Magic Pro is open, render the full application
  if (isRapportOpen) {
    return (
      <FavoritesProvider>
        <RapportMagicProApp onClose={() => setIsRapportOpen(false)} />
      </FavoritesProvider>
    );
  }

  // When Amor Em Foco is open, render the application
  if (isAmorEmFocoOpen) {
    return (
      <FavoritesProvider>
        <AmorEmFocoApp onClose={() => setIsAmorEmFocoOpen(false)} />
      </FavoritesProvider>
    );
  }

  // When Fábrica de Criativos is open, render the application
  if (isFabricaCriativosOpen) {
    return (
      <FavoritesProvider>
        <FabricaDeCriativosApp onClose={() => setIsFabricaCriativosOpen(false)} />
      </FavoritesProvider>
    );
  }

  // When MagicArt Maker is open, render the application
  if (isMagicArtMakerOpen) {
    return (
      <FavoritesProvider>
        <MagicArtMakerApp onClose={() => setIsMagicArtMakerOpen(false)} />
      </FavoritesProvider>
    );
  }

  // When Viral Motion IA is open, render the application
  if (isViralMotionOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-purple-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-400">Carregando Viral Motion IA...</p>
            </div>
          }
        >
          <ViralMotionApp onClose={() => setIsViralMotionOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When PostMagic AI is open, render the application (estúdio de IA
  // publicitário da dona, portado do Google Flow, em Design e Divulgação)
  if (isPostMagicOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-purple-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-400">Carregando PostMagic AI...</p>
            </div>
          }
        >
          <PostMagicApp onClose={() => setIsPostMagicOpen(false)} userEmail={user?.email ?? undefined} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When ADS Studio Pro is open, render the application
  if (isAdsStudioProOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-orange-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-orange-400">Carregando ADS Studio Pro...</p>
            </div>
          }
        >
          <AdsStudioProApp onClose={() => setIsAdsStudioProOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Magic Split is open, render the application
  if (isMagicSplitOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-orange-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-orange-400">Carregando Magic Split...</p>
            </div>
          }
        >
          <MagicSplitApp onClose={() => setIsMagicSplitOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When QR Magic Studio is open, render the application
  if (isQrMagicStudioOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-pink-400">Carregando QR Magic Studio...</p>
            </div>
          }
        >
          <QrMagicStudioApp onClose={() => setIsQrMagicStudioOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }


  // When Studio de Moldes is open, render the full application
  if (isStudioMoldesOpen) {
    return (
      <FavoritesProvider>
        <StudioMoldesApp onClose={() => setIsStudioMoldesOpen(false)} />
      </FavoritesProvider>
    );
  }

  // When Moldes Box Sob Medida is open, render the full application
  if (isMoldesBoxOpen) {
    return (
      <FavoritesProvider>
        <MoldesBoxApp onClose={() => setIsMoldesBoxOpen(false)} />
      </FavoritesProvider>
    );
  }

  // When Precifique Bordado is open, render the full application
  if (isPrecifiqueBordadoOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#F5F2ED] flex flex-col items-center justify-center font-sans">
              <div className="w-10 h-10 border-4 border-amber-600 border-t-transparent rounded-full animate-spin mb-4" />
              <p className="text-stone-700 font-bold text-sm">Carregando Precifique Bordado...</p>
            </div>
          }
        >
          <PrecifiqueBordadoApp onClose={() => setIsPrecifiqueBordadoOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Precifique Artes is open, render the full application
  if (isPrecifiqueArtesOpen) {
    return (
      <FavoritesProvider>
        <PrecifiqueArtesApp
          onClose={() => setIsPrecifiqueArtesOpen(false)}
          userEmail={user?.email ?? undefined}
        />
      </FavoritesProvider>
    );
  }

  // When Biblioteca Premium is open, render the full application without outer WiseMagic Header (no "Cliente | Sair")
  if (activeScreen === 'biblioteca-premium') {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
              <div className="size-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-300">Carregando Biblioteca Premium...</p>
            </div>
          }
        >
          <BibliotecaPremiumApp onBack={() => setActiveScreen('inicio')} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Drive de Arquivos is open, render the full application without outer WiseMagic Header
  if (activeScreen === 'drive-arquivos') {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
              <div className="size-10 rounded-full border-4 border-amber-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-300">Carregando Drive de Arquivos...</p>
            </div>
          }
        >
          <DriveArquivosApp
            onBack={() => setActiveScreen('inicio')}
            onOpenStudioWithItem={() => {
              setIsStudioMoldesOpen(true);
            }}
            onOpenRapportWithItem={() => {
              setIsRapportOpen(true);
            }}
          />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When MockupAI Studio is open, render the full application
  if (isMockupAiStudioOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#181122] flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-purple-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-300">Carregando MockupAI Studio...</p>
            </div>
          }
        >
          <MockupAiStudioApp onClose={() => setIsMockupAiStudioOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Mockup Necessaire is open, render the full application
  if (isMockupNecessaireOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#070112] flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-pink-300">Carregando Mockup Necessaire...</p>
            </div>
          }
        >
          <MockupNecessaireApp onClose={() => setIsMockupNecessaireOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Mockup Pro is open, render the full application
  if (isMockupProOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-pink-300">Carregando Mockup Pro...</p>
            </div>
          }
        >
          <MockupProApp onClose={() => setIsMockupProOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Remove Fundo is open, render the full application
  if (isRemoveFundoOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#070114] flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-pink-300">Carregando Remove Fundo...</p>
            </div>
          }
        >
          <RemoveFundoApp onClose={() => setIsRemoveFundoOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Arte Mágica is open, render the full application
  if (isArteMagicaOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-cyan-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-cyan-300">Carregando Arte Mágica...</p>
            </div>
          }
        >
          <ArteMagicaApp onClose={() => setIsArteMagicaOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Impulso Criativo is open, render the ImpulsoCriativoApp application
  if (isImpulsoCriativoOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-orange-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-orange-400">Carregando Impulso Criativo...</p>
            </div>
          }
        >
          <ImpulsoCriativoApp onClose={() => setIsImpulsoCriativoOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When influencer_pro is open, render the full application
  if (isInfluencerProOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-[#D4AF37] border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-[#D4AF37]">Carregando Influencer Pro...</p>
            </div>
          }
        >
          <InfluencerProApp onClose={() => setIsInfluencerProOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Influencer Elite Premium is open, render the full application
  // (foto + vídeo com Veo, limite de 10 vídeos por mês).
  if (isInfluencerElitePremiumOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-[#D4AF37] border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-[#D4AF37]">Carregando Influencer Elite Premium...</p>
            </div>
          }
        >
          <InfluencerElitePremiumApp
            onClose={() => setIsInfluencerElitePremiumOpen(false)}
            userEmail={user?.email ?? undefined}
          />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Lumina Studio is open, render the full application
  if (isLuminaStudioOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-pink-400">Carregando Lumina Studio...</p>
            </div>
          }
        >
          <LuminaStudioApp onClose={() => setIsLuminaStudioOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When MagicIA Gerador Mágico is open, render the full application
  if (isMagicIAOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-[#f77f00] border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-[#f77f00]">Carregando MagicIA Gerador Mágico...</p>
            </div>
          }
        >
          <MagicIAApp onClose={() => setIsMagicIAOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Magic Studio is open, render the full application
  if (isMagicStudioOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#0d0e15] flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-purple-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-300">Carregando Magic Studio...</p>
            </div>
          }
        >
          <MagicStudioApp onClose={() => setIsMagicStudioOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Magic Flow Studio is open, render the full application
  if (isMagicFlowStudioOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-[#8338ec] border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-300">Carregando Magic Flow Studio...</p>
            </div>
          }
        >
          <MagicFlowStudioApp onClose={() => setIsMagicFlowStudioOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Magic Prompts is open, render the full application
  if (isMagicPromptsOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#0d0914] flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-amber-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-amber-300">Carregando Magic Prompts...</p>
            </div>
          }
        >
          <MagicPromptsApp onClose={() => setIsMagicPromptsOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Galeria Story is open, render the Story Criativo application
  if (isGaleriaStoryOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#0F0F12] flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-[#ff4fd8] border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-[#ff4fd8]">Carregando Story Criativo...</p>
            </div>
          }
        >
          <GaleriaStoryApp onClose={() => setIsGaleriaStoryOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Figurinhas is open, render the Separador de Figurinhas application
  if (isFigurinhasOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#150a1c] flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-pink-400 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-pink-300">Carregando Separador de Figurinhas...</p>
            </div>
          }
        >
          <FigurinhasApp onClose={() => setIsFigurinhasOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Gerador Thumbnail is open, render the Gerador de Thumbnail application
  if (isGeradorThumbnailOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3 font-sans">
              <div className="w-10 h-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-200">Carregando Gerador de Thumbnail...</p>
            </div>
          }
        >
          <GeradorThumbnailApp onClose={() => setIsGeradorThumbnailOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Magic Grafts is open (Papelaria), render the full application
  if (isMagicGraftsOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
              <div className="size-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-300">Carregando Magic Grafts...</p>
            </div>
          }
        >
          <MagicGraftsApp onClose={() => setIsMagicGraftsOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Magic Convite is open (Papelaria), render the full application
  if (isMagicConviteOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
              <div className="size-10 rounded-full border-4 border-purple-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-300">Carregando Magic Convite...</p>
            </div>
          }
        >
          <MagicConviteApp onClose={() => setIsMagicConviteOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Mascotinho Escolar is open (Papelaria), render the full application
  if (isMascotinhoEscolarOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
              <div className="size-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-300">Carregando Mascotinho Escolar...</p>
            </div>
          }
        >
          <MascotinhoEscolarApp onClose={() => setIsMascotinhoEscolarOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Magic Costura is open (Criar Moldes), render the full application
  if (isMagicCosturaOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
              <div className="size-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-300">Carregando Magic Costura...</p>
            </div>
          }
        >
          <MagicCosturaApp onClose={() => setIsMagicCosturaOpen(false)} userEmail={user?.email ?? undefined} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Etiqueta Mágica is open (Design e Divulgação > Criar Etiquetas),
  // render the full application
  if (isEtiquetaMagicaOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
              <div className="size-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-300">Carregando Etiqueta Mágica...</p>
            </div>
          }
        >
          <EtiquetaMagicaApp onClose={() => setIsEtiquetaMagicaOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When the owner admin is open (Header > Admin CMS), render the admin shell
  if (isAdminOpen) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
              <div className="size-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-300">Abrindo o painel do dono...</p>
            </div>
          }
        >
          <AdminShell onClose={() => setIsAdminOpen(false)} />
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  // When Minha Conta is open (Header > Cliente > Minha conta)
  if (isAccountOpen && token && user) {
    return (
      <FavoritesProvider>
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#100420] flex flex-col items-center justify-center text-white gap-3">
              <div className="size-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-purple-300">Abrindo sua conta...</p>
            </div>
          }
        >
          <div className="min-h-screen bg-[var(--bg,#100420)] text-white">
            <div className="mx-auto w-full max-w-xl px-4 pb-10 pt-6">
              <button
                type="button"
                onClick={() => setIsAccountOpen(false)}
                className="mb-4 rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-white/90 hover:bg-white/10"
              >
                ← Voltar para a WiseMagic
              </button>
              <AccountScreen
                token={token}
                user={user}
                onLogout={() => {
                  setIsAccountOpen(false);
                  logout();
                }}
              />
            </div>
          </div>
        </React.Suspense>
      </FavoritesProvider>
    );
  }

  const renderActiveScreen = () => {
    switch (activeScreen) {
      case 'inicio':
        return (
          <InicioScreen
            onNavigate={(screen) => setActiveScreen(screen)}
            onOpenTool={handleOpenTool}
          />
        );
      case 'criar-moldes':
        return (
          <CriarMoldesScreen
            onClose={() => setActiveScreen('inicio')}
            onOpenTool={handleOpenTool}
          />
        );
      case 'criar-estampas':
        return (
          <CriarEstampasScreen
            onClose={() => setActiveScreen('inicio')}
            onOpenTool={handleOpenTool}
          />
        );
      case 'calcular-preco':
        return (
          <CalcularPrecoScreen
            onClose={() => setActiveScreen('inicio')}
            onOpenTool={handleOpenTool}
          />
        );
      case 'criar-com-ia':
        return <CriarIAScreen onOpenTool={handleOpenTool} />;
      case 'papelaria':
        return (
          <PapelariaScreen
            onClose={() => setActiveScreen('inicio')}
            onOpenTool={handleOpenTool}
          />
        );
      case 'design-divulgacao':
        return <DesignDivulgacaoScreen onOpenTool={handleOpenTool} />;
      default:
        return (
          <OtherScreens
            screenId={activeScreen}
            onOpenTool={handleOpenTool}
            onNavigate={(screen) => setActiveScreen(screen)}
          />
        );
    }
  };

  return (
    <FavoritesProvider>
      <div className="min-h-screen bg-[#100420] text-white flex flex-col font-sans selection:bg-pink-500 selection:text-white overflow-x-hidden relative">
        {/* Background ambient lighting */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
          <div className="absolute -top-32 -right-32 w-96 h-96 bg-purple-700/20 rounded-full blur-[140px]" />
          <div className="absolute top-1/3 -left-32 w-96 h-96 bg-pink-600/15 rounded-full blur-[140px]" />
          <div className="absolute -bottom-32 right-1/4 w-96 h-96 bg-fuchsia-800/15 rounded-full blur-[130px]" />
        </div>

        {/* Unified Left Sidebar across all screens */}
        <Sidebar
          activeScreen={activeScreen}
          onSelectScreen={(screen) => setActiveScreen(screen)}
          isOpenMobile={isMobileOpen}
          onToggleMobile={() => setIsMobileOpen(!isMobileOpen)}
        />

        {/* Main Content Area - matched to wider sidebar */}
        <div className="lg:pl-[320px] xl:pl-[350px] 2xl:pl-[380px] flex flex-col min-h-screen z-10 w-full transition-all duration-300">
          {/* Top Header with Cliente | Sair and Mobile Toggle */}
          <Header onToggleMobile={() => setIsMobileOpen(true)} />

          {/* Viewport Content - Full Width Edge-to-Edge aligned without bottom overflow */}
          <main className="flex-1 px-4 sm:px-6 lg:px-8 xl:px-10 pb-4 sm:pb-6 w-full flex flex-col">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeScreen}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="w-full flex-1 flex flex-col"
              >
                {renderActiveScreen()}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Tool Click Preview Dialog */}
        <ToolModal
          toolTitle={activeToolPreview}
          onClose={() => setActiveToolPreview(null)}
        />
      </div>
    </FavoritesProvider>
  );
}

// Portão de login no topo: todo o App (telas e ferramentas) vive dentro do
// AuthProvider, para o Header e as telas saberem quem está logado. A vitrine
// pública da loja (?loja / /loja) não passa pelo portão (veja AppShell).
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </QueryClientProvider>
  );
}
