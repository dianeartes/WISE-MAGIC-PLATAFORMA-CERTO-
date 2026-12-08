// @ts-nocheck
// --- IMPULSO CRIATIVO AI: IGUAL ERA ANTES, COM GERAÇÃO DE VERDADE ---
// Aparência, cores, textos e botões restaurados do aplicativo original:
// fundo em gradiente roxo escuro para marrom/laranja escuro, título em
// gradiente laranja-rosa, coluna estreita e centralizada. Pagamento e
// login do original NÃO voltaram: dentro da WiseMagic o login e o
// pagamento já existem na plataforma.
// A geração vai pelo servidor (POST /api/gemini/generate-image e
// /api/gemini/generate-content, com a chave do Gemini já salva no Admin
// API) e a narração pelo servidor (POST /api/ai/narration). Nada de chave
// no navegador, nada de foto fixa: se a geração falhar, o erro aparece
// em português na tela.
import React, { useState, useRef } from 'react';
import JSZip from 'jszip';
import { Image as ImageIcon, X } from 'lucide-react';
import { sessionTokenHeaders } from '../../lib/space-client';

// --- ÍCONES SVG (do aplicativo original) ---
const IconUser = () => (
  <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 12C14.7614 12 17 9.76142 17 7C17 4.23858 14.7614 2 12 2C9.23858 2 7 4.23858 7 7C7 9.76142 9.23858 12 12 12Z" fill="#ccc" stroke="#fff" strokeWidth="1.5"/>
    <path d="M20.5899 22C20.5899 18.134 16.7448 15 12 15C7.25511 15 3.40991 18.134 3.40991 22" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" fill="#ccc"/>
  </svg>
);

const IconBox = () => (
  <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 3L3 8L12 13L21 8L12 3Z" stroke="#fff" strokeWidth="1.5" fill="#C59E7E"/>
    <path d="M3 8V18L12 23V13L3 8Z" stroke="#fff" strokeWidth="1.5" fill="#D4AC8D"/>
    <path d="M21 8V18L12 23V13L21 8Z" stroke="#fff" strokeWidth="1.5" fill="#B08968"/>
    <path d="M12 13V23" stroke="#fff" strokeWidth="1.5"/>
    <path d="M3 8L12 13L21 8" stroke="#fff" strokeWidth="1.5"/>
  </svg>
);

const IconPalette = () => (
  <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
     <circle cx="12" cy="12" r="10" stroke="#fff" strokeWidth="1.5" fill="#333"/>
     <circle cx="8" cy="10" r="2" fill="#FF6B00"/>
     <circle cx="16" cy="10" r="2" fill="#D946EF"/>
     <circle cx="12" cy="17" r="2" fill="#fff"/>
  </svg>
);

const IconSound = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M11 5L6 9H2V15H6L11 19V5Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M19.07 4.93C20.98 6.84 21.96 9.42 21.96 12C21.96 14.58 20.98 17.16 19.07 19.07M15.54 8.46C16.47 9.39 17 10.66 17 12C17 13.34 16.47 14.61 15.54 15.54" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const THEME = {
  colors: {
    orange: "#FF6B00",
    pink: "#D946EF",
    lilac: "#A855F7",
    dark: "#0a0a0a",
    cardBg: "#121212",
    grayText: "#e0e0e0",
    btnBg: "#1a1a1a",
    green: "#10B981"
  },
};

const VOICE_OPTIONS = [
  { id: 'Kore', label: '👩 Mulher 1 (Padrão)' },
  { id: 'Zephyr', label: '👩 Mulher 2 (Suave)' },
  { id: 'Fenrir', label: '👨 Homem 1 (Profundo)' },
  { id: 'Charon', label: '👨 Homem 2 (Narrador)' },
  { id: 'Puck', label: '🤖 Mascote' },
];

// --- INTELIGÊNCIA DE NICHOS (do aplicativo original) ---
const NICHE_STYLES: Record<string, string> = {
  "Shopee / Dropshipping": "Estilo Marketplace Viral. Cores predominantes: Laranja vibrante e Branco. ELEMENTOS FLUTUANTES 3D: Sacolas de compras laranjas, ícones de % (desconto), moedas, raios de oferta relâmpago e caixas de entrega voando em volta do produto. Fundo degradê laranja/vermelho. Iluminação de alta energia para vendas rápidas e urgência.",
  "Agência": "Estilo Minimalista Tech. Fundo clean, elementos geométricos abstratos, iluminação de neon suave. Transmitir inovação, escala e profissionalismo. Use ângulos dinâmicos.",
  "Gestor de Tráfego": "Estilo Cyber-Analytics. Elementos visuais de gráficos em 3D flutuando, setas de crescimento, interface digital holográfica. Foco em resultados, velocidade e precisão.",
  "E-commerce": "Fotografia de Produto High-End. Fundo infinito ou cenário de estúdio lifestyle. Iluminação de destaque no objeto principal. Cores vibrantes e desejo de compra.",
  "Infoprodutor": "Estilo Autoridade Premium. Foco na figura humana (se houver) ou em elementos de conhecimento (livros, luz, palco). Iluminação dramática tipo 'Rembrandt'. Transmitir sabedoria e sucesso.",
  "Social Media": "Estilo Pop Trendy 3D. ELEMENTOS FLUTUANTES (Social Icons): Ícones de redes sociais 3D (Corações, Likes, Balões de conversa, @) flutuando ao redor da pessoa. Cores vivas e saturadas. Transmitir viralidade.",
  "Negócio Local": "Estilo Acolhedor e Realista. Luz natural (Golden Hour), texturas reais (madeira, tijolo, plantas). Transmitir confiança, proximidade e atendimento humanizado.",
  "Artesanato": "Estilo Ateliê Boutique Moderno. Foco no PRODUTO ACABADO (Bolsas, Acessórios, Cestas, Decoração). Cenário lifestyle ou fundo infinito clean. Iluminação que valorize o design da peça pronta. Transmitir moda artesanal e sofisticação (Evitar focar apenas em novelos ou fios soltos).",
  "Cosméticos": "Estilo Beauty Editorial. Pele perfeita, reflexos de água ou vidro, frescor. Iluminação softbox muito suave. Cores pastéis ou elegantes. Transmitir pureza e transformação.",
  "Moda": "Estilo Fashion Magazine. Poses de poder, alto contraste, cenário urbano ou estúdio chic. Roupas com movimento. Transmitir atitude e tendência.",
  "Alimentação": "Estilo Food Porn. Macro fotografia, fumaça saindo, gotas de orvalho, cores quentes e apetitosas. Iluminação de contra-luz para destacar textura.",
  "Saúde": "Estilo Clinical Clean. Brancos e azuis (ou cores da paleta) muito limpos. Ambientes organizados, luz clara e brilhante. Transmitir higiene, ciência e bem-estar.",
  "Imóveis": "Estilo Arquitetura Luxo. Linhas retas, vidro, luz do dia ampla, interiores modernos ou fachadas imponentes. Transmitir solidez, conforto e alto padrão.",
  "Fitness": "Estilo Crossfit/Gym High Energy. Suor, movimento, iluminação de contraste, cores vibrantes ou escuras com neon. Transmitir superação e força.",
  "Tecnologia": "Estilo Futurista Clean. Gradientes de azul/roxo, vidro, interfaces flutuantes, dispositivos modernos. Transmitir modernidade e inovação.",
  "Turismo": "Estilo Wanderlust. Paisagens deslumbrantes, luz natural perfeita, cores vivas e saturadas. Transmitir liberdade, férias e experiência.",
  "Pets": "Estilo Cute & Fun. Cores alegres, foco na expressão do animal, ângulo baixo. Transmitir amor, fofura e companheirismo.",
  "Advocacia": "Estilo Corporate Serio. Tons de azul marinho, cinza, madeira escura, biblioteca ao fundo. Transmitir confiança, justiça e autoridade.",
  "Finanças": "Estilo Wall Street Moderno. Dourado, verde escuro, elementos de moedas ou gráficos ascendentes sutis. Transmitir prosperidade e segurança.",
  "Arquitetura": "Estilo Design Minimalista. Linhas retas, muita luz, espaços amplos, materiais nobres (concreto, madeira). Transmitir sofisticação.",
  "Automotivo": "Estilo Velocidade e Luxo. Reflexos na lataria, efeito de movimento (motion blur), asfalto, luzes da cidade à noite. Transmitir potência.",
  "Beleza (Serviços)": "Estilo Spa Luxury. Tons nude, pedras, água, iluminação zen, toalhas brancas. Transmitir relaxamento e cuidado.",
  "Educação": "Estilo Learning Inspiration. Livros, foco, luz de leitura, ambiente inspirador, óculos, anotações. Transmitir conhecimento e futuro."
};

const NICHES = [
  { id: "shopee", label: "Shopee / Dropshipping" },
  { id: "agencia", label: "Agência" },
  { id: "gestor", label: "Gestor de Tráfego" },
  { id: "ecommerce", label: "E-commerce" },
  { id: "infoprodutor", label: "Infoprodutor" },
  { id: "socialmedia", label: "Social Media" },
  { id: "negociolocal", label: "Negócio Local" },
  { id: "artesanato", label: "Artesanato" },
  { id: "cosmeticos", label: "Cosméticos" },
  { id: "moda", label: "Moda" },
  { id: "alimentacao", label: "Alimentação" },
  { id: "saude", label: "Saúde" },
  { id: "imoveis", label: "Imóveis" },
  { id: "fitness", label: "Fitness" },
  { id: "tecnologia", label: "Tecnologia" },
  { id: "turismo", label: "Turismo" },
  { id: "pets", label: "Pets" },
  { id: "advocacia", label: "Advocacia" },
  { id: "financas", label: "Finanças" },
  { id: "arquitetura", label: "Arquitetura" },
  { id: "automotivo", label: "Automotivo" },
  { id: "beleza_serv", label: "Beleza (Serviços)" },
  { id: "educacao", label: "Educação" },
  { id: "outro", label: "Outro" },
];

const GENDERS = ["Mulher", "Homem", "Menina", "Menino"];

const FORMATS = [
  { name: "Feed", id: "Feed", ratio: "1:1" },
  { name: "Stories", id: "Stories", ratio: "9:16" },
  { name: "Banner / YouTube", id: "Banner / YouTube", ratio: "16:9" },
  { name: "Loja (900x900)", id: "Loja", ratio: "1:1" },
  { name: "Story Ads (com CTA)", id: "Story Ads", ratio: "9:16" },
  { name: "Story Criativo", id: "Story Criativo", ratio: "9:16" },
];

const STYLES = {
  container: {
    minHeight: "100vh",
    // Fundo original: roxo escuro para marrom/laranja escuro
    background: "radial-gradient(circle at 10% 15%, #3b0764 0%, transparent 60%), radial-gradient(circle at 90% 15%, #7c2d12 0%, transparent 60%), #050505",
    color: "#fff",
    padding: "20px",
    fontFamily: "'Inter', sans-serif",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
  },
  header: {
    textAlign: "center" as const,
    marginTop: "60px",
    marginBottom: "50px",
  },
  topTagline: {
    fontSize: "12px",
    letterSpacing: "4px",
    color: "#e0e0e0",
    textTransform: "uppercase" as const,
    marginBottom: "15px",
    fontWeight: "300",
    opacity: 0.9
  },
  title: {
    fontSize: "48px",
    fontWeight: "900",
    margin: 0,
    textTransform: "uppercase" as const,
    letterSpacing: "-1.5px",
    lineHeight: "1",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap" as const,
    gap: "8px"
  },
  subtitle: {
    color: "#ccc",
    fontSize: "16px",
    marginTop: "20px",
    fontWeight: "400",
    letterSpacing: "0.5px"
  },
  section: {
    backgroundColor: "transparent",
    padding: "0",
    width: "100%",
    maxWidth: "600px",
    marginBottom: "40px",
  },
  sectionTitle: {
    color: THEME.colors.orange,
    fontSize: "16px",
    fontWeight: "800",
    textTransform: "uppercase" as const,
    marginBottom: "20px",
    display: "block",
    letterSpacing: "1px",
  },
  genderContainer: {
    display: "flex",
    gap: "10px",
    marginBottom: "20px",
    overflowX: "auto" as const,
    paddingBottom: "10px",
  },
  genderBtn: (active: boolean) => ({
    padding: "8px 20px",
    borderRadius: "20px",
    border: active ? `1px solid ${THEME.colors.orange}` : "1px solid rgba(255,255,255,0.3)",
    backgroundColor: active ? "rgba(255, 107, 0, 0.1)" : "transparent",
    color: active ? THEME.colors.orange : "#ccc",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
    whiteSpace: "nowrap" as const,
    transition: "0.3s",
  }),
  uploadGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "20px",
  },
  uploadBox: {
    aspectRatio: "1/0.8",
    border: "2px dashed rgba(255,255,255,0.3)",
    borderRadius: "20px",
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center" as const,
    padding: "20px",
    cursor: "pointer",
    position: "relative" as const,
    overflow: "hidden",
    transition: "0.3s",
    boxShadow: "0 4px 20px rgba(0,0,0,0.3)"
  },
  uploadLabelTitle: {
    fontSize: "15px",
    fontWeight: "600",
    color: "#fff",
    marginTop: "15px",
  },
  uploadLabel: {
    fontSize: "11px",
    color: "#ccc",
    marginTop: "5px",
    lineHeight: "1.4",
  },
  paletteContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    gap: '20px',
  },
  palettePreview: {
    width: '100%',
    height: '100px',
    borderRadius: '16px',
    border: '2px dashed rgba(255,255,255,0.3)',
    overflow: 'hidden',
    position: 'relative' as const,
    cursor: 'pointer',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  colorBubbles: {
    display: 'flex',
    gap: '15px',
    justifyContent: 'center',
  },
  colorBubble: (color: string) => ({
    width: '45px',
    height: '45px',
    borderRadius: '50%',
    backgroundColor: color,
    boxShadow: '0 4px 10px rgba(0,0,0,0.3)',
    border: '2px solid rgba(255,255,255,0.2)',
  }),
  nicheGrid: {
    display: "flex",
    flexWrap: "wrap" as const,
    gap: "10px",
  },
  nicheBtn: (active: boolean) => ({
    padding: "10px 18px",
    borderRadius: "12px",
    border: active ? `1px solid ${THEME.colors.pink}` : "1px solid rgba(255,255,255,0.2)",
    backgroundColor: active ? "rgba(217, 70, 239, 0.2)" : "rgba(255, 255, 255, 0.05)",
    color: active ? "#fff" : "#ccc",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
    transition: "0.3s",
  }),
  textarea: {
    width: "100%",
    backgroundColor: "rgba(0,0,0,0.3)",
    border: "1px solid rgba(255,255,255,0.2)",
    borderRadius: "16px",
    padding: "20px",
    color: "#fff",
    minHeight: "120px",
    fontFamily: "inherit",
    fontSize: "15px",
    outline: "none",
    resize: "vertical" as const,
  },
  mainBtn: {
    width: "100%",
    maxWidth: "400px",
    padding: "22px",
    borderRadius: "100px",
    border: "none",
    background: `linear-gradient(90deg, ${THEME.colors.orange} 0%, ${THEME.colors.pink} 100%)`,
    color: "#fff",
    fontSize: "16px",
    fontWeight: "800",
    cursor: "pointer",
    marginTop: "40px",
    marginBottom: "100px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    boxShadow: "0 10px 40px rgba(0, 0, 0, 0.5)",
    letterSpacing: "1px",
    textTransform: "uppercase" as const,
    transition: "transform 0.2s",
  },
  resultsTitle: {
    width: "100%",
    textAlign: "center" as const,
    fontSize: "24px",
    fontWeight: "900",
    color: THEME.colors.pink,
    textTransform: "uppercase" as const,
    margin: "60px 0 30px 0",
    letterSpacing: "2px",
    background: `linear-gradient(to right, ${THEME.colors.orange}, ${THEME.colors.pink})`,
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
  },
  resultsContainer: {
    width: "100%",
    maxWidth: "1400px",
    display: "flex",
    flexWrap: "wrap" as const,
    justifyContent: "center",
    gap: "40px",
    paddingBottom: "100px",
  },
  card: {
    width: "350px",
    display: "flex",
    flexDirection: "column" as const,
    gap: "15px",
  },
  cardImageArea: {
    width: "100%",
    borderRadius: "20px",
    overflow: "hidden",
    border: "1px solid rgba(255,255,255,0.1)",
    background: "#000",
    position: "relative" as const,
  },
  captionBox: {
    backgroundColor: "#0d0d0d",
    borderRadius: "12px",
    padding: "20px",
    border: "1px solid rgba(255,255,255,0.1)",
  },
  captionLabel: {
    color: THEME.colors.orange,
    fontSize: "11px",
    fontWeight: "900",
    textTransform: "uppercase" as const,
    display: "block",
    marginBottom: "10px",
  },
  captionText: {
    fontSize: "13px",
    color: "#f0f0f0",
    lineHeight: "1.5",
    margin: "0 0 20px 0",
    whiteSpace: "pre-wrap" as const,
    fontFamily: "'Inter', sans-serif",
  },
  copyBtn: (copied: boolean) => ({
    width: "100%",
    padding: "14px",
    background: copied ? THEME.colors.pink : `linear-gradient(45deg, ${THEME.colors.orange}, ${THEME.colors.pink})`,
    border: "none",
    borderRadius: "10px",
    color: "#fff",
    fontSize: "13px",
    fontWeight: "900",
    textTransform: "uppercase" as const,
    cursor: "pointer",
    boxShadow: "0 4px 15px rgba(255, 107, 0, 0.4)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    transition: "all 0.3s ease"
  }),
  audioBtn: (loading: boolean) => ({
    width: "100%",
    marginTop: "10px",
    padding: "12px",
    background: loading ? "rgba(255,255,255,0.1)" : `linear-gradient(90deg, #A855F7 0%, ${THEME.colors.pink} 100%)`,
    border: "none",
    borderRadius: "8px",
    color: "#fff",
    fontSize: "12px",
    fontWeight: "800",
    textTransform: "uppercase" as const,
    cursor: loading ? "wait" : "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    transition: "all 0.3s ease",
    opacity: loading ? 0.7 : 1
  }),
  footerRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: "5px",
  },
  formatInfo: {
    color: "#ccc",
    fontSize: "13px",
    fontWeight: "500",
    maxWidth: "100px",
    lineHeight: "1.2",
  },
  actionBtnGroup: {
    display: "flex",
    gap: "10px",
  },
  actionBtn: {
    background: "transparent",
    border: `1px solid ${THEME.colors.orange}`,
    borderRadius: "6px",
    color: THEME.colors.orange,
    padding: "10px 14px",
    fontSize: "10px",
    fontWeight: "800",
    cursor: "pointer",
    textTransform: "uppercase" as const,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: "40px",
    textAlign: "center" as const,
  },
  toggleContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(50, 0, 50, 0.3)',
    padding: '15px 20px',
    borderRadius: '16px',
    marginBottom: '20px',
    cursor: 'pointer',
    border: '1px solid rgba(255,255,255,0.1)'
  },
  toggleLabel: {
    fontSize: '14px',
    fontWeight: '700',
    color: '#fff',
  },
  toggleSwitch: (active: boolean) => ({
    width: '44px',
    height: '24px',
    backgroundColor: active ? THEME.colors.pink : '#333',
    borderRadius: '12px',
    position: 'relative' as const,
    transition: '0.3s',
  }),
  toggleKnob: (active: boolean) => ({
    width: '18px',
    height: '18px',
    backgroundColor: '#fff',
    borderRadius: '50%',
    position: 'absolute' as const,
    top: '3px',
    left: active ? '23px' : '3px',
    transition: '0.3s',
  }),
  loaderContainer: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
  },
  loader: {
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    border: `3px solid rgba(255, 107, 0, 0.2)`,
    borderTopColor: THEME.colors.orange,
    animation: 'spin 1s linear infinite',
  },
};

interface Asset {
  preview: string;
  base64: string;
  mimeType: string;
}

// Reduz a foto para no máximo 1024 px e converte para JPEG, que é o formato
// que o Google aceita nesse campo (PNG dá erro de mime_type).
const imageToJpegBase64 = (dataUrl: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const max = 1024;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('Não foi possível preparar a foto enviada.')); return; }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const jpeg = canvas.toDataURL('image/jpeg', 0.9);
      resolve(jpeg.split(',')[1]);
    };
    img.onerror = () => reject(new Error('Não foi possível ler a foto enviada.'));
    img.src = dataUrl;
  });
};

// Extrai a mensagem de erro do servidor em pt-BR (o erro vem como string).
const readServerError = async (response: Response): Promise<string> => {
  let message = response.statusText || `Erro ${response.status}`;
  try {
    const data = await response.json();
    if (typeof data.error === 'string' && data.error) message = data.error;
    else if (data.error && data.error.message) message = data.error.message;
    else if (data.message) message = data.message;
  } catch { /* mantém a mensagem padrão */ }
  return message;
};

// Geração de 1 imagem via servidor (login + Premium, chave só no servidor).
const generateImageViaServer = async (prompt: string, imageParts: any[], aspectRatio: string, retries = 1): Promise<string> => {
  const payload = { prompt, imageParts, aspectRatio };
  let lastError = '';
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch('/api/gemini/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const message = await readServerError(response);
        if (response.status === 429 || response.status >= 500) {
          lastError = message;
          await new Promise((r) => setTimeout(r, 2000));
          continue;
        }
        throw new Error(message);
      }
      const result = await response.json();
      if (result.imageUrl) return result.imageUrl;
      if (result.predictions && result.predictions[0]?.bytesBase64Encoded) {
        return `data:image/jpeg;base64,${result.predictions[0].bytesBase64Encoded}`;
      }
      const imagePart = result?.candidates?.[0]?.content?.parts?.find((part: any) => part.inlineData);
      if (imagePart) return `data:${imagePart.inlineData.mimeType || 'image/jpeg'};base64,${imagePart.inlineData.data}`;
      throw new Error('A IA não retornou a imagem. Tente gerar novamente.');
    } catch (err: any) {
      lastError = err?.message || 'Falha na geração.';
      if (attempt === retries) throw new Error(lastError);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error(lastError || 'Falha na geração.');
};

// Texto via servidor (planejador da campanha, legendas e carrossel).
// Quando asJson é true, pede JSON e devolve o texto cru para o JSON.parse.
const generateTextViaServer = async (prompt: string, asJson = false): Promise<string> => {
  const body: any = { contents: [{ parts: [{ text: prompt }] }] };
  if (asJson) body.generationConfig = { responseMimeType: 'application/json' };
  const response = await fetch('/api/gemini/generate-content', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await readServerError(response));
  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || '';
  if (!text) throw new Error('A IA não retornou o texto. Tente gerar novamente.');
  return text;
};

// Narração via servidor: devolve o áudio em base64 (WAV), com a voz escolhida.
const generateNarrationViaServer = async (text: string, voice: string): Promise<string> => {
  const response = await fetch('/api/ai/narration', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
    body: JSON.stringify({ text, voice, tone: 'comercial' }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok || !data.audioBase64) {
    throw new Error(data.message || 'A IA não conseguiu gerar o áudio. Tente novamente.');
  }
  const bytes = Uint8Array.from(atob(data.audioBase64), (c) => c.charCodeAt(0));
  const blob = new Blob([bytes], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
};

interface ImpulsoCriativoAppProps {
  onClose: () => void;
}

export const ImpulsoCriativoApp: React.FC<ImpulsoCriativoAppProps> = ({ onClose }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);

  const [useMascot, setUseMascot] = useState(false);
  const [mascotDescription, setMascotDescription] = useState("");

  const [selectedGender, setSelectedGender] = useState("Mulher");
  const [selectedNiche, setSelectedNiche] = useState("Artesanato");
  const [customNiche, setCustomNiche] = useState("");
  const [face, setFace] = useState<Asset | null>(null);
  const [product, setProduct] = useState<Asset | null>(null);
  const [palette, setPalette] = useState<Asset | null>(null);
  const [logo, setLogo] = useState<Asset | null>(null);
  const [paletteColors, setPaletteColors] = useState<string[]>([]);
  const [copy, setCopy] = useState("");
  const [visualPrompt, setVisualPrompt] = useState("");
  const [campaignScenes, setCampaignScenes] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [refImage, setRefImage] = useState<Asset | null>(null);
  const [isCarousselLoading, setIsCarousselLoading] = useState(false);
  const [carousselResults, setCarousselResults] = useState<any[]>([]);
  const [carousselCaption, setCarousselCaption] = useState("");
  const [carousselCaptionCopied, setCarousselCaptionCopied] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState("Kore");
  const [confirmRetryIndex, setConfirmRetryIndex] = useState<number | null>(null);
  const [isZipping, setIsZipping] = useState(false);

  // Extrai 5 cores da imagem da paleta (bolinhas coloridas).
  const extractColors = (imageSrc: string) => {
    const img = new Image();
    img.src = imageSrc;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      canvas.width = 100;
      canvas.height = 100;
      ctx.drawImage(img, 0, 0, 100, 100);
      const colors = [];
      const points = [[20, 20], [80, 20], [50, 50], [20, 80], [80, 80]];
      for (let p of points) {
        const data = ctx.getImageData(p[0], p[1], 1, 1).data;
        colors.push(`rgb(${data[0]}, ${data[1]}, ${data[2]})`);
      }
      setPaletteColors(colors);
    };
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>, type: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(",")[1];
      const asset = { preview: reader.result as string, base64, mimeType: file.type };
      if (type === "face") setFace(asset);
      if (type === "product") setProduct(asset);
      if (type === "logo") setLogo(asset);
      if (type === "reference") setRefImage(asset);
      if (type === "palette") {
        setPalette(asset);
        extractColors(reader.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  const getFormatObjective = (formatName: string) => {
    if (formatName.includes("Stories") || formatName.includes("Story")) return "Texto curto, direto, provocativo, com foco em urgência e CTA para clicar/responder.";
    if (formatName.includes("Feed")) return "Texto envolvente, storytelling, focando em benefícios e conexão emocional.";
    if (formatName.includes("Banner") || formatName.includes("YouTube")) return "Texto institucional, autoridade, focado em branding e proposta de valor clara.";
    if (formatName.includes("Loja")) return "Texto focado em conversão direta, características do produto e oferta irresistível. A linguagem deve ser clara, vendedora e com ortografia impecável.";
    return "Texto criativo e persuasivo.";
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setPlayingIndex(null);
  };

  // Narração da legenda com a voz escolhida (via servidor, de verdade).
  const handleGenerateAudio = async (text: string, index: number) => {
    if (!text) return;

    // Se o áudio já existe, é só tocar de novo.
    if (results[index]?.audioUrl) {
      stopAudio();
      const audio = new Audio(results[index].audioUrl);
      audioRef.current = audio;
      audio.play();
      setPlayingIndex(index);
      audio.onended = () => setPlayingIndex(null);
      return;
    }

    try {
      setResults(prev => {
        const next = [...prev];
        if (next[index]) next[index].audioLoading = true;
        return next;
      });

      const cleanText = text.replace(/[*#_~`]/g, '');
      const url = await generateNarrationViaServer(cleanText, selectedVoice);

      stopAudio();
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.play();
      setPlayingIndex(index);
      audio.onended = () => setPlayingIndex(null);

      setResults(prev => {
        const next = [...prev];
        if (next[index]) {
          next[index].audioUrl = url;
          next[index].audioLoading = false;
        }
        return next;
      });
    } catch (e: any) {
      setResults(prev => {
        const next = [...prev];
        if (next[index]) next[index].audioLoading = false;
        return next;
      });
      alert("Erro ao gerar áudio: " + (e?.message || "Erro desconhecido"));
    }
  };

  // Monta o imageParts com as fotos enviadas, em JPEG (o Google só aceita
  // JPEG nesse campo), na mesma ordem do aplicativo original.
  const buildImageParts = async () => {
    const parts: any[] = [];
    const refs: (Asset | null)[] = [face, product, refImage, logo, palette];
    for (const ref of refs) {
      if (!ref) continue;
      const jpegB64 = await imageToJpegBase64(ref.preview);
      parts.push({ inlineData: { mimeType: 'image/jpeg', data: jpegB64 } });
    }
    return parts;
  };

  // Gera 1 arte da campanha (imagem + legenda), como no original, mas pelo
  // servidor: a imagem pelo /api/gemini/generate-image e a legenda pelo
  // /api/gemini/generate-content.
  const generateSingle = async (format: any, index: number, mShort?: string, mMain?: string, scenePlan: string = "", isRegen = false) => {
    try {
      setResults(prev => {
        const next = [...prev];
        if (next[index]) next[index].loading = true;
        return next;
      });

      let imagesRoleInstruction = "";
      if (face) {
        imagesRoleInstruction += "A PRIMEIRA imagem enviada é o ROSTO PRINCIPAL. REGRA ABSOLUTA DE CLONAGEM: Você deve clonar as características faciais do modelo com precisão cirúrgica. A pessoa nas novas artes deve ser 100% IDENTIFICÁVEL como a mesma pessoa da foto de referência. Mantenha as proporções faciais, cor dos olhos, formato do nariz, boca e sobrancelhas idênticos. O nível de fidelidade deve ser de um 'Clone Digital'. ";
        if (product) imagesRoleInstruction += `A SEGUNDA imagem enviada é o OBJETO/PRODUTO. `;
      } else if (product) {
        imagesRoleInstruction += "A PRIMEIRA imagem enviada é o OBJETO/PRODUTO. ";
      }
      if (palette) imagesRoleInstruction += "A ÚLTIMA imagem enviada é APENAS A PALETA DE CORES. USE ESSAS CORES COMO A BASE PRINCIPAL DO DESIGN E ILUMINAÇÃO.";
      if (logo) imagesRoleInstruction += " Uma das imagens enviadas é o LOGOTIPO da marca. Tente integrar o logo na cena de forma sutil, ou use as cores do logo para harmonizar o ambiente.";
      if (refImage) imagesRoleInstruction += " Uma das imagens enviadas é uma REFERÊNCIA DE COMPOSIÇÃO E VIBE. REGRA DE OURO: Você DEVE clonar o estilo, o ângulo, as cores e a 'vibe' dessa imagem de referência o mais próximo possível na nova arte gerada. ";

      const cleanHeadline = (text: string) => text.trim().replace(/\.\.\.+$/, "").replace(/\.$/, "").replace(/\.\.\./g, " ");
      const textToRender = cleanHeadline(mMain || mShort || copy.split(' ').slice(0, 5).join(' ')).toUpperCase();
      const kickerText = cleanHeadline(mShort || "").toUpperCase();

      let textOverlayInstruction = "";
      if (format.id.includes("Story") || format.id.includes("Stories")) {
        textOverlayInstruction = `
          DESIGN DE TEXTO (STORY LUXO):
          TEXTO PRINCIPAL: "${textToRender}"
          TEXTO APOIO: "${kickerText}"
          REGRAS DE OURO (ORTOGRAFIA PROFISSIONAL - NÍVEL AGÊNCIA):
          1. VOCÊ DEVE ESCREVER EXATAMENTE: "${textToRender}".
          2. AUDITORIA LETRA POR LETRA: Verifique minuciosamente. É PROIBIDO omitir ou duplicar letras.
          3. COMPRIMENTO: Mantenha o texto ULTRA CURTO e IMPACTANTE (MÁXIMO 3 PALAVRAS).
          4. SEM HALLUCINATION: "TECNOLOGIA" jamais será "TECNNOLOGIA".
          5. É PROIBIDO USAR "...". A frase deve ser renderizada INTEGRALMENTE.
          6. COMPOSIÇÃO: Centralize o texto. Use tipografia de luxo.
          `;
      } else if (format.id.includes("Feed")) {
        textOverlayInstruction = `
          DESIGN DE TEXTO (FEED MAGAZINE):
          MANCHETE: "${textToRender}"
          SUBTÍTULO: "${kickerText}"
          REGRAS DE OURO (ORTOGRAFIA OBSESSIVA):
          1. ESCREVA COM PRECISÃO CIRÚRGICA: "${textToRender}".
          2. AUDITORIA INDIVIDUAL (LETRA POR LETRA): É proibido errar qualquer letra.
          3. TEXTO MINIMALISTA: O usuário quer o mínimo de texto possível (Máximo 4 palavras na manchete).
          4. SEM CORTES: O texto deve ser renderizado por completo. Não use reticências.
          5. COMPOSIÇÃO DE REVISTA: Use fontes imponentes e variadas.
          `;
      } else if (format.id.includes("Banner") || format.id.includes("YouTube")) {
        textOverlayInstruction = `
          DESIGN DE TEXTO (WIDE):
          TEXTO: "${textToRender}"
          REGRAS: Estilo Apple Premium. Ortografia perfeita é OBRIGATÓRIA.
          TEXTO CURTO: Use apenas o essencial.
          TIPOGRAFIA: Use fontes modernas e limpas. Varie o peso (Bold vs Light).
          `;
      } else {
        textOverlayInstruction = `
          TEXTO NA IMAGEM: "${textToRender}"
          ORTOGRAFIA: Precisão absoluta. Erros de ortografia não são aceitos.
          COMPRIMENTO: Curto (máximo 4 palavras).
          DESIGN: Use tipografia luxuosa.
          `;
      }

      const variationSeeds = [
        "Foco total na autoridade. Sujeito em pose de vitoria, olhando diretamente para a camera. Fundo rico em detalhes.",
        "Cenario de acao e movimento. Iluminação lateral dramática que destaca o rosto e as maos.",
        "Close-up editorial de moda. Enquadramento fechado que gera intimidade e desejo pelo estilo de vida.",
        "Angulo baixo (Hero Shot). Mostra imponencia e sucesso absoluto no ambiente de trabalho luxuoso.",
        "Atmosfera de cinema. Uso de luzes de neon ou cores vibrantes ao fundo para criar um visual 'Future Tech'.",
        "Plano aberto com profundidade de campo (bokeh). O sujeito faz parte de um ambiente grandioso."
      ];
      const extraVariation = scenePlan || variationSeeds[index % variationSeeds.length];
      let compositionInstruction = "";
      if (format.ratio === "9:16") {
        compositionInstruction = `COMPOSIÇÃO VERTICAL (MOBILE FIRST): ${extraVariation} Use um ângulo dinâmico. Deixe espaço para o texto respirar.`;
      } else if (format.ratio === "16:9") {
        compositionInstruction = `COMPOSIÇÃO PANORÂMICA (WIDE): ${extraVariation} Sujeito posicionado de forma elegante em um dos lados da tela.`;
      } else {
        compositionInstruction = `COMPOSIÇÃO QUADRADA (FEED): ${extraVariation} Centralização perfeita, foco nítido e iluminação de estúdio profissional.`;
      }

      const visualInstruction = scenePlan
        ? `DESCRIÇÃO VISUAL (PLANEJAMENTO): ${scenePlan}. ${visualPrompt ? `ADICIONAL: ${visualPrompt}` : ""}`
        : (visualPrompt
          ? `DESCRIÇÃO VISUAL ADICIONAL: ${visualPrompt}`
          : `CENA: Baseada no contexto: ${copy}`);

      const creativeStyle = selectedNiche === "Outro"
        ? `ESTILO PERSONALIZADO: Crie uma atmosfera visual específica para ${customNiche}. Use iluminação publicitária premium e cores que combinem com esse nicho.`
        : (NICHE_STYLES[selectedNiche] || "Estilo Publicitário Premium, iluminação de estúdio.");

      const missingProductInstruction = !product
        ? `IMPORTANTE - MODO "BRANDING PESSOAL" (SEM PRODUTO):
           O usuário NÃO enviou produto e NÃO QUER que a IA invente um produto.
           FOCO TOTAL NA PESSOA/MODELO.
           O fundo deve ser profissional, relacionado ao nicho ${selectedNiche}, mas abstrato ou de ambiente.
           NÃO GERE OBJETOS 3D FLUTUANTES, NEM CAIXAS, NEM EMBALAGENS.
           A imagem deve ser um retrato lifestyle profissional, passando autoridade e conexão.`
        : "O PRODUTO REAL FOI ENVIADO (Imagem). Mantenha suas características originais e integre-o à cena.";

      const paletteText = (paletteColors && paletteColors.length > 0)
        ? `RESPEITE RIGOROSAMENTE A PALETA DE CORES FORNECIDA: ${paletteColors.join(", ")}. Use essas cores como base predominante.`
        : (palette ? "Use estritamente as cores da imagem da paleta enviada." : "Crie uma paleta harmônica baseada no nicho.");

      const commonPrompt = `
          Crie uma imagem PUBLICITÁRIA DE ALTO IMPACTO (High-End Advertising).
          DIREÇÃO DE ARTE DO NICHO (${selectedNiche}):
          ${creativeStyle}
          PALETA DE CORES: ${paletteText}
          ${imagesRoleInstruction}
          ${textOverlayInstruction}
          ${visualInstruction}
          INSTRUÇÃO DE COMPOSIÇÃO:
          ${compositionInstruction}
          VARIAR A POSE/CENA PARA NÃO FICAR IGUAL AOS OUTROS FORMATOS.
          ${missingProductInstruction}
          FORMATO: ${format.name} (${format.ratio}).
          QUALIDADE: 4K Ultra High Definition, Super detalhado, Professional Lighting.
          O USUÁRIO TEM CONTA PAGA E EXIGE PERFEIÇÃO ABSOLUTA NA ORTOGRAFIA E DESIGN.
      `;

      let promptText = "";
      if (useMascot) {
        let mascotSource = "";
        if (face) {
          mascotSource = "A imagem do rosto enviada é de uma PESSOA REAL. REGRA: Preserve 100% da identidade facial original. O rosto gerado deve ser uma réplica idêntica do rosto na foto, mantendo traços, etnia e características únicas.";
        } else if (mascotDescription) {
          mascotSource = `GERAR MASCOTE DO ZERO: O usuário NÃO enviou foto. Crie um personagem/mascote baseado nesta descrição: "${mascotDescription}". Seja criativo e consistente.`;
        } else {
          mascotSource = "GERE UMA PESSOA REALISTA (Profissional do Nicho) carismática.";
        }
        promptText = `
          ATENÇÃO: MODO PERSONAGEM/MASCOTE.
          ${commonPrompt}
          ${mascotSource}
          CENA: O Mascote/Pessoa deve estar em destaque.
          ${!product ?
            "A pessoa deve estar em uma pose confiante de especialista, olhando para a câmera ou em ação profissional. SEM SEGURAR OBJETOS." :
            "A pessoa deve interagir com o produto enviado."}
          NÃO transforme em cartoon (a menos que a descrição ou imagem enviada seja cartoon).
        `;
      } else {
        promptText = `
          ATENÇÃO: MODO PRODUTO/CONCEITO.
          ${commonPrompt}
          ${face ? "Use o modelo fornecido." : `MODELO (Se necessário na cena): ${selectedGender} brasileira.`}
          ${!product ?
             `PESSOA EM DESTAQUE: Crie uma imagem focada na expressão e atitude da modelo, transmitindo a emoção da copy. SEM PRODUTOS INVENTADOS.` :
             "Dê destaque absoluto ao produto enviado, integrando-o ao cenário do nicho."}
        `;
      }

      const imageParts = await buildImageParts();
      const imgUrl = await generateImageViaServer(promptText, imageParts, format.ratio);

      // Legenda da arte (copywriter de elite, via servidor).
      const captionPrompt = `
        ATUE COMO UM COPYWRITER DE ELITE E ESTRATEGISTA DE VENDAS (NÍVEL AGÊNCIA DE LUXO).
        Sua tarefa é criar uma LEGENDA DE ALTO IMPACTO (Copywriting Profissional) para a seguinte ideia: "${copy}"
        DETALHES DO PROJETO:
        - Nicho de Mercado: ${selectedNiche}
        - Formato do Post: ${format.name}
        - Objetivo de Marketing: ${getFormatObjective(format.name)}
        REGRAS DE OURO PARA O TEXTO:
        1. PORTUGUÊS IMPECÁVEL (PT-BR): Gramática perfeita, ortografia correta.
        2. ESTRUTURA PROFISSIONAL E ULTRA-CURTA:
           - GANCHO: Uma frase que pare o scroll (Inédito e criativo).
           - DESENVOLVIMENTO: Explicação rápida, persuasiva e elegante (Máximo 2 parágrafos pequenos).
           - CTA (CHAMADA PARA AÇÃO): Instrução clara e forte.
        3. PERSUASÃO: Use gatilhos de autoridade e exclusividade.
        4. TAMANHO: Seja econômico nas palavras.
        5. ORTOGRAFIA: Verifique cada palavra. Use PORTUGUÊS (Brasil) perfeito.
        6. FORMATAÇÃO: Use quebras de linha e emojis moderados.
        ⚠️ REGRA DE VARIAÇÃO (MUITO IMPORTANTE):
        - NÃO REPITA TEXTOS, GANCHOS OU FRASES DE POSTS ANTERIORES.
        - Cada postagem da campanha deve ter uma "voz" e um "gancho" completamente diferentes.
        - Evite clichês como "Você já pensou..." ou "Descubra o segredo...". Seja direto e sofisticado.
        SAÍDA: Apenas o texto da legenda final, pronto para ser postado. SEM aspas ou introduções.
        `;
      let caption = "";
      try {
        caption = await generateTextViaServer(captionPrompt, false);
      } catch (e) {
        caption = copy;
      }

      const newRes = { format: format.name, id: format.id, ratio: format.ratio, imgUrl, caption, loading: false, copied: false, audioLoading: false, headline: mMain || "", kicker: mShort || "", scene: scenePlan || "" };
      setResults(prev => {
        const next = [...prev];
        next[index] = newRes;
        return next;
      });
    } catch (e) {
      console.error(e);
      setResults(prev => {
        const next = [...prev];
        const errorMessage = e instanceof Error ? e.message : "Erro desconhecido";
        next[index] = { ...next[index], loading: false, error: errorMessage };
        return next;
      });
    }
  };

  const handleGenerate = async () => {
    if (!copy) return alert("Por favor, descreva a ideia ou o roteiro do anúncio.");

    setIsGenerating(true);
    setResults(FORMATS.map(f => ({ ...f, loading: true })));

    let masterShortHeadline = copy.split(' ').slice(0, 2).join(' ').toUpperCase();
    let masterMainHeadline = copy.split(' ').slice(0, 6).join(' ').toUpperCase();

    try {
      // Planejador da campanha (Diretor Criativo): 6 postagens únicas.
      const plannerPrompt = `
          Aja como um Diretor Criativo e Estrategista de Campanhas de Luxo (Nível Premium).
          O objetivo é criar uma CAMPANHA PUBLICITÁRIA MESTRA para a ideia: "${copy}"
          Nicho: ${selectedNiche}.
          Crie 6 postagens ÚNICAS, ESTRATÉGICAS e COMPLEMENTARES.
          DIRETRIZES DE CONTEÚDO (EVITE REPETIÇÃO):
          - Sem repetições. Cada post deve explorar um ângulo psicológico diferente do cliente.
          - NÃO use as mesmas headlines. Varie o vocabulário e a abordagem comercial.
          - Use Português (PT-BR) de altíssimo nível. Gramática perfeita é OBRIGATÓRIA.
          - Headlines devem ser poderosas, CURTAS (Máximo 5 palavras) e completas.
          ÂNGULOS DA CAMPANHA:
          1. AUTORIDADE: Mostre quem manda no nicho.
          2. DESEJO ASPIRACIONAL: Onde o cliente quer chegar.
          3. SOLUÇÃO DE DOR: Como o problema acaba hoje.
          4. DETALHE DE LUXO: Foco na qualidade extrema.
          5. RESULTADO REAL: A transformação após o uso.
          6. CONVITE EXCLUSIVO: Chamada para ação decisiva.
          Retorne EXATAMENTE JSON:
          {
            "posts": [
              { "headline": "Frase Curta e Forte", "kicker": "Texto de apoio (3 palavras)", "scene": "Descrição detalhada da cena visual em PORTUGUÊS" }
            ]
          }
        `;
      const planText = await generateTextViaServer(plannerPrompt, true);
      const cleanJson = planText.replace(/```json/g, "").replace(/```/g, "").trim();
      const plan = JSON.parse(cleanJson);
      const masterPosts = plan.posts || [];

      setCampaignScenes(masterPosts.map((p: any) => p.scene));

      await Promise.all(FORMATS.map((f, i) => {
        const p = masterPosts[i] || { headline: masterMainHeadline, kicker: masterShortHeadline, scene: "" };
        return generateSingle(f, i, p.kicker, p.headline, p.scene);
      }));
    } catch (error) {
      console.error("Campaign Logic Error:", error);
      await Promise.all(FORMATS.map((f, i) => generateSingle(f, i, masterShortHeadline, masterMainHeadline, "")));
    }

    setIsGenerating(false);
  };

  const handleGenerateCaroussel = async () => {
    if (!copy) return alert("Por favor, descreva o roteiro do carrossel.");

    setIsCarousselLoading(true);
    setCarousselResults([]);

    try {
      const spinPrompt = `
          Aja como um Estrategista de Vendas Diretas e Copywriter de Elite.
          Crie um Carrossel de 4 slides usando o método SPIN (Situação, Problema, Implicação, Necessidade) com FOCO EM DESEJO E CONVERSÃO.
          Ideia Central: "${copy}"
          Nicho: ${selectedNiche}.
          REGRAS DE OURO:
          1. LÍNGUA: Use apenas PORTUGUÊS (Brasil) perfeito e elegante.
          2. PSICOLOGIA: Cada slide deve gerar uma micro-vitória ou uma dor intensa que prepare para a solução. Use gatilhos de curiosidade, exclusividade e urgência.
          3. ORTOGRAFIA: Verifique cada letra. A escrita deve ser impecável.
          4. ESTILO VISUAL (Scene): Descreva cenas cinematográficas, ricas em detalhes, texturas e iluminação premium para a IA gerar.
          5. SIMPLICIDADE: Use palavras impactantes mas simples.
          6. ESTRUTURA SPIN:
             - SLIDE 1 (SITUAÇÃO): "Gancho" irresistível. Mostre que você entende onde o cliente está.
             - SLIDE 2 (PROBLEMA): Toque na ferida. Deixe claro que o problema é real e incômodo.
             - SLIDE 3 (IMPLICAÇÃO): Pintar o 'inferno'. O que o cliente perde (tempo, dinheiro, paz) se não agir?
             - SLIDE 4 (NECESSIDADE): A ponte para o 'céu'. Mostre como a solução é o único caminho lógico.
          Retorne EXATAMENTE JSON:
          {
            "slides": [
              { "headline": "Título do Slide", "kicker": "Texto curto", "scene": "Descrição visual da cena para IA" }
            ],
            "caption": "Texto completo da legenda para o post do Instagram"
          }
        `;
      const text = await generateTextViaServer(spinPrompt, true);
      const cleanJson = text.replace(/```json/g, "").replace(/```/g, "").trim();
      const data = JSON.parse(cleanJson);
      const slides = data.slides || [];
      setCarousselCaption(data.caption || "");

      const initialResults = slides.slice(0, 4).map((slide: any, i: number) => ({
        format: "SLIDE " + (i + 1),
        id: `slide_${i}`,
        ratio: "1:1",
        headline: slide.headline,
        kicker: slide.kicker,
        scene: slide.scene,
        loading: true,
        storyLoading: false,
        copied: false,
        imgUrl: "",
        storyImgUrl: "",
        error: null
      }));

      setCarousselResults(initialResults);

      await Promise.all(initialResults.map(async (item: any, i: number) => {
        try {
          const imgUrl = await generateImageOnly(item.scene, item.ratio, item.headline, item.kicker);
          setCarousselResults(prev => {
            const next = [...prev];
            next[i] = { ...next[i], imgUrl, loading: false };
            return next;
          });
        } catch (err: any) {
          console.error(`Error generating slide ${i}:`, err);
          setCarousselResults(prev => {
            const next = [...prev];
            next[i] = { ...next[i], loading: false, error: err.message || "Erro na imagem" };
            return next;
          });
        }
      }));
    } catch (error: any) {
      console.error("Caroussel Error:", error);
      alert("Ocorreu um erro ao gerar o carrossel: " + (error.message || "Erro desconhecido"));
    } finally {
      setIsCarousselLoading(false);
    }
  };

  // Gera só a imagem de 1 slide do carrossel (via servidor).
  const generateImageOnly = async (scene: string, ratio: string, headline: string, kicker: string) => {
    let paletteInstruction = "";
    if (paletteColors && paletteColors.length > 0) {
      paletteInstruction = `RESPEITE RIGOROSAMENTE A PALETA DE CORES FORNECIDA: ${paletteColors.join(", ")}. Use essas cores como base predominante para o design, fundos, tipografia e iluminação.`;
    } else if (palette) {
      paletteInstruction = "RESPEITE RIGOROSAMENTE A PALETA DE CORES DA IMAGEM ANEXADA. Use essas cores como base para o design, tipografia e iluminação.";
    }

    const promptText = `
            POST PUBLICITÁRIO PREMIUM - CAMPANHA DE ALTA CONVERSÃO.
            DIRETRIZES DE DESIGN:
            - ESTILO: Design de agência internacional, sofisticado, editorial.
            - TIPOGRAFIA: Use fontes variadas, modernas e impactantes. Se houver texto na imagem, ele deve ser legível e com design profissional.
            - ILUMINAÇÃO: Estúdio fotográfico cinematográfico, cores vibrantes ou minimalistas premium.
            - ORTOGRAFIA E TEXTO: Use PORTUGUÊS (Brasil) impecável. REGRA CRÍTICA: Verifique cada letra dos textos: "${headline}" e "${kicker}". NÃO PODE FALTAR NENHUMA LETRA E NÃO PODE HAVER REPETIÇÃO DE SÍLABAS OU PALAVRAS. O texto deve estar escrito de forma clara, correta e com design profissional na imagem.
            CONTEÚDO DO SLIDE:
            Cenário: ${scene}.
            Headline em destaque: "${headline}".
            Subtexto/Kicker: "${kicker}".
            REGRAS DE IMAGEM:
            ${face ? "1. ROSTO/MODELO: A imagem anexada é o MODELO PRINCIPAL. REGRA ABSOLUTA DE CLONAGEM: Você deve clonar as características faciais do modelo com precisão cirúrgica. A pessoa na arte deve ser 100% IDENTIFICÁVEL como a mesma pessoa da foto, com as mesmas proporções faciais, cor dos olhos, nariz e boca. Nível 'Clone Digital'." : "1. MODELO: Se houver pessoa na cena, crie uma modelo brasileira profissional e carismática."}
            ${product ? "2. PRODUTO: Integre o produto enviado de forma orgânica e luxuosa na cena." : ""}
            ${refImage ? "3. REFERÊNCIA: Incorpore o estilo, ângulo, cores e a 'vibe' da imagem de estilo enviada." : ""}
            ${logo ? "4. LOGO: Integre o logotipo da marca de forma sutil e elegante na arte." : ""}
            5. PALETA: ${paletteInstruction}
            QUALIDADE: 4K Ultra High Definition, Professional Design Agency Quality.
          `;

    const imageParts = await buildImageParts();
    return generateImageViaServer(promptText, imageParts, ratio);
  };

  const copyToClipboard = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setResults(prev => {
      const next = [...prev];
      if (next[index]) next[index].copied = true;
      return next;
    });
    setTimeout(() => {
      setResults(prev => {
        const next = [...prev];
        if (next[index]) next[index].copied = false;
        return next;
      });
    }, 2000);
  };

  const downloadImage = (url: string, name: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = `IMPULSO_${name}.jpg`;
    link.click();
  };

  const downloadAllAsZip = async () => {
    try {
      setIsZipping(true);
      const zip = new JSZip();

      for (let i = 0; i < carousselResults.length; i++) {
        const res = carousselResults[i];
        if (res.imgUrl && !res.loading) {
          try {
            const response = await fetch(res.imgUrl);
            if (response.ok) {
              const blob = await response.blob();
              zip.file(`CARROSSEL_SLIDE_${i + 1}_FEED.jpg`, blob);
            }
          } catch (err) {
            console.warn(`Erro ao baixar slide ${i + 1} para o ZIP`, err);
          }
        }
        if (res.storyImgUrl) {
          try {
            const responseStory = await fetch(res.storyImgUrl);
            if (responseStory.ok) {
              const blobStory = await responseStory.blob();
              zip.file(`CARROSSEL_SLIDE_${i + 1}_STORY.jpg`, blobStory);
            }
          } catch (err) {
            console.warn(`Erro ao baixar story do slide ${i + 1} para o ZIP`, err);
          }
        }
      }

      for (let i = 0; i < results.length; i++) {
        const res = results[i];
        if (res.imgUrl && !res.loading) {
          try {
            const response = await fetch(res.imgUrl);
            if (response.ok) {
              const blob = await response.blob();
              const suffix = res.ratio === "9:16" ? "STORY" : "FEED";
              zip.file(`CAMPANHA_${res.format.replace(/ /g, '_')}_${suffix}.jpg`, blob);
            }
          } catch (err) {
            console.warn(`Erro ao baixar item ${i + 1} da campanha para o ZIP`, err);
          }
        }
        if (res.storyImgUrl) {
          try {
            const responseStory = await fetch(res.storyImgUrl);
            if (responseStory.ok) {
              const blobStory = await responseStory.blob();
              zip.file(`CAMPANHA_${res.format.replace(/ /g, '_')}_STORIES_EXTRA.jpg`, blobStory);
            }
          } catch (err) {
            console.warn(`Erro ao baixar story extra do item ${i + 1} no ZIP`, err);
          }
        }
      }

      const content = await zip.generateAsync({ type: "blob" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(content);
      link.download = "MEU_IMPULSO_CRIATIVO.zip";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error("Erro ao gerar ZIP", e);
      alert("Erro ao baixar ZIP. Verifique se as imagens foram geradas.");
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div style={STYLES.container}>
      <div style={{ width: '100%', display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '10px', marginBottom: '-50px', zIndex: 100 }}>
        {onClose && (
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255, 255, 255, 0.1)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: '#fff',
              padding: '8px 12px',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '12px',
              fontWeight: 'bold'
            }}
          >
            ← Voltar ao Painel
          </button>
        )}
      </div>

      <header style={STYLES.header}>
        <div style={STYLES.topTagline}>DIRETOR DE ARTE AUTOMÁTICO</div>
        <h1 style={STYLES.title}>
          <span style={{ color: '#FF7F00' }}>IMPULSO</span>{' '}
          <span style={{ color: '#E0B0FF' }}>CRIATIVO</span>{' '}
          <span style={{ color: '#FF69B4' }}>AI</span>
          <sup style={{ fontSize: '14px', color: '#C026D3', marginLeft: '4px', verticalAlign: 'top', letterSpacing: '1px' }}>PRO</sup>
        </h1>
        <p style={STYLES.subtitle}>Ambiente de Produção Profissional</p>
      </header>

      {/* 1. ATIVOS VISUAIS */}
      <section style={STYLES.section}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <span style={STYLES.sectionTitle}>1. ATIVOS VISUAIS</span>
        </div>

        <div style={STYLES.toggleContainer} onClick={() => setUseMascot(!useMascot)}>
          <span style={STYLES.toggleLabel}>🤖 MODO MASCOTE / SERVIÇO</span>
          <div style={STYLES.toggleSwitch(useMascot)}>
            <div style={STYLES.toggleKnob(useMascot)}></div>
          </div>
        </div>

        {!useMascot && (
          <div style={STYLES.genderContainer}>
            {GENDERS.map(g => (
              <button
                key={g}
                style={STYLES.genderBtn(selectedGender === g)}
                onClick={() => setSelectedGender(g)}
              >{g}</button>
            ))}
          </div>
        )}

        <div style={{ marginBottom: '20px' }}>
          {useMascot && !face && (
            <div style={{ marginBottom: '15px' }}>
              <textarea
                style={{ ...STYLES.textarea, minHeight: '80px', border: `1px solid ${THEME.colors.pink}` }}
                placeholder="NÃO TEM FOTO? Descreva seu mascote aqui. Ex: 'Um cachorro bulldog de óculos escuros e terno roxo' ou 'Uma personagem 3D futurista estilo Pixar'."
                value={mascotDescription}
                onChange={(e) => setMascotDescription(e.target.value)}
              />
            </div>
          )}

          <div style={STYLES.uploadGrid}>
            <div style={STYLES.uploadBox} onClick={() => document.getElementById('face-up')?.click()}>
              {face ? (
                <>
                  <img src={face.preview} style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute' }} />
                  <button
                    onClick={(e) => { e.stopPropagation(); setFace(null); }}
                    style={{ position: 'absolute', top: '10px', right: '10px', backgroundColor: 'rgba(0,0,0,0.6)', border: 'none', borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer', zIndex: 10 }}
                  >
                    <X size={18} />
                  </button>
                </>
              ) : (
                <>
                  <div style={{ marginBottom: '10px' }}><IconUser /></div>
                  <div style={STYLES.uploadLabelTitle}>
                    {useMascot ? 'Foto do Mascote (Opcional)' : `Foto do(a) ${selectedGender}`}
                  </div>
                  <div style={STYLES.uploadLabel}>
                    {useMascot ? 'Se não tiver, descreva acima.' : '(Opcional)'}
                  </div>
                </>
              )}
              <input id="face-up" type="file" accept="image/*" hidden onChange={(e) => handleFile(e, 'face')} />
            </div>

            <div style={STYLES.uploadBox} onClick={() => document.getElementById('prod-up')?.click()}>
              {product ? (
                <>
                  <img src={product.preview} style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute' }} />
                  <button
                    onClick={(e) => { e.stopPropagation(); setProduct(null); }}
                    style={{ position: 'absolute', top: '10px', right: '10px', backgroundColor: 'rgba(0,0,0,0.6)', border: 'none', borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer', zIndex: 10 }}
                  >
                    <X size={18} />
                  </button>
                </>
              ) : (
                <>
                  <div style={{ marginBottom: '10px' }}><IconBox /></div>
                  <div style={STYLES.uploadLabelTitle}>
                    Produto / Elemento
                  </div>
                  <div style={STYLES.uploadLabel}>
                    (Opcional)
                  </div>
                </>
              )}
              <input id="prod-up" type="file" accept="image/*" hidden onChange={(e) => handleFile(e, 'product')} />
            </div>

            <div style={{ ...STYLES.uploadBox, border: `1px dashed ${THEME.colors.pink}` }} onClick={() => document.getElementById('ref-up')?.click()}>
              {refImage ? (
                <>
                  <img src={(refImage as any).preview} style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute' }} />
                  <button
                    onClick={(e) => { e.stopPropagation(); setRefImage(null); }}
                    style={{ position: 'absolute', top: '10px', right: '10px', backgroundColor: 'rgba(0,0,0,0.6)', border: 'none', borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer', zIndex: 10 }}
                  >
                    <X size={18} />
                  </button>
                </>
              ) : (
                <>
                  <div style={{ marginBottom: '10px', color: THEME.colors.pink }}><ImageIcon size={32} /></div>
                  <div style={{ ...STYLES.uploadLabelTitle, color: THEME.colors.pink }}>
                    Estilo de Referência
                  </div>
                  <div style={STYLES.uploadLabel}>
                    (Opcional: Clonar Estilo/Vibe)
                  </div>
                </>
              )}
              <input id="ref-up" type="file" accept="image/*" hidden onChange={(e) => handleFile(e, 'reference')} />
            </div>
          </div>
        </div>
      </section>

      {/* 2. PALETA DE CORES */}
      <section style={STYLES.section}>
        <span style={STYLES.sectionTitle}>2. PALETA DE CORES (BOLINHAS)</span>
        <div style={STYLES.paletteContainer}>
          <div
            style={{
              ...STYLES.palettePreview,
              backgroundImage: palette ? `url(${palette.preview})` : 'none',
              borderStyle: palette ? 'solid' : 'dashed'
            }}
            onClick={() => document.getElementById('pal-up')?.click()}
          >
            {palette ? (
              <button
                onClick={(e) => { e.stopPropagation(); setPalette(null); setPaletteColors([]); }}
                style={{ position: 'absolute', top: '10px', right: '10px', backgroundColor: 'rgba(0,0,0,0.6)', border: 'none', borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer', zIndex: 10 }}
              >
                <X size={18} />
              </button>
            ) : (
              <div style={{ textAlign: 'center' }}>
                <div style={{ marginBottom: '5px' }}><IconPalette /></div>
                <div style={{ fontSize: '12px', color: '#666', marginTop: '5px' }}>Clique para carregar paleta</div>
              </div>
            )}
          </div>
          <input id="pal-up" type="file" accept="image/*" hidden onChange={(e) => handleFile(e, 'palette')} />

          <div style={STYLES.colorBubbles}>
            {paletteColors.length > 0 ? (
              paletteColors.map((c, i) => (
                <div key={i} style={STYLES.colorBubble(c)} />
              ))
            ) : (
              [1, 2, 3, 4, 5].map(n => <div key={n} style={STYLES.colorBubble('rgba(255,255,255,0.05)')} />)
            )}
          </div>
        </div>
      </section>

      {/* QUAL SEU NICHO? */}
      <section style={STYLES.section}>
        <span style={STYLES.sectionTitle}>QUAL SEU NICHO?</span>
        <div style={STYLES.nicheGrid}>
          {NICHES.map(n => (
            <button
              key={n.id}
              style={STYLES.nicheBtn(selectedNiche === n.label)}
              onClick={() => setSelectedNiche(n.label)}
            >{n.label}</button>
          ))}
        </div>

        {selectedNiche === "Outro" && (
          <div style={{ marginTop: '15px' }}>
            <input
              type="text"
              placeholder="Descreva seu nicho (ex: Doces Gourmet, Pet Shop...)"
              value={customNiche}
              onChange={(e) => setCustomNiche(e.target.value)}
              style={{
                width: '100%',
                padding: '12px 15px',
                backgroundColor: '#1a1a1a',
                border: '1px solid #333',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '14px',
                outline: 'none'
              }}
            />
          </div>
        )}
      </section>

      {/* LOGO DA MARCA */}
      <section style={STYLES.section}>
        <span style={STYLES.sectionTitle}>LOGO DA MARCA</span>
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }} onClick={() => document.getElementById('logo-up')?.click()}>
          <div style={{
            ...STYLES.uploadBox,
            width: '80px',
            height: '80px',
            flexShrink: 0,
            padding: 0,
            backgroundImage: logo ? `url(${logo.preview})` : 'none',
            backgroundSize: 'contain',
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'center'
          }}>
            {!logo && <div style={{ fontSize: '24px', opacity: 0.3 }}>©️</div>}
          </div>

          <button style={{
            backgroundColor: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.1)',
            padding: '12px 24px',
            borderRadius: '12px',
            color: '#fff',
            fontSize: '13px',
            fontWeight: '600',
            cursor: 'pointer'
          }}>
            {logo ? "Trocar Logo" : "Upload do Logo"}
          </button>
          <input id="logo-up" type="file" accept="image/*" hidden onChange={(e) => handleFile(e, 'logo')} />
        </div>
      </section>

      {/* 3. COPY DO ANÚNCIO */}
      <section style={STYLES.section}>
        <span style={STYLES.sectionTitle}>3. COPY DO ANÚNCIO</span>
        <textarea
          style={STYLES.textarea}
          placeholder={useMascot ? "Cole sua copy ou descreva a ideia. Ex: 'Arte Mágica: Crie e Venda Mais'..." : "Ex: Chegou a nova coleção de verão. Conforto e estilo para o seu dia a dia. Compre agora com 20% OFF."}
          value={copy}
          onChange={(e) => setCopy(e.target.value)}
        />

        <div style={{ marginTop: '15px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '12px', color: '#888', width: '100%', marginBottom: '5px', textTransform: 'uppercase', fontWeight: 'bold' }}>🎙️ Escolha a Voz da Narração:</span>
          {VOICE_OPTIONS.map(v => (
            <button
              key={v.id}
              style={{
                ...STYLES.nicheBtn(selectedVoice === v.id),
                padding: '8px 16px',
                fontSize: '11px',
                display: 'flex',
                alignItems: 'center',
                gap: '5px'
              }}
              onClick={() => setSelectedVoice(v.id)}
            >
              {v.label}
            </button>
          ))}
        </div>
      </section>

      {/* 4. DETALHES VISUAIS (PROMPT) */}
      <section style={STYLES.section}>
        <span style={STYLES.sectionTitle}>4. DETALHES DA CENA (PROMPT VISUAL)</span>
        <textarea
          style={STYLES.textarea}
          placeholder="Opcional: Descreva o cenário. Ex: 'Fundo minimalista com sombras', 'Escritório moderno'..."
          value={visualPrompt}
          onChange={(e) => setVisualPrompt(e.target.value)}
        />
      </section>

      <button
        style={{
          ...STYLES.mainBtn,
          opacity: isGenerating ? 0.5 : 1,
          cursor: isGenerating ? 'not-allowed' : 'pointer'
        }}
        onClick={() => handleGenerate()}
        disabled={isGenerating}
      >
        <span style={{ fontSize: '20px', color: '#fff' }}>✨</span>
        {isGenerating ? "CRIANDO ARTES..." : "GERAR CAMPANHA PRO"}
      </button>

      <button
        style={{
          ...STYLES.mainBtn,
          marginTop: '15px',
          background: isCarousselLoading
            ? 'rgba(255,255,255,0.1)'
            : 'linear-gradient(45deg, #FF6B00, #FF00E5)',
          opacity: isCarousselLoading ? 0.5 : 1,
          cursor: isCarousselLoading ? 'not-allowed' : 'pointer',
        }}
        onClick={() => handleGenerateCaroussel()}
        disabled={isCarousselLoading}
      >
        <><span style={{ fontSize: '20px', color: '#fff' }}>📑</span> {isCarousselLoading ? "CRIANDO CARROSSEL..." : "GERAR CARROSSEL ESTRATÉGICO (SPIN)"}</>
      </button>

      {/* RESULTADOS CARROSSEL */}
      {carousselResults.length > 0 && (
        <div style={{ marginTop: '40px', width: '100%', maxWidth: '1400px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '30px' }}>
            <h2 style={{ ...STYLES.resultsTitle, margin: 0, textAlign: 'left' }}>CARROSSEL SPIN GERADO</h2>
            <button
              style={{ ...STYLES.copyBtn(isZipping), width: 'auto', padding: '12px 25px' }}
              onClick={downloadAllAsZip}
              disabled={isZipping}
            >
              {isZipping ? "🔩 COMPACTANDO..." : "📦 BAIXAR TUDO (ZIP)"}
            </button>
          </div>

          {carousselCaption && (
            <div style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '15px',
              padding: '20px',
              marginBottom: '20px',
              width: '100%'
            }}>
              <div style={{ fontSize: '11px', color: THEME.colors.orange, fontWeight: 'bold', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '1px' }}>Legenda Sugerida para o Carrossel</div>
              <p style={{ fontSize: '14px', color: '#fff', lineHeight: '1.6', marginBottom: '15px', whiteSpace: 'pre-wrap' }}>{carousselCaption}</p>
              <button
                style={{
                  ...STYLES.actionBtn,
                  width: '100%',
                  justifyContent: 'center',
                  background: carousselCaptionCopied ? '#22c55e' : 'rgba(255,255,255,0.1)',
                  borderColor: carousselCaptionCopied ? '#22c55e' : 'rgba(255,255,255,0.2)'
                }}
                onClick={() => {
                  navigator.clipboard.writeText(carousselCaption);
                  setCarousselCaptionCopied(true);
                  setTimeout(() => setCarousselCaptionCopied(false), 2000);
                }}
              >
                {carousselCaptionCopied ? "✅ LEGENDA COPIADA!" : "📋 COPIAR LEGENDA COMPLETA"}
              </button>
            </div>
          )}

          <div style={STYLES.resultsContainer}>
            {carousselResults.map((res, i) => (
              <div key={i} style={STYLES.card}>
                <div style={{ height: '320px', background: '#000', position: 'relative', overflow: 'hidden' }}>
                  {res.loading ? (
                    <div style={STYLES.loaderContainer}>
                      <div style={STYLES.loader}></div>
                      <div style={{ marginTop: '10px', fontSize: '10px', color: THEME.colors.orange }}>CRIANDO ARTE...</div>
                    </div>
                  ) : res.error ? (
                    <div style={{ ...STYLES.loaderContainer, color: '#ff4444', fontSize: '12px' }}>{res.error}</div>
                  ) : (
                    <img src={res.imgUrl} alt={res.format} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  )}
                </div>

                <div style={STYLES.footerRow}>
                  <div style={STYLES.actionBtnGroup}>
                    {!res.loading && res.imgUrl && (
                      <button style={STYLES.actionBtn} onClick={() => downloadImage(res.imgUrl, `CARROSSEL_SLIDE_${i + 1}`)}>
                        BAIXAR SLIDE
                      </button>
                    )}
                    {!res.loading && (
                      <button
                        style={{
                          ...STYLES.actionBtn,
                          opacity: res.storyLoading ? 0.5 : 1,
                          cursor: res.storyLoading ? 'wait' : 'pointer'
                        }}
                        disabled={res.storyLoading}
                        onClick={async () => {
                          try {
                            setCarousselResults(prev => {
                              const next = [...prev];
                              next[i] = { ...next[i], storyLoading: true };
                              return next;
                            });
                            const storyUrl = await generateImageOnly(res.scene, "9:16", res.headline, res.kicker);
                            setCarousselResults(prev => {
                              const next = [...prev];
                              if (next[i]) next[i].storyImgUrl = storyUrl;
                              return next;
                            });
                            downloadImage(storyUrl, `CARROSSEL_STORY_${i + 1}`);
                          } catch (e) {
                            console.error(e);
                            alert("Erro ao gerar Story.");
                          } finally {
                            setCarousselResults(prev => {
                              const next = [...prev];
                              if (next[i]) next[i].storyLoading = false;
                              return next;
                            });
                          }
                        }}
                      >
                        {res.storyLoading ? "CRIANDO..." : "STORY"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* RESULTADOS DA CAMPANHA */}
      {results.length > 0 && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '30px' }}>
            <h2 style={{ ...STYLES.resultsTitle, margin: 0, textAlign: 'left' }}>CAMPANHA GERADA</h2>
            {(results.length > 0 || carousselResults.length > 0) && !isZipping && (
              <button
                style={{ ...STYLES.copyBtn(false), width: 'auto', padding: '12px 25px' }}
                onClick={downloadAllAsZip}
              >
                📦 BAIXAR CAMPANHA COMPLETA (ZIP)
              </button>
            )}
          </div>
          <div style={{ background: 'rgba(255, 107, 0, 0.1)', border: '1px solid rgba(255, 107, 0, 0.5)', padding: '12px', borderRadius: '8px', marginBottom: '20px', textAlign: 'center', fontSize: '13px', color: '#FF6B00', fontWeight: 'bold' }}>
            ⚠️ AVISO: A recriação individual de imagens consome seus créditos. Use com consciência para manter a qualidade do serviço.
          </div>
          <div style={STYLES.resultsContainer}>
            {results.map((res, i) => (
              <div key={i} style={STYLES.card}>
                <div style={{ ...STYLES.cardImageArea, aspectRatio: res.ratio.replace(':', '/') }}>
                  {res.loading ? (
                    <div className="pulse" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      GERANDO 2K HD...
                    </div>
                  ) : (
                    res.imgUrl && <img src={res.imgUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  )}
                  {res.error && <div style={{ padding: '20px', textAlign: 'center', color: '#ff4444', fontSize: '13px' }}>{res.error}</div>}
                </div>

                <div style={STYLES.captionBox}>
                  <span style={STYLES.captionLabel}>SUGESTÃO DE LEGENDA:</span>
                  <p style={STYLES.captionText}>{res.caption || "Aguardando IA..."}</p>

                  {res.caption && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <button style={STYLES.copyBtn(res.copied)} onClick={() => copyToClipboard(res.caption, i)}>
                        {res.copied ? "✅ COPIADO!" : "📋 COPIAR LEGENDA"}
                      </button>

                      <div style={{ display: 'flex', gap: '5px' }}>
                        {playingIndex === i ? (
                          <button style={{ ...STYLES.audioBtn(false), flex: 1, background: 'rgba(255, 68, 68, 0.2)', border: '1px solid #FF4444', color: '#FF4444' }} onClick={stopAudio}>
                            ⏹️ PARAR ÁUDIO
                          </button>
                        ) : (
                          <button style={{ ...STYLES.audioBtn(res.audioLoading), flex: 1 }} onClick={() => handleGenerateAudio(res.caption, i)} disabled={res.audioLoading}>
                            {res.audioLoading ? "CRIANDO..." : (res.audioUrl ? "▶️ OUVIR NOVAMENTE" : <><IconSound /> 🔊 OUVIR (VOZ PRO)</>)}
                          </button>
                        )}

                        {res.audioUrl && (
                          <a href={res.audioUrl} download={`AUDIO_IMPULSO_${res.format}.wav`} style={{ textDecoration: 'none', flex: 0.6 }}>
                            <button style={{ ...STYLES.audioBtn(false), width: '100%', height: '100%', marginTop: '0', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)' }}>
                              ⬇️ BAIXAR
                            </button>
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div style={STYLES.footerRow}>
                  <span style={STYLES.formatInfo}>
                    {res.name || res.format}<br />
                    <span style={{ fontSize: '10px', opacity: 0.6 }}>{res.ratio}</span>
                  </span>

                  <div style={STYLES.actionBtnGroup}>
                    {!res.loading && res.imgUrl && (
                      <>
                        <button
                          style={{ ...STYLES.actionBtn, minWidth: '80px' }}
                          onClick={() => {
                            const newRatio = res.ratio === "1:1" ? "9:16" : "1:1";
                            const scene = campaignScenes.length > 0 ? campaignScenes[i % campaignScenes.length] : "";
                            const h = res.headline || "";
                            const k = res.kicker || "";
                            setResults(prev => {
                              const next = [...prev];
                              next[i] = { ...next[i], ratio: newRatio, loading: true };
                              return next;
                            });
                            generateSingle({ name: res.format, id: res.id, ratio: newRatio }, i, k, h, scene, true);
                          }}
                        >
                          MUDAR PARA<br />{res.ratio === "1:1" ? "STORY" : "FEED"}
                        </button>

                        <button style={STYLES.actionBtn} onClick={() => setConfirmRetryIndex(i)}>
                          Gerar<br />Novamente
                        </button>
                        <button style={STYLES.actionBtn} onClick={() => downloadImage(res.imgUrl, res.format)}>
                          BAIXAR<br />EM HD
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <style>{`
        @keyframes pulse { 0% { opacity: 0.5; } 50% { opacity: 1; } 100% { opacity: 0.5; } }
        .pulse { animation: pulse 1.5s infinite; color: ${THEME.colors.orange}; font-weight: 900; }
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #0a0a0a; }
        ::-webkit-scrollbar-thumb { background: #333; border-radius: 10px; }
      `}</style>

      {/* MODAL DE CONFIRMAÇÃO (GERAR NOVAMENTE) */}
      {confirmRetryIndex !== null && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.8)', zIndex: 9999, display: 'flex',
          alignItems: 'center', justifyContent: 'center', padding: '20px'
        }}>
          <div style={{
            background: '#1a1a1a', padding: '30px', borderRadius: '16px',
            maxWidth: '400px', width: '100%', textAlign: 'center', border: '1px solid #333'
          }}>
            <div style={{ fontSize: '40px', marginBottom: '15px' }}>⚠️</div>
            <h3 style={{ color: '#fff', fontSize: '18px', marginBottom: '15px' }}>Aviso de Consumo</h3>
            <p style={{ color: '#aaa', fontSize: '14px', marginBottom: '25px', lineHeight: '1.5' }}>
              Gerar uma nova imagem individualmente consome seus créditos. Tem certeza que deseja gerar esta imagem novamente?
            </p>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                style={{ flex: 1, padding: '12px', background: '#333', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}
                onClick={() => setConfirmRetryIndex(null)}
              >
                Cancelar
              </button>
              <button
                style={{ flex: 1, padding: '12px', background: '#FF6B00', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}
                onClick={() => {
                  const idx = confirmRetryIndex!;
                  setConfirmRetryIndex(null);
                  const res = results[idx];
                  const scene = campaignScenes.length > 0 ? campaignScenes[idx % campaignScenes.length] : "";
                  generateSingle(FORMATS[idx], idx, res?.kicker || "", res?.headline || "", scene, true);
                }}
              >
                Sim, Gerar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
