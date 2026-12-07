import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { sessionTokenHeaders } from '../../lib/space-client';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithCustomToken, 
  signInAnonymously, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  deleteDoc, 
  doc 
} from 'firebase/firestore';

// --- API de IA pelo servidor ---
// A chave do Gemini fica SÓ no servidor e nunca vem para o navegador:
// as chamadas vão para /api/gemini/*, que usa a chave salva no Admin API.
// Antes o app tentava ler VITE_GEMINI_API_KEY no navegador — além de não
// funcionar, se essa variável existisse no build a chave vazava no JS.

const GEMINI_CONTENT_URL = '/api/gemini/generate-content';
const GEMINI_IMAGE_URL = '/api/gemini/generate-image';

// --- Configuração do Firebase ---
let app: any;
let auth: any;
let db: any;
try {
    const firebaseConfig = typeof window !== 'undefined' && (window as any).__firebase_config ? JSON.parse((window as any).__firebase_config) : {};
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
} catch (e) {
    console.error("Firebase init error:", e);
}
const appId = typeof window !== 'undefined' && (window as any).__app_id ? (window as any).__app_id : 'default-app-id';

// --- Funções Auxiliares ---
const toBase64 = (file: File) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
});

const createThumbnail = async (base64Image: string, maxWidth = 300) => {
    return new Promise((resolve) => {
        const img = new Image();
        img.src = base64Image;
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const scale = maxWidth / img.width;
            canvas.width = maxWidth;
            canvas.height = img.height * scale;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            }
            resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
        img.onerror = () => resolve(null);
    });
};

const fetchWithRetry = (url: string, options: RequestInit, retries = 5, backoff = 1000): Promise<any> => {
    return new Promise((resolve, reject) => {
        const attempt = async (retryCount: number, delay: number) => {
            try {
                const response = await fetch(url, options);
                if (!response.ok) {
                    if (response.status === 429 && retryCount > 0) {
                        setTimeout(() => attempt(retryCount - 1, delay * 2), delay);
                    } else {
                        reject(new Error(`API Error: ${response.status}`));
                    }
                } else {
                    resolve(response.json());
                }
            } catch (error) {
                if (retryCount > 0) {
                    setTimeout(() => attempt(retryCount - 1, delay * 2), delay);
                } else {
                    reject(error);
                }
            }
        };
        attempt(retries, backoff);
    });
};

// --- Dados de Cenários Automáticos ---
const PRESET_SCENARIOS = [
    "Jantar romântico em Paris com vista para a Torre Eiffel iluminada à noite, bebendo vinho.",
    "Caminhando de mãos dadas em uma praia paradisíaca durante um pôr do sol dourado.",
    "Abraçados em uma cabana aconchegante na neve, bebendo chocolate quente.",
    "Piquenique de primavera em um campo cheio de folhas de outono.",
    "Vestidos com roupas de gala elegantes em um baile luxuoso.",
    "Andando de bicicleta juntos por uma rua charmosa na Itália."
];

const SURPRISE_SCENARIOS = [
    "Passeio de balão de ar quente ao amanhecer sobre as montanhas da Capadócia.",
    "Dançando juntos na chuva em uma rua deserta de Nova York.",
    "Sentados no capô de um carro vintage observando as estrelas no deserto.",
    "Passeio de gôndola pelos canais de Veneza ao entardecer.",
    "Explorando um jardim botânico mágico iluminado por luzes de fadas.",
    "Tomando café da manhã na varanda de um hotel luxuoso com vista para o mar de Santorini."
];

// --- API Calls ---
const generateCaptionForImage = async (base64Image: string) => {
    const systemPrompt = `Você é um especialista em redes sociais. Crie uma legenda humana, apaixonada e romântica em português para esta foto de um casal. Use emojis adequados. Inclua hashtags como #Casal #Amor #VidaADois #Momentos.`;
    const imageWithoutPrefix = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;
    const payload = {
        contents: [{ parts: [{ text: "Legenda romântica para este post de casal." }, { inlineData: { mimeType: "image/png", data: imageWithoutPrefix } }] }],
        systemInstruction: { parts: [{ text: systemPrompt }] },
    };
    const result = await fetchWithRetry(GEMINI_CONTENT_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() }, body: JSON.stringify(payload) });
    return result.text || result.candidates?.[0]?.content?.parts?.[0]?.text || "Erro na legenda.";
};

const generateImageWithRetry = async (payload: any, totalAttempts = 3) => {
    const finalPayload = {
        contents: payload.contents,
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
    };

    for (let attempt = 1; attempt <= totalAttempts; attempt++) {
        try {
            const result = await fetchWithRetry(GEMINI_IMAGE_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() }, body: JSON.stringify(finalPayload) });
            const base64Data = result?.imageUrl?.split(',')[1] || result?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            if (base64Data) return `data:image/png;base64,${base64Data}`;
        } catch (error) {}
        if (attempt < totalAttempts) await new Promise(res => setTimeout(res, 2500 * Math.pow(2, attempt - 1)));
    }
    throw new Error(`Falha na geração.`);
};

// --- Instruções Absolutas de Clonagem Facial ---
const getModelInstruction = (engineeredPrompt: string, variationPrompt: string, index: number, hasProduct: boolean, aspectRatio: string) => {
    const formatInstruction = aspectRatio === '9:16' ? "MANDATORY FORMAT: 9:16 Vertical Story format." : "MANDATORY FORMAT: 4:5 Vertical Portrait format.";
    
    const identityLock = `
    [CRITICAL DIRECTIVE: ZERO-SHOT IDENTITY CLONING]
    You are an advanced image generation model. Your absolute HIGHEST PRIORITY is 100% facial preservation.
    You MUST extract the exact facial features from the provided reference images and apply them to the generated couple.
    
    - Subject 1 (Woman): MUST be a 1:1 pixel-perfect clone of [REFERENCE: WIFE'S FACE]. Preserve her glasses, smile, exact nose shape, and natural skin texture.
    - Subject 2 (Man): MUST be a 1:1 pixel-perfect clone of [REFERENCE: HUSBAND'S FACE]. Preserve his exact eye shape, specific smile lines, exact nose, facial structure, and cap (if wearing one).
    
    WARNING: DO NOT USE GENERIC AI FACES. Do not beautify or smooth out their natural features. Do not average or blend the two faces together. They must look exactly like the real, everyday people in the reference photos. Ensure anatomically correct human bodies (exactly two people).
    `;

    const quality = `Quality: 8K Ultra HD, Raw unedited photorealistic candid photograph. ${formatInstruction}`;
    
    let variation = variationPrompt ? `Details: ${variationPrompt}` : (index === 0 ? "Pose: Natural candid smile at the camera, side by side." : "Pose: Candid romantic moment, both faces perfectly visible.");
    
    return `${identityLock}\n\n${quality}\n\nSCENE TO GENERATE: "${engineeredPrompt}"\n${variation}`;
};

const getEditInstruction = (editPrompt: string) => {
    return `EDITAR: "${editPrompt}". [CRITICAL] MANTER OS ROSTOS EXATAMENTE IGUAIS AOS ORIGINAIS. NÃO ADICIONAR PESSOAS EXTRAS. NÃO ALTERAR IDENTIDADE FACIAL.`;
};

// --- Ícones ---
const IconUpload = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" /></svg>;
const IconSparkles = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456ZM16.894 20.567 16.5 21.75l-.394-1.183a2.25 2.25 0 0 0-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 0 0 1.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 0 0 1.423 1.423l1.183.394-1.183.394a2.25 2.25 0 0 0-1.423 1.423Z" /></svg>;
const IconDownload = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>;
const IconOptions = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 12.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 18.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z" /></svg>;
const IconTrash = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" /></svg>;
const IconEdit = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.626a4.875 4.875 0 0 1-1.403-1.403l-.001-.001 4.43-4.43c.48-.48.73-.533 1.196 1.196 0 0 0 0 0 0l2.058-2.45Z" /><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 7.125 16.862 4.487l-4.43 4.43a4.875 4.875 0 0 0-1.403 1.403c.001.001 0 0 0 0 .533.47.533.717 0 1.197l-4.43 4.43a1.875 1.875 0 0 1-2.652-2.652L8.582 7.125 19.5 7.125Z" /><path strokeLinecap="round" strokeLinejoin="round" d="M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" /></svg>;
const IconCheck = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-rose-500"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>;
const IconX = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>;
const IconHistory = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>;
const IconCamera = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8"><path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z" /><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z" /></svg>;
const IconWand = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .316.316l5.108 2.123a.562.562 0 0 1 0 1.04l-5.108 2.123a.563.563 0 0 0-.316.316l-2.125 5.112a.562.562 0 0 1-1.04 0l-2.125-5.112a.563.563 0 0 0-.316-.316l-5.108-2.124a.562.562 0 0 1 0-1.04l5.108-2.123a.563.563 0 0 0 .316-.316l2.125-5.111Z" /></svg>;

interface ImageUploaderProps {
    image: string | null;
    onImageUpload: (file: File) => void;
    title: string;
    isUploading: boolean;
    icon: React.ComponentType<{ className?: string }>;
    placeholderText?: string;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ image, onImageUpload, title, isUploading, icon: Icon, placeholderText }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = useState(false);

    const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
    const handleDragLeave = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); };
    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault(); setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) onImageUpload(file);
    };
    const handlePaste = (e: React.ClipboardEvent) => {
        const file = e.clipboardData.files[0];
        if (file && file.type.startsWith('image/')) { e.preventDefault(); onImageUpload(file); }
    };

    return (
        <div className="flex flex-col h-full relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-rose-600 to-pink-700 rounded-[2rem] blur opacity-30 group-hover:opacity-60 transition duration-500"></div>
            <div className="relative flex flex-col h-full bg-[#0a0003]/90 backdrop-blur-xl border border-rose-500/20 rounded-[2rem] p-4 transition-all">
                <h2 className="text-sm lg:text-base font-bold mb-3 text-rose-300 flex items-center justify-center gap-2 uppercase tracking-widest">
                    {Icon && <Icon className="w-4 h-4 text-rose-500" />}
                    {title}
                </h2>
                <div
                    className={`flex-1 aspect-[3/4] rounded-2xl flex items-center justify-center cursor-pointer transition-all duration-300 bg-[#050001]/80 overflow-hidden relative border ${
                        isUploading ? 'border-rose-500 shadow-[0_0_15px_#e11d48]' : 
                        isDragging ? 'border-rose-400 bg-rose-950/60 scale-[1.02] shadow-[0_0_20px_rgba(225,29,72,0.5)]' : 
                        'border-rose-500/20 hover:border-rose-500/50 hover:bg-rose-950/40 focus:border-rose-500'
                    }`}
                    onClick={() => !image && fileInputRef.current?.click()}
                    onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop} onPaste={handlePaste}
                    tabIndex={0} title="Clique, Arraste ou Cole (Ctrl+V)"
                >
                    {isUploading ? (
                        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-rose-500"></div>
                    ) : image ? (
                        <>
                            <img src={image} alt="Preview" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-[#0a0003]/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center flex-col backdrop-blur-sm">
                                <span className="text-rose-100 text-sm font-bold tracking-wider mb-1 lg:text-base">TROCAR</span>
                                <span className="text-rose-300/70 text-xs text-center px-4 lg:text-sm">(Clique ou cole Ctrl+V)</span>
                            </div>
                        </>
                    ) : (
                        <div className="flex flex-col items-center text-rose-500/60 p-4 text-center">
                            <div className={`w-14 h-14 rounded-full bg-rose-500/10 flex items-center justify-center mb-4 transition-all duration-300 ${isDragging ? 'scale-125 bg-rose-500/30 text-rose-300 shadow-[0_0_15px_rgba(225,29,72,0.5)]' : 'group-hover:bg-rose-500/20 group-hover:text-rose-400'}`}>
                                <IconUpload />
                            </div>
                            <p className="text-xs lg:text-sm font-medium mb-1 leading-relaxed text-rose-400/80">{isDragging ? "Solte a imagem aqui!" : (placeholderText || "Clique para enviar")}</p>
                        </div>
                    )}
                </div>
                <input type="file" ref={fileInputRef} onChange={(e) => e.target.files?.[0] && onImageUpload(e.target.files[0])} accept="image/*" className="hidden" />
            </div>
        </div>
    );
};

interface PhotoDisplayProps {
    imageUrl: string;
    onZoom: (url: string) => void;
    onDownload: (ratio: string) => void;
    onRegenerate: () => void;
    onGenerateCaption: () => void;
    caption?: string;
    captionLoading?: boolean;
    onEdit: (text: string) => void;
}

const PhotoDisplay: React.FC<PhotoDisplayProps> = ({ imageUrl, onZoom, onDownload, onRegenerate, onGenerateCaption, caption, captionLoading, onEdit }) => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editPrompt, setEditPrompt] = useState("");

    const handleDownloadClick = (ratio: string) => {
        onDownload(ratio);
        setIsDownloadMenuOpen(false);
    };

    return (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="relative group bg-[#0a0003] rounded-[2rem] shadow-[0_0_30px_rgba(225,29,72,0.1)] border border-rose-500/20 overflow-hidden neon-hover-card">
            <div className="cursor-zoom-in relative" onClick={() => !isEditing && onZoom(imageUrl)}>
                 <img src={imageUrl} alt="Resultado" className="w-full h-auto" />
                 
                 <AnimatePresence>
                    {isEditing && (
                        <motion.div 
                            initial={{ y: '100%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '100%', opacity: 0 }}
                            className="absolute bottom-0 left-0 right-0 p-4 bg-[#0a0003]/90 backdrop-blur-xl border-t border-rose-500/50 z-20"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <textarea 
                                value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)}
                                placeholder="Ajustar publi..." className="w-full bg-[#050001]/80 text-rose-100 text-sm rounded-xl p-3 mb-3 border border-rose-500/30 outline-none resize-none focus:border-rose-500 neon-focus lg:text-base" rows={2}
                            />
                            <div className="flex justify-end gap-3">
                                <button onClick={() => setIsEditing(false)} className="p-2.5 bg-rose-950/80 rounded-xl text-rose-300 hover:bg-rose-900 transition-colors border border-rose-500/30"><IconX /></button>
                                <button onClick={() => { onEdit(editPrompt); setIsEditing(false); }} className="px-6 py-2.5 bg-rose-600 rounded-xl text-rose-50 font-bold tracking-wide hover:shadow-[0_0_15px_rgba(225,29,72,0.8)] neon-btn-active"><IconCheck /></button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            <div className="absolute top-4 right-4 z-10 flex flex-col gap-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <button onClick={() => setIsEditing(!isEditing)} className="p-3 rounded-full bg-[#0a0003]/80 text-rose-200 hover:text-rose-400 hover:bg-[#0a0003] backdrop-blur-md border border-rose-500/30 hover:border-rose-500/60 neon-icon-btn transition-all" title="Editar"><IconEdit /></button>

                <div className="relative">
                    <button onClick={() => setIsDownloadMenuOpen(!isDownloadMenuOpen)} className="p-3 rounded-full bg-[#0a0003]/80 text-rose-200 hover:text-rose-400 hover:bg-[#0a0003] backdrop-blur-md border border-rose-500/30 hover:border-rose-500/60 neon-icon-btn transition-all" title="Baixar"><IconDownload /></button>
                    {isDownloadMenuOpen && (
                        <div className="absolute right-14 top-0 w-48 bg-[#0a0003]/95 backdrop-blur-2xl rounded-2xl shadow-[0_0_30px_rgba(225,29,72,0.2)] border border-rose-500/40 text-rose-100 text-sm z-50 overflow-hidden lg:text-base">
                            <div className="px-4 py-3 text-[10px] font-black text-rose-500 border-b border-rose-500/20 tracking-widest uppercase">Formato de Saída</div>
                            <button onClick={() => handleDownloadClick('4:5')} className="w-full text-left px-4 py-3 hover:bg-rose-900/50 hover:text-rose-300 border-b border-rose-500/20 transition-colors">4:5 (Feed/Instagram)</button>
                            <button onClick={() => handleDownloadClick('9:16')} className="w-full text-left px-4 py-3 hover:bg-rose-900/50 hover:text-rose-300 transition-colors">9:16 (Story/TikTok)</button>
                        </div>
                    )}
                </div>

                <div className="relative">
                    <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="p-3 rounded-full bg-[#0a0003]/80 text-rose-200 hover:text-rose-400 hover:bg-[#0a0003] backdrop-blur-md border border-rose-500/30 hover:border-rose-500/60 neon-icon-btn transition-all"><IconOptions /></button>
                    {isMenuOpen && (
                        <div className="absolute right-14 top-0 w-48 bg-[#0a0003]/95 backdrop-blur-2xl border border-rose-500/40 rounded-2xl shadow-[0_0_30px_rgba(225,29,72,0.2)] p-2 z-20">
                            <button onClick={onRegenerate} className="w-full text-left px-4 py-3 text-sm text-rose-200/90 hover:bg-rose-900/50 hover:text-rose-300 rounded-xl transition-colors font-medium lg:text-base">Refazer Foto</button>
                            <button onClick={onGenerateCaption} disabled={captionLoading} className="w-full text-left px-4 py-3 text-sm text-rose-200/90 hover:bg-rose-900/50 hover:text-rose-300 rounded-xl transition-colors font-medium mt-1 lg:text-base">{captionLoading ? "Gerando..." : "Criar Legenda"}</button>
                        </div>
                    )}
                </div>
            </div>
             {caption && <div className="p-5 border-t border-rose-500/30 bg-[#050001]/60 backdrop-blur-md"><p className="text-rose-200/90 text-sm lg:text-base whitespace-pre-wrap font-sans leading-relaxed">{caption}</p></div>}
        </motion.div>
    );
};

const ImageZoomModal = ({ imageUrl, onClose }: { imageUrl: string | null; onClose: () => void }) => {
    if (!imageUrl) return null;
    return (
        <div className="fixed inset-0 bg-[#050001]/95 backdrop-blur-xl z-[80] flex items-center justify-center p-4" onClick={onClose}>
            <img src={imageUrl} className="max-h-[90vh] max-w-[90vw] rounded-2xl shadow-[0_0_50px_rgba(225,29,72,0.4)] border border-rose-500/40 object-contain" alt="Zoom" />
            <button onClick={onClose} className="absolute top-6 right-6 p-3 bg-rose-950/80 hover:bg-rose-600 text-rose-100 rounded-full border border-rose-500/30 transition-colors backdrop-blur-md"><IconX /></button>
        </div>
    );
};

interface HistoryModalProps {
    isOpen: boolean;
    onClose: () => void;
    history: any[];
    onDelete: (id: string) => void;
    onUsePrompt: (item: any) => void;
    onDownload: (url: string, ratio: string) => void;
}

const HistoryModal: React.FC<HistoryModalProps> = ({ isOpen, onClose, history, onDelete, onUsePrompt, onDownload }) => {
    const [selectedItem, setSelectedItem] = useState<any>(null);
    const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);

    if (!isOpen) return null;

    const getFullImage = (item: any) => {
        const cached = localStorage.getItem(`inf_img_${item.id}`);
        return cached || item.thumbnail;
    };

    const handleDownloadClick = (ratio: string) => {
        const img = getFullImage(selectedItem);
        onDownload(img, ratio);
        setDownloadMenuOpen(false);
    };

    return (
        <div className="fixed inset-0 z-[70] bg-[#050001]/90 backdrop-blur-xl flex items-center justify-center p-4 sm:p-8" onClick={onClose}>
            <div className="bg-[#0a0003]/95 border border-rose-500/30 rounded-[2.5rem] w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden shadow-[0_0_50px_rgba(225,29,72,0.2)]" onClick={e => e.stopPropagation()}>
                <div className="p-8 border-b border-rose-500/20 flex justify-between items-center bg-[#050001]/40">
                    <h2 className="text-3xl lg:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-rose-400 to-pink-500 flex items-center gap-4 tracking-tight">
                        <IconHistory /> Acervo do Casal
                    </h2>
                    <button onClick={onClose} className="p-3 bg-rose-950/50 border border-rose-500/20 hover:bg-rose-900/50 hover:text-rose-300 rounded-full text-rose-400/70 transition-colors"><IconX /></button>
                </div>
                <div className="flex-1 overflow-y-auto p-8">
                    {history.length === 0 ? (
                        <div className="text-center py-32 flex flex-col items-center">
                            <div className="w-24 h-24 rounded-full bg-rose-950/50 flex items-center justify-center mb-6 text-rose-900 border border-rose-900/30"><IconHistory /></div>
                            <p className="text-xl lg:text-2xl text-rose-400/60 font-medium">O álbum está vazio.</p>
                            <p className="text-sm lg:text-base text-rose-500/40 mt-2">Gere sua primeira foto para começar.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
                            {history.map((item) => (
                                <div 
                                    key={item.id} 
                                    className="relative group aspect-[3/4] bg-[#050001] rounded-2xl overflow-hidden border border-rose-500/20 cursor-pointer hover:border-rose-500 hover:shadow-[0_0_20px_rgba(225,29,72,0.5)] transition-all duration-300 transform hover:-translate-y-1"
                                    onClick={() => setSelectedItem(item)}
                                >
                                    <img 
                                        src={item.thumbnail || getFullImage(item)} 
                                        alt={item.prompt} 
                                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 opacity-80 group-hover:opacity-100" 
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-[#0a0003] via-[#0a0003]/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-4 flex flex-col justify-end">
                                        <p className="text-[11px] text-rose-200 font-medium line-clamp-3 leading-relaxed">{item.prompt}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <AnimatePresence>
                {selectedItem && (
                    <motion.div 
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[80] bg-[#050001]/95 backdrop-blur-2xl flex items-center justify-center p-4 sm:p-10"
                        onClick={() => { setSelectedItem(null); setDownloadMenuOpen(false); }}
                    >
                        <div className="relative max-w-full h-full flex items-center justify-center max-h-full">
                            <img src={getFullImage(selectedItem)} className="max-h-full max-w-full rounded-2xl shadow-[0_0_60px_rgba(225,29,72,0.3)] border border-rose-500/30 object-contain" alt="Zoom History" onClick={(e) => e.stopPropagation()} />
                            
                            <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-full pl-8 flex flex-col gap-4" onClick={(e) => e.stopPropagation()}>
                                <div className="relative">
                                    <button onClick={() => setDownloadMenuOpen(!downloadMenuOpen)} className="w-16 h-16 bg-[#0a0003] border border-rose-500/30 hover:border-rose-500 hover:bg-rose-950/80 rounded-full flex items-center justify-center text-rose-200 shadow-2xl transition-all">
                                        <IconDownload />
                                    </button>
                                    <AnimatePresence>
                                        {downloadMenuOpen && (
                                            <motion.div 
                                                initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                                                className="absolute right-20 top-0 w-48 bg-[#0a0003]/95 backdrop-blur-xl border border-rose-500/40 rounded-2xl shadow-[0_0_30px_rgba(225,29,72,0.4)] overflow-hidden z-50 text-rose-100"
                                            >
                                                <button onClick={() => handleDownloadClick('4:5')} className="w-full text-left px-5 py-4 hover:bg-rose-900/50 hover:text-rose-300 text-sm border-b border-rose-500/20 font-medium transition-colors lg:text-base">4:5 (Feed)</button>
                                                <button onClick={() => handleDownloadClick('9:16')} className="w-full text-left px-5 py-4 hover:bg-rose-900/50 hover:text-rose-300 text-sm font-medium transition-colors lg:text-base">9:16 (Story)</button>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>

                                <button onClick={() => { onUsePrompt(selectedItem); setSelectedItem(null); onClose(); }} className="w-16 h-16 bg-[#0a0003] border border-rose-500/30 hover:border-rose-500 hover:bg-rose-950/80 rounded-full flex items-center justify-center text-rose-200 shadow-2xl transition-all" title="Reutilizar Ideia">
                                    <IconEdit />
                                </button>
                                
                                <button onClick={() => { onDelete(selectedItem.id); setSelectedItem(null); }} className="w-16 h-16 bg-[#0a0003] border border-rose-500/30 hover:border-rose-500 hover:bg-rose-950/80 rounded-full flex items-center justify-center text-rose-200 shadow-2xl transition-all" title="Excluir">
                                    <IconTrash />
                                </button>

                                <button onClick={() => setSelectedItem(null)} className="w-16 h-16 bg-rose-950/40 border border-rose-500/20 hover:bg-rose-900/60 rounded-full flex items-center justify-center text-rose-200 shadow-2xl transition-all mt-8 backdrop-blur-md">
                                    <IconX />
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export interface AmorEmFocoAppProps {
    onClose?: () => void;
}

export const AmorEmFocoApp: React.FC<AmorEmFocoAppProps> = ({ onClose }) => {
    const [user, setUser] = useState<any>(null);
    const [history, setHistory] = useState<any[]>([]);
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    
    const [personImage, setPersonImage] = useState<string | null>(null);
    const [productImage, setProductImage] = useState<string | null>(null);
    const [generatedImages, setGeneratedImages] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [zoomedImage, setZoomedImage] = useState<string | null>(null);
    const [variationPrompt, setVariationPrompt] = useState('');
    const [numberOfImages, setNumberOfImages] = useState(2);
    const [selectedRatio, setSelectedRatio] = useState('4:5');
    const [engineeredPrompt, setEngineeredPrompt] = useState('');
    const [isUploading, setIsUploading] = useState({ person: false, product: false });
    
    const resultsRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const initAuth = async () => {
            try {
                if (typeof window !== 'undefined' && (window as any).__initial_auth_token) {
                    await signInWithCustomToken(auth, (window as any).__initial_auth_token);
                } else {
                    await signInAnonymously(auth);
                }
            } catch (error) { console.error("Auth error", error); }
        };
        initAuth();
        return onAuthStateChanged(auth, setUser);
    }, []);

    useEffect(() => {
        if (!user) return;
        const q = query(collection(db, 'artifacts', appId, 'users', user.uid, 'influencer_history'));
        return onSnapshot(q, (snapshot) => {
            const loaded = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as any[];
            loaded.sort((a, b) => b.createdAt - a.createdAt);
            setHistory(loaded);
        });
    }, [user]);

    const handleImageUpload = async (file: File, type: 'person' | 'product') => {
        setIsUploading(p => ({ ...p, [type]: true }));
        try {
            const base64 = await toBase64(file) as string;
            if (type === 'person') setPersonImage(base64);
            if (type === 'product') setProductImage(base64);
        } catch { setError("Erro no upload."); }
        setIsUploading(p => ({ ...p, [type]: false }));
    };

    const saveToHistory = async (imageUrl: string, prompt: string, variation: string) => {
        if (!user) return;
        const tempId = Date.now().toString();
        try { localStorage.setItem(`inf_img_${tempId}`, imageUrl); } catch {}
        const thumbnail = await createThumbnail(imageUrl);
        const docRef = await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'influencer_history'), {
            prompt, variation, thumbnail: thumbnail || null, createdAt: Date.now(), tempId
        });
        const stored = localStorage.getItem(`inf_img_${tempId}`);
        if (stored) {
            localStorage.setItem(`inf_img_${docRef.id}`, stored);
            localStorage.removeItem(`inf_img_${tempId}`);
        }
    };

    const deleteHistoryItem = async (docId: string) => {
        if (!user) return;
        await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'influencer_history', docId));
        localStorage.removeItem(`inf_img_${docId}`);
    };

    const handleGenerateClick = async () => {
        if (!engineeredPrompt.trim() || !personImage || !productImage) { 
            setError("Prompt, Foto da Esposa e Foto do Esposo são obrigatórios."); 
            setTimeout(() => setError(null), 4000);
            return; 
        }
        setIsLoading(true); setGeneratedImages(Array(numberOfImages).fill({ status: 'pending', loadingText: "Sincronizando faces..." }));
        setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);

        try {
            const personImgClean = personImage.split(',')[1];
            const productImgClean = productImage ? productImage.split(',')[1] : null;

            for (let i = 0; i < numberOfImages; i++) {
                setLoadingMessage(`Criando memória ${i + 1}/${numberOfImages}...`);
                setGeneratedImages(prev => prev.map((img, idx) => idx === i ? { ...img, loadingText: "Eternizando momento..." } : img));
                
                try {
                    const instr = getModelInstruction(engineeredPrompt, variationPrompt, i, !!productImage, selectedRatio);
                    
                    const contents = [{ 
                        parts: [
                            { text: "[REFERENCE: WIFE'S FACE]" },
                            { inlineData: { mimeType: "image/png", data: personImgClean } }, 
                            { text: "\n[REFERENCE: HUSBAND'S FACE]" },
                            { inlineData: { mimeType: "image/png", data: productImgClean || personImgClean } },
                            { text: `\n\n${instr}` }
                        ] 
                    }];
                    
                    const url = await generateImageWithRetry({ contents });
                    
                    await saveToHistory(url, engineeredPrompt, variationPrompt);
                    setGeneratedImages(prev => prev.map((img, idx) => idx === i ? { status: 'success', imageUrl: url } : img));
                } catch {
                    setGeneratedImages(prev => prev.map((img, idx) => idx === i ? { status: 'failed' } : img));
                }
            }
        } catch { setError("Falha catastrófica. Tente de novo."); }
        setIsLoading(false);
    };

    const handleDownload = async (imageUrl: string, aspectRatio: string | null = null) => {
        if (!imageUrl) return;
        try {
            const img = new Image(); img.crossOrigin = "anonymous"; img.src = imageUrl;
            await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; });
            
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const [w, h] = [img.width, img.height];
            
            if (aspectRatio && ctx) {
                const [rw, rh] = aspectRatio.split(':').map(Number);
                const ratio = rw / rh;
                const currRatio = w / h;
                let nw = w, nh = h, nx = 0, ny = 0;
                if (currRatio > ratio) { nw = h * ratio; nx = (w - nw) / 2; } 
                else { nh = w / ratio; ny = (h - nh) / 2; }
                canvas.width = nw; canvas.height = nh;
                ctx.drawImage(img, nx, ny, nw, nh, 0, 0, nw, nh);
            } else if (ctx) {
                canvas.width = w; canvas.height = h;
                ctx.drawImage(img, 0, 0);
            }

            const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/png'));
            if (blob) {
                const link = document.createElement('a');
                link.href = URL.createObjectURL(blob);
                link.download = `Retrato-Casal-${Date.now()}.png`;
                document.body.appendChild(link); link.click(); document.body.removeChild(link);
            }
        } catch { setError("Erro ao baixar. Tente salvar manualmente."); }
    };

    const handleRegenerate = async (index: number) => {
        setGeneratedImages(prev => prev.map((item, i) => i === index ? { ...item, status: 'pending', loadingText: "Refazendo mágica..." } : item));
        try {
            const personImgClean = personImage?.split(',')[1] || '';
            const productImgClean = productImage?.split(',')[1] || personImgClean;
            const instr = getModelInstruction(engineeredPrompt, variationPrompt, index, !!productImage, selectedRatio);
            
            const contents = [{ 
                parts: [
                    { text: "[REFERENCE: WIFE'S FACE]" },
                    { inlineData: { mimeType: "image/png", data: personImgClean } }, 
                    { text: "\n[REFERENCE: HUSBAND'S FACE]" },
                    { inlineData: { mimeType: "image/png", data: productImgClean } },
                    { text: `\n\n${instr}` }
                ] 
            }];
            
            const url = await generateImageWithRetry({ contents });
            await saveToHistory(url, engineeredPrompt, variationPrompt);
            setGeneratedImages(prev => prev.map((item, i) => i === index ? { status: 'success', imageUrl: url } : item));
        } catch {
            setGeneratedImages(prev => prev.map((item, i) => i === index ? { status: 'failed' } : item));
        }
    };

    const handleCaption = async (index: number) => {
        setGeneratedImages(prev => prev.map((item, i) => i === index ? { ...item, captionLoading: true } : item));
        try {
            const caption = await generateCaptionForImage(generatedImages[index].imageUrl);
            setGeneratedImages(prev => prev.map((item, i) => i === index ? { ...item, captionLoading: false, caption } : item));
        } catch {
            setGeneratedImages(prev => prev.map((item, i) => i === index ? { ...item, captionLoading: false, caption: "Erro." } : item));
        }
    };
    
    const handleEdit = async (index: number, text: string) => {
        setGeneratedImages(prev => prev.map((item, i) => i === index ? { ...item, status: 'pending', loadingText: "Aplicando ajuste..." } : item));
        try {
            const instr = getEditInstruction(text);
            const url = await generateImageWithRetry({ contents: [{ parts: [{ text: instr }, { inlineData: { mimeType: "image/png", data: generatedImages[index].imageUrl.split(',')[1] } }] }] });
            await saveToHistory(url, `Edição: ${text}`, variationPrompt);
            setGeneratedImages(prev => prev.map((item, i) => i === index ? { status: 'success', imageUrl: url } : item));
        } catch {
            setGeneratedImages(prev => prev.map((item, i) => i === index ? { status: 'success' } : item)); 
        }
    };

    const handleSurpriseMe = () => {
        const randomScenario = SURPRISE_SCENARIOS[Math.floor(Math.random() * SURPRISE_SCENARIOS.length)];
        setEngineeredPrompt(randomScenario);
    };

    return (
        <div className="bg-[#030001] min-h-screen font-sans text-rose-50 overflow-x-hidden selection:bg-rose-500/30 selection:text-rose-200 relative">
            <style>{`
              @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;800;900&display=swap');
              
              .glass-card { background: rgba(10, 0, 3, 0.7); backdrop-filter: blur(24px); border: 1px solid rgba(225, 29, 72, 0.2); }
              .neon-text { text-shadow: 0 0 20px rgba(225, 29, 72, 0.6); }
              
              .neon-focus:focus { box-shadow: 0 0 20px rgba(225, 29, 72, 0.4), inset 0 0 10px rgba(225, 29, 72, 0.1); border-color: #e11d48; }
              .neon-focus { transition: box-shadow 0.3s ease, border-color 0.3s ease; }
              
              .neon-btn { transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); }
              .neon-btn:hover:not(:disabled) { box-shadow: 0 0 25px rgba(225, 29, 72, 0.6), inset 0 0 10px rgba(225, 29, 72, 0.2); border-color: #f43f5e; transform: translateY(-2px); }
              .neon-btn:active:not(:disabled) { box-shadow: 0 0 40px rgba(225, 29, 72, 1), inset 0 0 20px rgba(225, 29, 72, 0.6); transform: translateY(0) scale(0.98); }
              
              .neon-icon-btn:hover { box-shadow: 0 0 15px rgba(225, 29, 72, 0.5); border-color: rgba(225, 29, 72, 0.5); color: #f43f5e; }
              .neon-hover-card { transition: box-shadow 0.4s ease; }
              .neon-hover-card:hover { box-shadow: 0 0 40px rgba(225, 29, 72, 0.2); border-color: rgba(225, 29, 72, 0.4); }

              ::-webkit-scrollbar { width: 8px; }
              ::-webkit-scrollbar-track { background: #050001; }
              ::-webkit-scrollbar-thumb { background: #be123c; border-radius: 10px; }
              ::-webkit-scrollbar-thumb:hover { background: #e11d48; }
              
              @keyframes shimmer {
                  100% { transform: translateX(100%); }
              }
            `}</style>

            <ImageZoomModal imageUrl={zoomedImage} onClose={() => setZoomedImage(null)} />
            <HistoryModal 
                isOpen={isHistoryOpen} 
                onClose={() => setIsHistoryOpen(false)} 
                history={history} 
                onDelete={deleteHistoryItem}
                onUsePrompt={(item) => { setEngineeredPrompt(item.prompt); setVariationPrompt(item.variation || ''); }}
                onDownload={handleDownload}
            />

            {/* Fundo Decorativo Global 100% Rose/Pink */}
            <div className="fixed inset-0 pointer-events-none z-0">
                <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-rose-600/10 rounded-full blur-[150px]"></div>
                <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-pink-900/10 rounded-full blur-[150px]"></div>
            </div>

            <div className="relative flex flex-col pt-4 pb-20 z-10 w-full">
                
                {/* Header Compacto Flutuante */}
                <header className="w-full p-6 flex justify-between items-center max-w-7xl lg:max-w-[1600px] mx-auto z-40">
                    <div className="flex items-center gap-4">
                        {onClose && (
                            <button 
                                onClick={onClose}
                                className="px-4 py-2 bg-rose-950/60 border border-rose-500/30 hover:border-rose-500 rounded-full text-rose-200 text-xs lg:text-sm font-bold uppercase tracking-widest transition-all"
                            >
                                ← Voltar
                            </button>
                        )}
                        <div>
                            <h1 className="text-3xl lg:text-5xl font-black tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-rose-400 via-pink-500 to-red-500 neon-text">
                                AMOR EM FOCO
                            </h1>
                            <p className="text-[10px] lg:text-sm font-bold tracking-[0.3em] text-rose-300/60 uppercase mt-1">Studio Criativo</p>
                        </div>
                    </div>
                    <button 
                        onClick={() => setIsHistoryOpen(true)}
                        className="flex items-center gap-3 bg-[#0a0003]/60 backdrop-blur-md border border-rose-500/30 px-6 py-3 rounded-full text-rose-200 neon-btn group cursor-pointer"
                    >
                        <span className="text-xs lg:text-sm font-bold tracking-widest uppercase">Acervo</span>
                        <div className="w-6 h-6 rounded-full bg-rose-600 flex items-center justify-center text-[10px] font-black group-hover:shadow-[0_0_15px_#e11d48] transition-shadow text-rose-50">
                            {history.length}
                        </div>
                    </button>
                </header>

                {/* Container Principal Assimétrico */}
                <main className="w-full max-w-7xl lg:max-w-[1600px] mx-auto px-4 sm:px-6 flex-1 flex flex-col pt-4">
                    
                    {error && (
                        <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-rose-950/90 border border-red-500 text-rose-100 px-6 py-4 rounded-2xl shadow-[0_0_30px_rgba(220,38,38,0.4)] flex items-center justify-between mb-8 backdrop-blur-md">
                            <span className="font-medium text-sm lg:text-base">{error}</span>
                            <button onClick={() => setError(null)} className="p-2 hover:bg-rose-500/30 rounded-full text-rose-300 cursor-pointer"><IconX /></button>
                        </motion.div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
                        
                        {/* COLUNA ESQUERDA: Entradas Principais (8 colunas) */}
                        <div className="lg:col-span-8 flex flex-col gap-6 lg:gap-8">
                            
                            {/* Bloco 1: O Cenário */}
                            <div className="glass-card rounded-[2.5rem] p-6 sm:p-8">
                                <div className="flex items-center justify-between mb-6">
                                    <h2 className="text-xl lg:text-2xl font-bold text-rose-200 flex items-center gap-3 tracking-wide">
                                        <div className="w-8 h-8 rounded-full bg-rose-600/30 text-rose-400 flex items-center justify-center text-sm font-black border border-rose-500/40 shadow-[0_0_15px_rgba(225,29,72,0.4)] lg:text-base">1</div>
                                        Descreva a Cena
                                    </h2>
                                    <div className="flex gap-2">
                                        <button onClick={handleSurpriseMe} className="text-xs font-bold text-rose-300 bg-rose-500/10 hover:bg-rose-500/30 border border-rose-500/20 px-4 py-2 rounded-full transition-all flex items-center gap-2 cursor-pointer lg:text-sm">
                                            <IconWand /> Surpreenda-me
                                        </button>
                                        {engineeredPrompt && (
                                            <button onClick={() => setEngineeredPrompt('')} className="text-rose-500/60 hover:text-rose-400 transition-colors p-2 hover:bg-rose-500/20 rounded-full cursor-pointer"><IconTrash /></button>
                                        )}
                                    </div>
                                </div>
                                <textarea
                                    value={engineeredPrompt}
                                    onChange={(e) => setEngineeredPrompt(e.target.value)}
                                    className="w-full h-32 bg-[#050001]/80 border border-rose-500/30 rounded-2xl py-5 px-6 text-rose-100 text-lg lg:text-xl placeholder-rose-300/40 resize-none neon-focus focus:outline-none mb-4"
                                    placeholder="Ex: Passeando de mãos dadas pelas ruas chuvosas de Tóquio..."
                                />
                                
                                <div>
                                    <p className="text-[10px] lg:text-sm font-black text-rose-300/50 uppercase tracking-widest mb-3">Ideias Rápidas</p>
                                    <div className="flex flex-wrap gap-2">
                                        {PRESET_SCENARIOS.map((scenario, idx) => (
                                            <button 
                                                key={idx}
                                                onClick={() => setEngineeredPrompt(scenario)}
                                                className="text-xs lg:text-sm font-medium bg-rose-950/40 hover:bg-rose-600 border border-rose-500/20 hover:border-rose-400 text-rose-200/80 hover:text-white px-4 py-2 rounded-full transition-all duration-300 truncate max-w-[200px] cursor-pointer"
                                                title={scenario}
                                            >
                                                {scenario.split(' ').slice(0, 4).join(' ')}...
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Bloco 2: Os Rostos (Grid interno) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <ImageUploader 
                                    image={personImage} 
                                    onImageUpload={(f) => handleImageUpload(f, 'person')} 
                                    title="Esposa" 
                                    icon={IconCamera}
                                    isUploading={isUploading.person} 
                                    placeholderText="Rosto Claro"
                                />
                                <ImageUploader 
                                    image={productImage} 
                                    onImageUpload={(f) => handleImageUpload(f, 'product')} 
                                    title="Esposo" 
                                    icon={IconCamera}
                                    isUploading={isUploading.product}
                                    placeholderText="Rosto Claro"
                                />
                            </div>
                        </div>

                        {/* COLUNA DIREITA: Configurações e Ação (4 colunas) */}
                        <div className="lg:col-span-4 flex flex-col gap-6 lg:gap-8">
                            
                            <div className="glass-card rounded-[2.5rem] p-6 sm:p-8 flex flex-col h-full relative overflow-hidden group">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-rose-600/20 rounded-full blur-[60px] pointer-events-none group-hover:bg-rose-500/30 transition-colors"></div>
                                
                                <h2 className="text-xl lg:text-2xl font-bold text-rose-200 flex items-center gap-3 tracking-wide mb-8">
                                    <div className="w-8 h-8 rounded-full bg-rose-600/30 text-rose-400 flex items-center justify-center text-sm font-black border border-rose-500/40 shadow-[0_0_15px_rgba(225,29,72,0.4)] lg:text-base">2</div>
                                    Ajustes Finais
                                </h2>

                                <div className="space-y-8 flex-1">
                                    {/* Direção de Arte */}
                                    <div>
                                        <label className="block text-[11px] lg:text-sm font-black text-rose-300/70 mb-3 uppercase tracking-widest">Estilo / Roupas (Opcional)</label>
                                        <input 
                                            type="text" 
                                            placeholder="Ex: Roupas de inverno, luz de estúdio..." 
                                            value={variationPrompt} 
                                            onChange={(e) => setVariationPrompt(e.target.value)} 
                                            className="w-full bg-[#050001]/80 border border-rose-500/30 rounded-2xl py-4 px-5 text-rose-100 text-sm lg:text-base neon-focus focus:outline-none placeholder-rose-300/40" 
                                        />
                                    </div>

                                    {/* Formato da Foto */}
                                    <div>
                                        <label className="block text-[11px] lg:text-sm font-black text-rose-300/70 mb-3 uppercase tracking-widest">Formato da Foto</label>
                                        <div className="grid grid-cols-2 gap-3">
                                            {['4:5', '9:16'].map(ratio => (
                                                <button 
                                                    key={ratio} 
                                                    onClick={() => setSelectedRatio(ratio)}
                                                    className={`py-4 rounded-2xl text-sm lg:text-base font-black transition-all duration-300 border cursor-pointer ${
                                                        selectedRatio === ratio 
                                                        ? 'bg-rose-600 border-rose-500 text-rose-50 shadow-[0_0_20px_rgba(225,29,72,0.6)] transform -translate-y-1' 
                                                        : 'bg-[#050001]/60 border-rose-500/20 text-rose-300/60 hover:bg-rose-950/60 hover:border-rose-500/40'
                                                    }`}
                                                >
                                                    {ratio === '4:5' ? '4:5 (Feed)' : '9:16 (Story)'}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Quantidade */}
                                    <div>
                                        <label className="block text-[11px] lg:text-sm font-black text-rose-300/70 mb-3 uppercase tracking-widest">Opções de Escolha</label>
                                        <div className="grid grid-cols-3 gap-3">
                                            {[2, 4, 6].map(n => (
                                                <button 
                                                    key={n} 
                                                    onClick={() => setNumberOfImages(n)}
                                                    className={`py-4 rounded-2xl text-sm lg:text-base font-black transition-all duration-300 border cursor-pointer ${
                                                        numberOfImages === n 
                                                        ? 'bg-rose-600 border-rose-500 text-rose-50 shadow-[0_0_20px_rgba(225,29,72,0.6)] transform -translate-y-1' 
                                                        : 'bg-[#050001]/60 border-rose-500/20 text-rose-300/60 hover:bg-rose-950/60 hover:border-rose-500/40'
                                                    }`}
                                                >
                                                    {n}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-10 pt-8 border-t border-rose-500/30">
                                    <button 
                                        onClick={handleGenerateClick} 
                                        disabled={!personImage || !productImage || !engineeredPrompt.trim() || isLoading}
                                        className="w-full bg-[#0a0003] border border-rose-500 text-rose-400 py-6 rounded-3xl font-black text-sm lg:text-base uppercase tracking-[0.2em] relative overflow-hidden neon-btn disabled:opacity-50 disabled:cursor-not-allowed group/btn cursor-pointer"
                                    >
                                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-rose-500/20 to-transparent -translate-x-full group-hover/btn:animate-[shimmer_1.5s_infinite]"></div>
                                        
                                        <div className="flex items-center justify-center gap-3 relative z-10">
                                            {isLoading ? (
                                                <><div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-rose-500"></div><span className="text-rose-300">{loadingMessage}</span></>
                                            ) : (
                                                <><IconSparkles /><span className="text-rose-100">Processar Máquina</span></>
                                            )}
                                        </div>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Resultados Dinâmicos */}
                    <div ref={resultsRef}>
                        {generatedImages.length > 0 && (
                            <div className="mt-20 pt-16 border-t border-rose-500/30 relative">
                                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-[1px] bg-gradient-to-r from-transparent via-rose-500 to-transparent shadow-[0_0_20px_rgba(225,29,72,0.8)]"></div>
                                
                                <div className="flex flex-col sm:flex-row items-center justify-between mb-10 gap-4">
                                    <h2 className="text-3xl lg:text-4xl font-black text-rose-100 tracking-tight flex items-center gap-3">
                                        Resultados <span className="text-rose-500 neon-text">8K</span>
                                    </h2>
                                    <button onClick={() => { setGeneratedImages([]); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="text-xs lg:text-sm font-bold text-rose-300/60 hover:text-rose-400 transition-colors uppercase tracking-widest flex items-center gap-2 cursor-pointer">
                                        <IconX /> Limpar Sessão
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-10">
                                    {generatedImages.map((img, index) => {
                                        if(img.status === 'success') {
                                            return <PhotoDisplay key={index} imageUrl={img.imageUrl} onZoom={setZoomedImage} onDownload={(r) => handleDownload(img.imageUrl, r)} onRegenerate={() => handleRegenerate(index)} caption={img.caption} captionLoading={img.captionLoading} onGenerateCaption={() => handleCaption(index)} onEdit={(t) => handleEdit(index, t)} />;
                                        } else if (img.status === 'failed') {
                                            return <ErrorCard key={index} onRegenerate={() => handleRegenerate(index)} />;
                                        } else {
                                            return <LoadingCard key={index} text={img.loadingText} />;
                                        }
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
};

const LoadingCard = ({ text }: { text: string }) => (
    <div className="glass-card rounded-[2rem] relative aspect-[3/4] border border-rose-500/30 overflow-hidden shadow-[0_0_30px_rgba(225,29,72,0.2)]">
        <div className="absolute inset-0 bg-gradient-to-tr from-rose-950/60 via-[#050001] to-pink-950/60 animate-pulse"></div>
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <div className="relative mb-6">
                <div className="absolute inset-0 bg-rose-500 blur-[20px] opacity-60 rounded-full animate-pulse"></div>
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-rose-500 relative z-10"></div>
            </div>
            <span className="text-rose-300/90 text-[10px] font-black tracking-[0.2em] uppercase">{text}</span>
        </div>
    </div>
);

const ErrorCard = ({ onRegenerate }: { onRegenerate: () => void }) => (
    <div className="glass-card rounded-[2rem] aspect-[3/4] border border-red-500/40 flex flex-col items-center justify-center p-8 text-center shadow-[0_0_30px_rgba(220,38,38,0.2)]">
        <div className="w-16 h-16 rounded-full bg-red-950/50 text-red-500 border border-red-500/30 flex items-center justify-center mb-6 shadow-[0_0_20px_rgba(220,38,38,0.4)]">
            <IconX />
        </div>
        <p className="text-red-400 mb-8 font-medium text-sm lg:text-base">Falha ao decodificar matriz de imagem.</p>
        <button onClick={onRegenerate} className="px-6 py-3 bg-red-950 text-red-400 border border-red-500/60 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-red-900 hover:text-rose-100 hover:shadow-[0_0_20px_rgba(220,38,38,0.6)] transition-all cursor-pointer lg:text-sm">
            Reprocessar
        </button>
    </div>
);

export default AmorEmFocoApp;
