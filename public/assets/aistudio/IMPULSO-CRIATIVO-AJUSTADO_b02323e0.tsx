import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { GoogleGenAI } from "@google/genai";
import JSZip from "jszip";
import "./index.css";
import { Sparkles, Image as ImageIcon, MessageSquare, Mic, Zap, CheckCircle2, ArrowRight, Shield, LogOut, Users, Settings, Ban, X, Trash2, TrendingUp, Plus, DollarSign, Calendar, PieChart, FileText, Download } from 'lucide-react';
import { auth, db } from "./firebase";
import { signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc, collection, getDocs, updateDoc, onSnapshot, serverTimestamp, deleteDoc, addDoc, increment } from "firebase/firestore";

// --- ÍCONES SVG ---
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

const IconLock = () => (
  <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="5" y="11" width="14" height="10" rx="2" stroke="#fff" strokeWidth="1.5" fill="rgba(255,255,255,0.1)"/>
    <path d="M8 11V7C8 4.79086 9.79086 3 12 3C14.2091 3 16 4.79086 16 7V11" stroke="#fff" strokeWidth="1.5"/>
    <circle cx="12" cy="16" r="1" fill="#fff"/>
  </svg>
);

const IconEye = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M1 12C1 12 5 4 12 4C19 4 23 12 23 12C23 12 19 20 12 20C5 20 1 12 1 12Z" stroke="#ccc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="12" cy="12" r="3" stroke="#ccc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const IconEyeOff = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20C5 20 1 12 1 12C1 12 2.33 9.4 4.51 7.42M8.53 4.53C9.6 4.18 10.76 4 12 4C19 4 23 12 23 12C23 12 21.6 14.7 19.38 16.79" stroke="#ccc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M1 1L23 23" stroke="#ccc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const IconWhatsApp = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M17.472 17.472C15.938 19.006 13.916 19.85 11.75 19.85C7.29 19.85 3.65 16.21 3.65 11.75C3.65 7.29 7.29 3.65 11.75 3.65C16.21 3.65 19.85 7.29 19.85 11.75C19.85 13.916 19.006 15.938 17.472 17.472ZM11.75 2C6.37 2 2 6.37 2 11.75C2 13.43 2.53 14.99 3.44 16.29L2.5 21.5L7.71 20.56C9.01 21.47 10.57 22 12.25 22C17.63 22 22 17.63 22 12.25C22 6.37 17.63 2 11.75 2Z" fill="#25D366"/>
  </svg>
);

const IconSound = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M11 5L6 9H2V15H6L11 19V5Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M19.07 4.93C20.98 6.84 21.96 9.42 21.96 12C21.96 14.58 20.98 17.16 19.07 19.07M15.54 8.46C16.47 9.39 17 10.66 17 12C17 13.34 16.47 14.61 15.54 15.54" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const IconCheck = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 6L9 17L4 12" stroke="#D946EF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const IconFire = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" fill="#FF6B00" fillOpacity="0.2"/>
    <path d="M12 18C14 18 15.5 16 15.5 14C15.5 11 13 10 12 7C11 10 8.5 11 8.5 14C8.5 16 10 18 12 18Z" fill="#FF6B00"/>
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

// --- API KEY HELPER ROBUSTO ---
const getApiKey = () => {
    let key = "";
    
    const sources = [
        () => { try { return (process as any).env.GEMINI_API_KEY; } catch(e) {} },
        () => { try { return (process as any).env.API_KEY; } catch(e) {} },
        () => { try { return (import.meta as any).env.VITE_GEMINI_API_KEY; } catch(e) {} },
        () => { try { return (import.meta as any).env.VITE_API_KEY; } catch(e) {} },
        () => localStorage.getItem("GEMINI_API_KEY"),
        () => localStorage.getItem("VITE_API_KEY"),
        () => localStorage.getItem("VITE_GEMINI_API_KEY"),
        () => (window as any).TEMP_GEMINI_API_KEY
    ];

    for (const source of sources) {
        try {
            const val = source();
            if (val && typeof val === 'string' && val.trim().length > 5 && val !== "undefined" && val !== "null" && val.trim() !== "") {
                key = val.replace(/["']/g, "").trim();
                break;
            }
        } catch (e) {}
    }

    return key || "";
};

// --- ALERT REPLACEMENT (DENTRO DA ÁREA RESTRITA) ---
const APIKeyWarning = () => {
  const key = getApiKey();
  if (key) return null;
  
  return (
    <div style={{
      backgroundColor: '#FEF3C7',
      border: '1px solid #F59E0B',
      borderRadius: '8px',
      padding: '12px',
      marginBottom: '20px',
      color: '#92400E',
      fontSize: '14px'
    }}>
      <strong>⚠️ Chave API não configurada!</strong><br />
      Para testar a IA, adicione <strong>GEMINI_API_KEY</strong> nas configurações (ícone de engrenagem) 
      ou digite aqui temporariamente: 
      <input 
        type="password" 
        placeholder="Cole sua chave aqui..."
        onChange={(e) => (window as any).TEMP_GEMINI_API_KEY = e.target.value}
        style={{ marginLeft: '10px', padding: '4px 8px', borderRadius: '4px', border: '1px solid #D97706' }}
      />
    </div>
  );
};

// --- AUDIO HELPERS ---
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// --- INTELIGÊNCIA DE NICHOS ---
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
    // VOLTA PARA O FUNDO LILÁS E LARANJA (Feminino/Harmônico)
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
    backgroundColor: 'rgba(50, 0, 50, 0.3)', // Levemente roxo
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
  // LOGIN STYLES
  loginContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    width: '100%',
    padding: '20px',
    background: "radial-gradient(circle at 10% 15%, #3b0764 0%, transparent 60%), radial-gradient(circle at 90% 15%, #7c2d12 0%, transparent 60%), #050505",
  },
  loginCard: {
    background: 'rgba(255, 255, 255, 0.03)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '24px',
    padding: '40px',
    width: '100%',
    maxWidth: '400px',
    textAlign: 'center' as const,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '20px',
    boxShadow: '0 20px 50px rgba(0,0,0,0.5)'
  },
  loginInput: {
    width: '100%',
    padding: '16px',
    borderRadius: '12px',
    border: '1px solid rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(0,0,0,0.4)',
    color: '#fff',
    fontSize: '16px',
    textAlign: 'center' as const,
    outline: 'none',
    letterSpacing: '2px',
  },
  passwordWrapper: {
    position: 'relative' as const,
    width: '100%',
  },
  eyeIcon: {
    position: 'absolute' as const,
    right: '15px',
    top: '50%',
    transform: 'translateY(-50%)',
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '4px',
    opacity: 0.7,
    zIndex: 10
  },
  loginBtn: {
     width: '100%',
     padding: '16px',
     borderRadius: '50px',
     border: 'none',
     background: `linear-gradient(90deg, ${THEME.colors.orange} 0%, ${THEME.colors.pink} 100%)`,
     color: '#fff',
     fontSize: '14px',
     fontWeight: '800',
     cursor: 'pointer',
     textTransform: 'uppercase' as const,
     letterSpacing: '1px',
     marginTop: '10px'
  },
  // PRICING STYLES
  pricingContainer: {
    minHeight: '100vh',
    width: '100%',
    background: '#121212',
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    padding: '40px 20px',
    fontFamily: "'Inter', sans-serif",
    position: 'relative' as const,
  },
  pricingTitle: {
    fontSize: '36px',
    fontWeight: '900',
    textTransform: 'uppercase' as const,
    marginBottom: '10px',
    textAlign: 'center' as const,
  },
  pricingSubtitle: {
    color: '#666',
    fontSize: '14px',
    marginBottom: '60px',
    textAlign: 'center' as const,
  },
  pricingGrid: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: '30px',
    justifyContent: 'center',
    maxWidth: '900px',
    width: '100%',
  },
  planCard: (isPro: boolean) => ({
    flex: '1',
    minWidth: '300px',
    maxWidth: '400px',
    border: isPro ? `1px solid ${THEME.colors.orange}` : '1px solid rgba(255,255,255,0.1)',
    borderRadius: '16px',
    padding: '30px',
    backgroundColor: '#0F0F0F',
    position: 'relative' as const,
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
  }),
  priceTag: {
    fontSize: '42px',
    fontWeight: '800',
    color: '#fff',
    margin: '15px 0',
  },
  featureList: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '15px',
    margin: '30px 0',
  },
  featureItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    color: '#ccc',
    fontSize: '14px',
  },
  planBtn: (isPro: boolean) => ({
    width: '100%',
    padding: '16px',
    borderRadius: '8px',
    border: isPro ? 'none' : '1px solid #fff',
    background: isPro ? `linear-gradient(90deg, ${THEME.colors.orange} 0%, ${THEME.colors.green} 100%)` : 'transparent',
    color: '#fff',
    fontSize: '14px',
    fontWeight: '800',
    textTransform: 'uppercase' as const,
    cursor: 'pointer',
    marginTop: 'auto',
  }),
  proBadge: {
    position: 'absolute' as const,
    top: '-12px',
    background: THEME.colors.orange,
    padding: '5px 15px',
    borderRadius: '20px',
    color: '#fff',
    fontSize: '10px',
    fontWeight: 'bold',
    textTransform: 'uppercase' as const,
  }
};

interface Asset {
  preview: string;
  base64: string;
  mimeType: string;
}

// CONFIGURAÇÃO DE SEGURANÇA (MÚLTIPLAS SENHAS)
const VALID_ACCESS_CODES = [
  "VIP2024",  // Senha do Administrador
  "PRO97",    // Plano PRO Expert (R$ 97,00)
  "START47",  // Plano Starter (R$ 47,00)
  "TESTEGRATIS" // Plano Free
];

// --- DADOS DO SUPORTE ---
// COLOQUE SEU NÚMERO AQUI (formato: 55 + DDD + NUMERO, ex: 5511999999999)
const SUPPORT_PHONE = "5586995614665"; 

// LIMITE DO PLANO STARTER (20 Campanhas)
const STARTER_IMAGE_LIMIT = 20;
const STARTER_CAROUSSEL_LIMIT = 5;

// LIMITE DO PLANO PRO (40 Campanhas)
const PRO_IMAGE_LIMIT = 40;
const PRO_CAROUSSEL_LIMIT = 40;

const LandingScreen = ({ onSeePlansClick, onLoginClick }: { onSeePlansClick: () => void, onLoginClick: () => void }) => {
  return (
    <div style={{
      minHeight: '100vh',
      width: '100%',
      background: "#050505",
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      fontFamily: "'Inter', sans-serif",
      color: '#fff',
      overflowX: 'hidden'
    }}>
      {/* Hero Section */}
      <div style={{
        width: '100%',
        background: "radial-gradient(circle at 50% 0%, #3b0764 0%, transparent 70%), radial-gradient(circle at 80% 20%, #7c2d12 0%, transparent 50%)",
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '40px 20px 80px 20px',
        textAlign: 'center'
      }}>
        {/* Header / Logo */}
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', maxWidth: '1200px', alignItems: 'center', marginBottom: '80px' }}>
          <img 
            src="https://lh3.googleusercontent.com/d/1x2b1jfLDoSmEjdtD6Ush90Onvixf06En" 
            alt="Logo" 
            referrerPolicy="no-referrer"
            style={{ height: '40px', objectFit: 'contain' }}
            onError={(e) => {
               (e.target as HTMLImageElement).src = "https://lh3.googleusercontent.com/d/1QuRoNTeWMo6Ycs3E2NxR5kd4kABWthS1";
            }}
          />
          <button 
            onClick={onLoginClick}
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: `1px solid rgba(255,255,255,0.1)`,
              color: '#fff',
              padding: '10px 24px',
              borderRadius: '50px',
              fontSize: '14px',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.3s',
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.background = 'rgba(255,255,255,0.1)';
              e.currentTarget.style.borderColor = THEME.colors.orange;
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
              e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)';
            }}
          >
            Acessar Conta
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', maxWidth: '900px', gap: '24px' }}>
          <div style={{
            background: 'rgba(255, 107, 0, 0.1)',
            border: `1px solid rgba(255, 107, 0, 0.3)`,
            color: THEME.colors.orange,
            padding: '8px 16px',
            borderRadius: '20px',
            fontSize: '13px',
            fontWeight: 'bold',
            letterSpacing: '1px',
            textTransform: 'uppercase',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <Sparkles size={16} /> A Revolução do Marketing Digital
          </div>

          <h1 style={{
            fontSize: 'clamp(40px, 6vw, 64px)',
            fontWeight: '900',
            lineHeight: '1.1',
            margin: 0,
            background: `linear-gradient(to bottom right, #ffffff, #a3a3a3)`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}>
            Crie Campanhas Profissionais em Segundos com <br/>
            <span style={{ 
              background: `linear-gradient(to right, ${THEME.colors.orange}, ${THEME.colors.pink})`, 
              WebkitBackgroundClip: 'text', 
              WebkitTextFillColor: 'transparent' 
            }}>Inteligência Artificial</span>
          </h1>

          <p style={{
            fontSize: 'clamp(16px, 2vw, 20px)',
            color: '#a3a3a3',
            lineHeight: '1.6',
            maxWidth: '700px',
            margin: '10px 0 20px 0'
          }}>
            Gere imagens de alta conversão, legendas persuasivas e áudios realistas para suas redes sociais. Tudo em um só lugar, sem precisar de experiência em design.
          </p>

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button 
              onClick={onSeePlansClick}
              style={{
                padding: '18px 40px',
                borderRadius: '50px',
                border: 'none',
                background: `linear-gradient(90deg, ${THEME.colors.orange} 0%, ${THEME.colors.pink} 100%)`,
                color: '#fff',
                fontSize: '16px',
                fontWeight: '800',
                cursor: 'pointer',
                textTransform: 'uppercase',
                letterSpacing: '1px',
                boxShadow: `0 10px 30px rgba(217, 70, 239, 0.3)`,
                transition: 'transform 0.2s',
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
              }}
              onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
              onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
            >
              Ver Planos <ArrowRight size={20} />
            </button>
          </div>

          {/* Mascot */}
          <div style={{ marginTop: '60px', position: 'relative', width: '100%', display: 'flex', justifyContent: 'center' }}>
            <div style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: '400px',
              height: '400px',
              background: `radial-gradient(circle, ${THEME.colors.pink} 0%, transparent 70%)`,
              opacity: 0.15,
              filter: 'blur(50px)',
              zIndex: 0
            }} />
            <img 
              src="https://lh3.googleusercontent.com/d/1x2b1jfLDoSmEjdtD6Ush90Onvixf06En" 
              alt="Mascote Impulso Criativo" 
              referrerPolicy="no-referrer"
              style={{ 
                height: '400px', 
                objectFit: 'contain', 
                position: 'relative', 
                zIndex: 1,
                filter: 'drop-shadow(0 30px 40px rgba(0,0,0,0.6))'
              }} 
            />
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div style={{ width: '100%', maxWidth: '1200px', padding: '80px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <h2 style={{ fontSize: '36px', fontWeight: '800', marginBottom: '60px', textAlign: 'center' }}>Tudo que você precisa em <span style={{ color: THEME.colors.orange }}>um só lugar</span></h2>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '30px', width: '100%' }}>
          {/* Feature 1 */}
          <div style={{ background: '#111', padding: '40px 30px', borderRadius: '24px', border: '1px solid #222', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left' }}>
            <div style={{ background: 'rgba(217, 70, 239, 0.1)', padding: '16px', borderRadius: '16px', color: THEME.colors.pink, marginBottom: '24px' }}>
              <ImageIcon size={32} />
            </div>
            <h3 style={{ fontSize: '24px', fontWeight: '700', marginBottom: '16px' }}>Imagens que Convertem</h3>
            <p style={{ color: '#888', lineHeight: '1.6', fontSize: '16px' }}>Gere imagens fotorrealistas ou ilustrações perfeitas para seus anúncios e posts. Diga adeus aos bancos de imagens repetitivos.</p>
          </div>

          {/* Feature 2 */}
          <div style={{ background: '#111', padding: '40px 30px', borderRadius: '24px', border: '1px solid #222', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left' }}>
            <div style={{ background: 'rgba(255, 107, 0, 0.1)', padding: '16px', borderRadius: '16px', color: THEME.colors.orange, marginBottom: '24px' }}>
              <MessageSquare size={32} />
            </div>
            <h3 style={{ fontSize: '24px', fontWeight: '700', marginBottom: '16px' }}>Copywriting Persuasivo</h3>
            <p style={{ color: '#888', lineHeight: '1.6', fontSize: '16px' }}>Crie legendas, roteiros e textos de vendas usando frameworks validados (AIDA, PAS) que prendem a atenção do seu público.</p>
          </div>

          {/* Feature 3 */}
          <div style={{ background: '#111', padding: '40px 30px', borderRadius: '24px', border: '1px solid #222', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left' }}>
            <div style={{ background: 'rgba(168, 85, 247, 0.1)', padding: '16px', borderRadius: '16px', color: '#a855f7', marginBottom: '24px' }}>
              <Mic size={32} />
            </div>
            <h3 style={{ fontSize: '24px', fontWeight: '700', marginBottom: '16px' }}>Áudios Realistas (TTS)</h3>
            <p style={{ color: '#888', lineHeight: '1.6', fontSize: '16px' }}>Transforme seus textos em narrações com vozes ultra-realistas. Perfeito para vídeos curtos, Reels e TikToks.</p>
          </div>
        </div>
      </div>

      {/* How it works */}
      <div style={{ width: '100%', background: '#0a0a0a', padding: '100px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ maxWidth: '1200px', width: '100%' }}>
          <h2 style={{ fontSize: '36px', fontWeight: '800', marginBottom: '60px', textAlign: 'center' }}>Como funciona? <span style={{ color: THEME.colors.pink }}>É muito simples.</span></h2>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {[
              { step: '01', title: 'Escolha o que precisa criar', desc: 'Selecione entre Imagem, Texto ou Áudio no painel principal.' },
              { step: '02', title: 'Descreva sua ideia', desc: 'Use palavras simples para dizer à IA o que você imaginou.' },
              { step: '03', title: 'Pronto para usar', desc: 'Em segundos, seu material estará pronto para download e publicação.' }
            ].map((item, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '30px', background: '#111', padding: '30px', borderRadius: '20px', border: '1px solid #222' }}>
                <div style={{ fontSize: '48px', fontWeight: '900', color: 'transparent', WebkitTextStroke: `1px ${THEME.colors.orange}`, opacity: 0.5 }}>
                  {item.step}
                </div>
                <div>
                  <h4 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '8px' }}>{item.title}</h4>
                  <p style={{ color: '#888', margin: 0 }}>{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CTA Bottom */}
      <div style={{ width: '100%', padding: '100px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', background: `radial-gradient(circle at 50% 100%, #3b0764 0%, transparent 60%)` }}>
        <h2 style={{ fontSize: '40px', fontWeight: '900', marginBottom: '24px' }}>Pronto para escalar seus resultados?</h2>
        <p style={{ color: '#aaa', fontSize: '18px', marginBottom: '40px', maxWidth: '600px' }}>Junte-se a centenas de criadores e empreendedores que já estão economizando tempo e dinheiro com nossa IA.</p>
        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button 
            onClick={onSeePlansClick}
            style={{
              padding: '20px 50px',
              borderRadius: '50px',
              border: 'none',
              background: `linear-gradient(90deg, ${THEME.colors.orange} 0%, ${THEME.colors.pink} 100%)`,
              color: '#fff',
              fontSize: '18px',
              fontWeight: '800',
              cursor: 'pointer',
              textTransform: 'uppercase',
              letterSpacing: '1px',
              boxShadow: `0 10px 40px rgba(255, 107, 0, 0.4)`,
              transition: 'transform 0.2s',
            }}
            onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
            onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
          >
            Ver Planos e Preços
          </button>
        </div>
      </div>

      {/* Footer */}
      <div style={{ width: '100%', padding: '40px 20px', borderTop: '1px solid #222', display: 'flex', justifyContent: 'center', color: '#666', fontSize: '14px' }}>
        <p>© 2024 Impulso Criativo. Todos os direitos reservados.</p>
      </div>

    </div>
  );
};

const PricingScreen = ({ onLoginClick }: { onLoginClick: () => void }) => {
    const handlePurchase = (plan: string) => {
        // Links de Pagamento Mercado Pago
        if (plan === 'STARTER') {
        } else if (plan === 'PRO') {
        }
    };

    return (
        <div style={STYLES.pricingContainer}>
            <h1 style={STYLES.pricingTitle}>
                <span style={{color: THEME.colors.orange}}>ESCOLHA</span>{' '}
                <span style={{color: THEME.colors.green}}>SEU PLANO</span>
            </h1>
            <p style={STYLES.pricingSubtitle}>Comece a criar campanhas profissionais hoje</p>

            <div style={STYLES.pricingGrid}>
                {/* STARTER CARD */}
                <div style={STYLES.planCard(false)}>
                    <span style={{color: THEME.colors.orange, fontWeight: '800', letterSpacing: '1px'}}>STARTER</span>
                    <div style={STYLES.priceTag}>R$ 47,00</div>
                    <div style={{fontSize: '12px', color: '#666', marginBottom: '20px'}}>Pago Único (Sem Mensalidade)</div>
                    
                    <div style={STYLES.featureList}>
                        <div style={STYLES.featureItem}><IconCheck /> 20 Créditos de Criação</div>
                        <div style={STYLES.featureItem}><IconCheck /> 🔥 5 Créditos de Carrossel</div>
                        <div style={STYLES.featureItem}><IconCheck /> 6 Formatos (Imagem, Legenda)</div>
                        <div style={STYLES.featureItem}><IconCheck /> 1 Áudio Profissional p/ Campanha</div>
                        <div style={STYLES.featureItem}><IconCheck /> Suporte por Email</div>
                    </div>

                    <button style={STYLES.planBtn(false)} onClick={() => handlePurchase('STARTER')}>
                        COMPRAR 20 CRÉDITOS
                    </button>
                </div>

                {/* PRO CARD */}
                <div style={STYLES.planCard(true)}>
                    <div style={STYLES.proBadge}>MAIOR VALOR</div>
                    <span style={{color: '#fff', fontWeight: '800', letterSpacing: '1px'}}>PRO EXPERT</span>
                    <div style={STYLES.priceTag}>R$ 97,00</div>
                    <div style={{fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginBottom: '20px'}}>Pago Único (Sem Mensalidade)</div>
                    
                    <div style={STYLES.featureList}>
                        <div style={STYLES.featureItem}><IconFire /> 40 Créditos de Criação</div>
                        <div style={STYLES.featureItem}><IconFire /> 🚀 Carrosséis Ilimitados</div>
                        <div style={STYLES.featureItem}><IconFire /> Áudios Ilimitados (Voz PRO)</div>
                        <div style={STYLES.featureItem}><IconFire /> Resolução 2K (Ultra HD)</div>
                        <div style={STYLES.featureItem}><IconFire /> Suporte WhatsApp VIP</div>
                    </div>

                    <button style={STYLES.planBtn(true)} onClick={() => handlePurchase('PRO')}>
                        COMPRAR 40 CRÉDITOS
                    </button>
                </div>
            </div>

             <button 
             style={{
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.2)',
                color: '#aaa',
                marginTop: '60px',
                padding: '12px 25px',
                borderRadius: '50px',
                fontSize: '12px',
                cursor: 'pointer',
                letterSpacing: '1px',
                transition: '0.3s'
             }}
             onClick={onLoginClick}
           >
              JÁ SOU CLIENTE / ENTRAR NA ÁREA RESTRITA
           </button>
        </div>
    );
};

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const WhatsappPrompt = ({ onComplete }: { onComplete: () => void }) => {
  const [whatsapp, setWhatsapp] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whatsapp || whatsapp.length < 10) {
      alert("Por favor, insira um número de WhatsApp válido com DDD.");
      return;
    }
    
    if (!auth.currentUser) return;

    setLoading(true);
    try {
      await updateDoc(doc(db, "users", auth.currentUser.uid), { whatsapp });
      onComplete();
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
      } catch (e) {
        console.error(e);
      }
      alert("Erro ao salvar o WhatsApp. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={STYLES.loginContainer}>
      <div style={STYLES.loginCard}>
        <div style={STYLES.topTagline}>QUASE LÁ!</div>
        <h1 style={{...STYLES.title, fontSize: '24px'}}>
          Qual o seu <span style={{color: '#00FF88'}}>WhatsApp?</span>
        </h1>
        <p style={{color: '#aaa', fontSize: '14px', marginTop: '10px', textAlign: 'center', marginBottom: '20px'}}>
          Precisamos do seu número para liberar o seu acesso e enviar novidades.
        </p>
        
        <form onSubmit={handleSubmit} style={{width: '100%', display: 'flex', flexDirection: 'column', gap: '15px'}}>
          <input 
            type="tel"
            placeholder="(11) 99999-9999"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.2)',
              background: 'rgba(0,0,0,0.3)',
              color: '#fff',
              fontSize: '16px',
              outline: 'none'
            }}
            required
          />
          <button 
            type="submit" 
            style={{...STYLES.loginBtn, opacity: loading ? 0.7 : 1}}
            disabled={loading}
          >
            {loading ? "SALVANDO..." : "CONTINUAR PARA O APP"}
          </button>
        </form>
      </div>
    </div>
  );
};

const AdminPanel = ({ onBack }: { onBack: () => void }) => {
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [activeTab, setActiveTab] = useState<'users' | 'finance'>('users');
  const [sales, setSales] = useState<any[]>([]);
  const [isSavingSales, setIsSavingSales] = useState(false);
  const [saleForm, setSaleForm] = useState({
    client: '',
    plan: 'Plano Start (R$ 47)',
    value: '47'
  });

  const exportContacts = () => {
    if (activeTab === 'users') {
      const headers = "Nome,Email,WhatsApp,Plano,Status,Uso\n";
      const content = users.map(u => `${u.name || ""},${u.email},${u.whatsapp || ""},${u.plan},${u.status},${u.usageCount || 0}`).join("\n");
      const blob = new Blob([headers + content], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'usuarios_impulso_ai.csv');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      const headers = "Data,Cliente,Plano,Valor\n";
      const content = sales.map(s => {
        const date = s.date?.toDate ? s.date.toDate().toLocaleDateString() : '';
        return `${date},${s.client},${s.plan},${s.value}`;
      }).join("\n");
      const blob = new Blob([headers + content], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'financeiro_impulso_ai.csv');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  if (asyncError) {
    throw asyncError;
  }

  useEffect(() => {
    if (activeTab === 'finance') {
      const unsubscribe = onSnapshot(collection(db, "sales"), (snapshot) => {
        const salesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        salesData.sort((a, b) => (b.date?.seconds || 0) - (a.date?.seconds || 0));
        setSales(salesData);
      }, (error) => {
         console.error("Erro ao carregar vendas:", error);
      });
      return unsubscribe;
    }
  }, [activeTab]);

  const handleAddSale = async () => {
    if (!saleForm.client || !saleForm.value) {
      alert("Preencha o cliente e o valor.");
      return;
    }
    setIsSavingSales(true);
    try {
      await addDoc(collection(db, "sales"), {
        client: saleForm.client,
        plan: saleForm.plan,
        value: parseFloat(saleForm.value),
        date: serverTimestamp()
      });
      setSaleForm({ client: '', value: '47', plan: 'Plano Start (R$ 47)' });
      alert("Venda registrada com sucesso!");
    } catch (error) {
      console.error("Erro ao salvar venda:", error);
      alert("Erro ao salvar.");
    } finally {
      setIsSavingSales(false);
    }
  };

  const handleDeleteSale = async (id: string) => {
    if (confirm("Deseja realmente excluir este registro de venda?")) {
      try {
        await deleteDoc(doc(db, "sales", id));
      } catch (error) {
        console.error("Erro ao excluir venda:", error);
        alert("Erro ao excluir.");
      }
    }
  };

  const getFinanceStats = () => {
    const now = new Date();
    const todayStr = now.toLocaleDateString();
    const month = now.getMonth();
    const year = now.getFullYear();

    let todayTotal = 0;
    let monthTotal = 0;
    let yearTotal = 0;
    let monthCount = 0;

    sales.forEach(s => {
      const d = s.date?.toDate ? s.date.toDate() : new Date();
      if (d.toLocaleDateString() === todayStr) todayTotal += s.value;
      if (d.getMonth() === month && d.getFullYear() === year) {
        monthTotal += s.value;
        monthCount++;
      }
      if (d.getFullYear() === year) yearTotal += s.value;
    });

    return { 
      todayTotal, 
      monthTotal, 
      yearTotal, 
      monthCount, 
      monthName: now.toLocaleString('pt-BR', { month: 'long' }).toUpperCase(),
      currentYear: year
    };
  };

  const stats = getFinanceStats();

  useEffect(() => {
    // Check if the current user is an admin before fetching all users
    const checkAdminAndFetch = async () => {
      if (!auth.currentUser) {
        setLoading(false);
        return;
      }
      
      try {
        const userDoc = await getDoc(doc(db, "users", auth.currentUser.uid));
        if (userDoc.exists() && userDoc.data().plan === "ADMIN") {
          const unsubscribe = onSnapshot(collection(db, "users"), (snapshot) => {
            const usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setUsers(usersData);
            setLoading(false);
          }, (error) => {
            try {
              handleFirestoreError(error, OperationType.LIST, "users");
            } catch (e) {
              setAsyncError(e as Error);
            }
            setLoading(false);
          });
          return unsubscribe;
        } else {
          setLoading(false);
          // Not an admin, don't fetch
        }
      } catch (error) {
        console.error("Error checking admin status:", error);
        setLoading(false);
      }
    };

    let unsubscribeFn: (() => void) | undefined;
    checkAdminAndFetch().then(fn => {
      if (fn) unsubscribeFn = fn;
    });

    return () => {
      if (unsubscribeFn) unsubscribeFn();
    };
  }, []);

  const handleUpdatePlan = async (userId: string, newPlan: string) => {
    try {
      await updateDoc(doc(db, "users", userId), { plan: newPlan });
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
      } catch (e) {
        setAsyncError(e as Error);
      }
    }
  };

  const handleUpdateStatus = async (userId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, "users", userId), { status: newStatus });
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
      } catch (e) {
        setAsyncError(e as Error);
      }
    }
  };

  const handleDeleteUser = async (userId: string) => {
    console.log("Iniciando exclusão do usuário:", userId);
    try {
      await deleteDoc(doc(db, "users", userId));
      alert("Usuário EXCLUÍDO com sucesso.");
      setDeletingUserId(null);
    } catch (error: any) {
      console.error("Erro ao excluir do Firestore:", error);
      alert("ERRO AO EXCLUIR: " + (error.message || "Erro desconhecido."));
      try {
        handleFirestoreError(error, OperationType.DELETE, `users/${userId}`);
      } catch (e) {
        setAsyncError(e as Error);
      }
    }
  };

  if (loading) return <div style={{color: '#fff', textAlign: 'center', padding: '40px'}}>Carregando usuários...</div>;

  const handleResetUsage = async (userId: string) => {
    if (confirm("Tem certeza que deseja zerar o uso deste usuário? Ele terá o limite renovado.")) {
      try {
        await updateDoc(doc(db, "users", userId), {
          usageCount: 0
        });
      } catch (error) {
        console.error("Error resetting usage:", error);
        alert("Erro ao zerar uso.");
      }
    }
  };

  return (
    <div style={{...STYLES.card, maxWidth: '1200px', width: '100%', margin: '0 auto'}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px', flexWrap: 'wrap', gap: '20px'}}>
        <div>
          <h2 style={{color: '#fff', fontSize: '28px', display: 'flex', alignItems: 'center', gap: '15px', fontWeight: '900'}}>
            <Shield size={32} color="#A855F7" /> Painel Administrativo
          </h2>
          <p style={{color: '#666', fontSize: '13px', marginLeft: '47px', marginTop: '5px'}}>Gestão de usuários e controle de vendas</p>
        </div>

        <div style={{display: 'flex', gap: '10px', alignItems: 'center'}}>
          <button 
            onClick={exportContacts}
            style={{
              background: 'rgba(0, 255, 136, 0.1)',
              border: '1px solid rgba(0, 255, 136, 0.3)',
              color: '#00FF88',
              padding: '10px 20px',
              borderRadius: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '13px',
              fontWeight: '800',
              transition: 'all 0.3s'
            }}
          >
            <Download size={16} /> Exportar Dados
          </button>
          
          <button 
            onClick={onBack}
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              color: '#fff',
              padding: '10px 20px',
              borderRadius: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '13px',
              fontWeight: '800',
              transition: 'all 0.3s'
            }}
          >
            Voltar para o App
          </button>
        </div>
      </div>

      <div style={{display: 'flex', gap: '8px', background: 'rgba(255,255,255,0.05)', padding: '6px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.1)', width: 'fit-content', marginBottom: '30px'}}>
        <button 
          onClick={() => setActiveTab('users')}
          style={{
            padding: '10px 20px', borderRadius: '10px', border: 'none', 
            background: activeTab === 'users' ? 'linear-gradient(90deg, #A855F7, #D946EF)' : 'transparent',
            color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800', transition: 'all 0.3s ease'
          }}
        >
          <Users size={16} /> USUÁRIOS
        </button>
        <button 
          onClick={() => setActiveTab('finance')}
          style={{
            padding: '10px 20px', borderRadius: '10px', border: 'none', 
            background: activeTab === 'finance' ? 'linear-gradient(90deg, #D946EF, #FF69B4)' : 'transparent',
            color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800', transition: 'all 0.3s ease'
          }}
        >
          <TrendingUp size={16} /> FINANCEIRO
        </button>
      </div>

      {activeTab === 'users' ? (
        <div style={{overflowX: 'auto'}}>
          <h3 style={{color: '#aaa', fontSize: '14px', marginBottom: '15px', textTransform: 'uppercase', letterSpacing: '1px'}}>Gestão de Usuários ({users.length})</h3>
          <table style={{width: '100%', minWidth: '900px', borderCollapse: 'collapse', color: '#fff', fontSize: '14px'}}>
            <thead>
              <tr style={{borderBottom: '1px solid rgba(255,255,255,0.1)', textAlign: 'left'}}>
                <th style={{padding: '12px', color: '#aaa'}}>Nome</th>
                <th style={{padding: '12px', color: '#aaa'}}>Email</th>
                <th style={{padding: '12px', color: '#aaa'}}>WhatsApp</th>
                <th style={{padding: '12px', color: '#aaa'}}>Uso</th>
                <th style={{padding: '12px', color: '#aaa'}}>Plano</th>
                <th style={{padding: '12px', color: '#aaa'}}>Status</th>
                <th style={{padding: '12px', color: '#aaa'}}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user.id} style={{borderBottom: '1px solid rgba(255,255,255,0.05)'}}>
                  <td style={{padding: '12px', whiteSpace: 'nowrap'}}>{user.name || 'Sem nome'}</td>
                  <td style={{padding: '12px', whiteSpace: 'nowrap'}}>{user.email}</td>
                  <td style={{padding: '12px', whiteSpace: 'nowrap'}}>{user.whatsapp || '-'}</td>
                  <td style={{padding: '12px', whiteSpace: 'nowrap'}}>
                    <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                      <span>{user.usageCount || 0} campanhas</span>
                      <button 
                        onClick={() => handleResetUsage(user.id)}
                        style={{background: 'rgba(224, 176, 255, 0.2)', border: '1px solid #E0B0FF', color: '#E0B0FF', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px'}}
                      >
                        Zerar Uso
                      </button>
                    </div>
                  </td>
                  <td style={{padding: '12px'}}>
                    <select 
                      value={user.plan} 
                      onChange={(e) => handleUpdatePlan(user.id, e.target.value)}
                      style={{
                        background: 'rgba(0,0,0,0.3)', 
                        color: user.plan === 'PRO' ? '#00FF88' : user.plan === 'ADMIN' ? '#FF69B4' : '#FF7F00', 
                        border: '1px solid rgba(255,255,255,0.2)', 
                        padding: '6px', 
                        borderRadius: '6px',
                        fontWeight: 'bold'
                      }}
                    >
                      <option value="STARTER">STARTER</option>
                      <option value="PRO">PRO</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </td>
                  <td style={{padding: '12px'}}>
                    <span style={{
                      padding: '6px 12px', 
                      borderRadius: '12px', 
                      fontSize: '11px', 
                      fontWeight: 'bold',
                      background: user.status === 'ACTIVE' ? 'rgba(0, 255, 136, 0.1)' : 'rgba(255, 255, 255, 0.1)',
                      color: user.status === 'ACTIVE' ? '#00FF88' : '#aaa',
                      whiteSpace: 'nowrap'
                    }}>
                      {user.status === 'ACTIVE' ? '✅ ATIVO' : '⏳ PENDENTE/BLOQ'}
                    </span>
                  </td>
                  <td style={{padding: '12px', whiteSpace: 'nowrap'}}>
                    <div style={{display: 'flex', gap: '8px'}}>
                      {user.status === 'ACTIVE' ? (
                        <button 
                          onClick={() => handleUpdateStatus(user.id, 'BLOCKED')}
                          style={{background: 'rgba(255, 68, 68, 0.1)', border: '1px solid rgba(255, 68, 68, 0.3)', color: '#FF4444', padding: '10px 14px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px'}}
                          title="Bloquear Usuário"
                        >
                          <Ban size={14} /> Bloquear
                        </button>
                      ) : (
                        <button 
                          onClick={() => handleUpdateStatus(user.id, 'ACTIVE')}
                          style={{background: 'rgba(0, 255, 136, 0.1)', border: '1px solid rgba(0, 255, 136, 0.3)', color: '#00FF88', padding: '10px 14px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px'}}
                          title="Desbloquear Usuário"
                        >
                          <CheckCircle2 size={14} /> Ativar
                        </button>
                      )}
                      
                      <button 
                        onClick={() => {
                          if (user.id === auth.currentUser?.uid) {
                            alert("Você não pode excluir sua própria conta.");
                          } else {
                            setDeletingUserId(user.id);
                          }
                        }}
                        style={{background: 'rgba(255, 68, 68, 0.2)', border: '1px solid #FF4444', color: '#FF4444', padding: '10px 14px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 'bold'}}
                        title="EXCLUIR USUÁRIO"
                      >
                        <Trash2 size={14} /> 
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div style={{display: 'flex', flexDirection: 'column', gap: '40px'}}>
          {/* Dashboard Cards */}
          <div style={{display: 'flex', gap: '20px', flexWrap: 'wrap'}}>
            <div style={{flex: 1, minWidth: '280px', background: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)', padding: '25px', borderRadius: '24px', position: 'relative', overflow: 'hidden', boxShadow: '0 20px 40px rgba(59, 130, 246, 0.2)'}}>
               <Zap size={100} style={{position: 'absolute', right: '-20px', bottom: '-20px', opacity: 0.2, color: '#fff'}} />
               <div style={{display: 'flex', alignItems: 'center', gap: '10px', color: 'rgba(255,255,255,0.8)', fontSize: '12px', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '15px'}}>
                 <Zap size={16} /> VENDA DO DIA
               </div>
               <div style={{fontSize: '32px', fontWeight: '900', color: '#fff', marginBottom: '5px'}}>
                 {stats.todayTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
               </div>
               <div style={{fontSize: '11px', color: 'rgba(255,255,255,0.6)'}}>HOJE, {new Date().toLocaleDateString()}</div>
            </div>

            <div style={{flex: 1, minWidth: '280px', background: 'linear-gradient(135deg, #A855F7 0%, #D946EF 100%)', padding: '25px', borderRadius: '24px', position: 'relative', overflow: 'hidden', boxShadow: '0 20px 40px rgba(168, 85, 247, 0.2)'}}>
               <TrendingUp size={100} style={{position: 'absolute', right: '-20px', bottom: '-20px', opacity: 0.2, color: '#fff'}} />
               <div style={{display: 'flex', alignItems: 'center', gap: '10px', color: 'rgba(255,255,255,0.8)', fontSize: '12px', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '15px'}}>
                 <Calendar size={16} /> TOTAL DE {stats.monthName}
               </div>
               <div style={{fontSize: '32px', fontWeight: '900', color: '#fff', marginBottom: '5px'}}>
                 {stats.monthTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
               </div>
               <div style={{fontSize: '11px', color: 'rgba(255,255,255,0.6)'}}>{stats.monthCount} VENDAS ESTE MÊS</div>
            </div>

            <div style={{flex: 1, minWidth: '280px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)', padding: '25px', borderRadius: '24px', position: 'relative', overflow: 'hidden'}}>
               <PieChart size={100} style={{position: 'absolute', right: '-20px', bottom: '-20px', opacity: 0.05, color: '#fff'}} />
               <div style={{display: 'flex', alignItems: 'center', gap: '10px', color: '#aaa', fontSize: '12px', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '15px'}}>
                 <PieChart size={16} /> TOTAL DO ANO
               </div>
               <div style={{fontSize: '32px', fontWeight: '900', color: '#fff', marginBottom: '5px'}}>
                 {stats.yearTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
               </div>
               <div style={{fontSize: '11px', color: '#666'}}>ACUMULADO DE {stats.currentYear}</div>
            </div>
          </div>

          {/* New Sale Form */}
          <div style={{background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '24px', padding: '30px', boxShadow: 'inset 0 0 40px rgba(0,0,0,0.2)'}}>
             <h4 style={{color: '#fff', marginBottom: '25px', display: 'flex', alignItems: 'center', gap: '10px', fontWeight: '800'}}>
               <Plus size={18} color={THEME.colors.pink} /> REGISTRAR NOVA VENDA
             </h4>
             <div style={{display: 'flex', gap: '15px', flexWrap: 'wrap', alignItems: 'flex-end'}}>
                <div style={{flex: 2, minWidth: '200px'}}>
                   <label style={{display: 'block', color: '#aaa', fontSize: '11px', fontWeight: '900', marginBottom: '8px', textTransform: 'uppercase'}}>Cliente</label>
                   <input 
                     type="text" 
                     placeholder="Nome do Cliente"
                     value={saleForm.client}
                     onChange={e => setSaleForm({...saleForm, client: e.target.value})}
                     style={{width: '100%', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.1)', padding: '12px', borderRadius: '10px', color: '#fff', fontSize: '14px'}}
                   />
                </div>
                <div style={{flex: 1.5, minWidth: '180px'}}>
                   <label style={{display: 'block', color: '#aaa', fontSize: '11px', fontWeight: '900', marginBottom: '8px', textTransform: 'uppercase'}}>Plano</label>
                   <select 
                     value={saleForm.plan}
                     onChange={e => setSaleForm({...saleForm, plan: e.target.value})}
                     style={{width: '100%', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.1)', padding: '12px', borderRadius: '10px', color: '#fff', fontSize: '14px'}}
                   >
                      <option value="Plano Start (R$ 47)">Plano Start (R$ 47)</option>
                      <option value="Plano PRO Expert (R$ 97)">Plano PRO Expert (R$ 97)</option>
                      <option value="Serviço Avulso">Serviço Avulso</option>
                      <option value="Outros">Outros</option>
                   </select>
                </div>
                <div style={{flex: 1, minWidth: '100px'}}>
                   <label style={{display: 'block', color: '#aaa', fontSize: '11px', fontWeight: '900', marginBottom: '8px', textTransform: 'uppercase'}}>Valor (R$)</label>
                   <input 
                     type="number" 
                     value={saleForm.value}
                     onChange={e => setSaleForm({...saleForm, value: e.target.value})}
                     style={{width: '100%', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.1)', padding: '12px', borderRadius: '10px', color: '#fff', fontSize: '14px'}}
                   />
                </div>
                <button 
                  onClick={handleAddSale}
                  disabled={isSavingSales}
                  style={{
                    background: 'linear-gradient(90deg, #D946EF, #FF69B4)',
                    border: 'none',
                    padding: '12px 30px',
                    borderRadius: '10px',
                    color: '#fff',
                    fontWeight: '900',
                    cursor: 'pointer',
                    boxShadow: '0 10px 20px rgba(217, 70, 239, 0.3)',
                    height: '45px',
                    textTransform: 'uppercase'
                  }}
                >
                  {isSavingSales ? '...' : 'SALVAR'}
                </button>
             </div>
          </div>

          {/* Sales History */}
          <div style={{background: 'rgba(255,255,255,0.01)', borderRadius: '24px', padding: '10px'}}>
             <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', padding: '0 10px'}}>
               <h4 style={{color: '#fff', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '10px'}}>
                 <FileText size={18} color="#aaa" /> HISTÓRICO DE VENDAS
               </h4>
               <span style={{fontSize: '11px', color: '#666', fontWeight: '900', textTransform: 'uppercase'}}>Total de {sales.length} registros</span>
             </div>
             
             <div style={{overflowX: 'auto'}}>
               <table style={{width: '100%', borderCollapse: 'collapse', color: '#fff', fontSize: '14px'}}>
                 <thead>
                   <tr style={{borderBottom: '1px solid rgba(255,255,255,0.1)', textAlign: 'left'}}>
                     <th style={{padding: '15px', color: '#666', fontSize: '11px', fontWeight: '900', textTransform: 'uppercase'}}>Data</th>
                     <th style={{padding: '15px', color: '#666', fontSize: '11px', fontWeight: '900', textTransform: 'uppercase'}}>Cliente</th>
                     <th style={{padding: '15px', color: '#666', fontSize: '11px', fontWeight: '900', textTransform: 'uppercase'}}>Plano</th>
                     <th style={{padding: '15px', color: '#666', fontSize: '11px', fontWeight: '900', textTransform: 'uppercase'}}>Método</th>
                     <th style={{padding: '15px', color: '#666', fontSize: '11px', fontWeight: '900', textTransform: 'uppercase'}}>Valor</th>
                     <th style={{padding: '15px', color: '#666', fontSize: '11px', fontWeight: '900', textTransform: 'uppercase'}}>Ação</th>
                   </tr>
                 </thead>
                 <tbody>
                   {sales.length === 0 ? (
                     <tr>
                       <td colSpan={6} style={{padding: '40px', textAlign: 'center', color: '#666'}}>Nenhuma venda registrada ainda.</td>
                     </tr>
                   ) : (
                     sales.map(s => (
                       <tr key={s.id} style={{borderBottom: '1px solid rgba(255,255,255,0.05)'}}>
                         <td style={{padding: '15px', whiteSpace: 'nowrap', color: '#aaa'}}>{s.date?.toDate ? s.date.toDate().toLocaleDateString() : 'Gerando...'}</td>
                         <td style={{padding: '15px', fontWeight: '700'}}>{s.client}</td>
                         <td style={{padding: '15px'}}><span style={{background: 'rgba(255,255,255,0.05)', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', border: '1px solid rgba(255,255,255,0.1)'}}>{s.plan}</span></td>
                         <td style={{padding: '15px'}}>{s.method}</td>
                         <td style={{padding: '15px', color: '#00FF88', fontWeight: '800'}}>{s.value ? s.value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '-'}</td>
                         <td style={{padding: '15px'}}>
                            <button 
                              onClick={() => handleDeleteSale(s.id!)}
                              style={{background: 'transparent', border: 'none', color: '#FF4444', cursor: 'pointer', opacity: 0.5, transition: '0.3s'}}
                              onMouseOver={e => e.currentTarget.style.opacity = '1'}
                              onMouseOut={e => e.currentTarget.style.opacity = '0.5'}
                            >
                              <Trash2 size={16} />
                            </button>
                         </td>
                       </tr>
                     ))
                   )}
                 </tbody>
               </table>
             </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Exclusão */}
      {deletingUserId && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.85)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10000,
          padding: '20px'
        }}>
          <div style={{
            background: '#1a1a1a',
            padding: '30px',
            borderRadius: '20px',
            border: '1px solid #FF4444',
            maxWidth: '400px',
            width: '100%',
            textAlign: 'center',
            boxShadow: '0 10px 50px rgba(255, 68, 68, 0.2)'
          }}>
            <Trash2 size={48} color="#FF4444" style={{marginBottom: '20px'}} />
            <h2 style={{color: '#fff', marginBottom: '15px'}}>Confirmar Exclusão?</h2>
            <p style={{color: '#aaa', marginBottom: '25px', fontSize: '14px', lineHeight: '1.6'}}>
              TEM CERTEZA ABSOLUTA? Esta ação irá remover permanentemente o usuário "{users.find(u => u.id === deletingUserId)?.name || 'usuário'}" e não poderá ser desfeita.
            </p>
            <div style={{display: 'flex', gap: '10px'}}>
              <button 
                onClick={() => setDeletingUserId(null)}
                style={{flex: 1, padding: '12px', borderRadius: '10px', background: '#333', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 'bold'}}
              >
                CANCELAR
              </button>
              <button 
                onClick={() => handleDeleteUser(deletingUserId)}
                style={{flex: 1, padding: '12px', borderRadius: '10px', background: '#FF4444', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 'bold'}}
              >
                SIM, EXCLUIR
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean, error: Error | null}> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      let errorMessage = "Ocorreu um erro inesperado.";
      try {
        if (this.state.error?.message) {
          const parsed = JSON.parse(this.state.error.message);
          if (parsed.error) {
            errorMessage = `Erro de Permissão: ${parsed.error}`;
          }
        }
      } catch (e) {
        errorMessage = this.state.error?.message || errorMessage;
      }
      
      return (
        <div style={{...STYLES.container, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', color: '#fff', padding: '20px', textAlign: 'center'}}>
          <Ban size={64} color="#ff4444" style={{marginBottom: '20px'}} />
          <h2 style={{fontSize: '24px', marginBottom: '10px'}}>Não foi possível carregar a aplicação</h2>
          <p style={{color: '#ccc', marginBottom: '20px', maxWidth: '600px'}}>
            Detectamos uma instabilidade na conexão ou um erro de configuração. 
            Por favor, verifique se você está online e tente recarregar.
          </p>
          <p style={{fontSize: '12px', color: '#666', border: '1px solid #333', padding: '10px', borderRadius: '4px'}}>{errorMessage}</p>
          <button onClick={() => window.location.reload()} style={{...STYLES.button, background: '#FF7F00', color: '#fff', marginTop: '20px'}}>
            Recarregar Aplicativo
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const MainApp = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [currentView, setCurrentView] = useState<"PRICING" | "LOGIN" | "APP" | "ADMIN">("APP");
  const [isAuthReady, setIsAuthReady] = useState(true);
  const [userStatus, setUserStatus] = useState<"ACTIVE" | "BLOCKED">("ACTIVE");
  const [needsWhatsapp, setNeedsWhatsapp] = useState(false);
  const [asyncError, setAsyncError] = useState<Error | null>(null);
  
  if (asyncError) {
    throw asyncError;
  }

  // Acesso direto: autenticação e tela de login desativadas.
  useEffect(() => {
    setIsAuthenticated(true);
    setIsAuthReady(true);
    setCurrentView("APP");
    setUserPlan("PRO");
    setUserStatus("ACTIVE");
  }, []);
  
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false); 
  
  // New States for Plan Management
  const [userPlan, setUserPlan] = useState<"PRO" | "STARTER" | "ADMIN">("PRO");
  const [imagesGeneratedCount, setImagesGeneratedCount] = useState(0);
  const [carouselGeneratedCount, setCarouselGeneratedCount] = useState(0);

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
  const [shortHeadline, setShortHeadline] = useState("");
  const [mainHeadline, setMainHeadline] = useState("");
  const [refinedVisual, setRefinedVisual] = useState("");
  const [campaignScenes, setCampaignScenes] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [refImage, setRefImage] = useState<{base64: string, mimeType: string} | null>(null);
  const [isCarousselMode, setIsCarousselMode] = useState(false);
  const [carousselResults, setCarousselResults] = useState<any[]>([]);
  const [isCarousselLoading, setIsCarousselLoading] = useState(false);
  const [carousselCaption, setCarousselCaption] = useState("");
  const [carousselCaptionCopied, setCarousselCaptionCopied] = useState(false);
  
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBtn, setShowInstallBtn] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    // Detect iOS
    const isIosDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(isIosDevice);

    // Detect if already installed
    if (window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone) {
      setIsStandalone(true);
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBtn(true);
    });

    window.addEventListener('appinstalled', () => {
      setShowInstallBtn(false);
      setDeferredPrompt(null);
    });
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      console.log('User accepted the install prompt');
    }
    setDeferredPrompt(null);
    setShowInstallBtn(false);
  };
  
  const [selectedVoice, setSelectedVoice] = useState("Kore");
  const [confirmRetryIndex, setConfirmRetryIndex] = useState<number | null>(null);

  // Simple color extraction from image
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
      const points = [[20,20], [80,20], [50,50], [20,80], [80,80]];
      for (let p of points) {
        const data = ctx.getImageData(p[0], p[1], 1, 1).data;
        colors.push(`rgb(${data[0]}, ${data[1]}, ${data[2]})`);
      }
      setPaletteColors(colors);
    }
  };

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error("Login failed:", error);
      alert(`Erro ao fazer login com o Google.\n\nVerifique se o seu navegador não está bloqueando janelas pop-up.\n\nDetalhes do erro:\nCódigo: ${error.code}\nMensagem: ${error.message}`);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setIsAuthenticated(false);
      setCurrentView("PRICING");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const handleSupport = () => {
      const text = encodeURIComponent("Olá! Estou com dúvidas sobre o Impulso AI.");
      window.open(`https://wa.me/${SUPPORT_PHONE}?text=${text}`, '_blank');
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
      if (type === "logo") setLogo(asset); // Handle Logo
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
  }

  const stopAudio = () => {
    if ((audioRef as any).currentSource) {
        try {
            (audioRef as any).currentSource.stop();
        } catch (e) {}
        (audioRef as any).currentSource = null;
        setPlayingIndex(null);
    }
    if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        setPlayingIndex(null);
    }
  };

  // Helper to convert AudioBuffer to WAV blob for downloading
  const createWavBlob = (audioBuffer: AudioBuffer) => {
    const numChannels = audioBuffer.numberOfChannels;
    const sampleRate = audioBuffer.sampleRate;
    const format = 1; // PCM
    const bitDepth = 16;
    
    const bytesPerSample = bitDepth / 8;
    const blockAlign = numChannels * bytesPerSample;
    
    const dataLen = audioBuffer.length * blockAlign;
    const buffer = new ArrayBuffer(44 + dataLen);
    const view = new DataView(buffer);
    
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };
    
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataLen, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, format, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitDepth, true);
    writeString(36, 'data');
    view.setUint32(40, dataLen, true);
    
    let offset = 44;
    for (let i = 0; i < audioBuffer.length; i++) {
      for (let channel = 0; channel < numChannels; channel++) {
        const sample = Math.max(-1, Math.min(1, audioBuffer.getChannelData(channel)[i]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
        offset += 2;
      }
    }
    
    return new Blob([buffer], { type: 'audio/wav' });
  };

  const handleGenerateAudio = async (text: string, index: number) => {
    if (!text) return;

    // No plano Starter (47), apenas o primeiro áudio da campanha é liberado (Diferencial PRO)
    if (userPlan === "STARTER" && index > 0 && auth.currentUser?.email !== "dianearts58@gmail.com") {
        alert("🔒 RECURSO PRO: No Plano Starter, apenas 1 áudio por campanha é liberado. Faça upgrade para o PRO Expert (R$ 97) para ter áudios em TODOS os formatos!");
        return;
    }
    
    // Check if audio already exists, if so play it
    if (results[index].audioUrl) {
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
        
        const apiKey = getApiKey();
        if (!apiKey) {
             throw new Error("API Key não encontrada.");
        }

        const cleanText = text.replace(/[*#_~`]/g, '');

        const ai = new GoogleGenAI({ apiKey });
        
        // Use gemini-3.1-flash-tts-preview para áudio natiivo de alta qualidade
        const ttsResponse = await ai.models.generateContent({
          model: "gemini-3.1-flash-tts-preview",
          contents: [{ parts: [{ text: `Aja como um locutor profissional. Narre com tom premium e luxuoso: ${cleanText}` }] }],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: selectedVoice as any },
                },
            },
          },
        });

        const base64Audio = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        
        if (base64Audio) {
            // Decode to bytes
            const bytes = decode(base64Audio);
            
            // Fix Audio Playback: Use AudioContext for raw PCM data from Gemini TTS
            const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const audioBuffer = await decodeAudioData(bytes, audioCtx, 24000);
            
            const source = audioCtx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(audioCtx.destination);
            
            stopAudio();
            source.start(0);
            
            // To maintain compatibility with the stop/download logic, we'll also create a Wave blob for storage
            // This is a simplified WAV header helper
            const wavBlob = createWavBlob(audioBuffer);
            const url = URL.createObjectURL(wavBlob);

            setResults(prev => {
                const next = [...prev];
                if (next[index]) {
                   next[index].audioUrl = url;
                   next[index].audioLoading = false;
                }
                return next;
            });
            setPlayingIndex(index);
            source.onended = () => setPlayingIndex(null);
            
            // Save the source to stop it if needed
            (audioRef as any).currentSource = source;
        }

    } catch (e) {
        console.error("Audio Error", e);
        setResults(prev => {
            const next = [...prev];
            if (next[index]) next[index].audioLoading = false;
            return next;
        });
        const msg = e instanceof Error ? e.message : "Erro desconhecido";
        alert("Erro ao gerar áudio: " + msg);
    }
  }

  const generateSingle = async (format: any, index: number, mShort?: string, mMain?: string, scenePlan: string = "", isRegen = false) => {
    // Block if limit reached
    if (userPlan === "STARTER" && imagesGeneratedCount >= STARTER_IMAGE_LIMIT && auth.currentUser?.email !== "dianearts58@gmail.com") {
        alert(`⚠️ LIMITE ATINGIDO (${STARTER_IMAGE_LIMIT} CAMPANHAS)\n\nSeu plano Starter chegou ao fim. Para continuar gerando campanhas e ter acesso a recursos exclusivos, faça o upgrade para o PRO.`);
        return;
    }
    if (userPlan === "PRO" && imagesGeneratedCount >= PRO_IMAGE_LIMIT && auth.currentUser?.email !== "dianearts58@gmail.com") {
         alert(`⚠️ LIMITE ATINGIDO (${PRO_IMAGE_LIMIT} CAMPANHAS)\n\nVocê atingiu o limite de gerações do seu plano PRO Expert. Renove seu plano para continuar.`);
         return;
    }

    try {
      setResults(prev => {
        const next = [...prev];
        if (next[index]) next[index].loading = true;
        return next;
      });

      const apiKey = getApiKey();
      if (!apiKey) {
           throw new Error("ERRO DE CONFIGURAÇÃO: API Key não detectada.");
      }

      // Instanciação segura da IA
      console.log("Iniciando geração com gemini-3-flash-preview...");
      const ai = new GoogleGenAI({ apiKey });
      
      let promptText = "";
      
      const targetModel = 'gemini-3-flash-preview'; 
      const imageModel = 'gemini-3.1-flash-image-preview'; 
      
      // Determine what to use for the visual scene description
      const visualInstruction = scenePlan 
        ? `DESCRIÇÃO VISUAL (PLANEJAMENTO): ${scenePlan}. ${visualPrompt ? `ADICIONAL: ${visualPrompt}` : ""}` 
        : (visualPrompt 
          ? `DESCRIÇÃO VISUAL ADICIONAL: ${visualPrompt}` 
          : `CENA: Baseada no contexto: ${copy}`);

      // Pega o estilo criativo do nicho
      const creativeStyle = selectedNiche === "Outro" 
        ? `ESTILO PERSONALIZADO: Crie uma atmosfera visual específica para ${customNiche}. Use iluminação publicitária premium e cores que combinem com esse nicho.`
        : (NICHE_STYLES[selectedNiche] || "Estilo Publicitário Premium, iluminação de estúdio.");

      // Instrução sobre as imagens enviadas
      let imagesRoleInstruction = "";
      
      // Fidelidade facial identica 100%. 
      if (face) {
          imagesRoleInstruction += "A PRIMEIRA imagem enviada é o ROSTO PRINCIPAL. REGRA ABSOLUTA DE CLONAGEM: Você deve clonar as características faciais do modelo com precisão cirúrgica. A pessoa nas novas artes deve ser 100% IDENTIFICÁVEL como a mesma pessoa da foto de referência. Mantenha as proporções faciais, cor dos olhos, formato do nariz, boca e sobrancelhas idênticos. O nível de fidelidade deve ser de um 'Clone Digital'. ";
          if (product) {
              imagesRoleInstruction += `A SEGUNDA imagem enviada é o OBJETO/PRODUTO. `;
          }
      } else {
          // Sem rosto
          if (product) {
              imagesRoleInstruction += "A PRIMEIRA imagem enviada é o OBJETO/PRODUTO. ";
          }
      }

      if (palette) imagesRoleInstruction += "A ÚLTIMA imagem enviada é APENAS A PALETA DE CORES. USE ESSAS CORES COMO A BASE PRINCIPAL DO DESIGN E ILUMINAÇÃO.";

      // LOGO INSTRUCTION
      if (logo) {
          imagesRoleInstruction += " Uma das imagens enviadas é o LOGOTIPO da marca. Tente integrar o logo na cena de forma sutil, ou use as cores do logo para harmonizar o ambiente.";
      }

      if (refImage) {
          imagesRoleInstruction += " Uma das imagens enviadas é uma REFERÊNCIA DE COMPOSIÇÃO E VIBE. REGRA DE OURO: Você DEVE clonar o estilo, o ângulo, as cores e a 'vibe' dessa imagem de referência o mais próximo possível na nova arte gerada. ";
      }

      // Instrução Dinâmica para o Texto Renderizado (Headline)
      let textOverlayInstruction = "";

      // Limpeza de textos cortados e reticências
      const cleanHeadline = (text: string) => text.trim().replace(/\.\.\.+$/, "").replace(/\.$/, "").replace(/\.\.\./g, " ");
      const textToRender = cleanHeadline(mMain || mShort || copy.split(' ').slice(0, 5).join(' ')).toUpperCase();
      const kickerText = cleanHeadline(mShort || "").toUpperCase();

      if (format.id.includes("Story") || format.id.includes("Stories")) {
          textOverlayInstruction = `
          DESIGN DE TEXTO (STORY LUXO):
          TEXTO PRINCIPAL: "${textToRender}"
          TEXTO APOIO: "${kickerText}"
          
          REGRAS DE OURO (ORTOGRAFIA PROFISSIONAL - NÍVEL AGÊNCIA):
          1. VOCÊ DEVE ESCREVER EXATAMENTE: "${textToRender}".
          2. AUDITORIA LETRA POR LETRA: Verifique minuciosamente. É PROIBIDO omitir ou duplicar letras. O usuário paga por perfeição.
          3. COMPRIMENTO: Mantenha o texto ULTRA CURTO e IMPACTANTE (MÁXIMO 3 PALAVRAS).
          4. SEM HALLUCINATION: "TECNOLOGIA" jamais será "TECNNOLOGIA". "CONCEPÇÃO" jamais será "CONCEPIÇÃO".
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
          2. AUDITORIA INDIVIDUAL (LETRA POR LETRA): É proibido errar qualquer letra. Verifique especialmente as palavras "${textToRender}" e "${kickerText}".
          3. TEXTO MINIMALISTA: O usuário quer o mínimo de texto possível. Seja direto e elegante (Máximo 4 palavras na manchete).
          4. SEM CORTES: O texto deve ser renderizado por completo. Não use reticências.
          5. COMPOSIÇÃO DE REVISTA: Use fontes imponentes e variadas. Misture estilos (Ex: Manchete em Serif Clássica, Subtítulo em Sans-Serif Moderna).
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
          ORTHOGRAPHY: Absolute precision required. Spelling errors will result in app failure.
          LENGTH: Keep it short (max 4 words).
          DESIGN: Use luxurious typography.
          `;
      }
      
      // MUDANÇA: VARIAÇÃO VISUAL ULTRA-AGRESSIVA (ÂNGULO E COMPOSIÇÃO)
      let compositionInstruction = "";
      const variationSeeds = [
          "Foco total na autoridade. Sujeito em pose de vitoria, olhando diretamente para a camera. Fundo rico em detalhes.",
          "Cenario de acao e movimento. Iluminação lateral dramática que destaca o rosto e as maos.",
          "Close-up editorial de moda. Enquadramento fechado que gera intimidade e desejo pelo estilo de vida.",
          "Angulo baixo (Hero Shot). Mostra imponencia e sucesso absoluto no ambiente de trabalho luxuoso.",
          "Atmosfera de cinema. Uso de luzes de neon ou cores vibrantes ao fundo para criar um visual 'Future Tech'.",
          "Plano aberto com profundidade de campo (bokeh). O sujeito faz parte de um ambiente grandioso."
      ];
      const extraVariation = scenePlan || variationSeeds[index % variationSeeds.length];

      if (format.ratio === "9:16") {
          compositionInstruction = `COMPOSIÇÃO VERTICAL (MOBILE FIRST): ${extraVariation} Use um ângulo dinâmico. Deixe espaço para o texto respirar.`;
      } else if (format.ratio === "16:9") {
          compositionInstruction = `COMPOSIÇÃO PANORÂMICA (WIDE): ${extraVariation} Sujeito posicionado de forma elegante em um dos lados da tela.`;
      } else {
          compositionInstruction = `COMPOSIÇÃO QUADRADA (FEED): ${extraVariation} Centralização perfeita, foco nítido e iluminação de estúdio profissional.`;
      }


      // PROMPT PARA QUANDO NÃO HÁ PRODUTO (FIX CRÍTICO)
      const missingProductInstruction = !product 
        ? `IMPORTANTE - MODO "BRANDING PESSOAL" (SEM PRODUTO):
           O usuário NÃO enviou produto e NÃO QUER que a IA invente um produto.
           FOCO TOTAL NA PESSOA/MODELO.
           O fundo deve ser profissional, relacionado ao nicho ${selectedNiche}, mas abstrato ou de ambiente.
           NÃO GERE OBJETOS 3D FLUTUANTES, NEM CAIXAS, NEM EMBALAGENS.
           A imagem deve ser um retrato lifestyle profissional, passando autoridade e conexão.` 
        : "O PRODUTO REAL FOI ENVIADO (Imagem). Mantenha suas características originais e integre-o à cena.";

      // Prompt Base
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

      if (useMascot) {
        // MASCOT LOGIC: IF FACE UPLOADED VS IF DESCRIPTION PROVIDED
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

      const parts: any[] = [{ text: promptText }];
      if (face) parts.push({ inlineData: { data: face.base64, mimeType: face.mimeType } });
      if (product) parts.push({ inlineData: { data: product.base64, mimeType: product.mimeType } });
      if (refImage) parts.push({ inlineData: { data: refImage.base64, mimeType: refImage.mimeType } });
      if (logo) parts.push({ inlineData: { data: logo.base64, mimeType: logo.mimeType } }); 
      if (palette) parts.push({ inlineData: { data: palette.base64, mimeType: palette.mimeType } });

      const imgResponse = await ai.models.generateContent({
        model: imageModel,
        contents: { parts },
        config: { 
          imageConfig: {
            aspectRatio: format.ratio as any,
            imageSize: "1K"
          }
        }
      });

      let imgUrl = "";
      const imgParts = imgResponse.candidates?.[0]?.content?.parts;
      if (imgParts) {
        for (const part of imgParts) {
          if (part.inlineData) imgUrl = `data:image/png;base64,${part.inlineData.data}`;
        }
      }

      // Generate Copy
      const copyResponse = await ai.models.generateContent({
        model: targetModel,
        contents: `
        ATUE COMO UM COPYWRITER DE ELITE E ESTRATEGISTA DE VENDAS (NÍVEL AGÊNCIA DE LUXO).
        
        Sua tarefa é criar uma LEGENDA DE ALTO IMPACTO (Copywriting Profissional) para a seguinte ideia: "${copy}"
        
        DETALHES DO PROJETO:
        - Nicho de Mercado: ${selectedNiche}
        - Formato do Post: ${format.name}
        - Objetivo de Marketing: ${getFormatObjective(format.name)}
        
        REGRAS DE OURO PARA O TEXTO:
        1. PORTUGUÊS IMPECÁVEL (PT-BR): Gramática perfeita, ortografia correta. O usuário exige perfeição absoluta.
        2. ESTRUTURA PROFISSIONAL E ULTRA-CURTA: 
           - GANCHO: Uma frase que pare o scroll (Inédito e criativo).
           - DESENVOLVIMENTO: Explicação rápida, persuasiva e elegante. Vá direto ao ponto com sofisticação (Máximo 2 parágrafos pequenos).
           - CTA (CHAMADA PARA AÇÃO): Instrução clara e forte.
        3. PERSUASÃO: Use gatilhos de autoridade e exclusividade.
        4. TAMANHO: O usuário solicitou um texto MUITO MAIS CURTO. Seja econômico nas palavras. 
        5. ORTOGRAFIA: Verifique cada palavra. Não deixe letras faltando nos textos gerados. Use PORTUGUÊS (Brasil) perfeito.
        6. FORMATAÇÃO: Use quebras de linha e emojis moderados.
        
        ⚠️ REGRA DE VARIAÇÃO (MUITO IMPORTANTE): 
        - NÃO REPITA TEXTOS, GANCHOS OU FRASES DE POSTS ANTERIORES.
        - Cada postagem da campanha deve ter uma "voz" e um "gancho" completamente diferentes.
        - Evite clichês como "Você já pensou..." ou "Descubra o segredo...". Seja direto e sofisticado.
        
        SAÍDA: Apenas o texto da legenda final, pronto para ser postado. SEM aspas ou introduções.
        `
      });
      
      const text = copyResponse.text || "";

      const newRes = { format: format.name, id: format.id, ratio: format.ratio, imgUrl, caption: text, loading: false, copied: false, audioLoading: false };
      
      if (isRegen && auth.currentUser && userPlan !== "ADMIN") {
          await updateDoc(doc(db, "users", auth.currentUser.uid), { usageCount: increment(1) });
      }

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
        
        let displayError = errorMessage;
        
        // MENSAGEM AMIGÁVEL SE FOR ERRO DE API KEY DO SDK
        if (errorMessage.includes("API Key") || errorMessage.includes("browser")) {
             displayError = "ERRO DE CHAVE: A chave pode conter espaços ou ser inválida. Verifique 'VITE_API_KEY' na Vercel.";
        } else if (errorMessage.includes("403")) {
             displayError = "ERRO 403: Chave válida mas permissão negada ou cota excedida.";
        }

        next[index] = { ...next[index], loading: false, error: displayError };
        return next;
      });
    }
  };

  const handleGenerate = async () => {
    // VALIDAÇÃO: Copy é obrigatória. Imagens são opcionais.
    if (!copy) return alert("Por favor, descreva a ideia ou o roteiro do anúncio.");

    const apiKey = getApiKey();
    if (!apiKey) {
        alert("⚠️ ERRO DE CONFIGURAÇÃO:\n\nNão foi possível detectar sua chave de API (GEMINI_API_KEY).\n\nSe estiver na Vercel:\n1. Vá em Settings > Environment Variables.\n2. Adicione 'VITE_API_KEY' com sua chave.\n3. Faça um novo Deploy.");
        return;
    }

    // VALIDAÇÃO DE PLANO STARTER
    if (userPlan === "STARTER" && imagesGeneratedCount >= STARTER_IMAGE_LIMIT && auth.currentUser?.email !== "dianearts58@gmail.com") {
        alert(`⚠️ LIMITE ATINGIDO (${STARTER_IMAGE_LIMIT} CAMPANHAS)\n\nSeu plano Starter chegou ao fim. Para continuar gerando campanhas e ter acesso a recursos exclusivos, faça o upgrade para o PRO.`);
        return;
    }

    setIsGenerating(true);
    setResults(FORMATS.map(f => ({ ...f, loading: true })));

    let masterShortHeadline = copy.split(' ').slice(0, 2).join(' ').toUpperCase();
    let masterMainHeadline = copy.split(' ').slice(0, 6).join(' ').toUpperCase();

    try {
        // AI MASTER CO-PILOT: GERAR ESTRUTURA DE ALTO IMPACTO INDIVIDUALIZADA
        const ai = new GoogleGenAI({ apiKey });
        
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
          3. SOLUÇÃO DE DOLOR: Como o problema acaba hoje.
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
        
        const planRes = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: plannerPrompt,
          config: { responseMimeType: 'application/json' }
        });
        const planText = planRes.text;
        const plan = JSON.parse(planText);
        const masterPosts = plan.posts || [];
        
        setCampaignScenes(masterPosts.map((p: any) => p.scene));

        await Promise.all(FORMATS.map((f, i) => {
            const p = masterPosts[i] || { headline: masterMainHeadline, kicker: masterShortHeadline, scene: "" };
            return generateSingle(f, i, p.kicker, p.headline, p.scene);
        }));

    } catch (error) {
        console.error("Campaign Logic Error:", error);
        // Fallback simple
        await Promise.all(FORMATS.map((f, i) => generateSingle(f, i, masterShortHeadline, masterMainHeadline, "")));
    }
    
    // UPDATE COUNTER IN FIREBASE
    const newCount = imagesGeneratedCount + 1;
    if (auth.currentUser) {
      try {
        await updateDoc(doc(db, "users", auth.currentUser.uid), { usageCount: newCount });
      } catch (e) {
        console.error("Firebase Update Error:", e);
      }
    }
    
    setIsGenerating(false);
  };

  const handleGenerateCaroussel = async () => {
    if (!copy) return alert("Por favor, descreva o roteiro do carrossel.");
    const apiKey = getApiKey();
    if (!apiKey) {
        alert("⚠️ API Key não encontrada. Verifique no painel de configurações ou use o campo no topo da página.");
        return;
    }

    const isCarouselLimitReached = (userPlan === "STARTER" && carouselGeneratedCount >= STARTER_CAROUSSEL_LIMIT && auth.currentUser?.email !== "dianearts58@gmail.com") || 
                                   (userPlan === "PRO" && carouselGeneratedCount >= PRO_CAROUSSEL_LIMIT && auth.currentUser?.email !== "dianearts58@gmail.com");

    if (isCarouselLimitReached) {
        alert(`⚠️ LIMITE DE CARROSSEL ATINGIDO (${STARTER_CAROUSSEL_LIMIT}/${STARTER_CAROUSSEL_LIMIT})\n\nSeu limite de carrosséis neste plano chegou ao fim. Faça o upgrade para o PRO para continuar criando!`);
        return;
    }

    setIsCarousselLoading(true);
    setIsCarousselMode(true);
    setCarousselResults([]);

    try {
        const ai = new GoogleGenAI({ apiKey });
        
        console.log("Iniciando geração de carrossel SPIN...");
        
        const spinPrompt = `
          Aja como um Estrategista de Vendas Diretas e Copywriter de Elite.
          Crie um Carrossel de 4 slides usando o método SPIN (Situação, Problema, Implicação, Necessidade) com FOCO EM DESEJO E CONVERSÃO.
          Ideia Central: "${copy}"
          Nicho: ${selectedNiche}.
          
          REGRAS DE OURO:
          1. LÍNGUA: Use apenas PORTUGUÊS (Brasil) perfeito e elegante.
          2. PSICOLOGIA: Cada slide deve gerar uma micro-vitória ou uma dor intensa que prepare para a solução. Use gatilhos de curiosidade, exclusividade e urgência.
          3. ORTOGRAFIA: Verifique cada letra. A escrita deve ser impecável. REGRA DE OURO: Evite repetir sílabas ou palavras no texto do slide.
          4. ESTILO VISUAL (Scene): Descreva cenas cinematográficas, ricas em detalhes, texturas e iluminação premium para a IA gerar.
          5. SIMPLICIDADE: Use palavras impactantes mas simples. Evite hifenizações complexas que possam confundir o gerador de imagem (ex: prefira 'Caos' a 'Desorganização Extrema').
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
        
        const res = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: spinPrompt,
          config: { responseMimeType: 'application/json' }
        });
        const text = res.text;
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

        // Parallel generate images for the 4 slides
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

        // Update counter
        if (auth.currentUser) {
            await updateDoc(doc(db, "users", auth.currentUser.uid), { carouselUsageCount: increment(1) });
        }

    } catch (error: any) {
        console.error("Caroussel Error:", error);
        if (error.message?.includes("API Key") || error.message?.includes("must be set")) {
            alert("⚠️ Erro de Configuração: API Key do Google não encontrada ou inválida. Por favor, verifique se a chave GEMINI_API_KEY está configurada corretamente no painel de configurações.");
        } else {
            alert("Ocorreu um erro ao gerar o carrossel: " + (error.message || "Erro desconhecido"));
        }
    } finally {
        setIsCarousselLoading(false);
    }
  };

  const generateImageOnly = async (scene: string, ratio: string, headline: string, kicker: string) => {
      const apiKey = getApiKey();
      if (!apiKey) throw new Error("API Key não configurada para geração de imagem.");
      
      const ai = new GoogleGenAI({ apiKey });
      
      try {
          console.log("Iniciando geração de imagem para slide com gemini-3.1-flash-image-preview...");
          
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
            - ORTOGRAFIA E TEXTO: Use PORTUGUÊS (Brasil) impecável. REGRA CRÍTICA: Verifique cada letra dos textos: "${headline}" e "${kicker}". NÃO PODE FALTAR NENHUMA LETRA E NÃO PODE HAVER REPETIÇÃO DE SÍLABAS OU PALAVRAS (EX: NÃO ESCREVA 'DESORGANIZ-GANIZ'). O texto deve estar escrito de forma clara, correta e com design profissional na imagem.
            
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

          const parts: any[] = [{ text: promptText }];
          if (face && face.base64) {
              parts.push({ inlineData: { data: face.base64, mimeType: face.mimeType || "image/jpeg" } });
          }
          if (refImage && refImage.base64) {
              parts.push({ inlineData: { data: refImage.base64, mimeType: refImage.mimeType || "image/jpeg" } });
          }
          if (product && product.base64) {
              parts.push({ inlineData: { data: product.base64, mimeType: product.mimeType || "image/jpeg" } });
          }
          if (logo && logo.base64) {
              parts.push({ inlineData: { data: logo.base64, mimeType: logo.mimeType || "image/jpeg" } });
          }
          if (palette && palette.base64) {
              parts.push({ inlineData: { data: palette.base64, mimeType: palette.mimeType || "image/jpeg" } });
          }
          
          const response = await ai.models.generateContent({
            model: 'gemini-3.1-flash-image-preview',
            contents: { parts },
            config: {
              imageConfig: {
                aspectRatio: (ratio === "1:1" ? "1:1" : ratio) as any,
                imageSize: "1K"
              }
            }
          });
          
          const imgParts = response.candidates?.[0]?.content?.parts;
          if (imgParts) {
              for (const p of imgParts) {
                  if (p.inlineData) return `data:image/png;base64,${p.inlineData.data}`;
              }
          }
          // Fallback if no image generated
          return `https://placehold.co/800x800/111/white?text=${encodeURIComponent(headline)}`;
      } catch (e: any) {
          console.warn("Geração de imagem falhou:", e);
          if (e.message?.includes("quota") || e.message?.includes("billing")) {
              throw e;
          }
          return `https://placehold.co/800x800/222/white?text=${encodeURIComponent(headline)}`;
      }
  };

  const copyToClipboard = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setResults(prev => {
      const next = [...prev];
      if (next[index]) next[index].copied = true;
      return next;
    });
    
    // Reset copy status after 2 seconds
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
    link.download = `IMPULSO_${name}.png`;
    link.click();
  };

  const [isZipping, setIsZipping] = useState(false);

  const downloadAllAsZip = async () => {
    try {
      setIsZipping(true);
      const zip = new JSZip();
      
      // Adicionar imagens do Carrossel
      for (let i = 0; i < carousselResults.length; i++) {
        const res = carousselResults[i];
        if (res.imgUrl && !res.loading && !res.imgUrl.includes("placehold.co")) {
          try {
            const response = await fetch(res.imgUrl);
            if (response.ok) {
              const blob = await response.blob();
              zip.file(`CARROSSEL_SLIDE_${i+1}_FEED.png`, blob);
            }
          } catch (err) {
            console.warn(`Erro ao baixar slide ${i+1} para o ZIP`, err);
          }
        }
        // Adicionar Story correspondente se existir
        if (res.storyImgUrl && !res.storyImgUrl.includes("placehold.co")) {
          try {
            const responseStory = await fetch(res.storyImgUrl);
            if (responseStory.ok) {
              const blobStory = await responseStory.blob();
              zip.file(`CARROSSEL_SLIDE_${i+1}_STORY.png`, blobStory);
            }
          } catch (err) {
            console.warn(`Erro ao baixar story do slide ${i+1} para o ZIP`, err);
          }
        }
      }

      // Adicionar imagens da Campanha
      for (let i = 0; i < results.length; i++) {
        const res = results[i];
        if (res.imgUrl && !res.loading && !res.imgUrl.includes("placehold.co")) {
          try {
            const response = await fetch(res.imgUrl);
            if (response.ok) {
              const blob = await response.blob();
              const suffix = res.ratio === "9:16" ? "STORY" : "FEED";
              zip.file(`CAMPANHA_${res.format.replace(/ /g, '_')}_${suffix}.png`, blob);
            }
          } catch (err) {
            console.warn(`Erro ao baixar item ${i+1} da campanha para o ZIP`, err);
          }
        }
        // Se houver uma versão Story salva em storyImgUrl (para carrossel, por exemplo)
        if (res.storyImgUrl && !res.storyImgUrl.includes("placehold.co")) {
            try {
                const responseStory = await fetch(res.storyImgUrl);
                if (responseStory.ok) {
                    const blobStory = await responseStory.blob();
                    zip.file(`CAMPANHA_${res.format.replace(/ /g, '_')}_STORIES_EXTRA.png`, blobStory);
                }
            } catch (err) {
                console.warn(`Erro ao baixar story extra do item ${i+1} no ZIP`, err);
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

  // --- ACESSO DIRETO AO APP: sem login, planos ou tela de pagamento ---

  // 3. APP PRINCIPAL
  return (
    <div style={STYLES.container}>
      <div style={{width: '100%', display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '10px', marginBottom: '-50px', zIndex: 100}}>
        {!isStandalone && (
          <button 
            onClick={() => setShowInstallModal(true)}
            style={{
              background: 'linear-gradient(135deg, #FF7F00, #FFB347)',
              color: '#fff',
              border: 'none',
              padding: '8px 15px',
              borderRadius: '50px',
              fontSize: '11px',
              fontWeight: 'bold',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 15px rgba(255, 127, 0, 0.4)',
              transition: '0.3s'
            }}
          >
            <Zap size={14} fill="#fff" /> INSTALAR APP
          </button>
        )}
        {userPlan === "ADMIN" && (
          <button 
            onClick={() => setCurrentView("ADMIN")}
            style={{
              background: 'rgba(255, 105, 180, 0.2)',
              border: '1px solid #FF69B4',
              color: '#FF69B4',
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
            <Shield size={14} /> ADMIN
          </button>
        )}

      </div>
      <header style={STYLES.header}>
        <div style={STYLES.topTagline}>DIRETOR DE ARTE AUTOMÁTICO</div>
        <h1 style={STYLES.title}>
          <span style={{color: '#FF7F00'}}>IMPULSO</span>{' '}
          <span style={{color: '#E0B0FF'}}>CRIATIVO</span>{' '}
          <span style={{color: '#FF69B4'}}>AI</span>
          <sup style={{fontSize: '14px', color: '#C026D3', marginLeft: '4px', verticalAlign: 'top', letterSpacing: '1px'}}>PRO</sup>
        </h1>
        <p style={STYLES.subtitle}>Ambiente de Produção Profissional</p>
        
        <APIKeyWarning />

        {/* INFO DO PLANO (SE FOR STARTER) */}
        {userPlan === "STARTER" && (
            <div style={{marginTop: '15px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px'}}>
                <div style={{display: 'flex', gap: '10px'}}>
                    <div style={{padding: '8px 16px', background: 'rgba(255, 107, 0, 0.15)', borderRadius: '20px', border: '1px solid #FF6B00'}}>
                        <span style={{fontSize: '13px', fontWeight: 'bold', color: '#FF6B00'}}>
                            PÓS-POSTS: {imagesGeneratedCount}/{STARTER_IMAGE_LIMIT} CRÉDITOS
                        </span>
                    </div>
                    <div style={{padding: '8px 16px', background: 'rgba(217, 70, 239, 0.15)', borderRadius: '20px', border: '1px solid #D946EF'}}>
                        <span style={{fontSize: '13px', fontWeight: 'bold', color: '#D946EF'}}>
                            CARROSSEL: {carouselGeneratedCount}/{STARTER_CAROUSSEL_LIMIT} CRÉDITOS
                        </span>
                    </div>
                </div>
                {imagesGeneratedCount >= STARTER_IMAGE_LIMIT && (
                    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px'}}>
                        <span style={{fontSize: '12px', color: '#FF4444', fontWeight: 'bold', background: 'rgba(255, 68, 68, 0.1)', padding: '4px 12px', borderRadius: '12px'}}>
                            🚫 Limite de postagens atingido. Recarregue seus créditos.
                        </span>
                    </div>
                )}
            </div>
        )}
        {userPlan === "PRO" && (
            <div style={{marginTop: '15px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px'}}>
                <div style={{padding: '8px 16px', background: 'rgba(0, 255, 136, 0.15)', borderRadius: '20px', border: '1px solid #00FF88', display: 'inline-block'}}>
                    <span style={{fontSize: '13px', fontWeight: 'bold', color: '#00FF88'}}>
                        PLANO PRO: {imagesGeneratedCount}/{PRO_IMAGE_LIMIT} CRÉDITOS (Ilimitado nas demais funções)
                    </span>
                </div>
                {imagesGeneratedCount >= PRO_IMAGE_LIMIT && (
                    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px'}}>
                        <span style={{fontSize: '12px', color: '#FF4444', fontWeight: 'bold', background: 'rgba(255, 68, 68, 0.1)', padding: '4px 12px', borderRadius: '12px'}}>
                            🚫 Limite de postagens atingido. Recarregue para continuar gerando imagens.
                        </span>
                    </div>
                )}
            </div>
        )}
      </header>

      {/* 1. ATIVOS VISUAIS */}
      <section style={STYLES.section}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px'}}>
           <span style={STYLES.sectionTitle}>1. ATIVOS VISUAIS</span>
        </div>

        {/* Toggle Mascote */}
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

        {/* ÁREA DE MASCOTE / ROSTO */}
        <div style={{marginBottom: '20px'}}>
             {/* Se MODO MASCOTE estiver ligado e NÃO tiver imagem, mostra campo de texto */}
             {useMascot && !face && (
                 <div style={{marginBottom: '15px'}}>
                    <textarea 
                        style={{...STYLES.textarea, minHeight: '80px', border: `1px solid ${THEME.colors.pink}`}} 
                        placeholder="NÃO TEM FOTO? Descreva seu mascote aqui. Ex: 'Um cachorro bulldog de óculos escuros e terno roxo' ou 'Uma personagem 3D futurista estilo Pixar'."
                        value={mascotDescription}
                        onChange={(e) => setMascotDescription(e.target.value)}
                    />
                 </div>
             )}

            <div style={STYLES.uploadGrid}>
            {/* UPLOAD ROSTO */}
            <div style={STYLES.uploadBox} onClick={() => document.getElementById('face-up')?.click()}>
                {face ? (
                  <>
                    <img src={face.preview} style={{width:'100%', height:'100%', objectFit:'cover', position: 'absolute'}} />
                    <button 
                      onClick={(e) => { e.stopPropagation(); setFace(null); }}
                      style={{ position: 'absolute', top: '10px', right: '10px', backgroundColor: 'rgba(0,0,0,0.6)', border: 'none', borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer', zIndex: 10 }}
                    >
                      <X size={18} />
                    </button>
                  </>
                ) : (
                <>
                    <div style={{marginBottom: '10px'}}><IconUser /></div>
                    <div style={STYLES.uploadLabelTitle}>
                        {useMascot ? 'Foto do Mascote (Opcional)' : `Foto do(a) ${selectedGender}`}
                    </div>
                    <div style={STYLES.uploadLabel}>
                        {useMascot ? 'Se não tiver, descreva acima.' : '(Opcional)'}
                    </div>
                </>
                )}
                <input id="face-up" type="file" hidden onChange={(e) => handleFile(e, 'face')} />
            </div>

            {/* UPLOAD PRODUTO */}
            <div style={STYLES.uploadBox} onClick={() => document.getElementById('prod-up')?.click()}>
                {product ? (
                  <>
                    <img src={product.preview} style={{width:'100%', height:'100%', objectFit:'cover', position: 'absolute'}} />
                    <button 
                      onClick={(e) => { e.stopPropagation(); setProduct(null); }}
                      style={{ position: 'absolute', top: '10px', right: '10px', backgroundColor: 'rgba(0,0,0,0.6)', border: 'none', borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer', zIndex: 10 }}
                    >
                      <X size={18} />
                    </button>
                  </>
                ) : (
                <>
                    <div style={{marginBottom: '10px'}}><IconBox /></div>
                    <div style={STYLES.uploadLabelTitle}>
                        Produto / Elemento
                    </div>
                    <div style={STYLES.uploadLabel}>
                        (Opcional)
                    </div>
                </>
                )}
                <input id="prod-up" type="file" hidden onChange={(e) => handleFile(e, 'product')} />
            </div>

            {/* UPLOAD REFERÊNCIA */}
            <div style={{...STYLES.uploadBox, border: `1px dashed ${THEME.colors.pink}`}} onClick={() => document.getElementById('ref-up')?.click()}>
                {refImage ? (
                  <>
                    <img src={(refImage as any).preview} style={{width:'100%', height:'100%', objectFit:'cover', position: 'absolute'}} />
                    <button 
                      onClick={(e) => { e.stopPropagation(); setRefImage(null); }}
                      style={{ position: 'absolute', top: '10px', right: '10px', backgroundColor: 'rgba(0,0,0,0.6)', border: 'none', borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer', zIndex: 10 }}
                    >
                      <X size={18} />
                    </button>
                  </>
                ) : (
                <>
                    <div style={{marginBottom: '10px', color: THEME.colors.pink}}><ImageIcon size={32} /></div>
                    <div style={{...STYLES.uploadLabelTitle, color: THEME.colors.pink}}>
                        Estilo de Referência
                    </div>
                    <div style={STYLES.uploadLabel}>
                        (Opcional: Clonar Estilo/Vibe)
                    </div>
                </>
                )}
                <input id="ref-up" type="file" hidden onChange={(e) => handleFile(e, 'reference')} />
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
               <div style={{textAlign: 'center'}}>
                 <div style={{marginBottom: '5px'}}><IconPalette /></div>
                 <div style={{fontSize: '12px', color: '#666', marginTop: '5px'}}>Clique para carregar paleta</div>
               </div>
            )}
          </div>
          <input id="pal-up" type="file" hidden onChange={(e) => handleFile(e, 'palette')} />
          
          <div style={STYLES.colorBubbles}>
            {paletteColors.length > 0 ? (
              paletteColors.map((c, i) => (
                <div key={i} style={STYLES.colorBubble(c)} />
              ))
            ) : (
              // Empty placeholders if no palette
              [1,2,3,4,5].map(n => <div key={n} style={STYLES.colorBubble('rgba(255,255,255,0.05)')} />)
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

      {/* LOGO DA MARCA (AGORA FUNCIONAL) */}
      <section style={STYLES.section}>
        <span style={STYLES.sectionTitle}>LOGO DA MARCA</span>
        <div style={{display: 'flex', gap: '20px', alignItems: 'center'}} onClick={() => document.getElementById('logo-up')?.click()}>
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
             {!logo && <div style={{fontSize: '24px', opacity: 0.3}}>©️</div>}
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
           <input id="logo-up" type="file" hidden onChange={(e) => handleFile(e, 'logo')} />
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
        
        {/* SELETOR DE VOZES */}
        <div style={{marginTop: '15px', display: 'flex', gap: '10px', flexWrap: 'wrap'}}>
          <span style={{fontSize: '12px', color: '#888', width: '100%', marginBottom: '5px', textTransform: 'uppercase', fontWeight: 'bold'}}>🎙️ Escolha a Voz da Narração:</span>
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
        onClick={handleGenerate} 
        disabled={isGenerating}
      >
        <span style={{fontSize: '20px', color: '#fff'}}>✨</span> 
        {isGenerating ? "CRIANDO ARTES..." : "GERAR CAMPANHA PRO"}
      </button>

      {/* NOVO: BOTÃO CARROSSEL SPIN */}
      <button 
        style={{
          ...STYLES.mainBtn, 
          marginTop: '15px',
          background: ((userPlan === "STARTER" && carouselGeneratedCount >= STARTER_CAROUSSEL_LIMIT && auth.currentUser?.email !== "dianearts58@gmail.com") || isCarousselLoading)
            ? 'rgba(255,255,255,0.1)' 
            : 'linear-gradient(45deg, #FF6B00, #FF00E5)', 
          opacity: isCarousselLoading ? 0.5 : 1,
          cursor: isCarousselLoading ? 'not-allowed' : 'pointer',
          border: ((userPlan === "STARTER" && carouselGeneratedCount >= STARTER_CAROUSSEL_LIMIT && auth.currentUser?.email !== "dianearts58@gmail.com")) ? '1px solid rgba(255,255,255,0.2)' : 'none',
          color: ((userPlan === "STARTER" && carouselGeneratedCount >= STARTER_CAROUSSEL_LIMIT && auth.currentUser?.email !== "dianearts58@gmail.com")) ? '#666' : '#fff'
        }} 
        onClick={() => handleGenerateCaroussel()} 
        disabled={isCarousselLoading}
      >
        {(userPlan === "STARTER" && carouselGeneratedCount >= STARTER_CAROUSSEL_LIMIT && auth.currentUser?.email !== "dianearts58@gmail.com") ? (
            <><IconLock /> CONTEÚDO BLOQUEADO (LIMITE)</>
        ) : (
            <><span style={{fontSize: '20px', color: '#fff'}}>📑</span> {isCarousselLoading ? "CRIANDO CARROSSEL..." : "GERAR CARROSSEL ESTRATÉGICO (SPIN)"}</>
        )}
      </button>

      {/* RESULTADOS */}
      {/* RESULTADOS CARROSSEL */}
      {carousselResults.length > 0 && (
        <div style={{marginTop: '40px', width: '100%', maxWidth: '1400px'}}>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '30px'}}>
             <h2 style={{...STYLES.resultsTitle, margin: 0, textAlign: 'left'}}>CARROSSEL SPIN GERADO</h2>
             <button 
                style={{...STYLES.copyBtn(isZipping), width: 'auto', padding: '12px 25px'}} 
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
                  <div style={{fontSize: '11px', color: THEME.colors.orange, fontWeight: 'bold', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '1px'}}>Legenda Sugerida para o Carrossel</div>
                  <p style={{fontSize: '14px', color: '#fff', lineHeight: '1.6', marginBottom: '15px', whiteSpace: 'pre-wrap'}}>{carousselCaption}</p>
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
                <div style={{height: '320px', background: '#000', position: 'relative', overflow: 'hidden'}}>
                  {res.loading ? (
                    <div style={STYLES.loaderContainer}>
                      <div className="animate-spin" style={STYLES.loader}></div>
                      <div style={{marginTop: '10px', fontSize: '10px', color: THEME.colors.orange}}>CRIANDO ARTE...</div>
                    </div>
                  ) : res.error ? (
                    <div style={{...STYLES.loaderContainer, color: '#ff4444', fontSize: '12px'}}>{res.error}</div>
                  ) : (
                    <img src={res.imgUrl} alt={res.format} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                  )}
                </div>

                <div style={STYLES.footerRow}>
                    <div style={STYLES.actionBtnGroup}>
                      {!res.loading && res.imgUrl && (
                        <button style={STYLES.actionBtn} onClick={() => downloadImage(res.imgUrl, `CARROSSEL_SLIDE_${i+1}`)}>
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
                                // Redimensionar para Story
                                const storyUrl = await generateImageOnly(res.scene, "9:16", res.headline, res.kicker);
                                setCarousselResults(prev => {
                                    const next = [...prev];
                                    if (next[i]) next[i].storyImgUrl = storyUrl;
                                    return next;
                                });
                                downloadImage(storyUrl, `CARROSSEL_STORY_${i+1}`);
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

      {results.length > 0 && (
        <>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '30px'}}>
             <h2 style={{...STYLES.resultsTitle, margin: 0, textAlign: 'left'}}>CAMPANHA GERADA</h2>
             {(results.length > 0 || carousselResults.length > 0) && !isZipping && (
               <button 
                  style={{...STYLES.copyBtn(false), width: 'auto', padding: '12px 25px'}} 
                  onClick={downloadAllAsZip}
                >
                  📦 BAIXAR CAMPANHA COMPLETA (ZIP)
               </button>
             )}
          </div>
          {userPlan !== "ADMIN" && (
            <div style={{ background: 'rgba(255, 107, 0, 0.1)', border: '1px solid rgba(255, 107, 0, 0.5)', padding: '12px', borderRadius: '8px', marginBottom: '20px', textAlign: 'center', fontSize: '13px', color: '#FF6B00', fontWeight: 'bold' }}>
              ⚠️ AVISO: A recriação individual de imagens consome seus créditos. Use com consciência para manter a qualidade do serviço.
            </div>
          )}
          <div style={STYLES.resultsContainer}>
            {results.map((res, i) => (
              <div key={i} style={STYLES.card}>
                {/* Image Area */}
                <div style={{...STYLES.cardImageArea, aspectRatio: res.ratio.replace(':','/')}}>
                  {res.loading ? (
                    <div className="pulse" style={{height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                      GERANDO 2K HD...
                    </div>
                  ) : (
                    res.imgUrl && <img src={res.imgUrl} style={{width:'100%', height:'100%', objectFit:'cover'}} />
                  )}
                  {res.error && <div style={{padding: '20px', textAlign: 'center', color: '#ff4444', fontSize: '13px'}}>{res.error}</div>}
                </div>

                {/* Caption Box */}
                <div style={STYLES.captionBox}>
                  <span style={STYLES.captionLabel}>SUGESTÃO DE LEGENDA:</span>
                  <p style={STYLES.captionText}>{res.caption || "Aguardando IA..."}</p>
                  
                  {res.caption && (
                    <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                        <button style={STYLES.copyBtn(res.copied)} onClick={() => copyToClipboard(res.caption, i)}>
                            {res.copied ? "✅ COPIADO!" : "📋 COPIAR LEGENDA"}
                        </button>
                        
                        <div style={{display: 'flex', gap: '5px'}}>
                            {playingIndex === i ? (
                                <button style={{...STYLES.audioBtn(false), flex: 1, background: 'rgba(255, 68, 68, 0.2)', border: '1px solid #FF4444', color: '#FF4444'}} onClick={stopAudio}>
                                    ⏹️ PARAR ÁUDIO
                                </button>
                            ) : (
                                userPlan === "STARTER" && i !== 0 && auth.currentUser?.email !== "dianearts58@gmail.com" ? (
                                    <button 
                                        style={{...STYLES.audioBtn(false), flex: 1, background: 'rgba(255,107,0,0.1)', border: '1px solid rgba(255,107,0,0.5)', color: '#FF6B00'}} 
                                        onClick={() => alert("🔒 A geração de múltiplos áudios por campanha é exclusiva do Plano PRO. Faça o upgrade para liberar todas as locuções.")}
                                    >
                                        <IconSound /> 🔒 ÁUDIO PRO
                                    </button>
                                ) : (
                                    <button style={{...STYLES.audioBtn(res.audioLoading), flex: 1}} onClick={() => handleGenerateAudio(res.caption, i)} disabled={res.audioLoading}>
                                        {res.audioLoading ? "CRIANDO..." : (res.audioUrl ? "▶️ OUVIR NOVAMENTE" : <><IconSound /> 🔊 OUVIR (VOZ PRO)</>)}
                                    </button>
                                )
                            )}
                            
                            {res.audioUrl && (
                                userPlan === "STARTER" && auth.currentUser?.email !== "dianearts58@gmail.com" ? (
                                    <button 
                                        style={{...STYLES.audioBtn(false), flex: 0.6, marginTop: '0', background: 'rgba(255,107,0,0.1)', border: '1px solid rgba(255,107,0,0.5)', color: '#FF6B00'}}
                                        onClick={() => alert("🔒 O download de áudios é um recurso exclusivo do Plano PRO. Faça o upgrade para baixar seus áudios.")}
                                    >
                                        🔒 PRO
                                    </button>
                                ) : (
                                    <a href={res.audioUrl} download={`AUDIO_IMPULSO_${res.format}.mp3`} style={{textDecoration: 'none', flex: 0.6}}>
                                        <button style={{...STYLES.audioBtn(false), width: '100%', height: '100%', marginTop: '0', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)'}}>
                                            ⬇️ BAIXAR
                                        </button>
                                    </a>
                                )
                            )}
                        </div>
                    </div>
                  )}
                </div>

                {/* Footer Buttons */}
                <div style={STYLES.footerRow}>
                  <span style={STYLES.formatInfo}>
                    {res.name || res.format}<br/>
                    <span style={{fontSize: '10px', opacity: 0.6}}>{res.ratio}</span>
                  </span>
                  
                  <div style={STYLES.actionBtnGroup}>
                    {!res.loading && res.imgUrl && (
                      <>
                        <button 
                          style={{...STYLES.actionBtn, minWidth: '80px'}} 
                          onClick={() => {
                            const newRatio = res.ratio === "1:1" ? "9:16" : "1:1";
                            const scene = campaignScenes.length > 0 ? campaignScenes[i % campaignScenes.length] : "";
                            const h = res.headline || "";
                            const k = res.kicker || "";
                            
                            // Atualiza localmente o ratio para o loading
                            setResults(prev => {
                                const next = [...prev];
                                next[i] = { ...next[i], ratio: newRatio, loading: true };
                                return next;
                            });

                            // Re-gera com o novo ratio
                            generateSingle({ name: res.format, id: res.id, ratio: newRatio }, i, k, h, scene, true);
                          }}
                        >
                          MUDAR PARA<br/>{res.ratio === "1:1" ? "STORY" : "FEED"}
                        </button>

                        {userPlan === "STARTER" && auth.currentUser?.email !== "dianearts58@gmail.com" ? (
                          <button 
                            style={{...STYLES.actionBtn, background: 'rgba(255,107,0,0.1)', border: '1px solid rgba(255,107,0,0.5)', color: '#FF6B00'}} 
                            onClick={() => alert("🔒 RECURSO PRO: A recriação individual de imagens é liberada apenas para usuários do Plano PRO Expert (R$ 97) ou Admin. No Plano Starter (R$ 47), apenas a geração da campanha completa é permitida.")}
                          >
                            🔒 PRO<br/>(Gerar Novo)
                          </button>
                        ) : (
                          <button style={STYLES.actionBtn} onClick={() => {
                            const scene = campaignScenes.length > 0 ? campaignScenes[i % campaignScenes.length] : "";
                            const h = res.headline || "";
                            const k = res.kicker || "";
            const userEmailLower = auth.currentUser?.email?.toLowerCase() || "";
            if (userPlan === "ADMIN" || userEmailLower === "dianearts58@gmail.com") {
                               generateSingle(FORMATS[i], i, k, h, scene, true);
                            } else {
                               setConfirmRetryIndex(i);
                            }
                          }}>
                            Gerar<br/>Novamente
                          </button>
                        )}
                        <button style={STYLES.actionBtn} onClick={() => downloadImage(res.imgUrl, res.format)}>
                          BAIXAR<br/>EM HD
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
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #0a0a0a; }
        ::-webkit-scrollbar-thumb { background: #333; border-radius: 10px; }
      `}</style>

      {/* CONFIRM RETRY MODAL */}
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
            <div style={{fontSize: '40px', marginBottom: '15px'}}>⚠️</div>
            <h3 style={{color: '#fff', fontSize: '18px', marginBottom: '15px'}}>Aviso de Consumo</h3>
            <p style={{color: '#aaa', fontSize: '14px', marginBottom: '25px', lineHeight: '1.5'}}>
              Gerar uma nova imagem individualmente consome seus créditos. Tem certeza que deseja gerar esta imagem novamente?
            </p>
            <div style={{display: 'flex', gap: '10px'}}>
              <button 
                style={{flex: 1, padding: '12px', background: '#333', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold'}}
                onClick={() => setConfirmRetryIndex(null)}
              >
                Cancelar
              </button>
              <button 
                style={{flex: 1, padding: '12px', background: '#FF6B00', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold'}}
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

      {/* MODAL DE INSTALAÇÃO PWA */}
      {showInstallModal && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.9)',
          zIndex: 10001,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div style={{
            background: '#1a1a1a',
            padding: '30px',
            borderRadius: '24px',
            width: '100%',
            maxWidth: '450px',
            border: '1px solid #FF7F00',
            position: 'relative'
          }}>
            <button 
              onClick={() => setShowInstallModal(false)}
              style={{position: 'absolute', top: '15px', right: '15px', background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer'}}
            >
              <X size={24} />
            </button>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '15px' }}>
              <img 
                src="https://lh3.googleusercontent.com/d/1x2b1jfLDoSmEjdtD6Ush90Onvixf06En" 
                alt="Logo" 
                referrerPolicy="no-referrer"
                style={{ height: '60px', objectFit: 'contain', marginBottom: '15px' }}
              />
              <h2 style={{color: '#fff', marginBottom: '10px', textAlign: 'center'}}>Instalar Aplicativo</h2>
            </div>
            <p style={{color: '#aaa', fontSize: '14px', marginBottom: '25px'}}>
              Tenha o Impulso Criativo na sua tela de início para acesso rápido e melhor performance.
            </p>

            <div style={{textAlign: 'left', marginBottom: '25px', display: 'flex', flexDirection: 'column', gap: '15px'}}>
              <div style={{display: 'flex', gap: '15px'}}>
                <div style={{width: '32px', height: '32px', borderRadius: '50%', background: '#FF7F00', display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', flexShrink: 0, fontWeight: 'bold', color: '#000'}}>1</div>
                <div>
                  <h4 style={{color: '#fff', margin: 0}}>Android / Chrome</h4>
                  <p style={{color: '#888', fontSize: '12px', margin: '5px 0'}}>
                    {showInstallBtn 
                      ? 'Clique no botão abaixo ou use o menu do navegador.' 
                      : 'Toque nos 3 pontos do Chrome e selecione "Adicionar à Tela de Início".'}
                  </p>
                </div>
              </div>

              <div style={{display: 'flex', gap: '15px'}}>
                <div style={{width: '32px', height: '32px', borderRadius: '50%', background: '#FF7F00', display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', flexShrink: 0, fontWeight: 'bold', color: '#000'}}>2</div>
                <div>
                  <h4 style={{color: '#fff', margin: 0}}>iPhone / Safari</h4>
                  <p style={{color: '#888', fontSize: '12px', margin: '5px 0'}}>
                    Toque no botão de <b>Compartilhar</b> <LogOut size={14} style={{transform: 'rotate(-90deg)', display: 'inline-block'}} /> e selecione <b>"Adicionar à Tela de Início"</b>.
                  </p>
                </div>
              </div>

              <div style={{display: 'flex', gap: '15px'}}>
                <div style={{width: '32px', height: '32px', borderRadius: '50%', background: '#FF7F00', display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', flexShrink: 0, fontWeight: 'bold', color: '#000'}}>3</div>
                <div>
                  <h4 style={{color: '#fff', margin: 0}}>PC (Chrome / Edge)</h4>
                  <p style={{color: '#888', fontSize: '12px', margin: '5px 0'}}>
                    No computador, clique no ícone de <b>Monitor/Seta</b> que aparece na barra de endereço ao lado da estrela de favoritos.
                  </p>
                </div>
              </div>
            </div>

            {showInstallBtn && (
              <button 
                onClick={() => {
                  handleInstallClick();
                  setShowInstallModal(false);
                }}
                style={{
                  width: '100%',
                  padding: '15px',
                  borderRadius: '12px',
                  background: 'linear-gradient(90deg, #FF7F00, #FFB347)',
                  color: '#fff',
                  fontWeight: 'bold',
                  border: 'none',
                  cursor: 'pointer',
                  marginBottom: '10px'
                }}
              >
                INSTALAR AGORA NO ANDROID
              </button>
            )}

            <button 
              onClick={() => setShowInstallModal(false)}
              style={{
                width: '100%',
                padding: '15px',
                borderRadius: '12px',
                background: 'rgba(255,255,255,0.05)',
                color: '#aaa',
                fontWeight: 'bold',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              FECHAR
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const root = createRoot(document.getElementById("root")!);
root.render(
  <ErrorBoundary>
    <MainApp />
  </ErrorBoundary>
);

// Register Service Worker for PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(registration => {
      console.log('SW registered: ', registration);
    }).catch(registrationError => {
      console.log('SW registration failed: ', registrationError);
    });
  });
}