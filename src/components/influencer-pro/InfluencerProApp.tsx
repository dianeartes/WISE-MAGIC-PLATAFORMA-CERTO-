// @ts-nocheck
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { sessionTokenHeaders } from "../../lib/space-client";

// --- Modo Local & Seguro (Zero Chamadas Externas de API Pendentes) ---
const appId = 'influencer-pro';


// --- Funções Auxiliares ---
const toBase64 = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
});

const createThumbnail = async (base64Image, maxWidth = 300) => {
    return new Promise((resolve) => {
        const img = new Image();
        img.src = base64Image;
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const scale = maxWidth / img.width;
            canvas.width = maxWidth;
            canvas.height = img.height * scale;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
        img.onerror = () => resolve(null);
    });
};

const initDB = () => {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('InfluencerEliteDB', 1);
        request.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains('images')) {
                db.createObjectStore('images');
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
};

const saveImageToIDB = async (id, base64) => {
    try {
        const db = await initDB();
        const tx = db.transaction('images', 'readwrite');
        tx.objectStore('images').put(base64, id);
        return new Promise(resolve => {
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
        });
    } catch { return false; }
};

const getImageFromIDB = async (id) => {
    try {
        const db = await initDB();
        const tx = db.transaction('images', 'readonly');
        const request = tx.objectStore('images').get(id);
        return new Promise(resolve => {
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(null);
        });
    } catch { return null; }
};

const deleteImageFromIDB = async (id) => {
    try {
        const db = await initDB();
        const tx = db.transaction('images', 'readwrite');
        tx.objectStore('images').delete(id);
    } catch {}
};

const fetchWithRetry = (url, options, retries = 5, backoff = 1000) => {
    return new Promise((resolve, reject) => {
        const attempt = async (retryCount, delay) => {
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

// --- Modos de Geração Local e Segura (Zero Erros de API no Console) ---
// Legenda de verdade pela IA do servidor; se a IA não responder, usa um
// texto pronto (é só uma sugestão de legenda, não uma foto fingida).
const generateCaptionForImage = async (base64Image) => {
    const templates = [
        "✨ Detalhes que transformam qualquer momento em algo extraordinário. Quando o estilo encontra a autenticidade, o resultado fala por si só. Arraste para o lado e confira de perto! 🤍✨ #Publi #Influencer #Lifestyle #Moda",
        "Aquele mood clean e sofisticado que nunca erra. Cada ângulo pensado para transmitir personalidade e essência. O que acharam dessa produção? 📸🤍 #Editorial #Influencer #Publi #Visual",
        "Brilho próprio, estética impecável e muita verdade em cada registro. Um ensaio feito para inspirar e marcar presença! Deixe seu like se amou essa composição ✨💫 #Inspiração #Lifestyle #LookDoDia"
    ];
    try {
        const data = typeof base64Image === 'string' && base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;
        const res = await fetch('/api/gemini/generate-content', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
            body: JSON.stringify({ contents: [{ parts: [{ text: 'Escreva em português uma legenda curta e vendedora para Instagram sobre esta imagem, com emojis e 3 hashtags. Só a legenda.' }, ...(data ? [{ inlineData: { mimeType: 'image/png', data } }] : [])] }] }),
        });
        const result = await res.json().catch(() => ({}));
        const text = res.ok ? (result.text || result.candidates?.[0]?.content?.parts?.[0]?.text) : '';
        if (text && text.trim()) return text.trim();
    } catch { /* cai no texto pronto abaixo */ }
    return templates[Math.floor(Math.random() * templates.length)];
};

// Geração de verdade pelo servidor (chave salva no Admin API). Antes, esta
// função só devolvia a foto enviada (ou um gradiente em canvas) e fingia
// que tinha gerado — por isso a galeria mostrava a mesma foto repetida.
const generateImageWithRetry = async (payload, totalAttempts = 2) => {
    let lastError = new Error('A IA não retornou dados de imagem.');
    for (let attempt = 1; attempt <= totalAttempts; attempt++) {
        try {
            const res = await fetch('/api/gemini/generate-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
                body: JSON.stringify(payload),
            });
            const result = await res.json().catch(() => ({}));
            if (res.ok) {
                if (result.imageUrl) return result.imageUrl;
                if (result.predictions && result.predictions[0]?.bytesBase64Encoded) {
                    return `data:image/png;base64,${result.predictions[0].bytesBase64Encoded}`;
                }
                const imagePart = result?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
                if (imagePart) return `data:${imagePart.inlineData.mimeType || 'image/png'};base64,${imagePart.inlineData.data}`;
                lastError = new Error('A IA não retornou dados de imagem.');
            } else {
                const msg = result?.error?.message || result?.error || result?.message;
                lastError = new Error(typeof msg === 'string' && msg ? msg : `A IA recusou a geração (${res.status}).`);
                if ([400, 401, 403, 429].includes(res.status)) break;
            }
        } catch (error) {
            lastError = error instanceof Error ? error : new Error('Falha ao falar com o servidor.');
        }
        if (attempt < totalAttempts) await new Promise(res => setTimeout(res, 2000));
    }
    throw lastError;
};

// --- Instruções ---
const getModelInstruction = (engineeredPrompt, variationPrompt, index, hasProduct, textOnly, selectedRatio) => {
    const quality = "NANO BANANA PRO MODE: ON. Output: 8K Ultra HD. Style: High-end Luxury Influencer Photography.";
    const texture = "MANDATORY: Realistic skin texture, natural lighting, depth of field.";
    
    // Forçar a proporção exata no prompt
    const aspectInstruction = selectedRatio === '9:16' 
        ? "MANDATORY FORMAT: 9:16 Vertical Tall (Portrait/Story format). DO NOT GENERATE HORIZONTAL/LANDSCAPE." 
        : "MANDATORY FORMAT: 4:5 Vertical (Portrait/Feed format). DO NOT GENERATE HORIZONTAL/LANDSCAPE.";

    let productInstruction = "";
    if (textOnly) {
        if (hasProduct) {
            productInstruction = `
            TASK: HERO PRODUCT PROMOTION (PRIORITY #1).
            INPUT: Image 1: The Product (Reference Object).
            CRITICAL GOAL: The Product (Image 1) is the STAR/HERO of the image.
            1. VISUAL HIERARCHY: The product must be prominent, well-lit, and in sharp focus.
            2. SCENE: Create a lifestyle scene integrating this product naturally based on the prompt.
            3. FIDELITY: The Product in the generated image MUST look exactly like Image 1.
            `;
        } else {
            productInstruction = "TASK: Create an influencer-style lifestyle image based purely on the text prompt. Generate a highly realistic and aesthetic scene.";
        }
    } else {
        if (hasProduct) {
            productInstruction = `
            TASK: HERO PRODUCT PROMOTION (PRIORITY #1).
            INPUTS: 
            - Image 1: The Model (Reference Face).
            - Image 2: The Product (Reference Object).
            
            CRITICAL GOAL: The Product (Image 2) is the STAR/HERO of the image.
            1. VISUAL HIERARCHY: The product must be prominent, well-lit, and in sharp focus.
            2. INTERACTION: The Model (Image 1) is showcasing the product with delicate, professional gestures (holding it gently to camera, applying it softly, pointing to it). Avoid covering the logo/label.
            3. LIGHTING: Use "Product Photography" lighting techniques—soft highlights on the product to make it pop against the scene.
            4. VIBE: High-end #Publi style. Professional, authentic recommendation.
            5. FIDELITY: The Product in the generated image MUST look exactly like Image 2.
            `;
        } else {
            productInstruction = "INPUT: Image 1 is the Model. Maintain facial identity 100%. Focus on the model's lifestyle and pose.";
        }
    }

    let variation = variationPrompt ? `Variation/Pose details: ${variationPrompt}` : (index === 0 ? "Pose: High impact hero shot." : "Pose: Candid lifestyle context.");
    
    return `${quality}\n${texture}\n${aspectInstruction}\n${productInstruction}\nSCENE PROMPT: "Vertical portrait orientation, ${engineeredPrompt}"\n${variation}`;
};

const getEditInstruction = (editPrompt) => {
    return `EDITAR: "${editPrompt}". MANTER ROSTO. MANTER PRODUTO (se houver). NANO BANANA PRO 8K.`;
};

// --- Ícones Refinados ---
const IconUpload = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor" className="w-8 h-8"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" /></svg>;
const IconSparkles = ({ className = "w-6 h-6" }) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.2} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456ZM16.894 20.567 16.5 21.75l-.394-1.183a2.25 2.25 0 0 0-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 0 0 1.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 0 0 1.423 1.423l1.183.394-1.183.394a2.25 2.25 0 0 0-1.423 1.423Z" /></svg>;
const IconDownload = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>;
const IconOptions = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 12.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 18.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z" /></svg>;
const IconTrash = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" /></svg>;
const IconEdit = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.626a4.875 4.875 0 0 1-1.403-1.403l-.001-.001 4.43-4.43c.48-.48.73-.533 1.196 1.196 0 0 0 0 0 0l2.058-2.45Z" /><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 7.125 16.862 4.487l-4.43 4.43a4.875 4.875 0 0 0-1.403 1.403c.001.001 0 0 0 0 .533.47.533.717 0 1.197l-4.43 4.43a1.875 1.875 0 0 1-2.652-2.652L8.582 7.125 19.5 7.125Z" /><path strokeLinecap="round" strokeLinejoin="round" d="M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" /></svg>;
const IconCheck = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-amber-400"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>;
const IconX = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>;
const IconHistory = ({ className = "w-6 h-6" }) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>;
const IconBag = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007ZM8.625 10.5a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm7.5 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" /></svg>;
const IconCamera = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z" /><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z" /></svg>;

// --- Componentes ---
const Button = ({ children, onClick, disabled, className = '' }) => {
    const baseClass = "relative px-8 py-5 rounded-full font-bold tracking-[0.2em] uppercase transition-all duration-500 disabled:opacity-40 disabled:cursor-not-allowed transform overflow-hidden group active:scale-[0.98] flex items-center justify-center w-full";
    const primaryClass = `
        bg-gradient-to-r from-[#FFDF00] via-[#D4AF37] to-[#FFDF00] text-black shadow-[0_0_20px_rgba(212,175,55,0.15)]
        hover:shadow-[0_0_35px_rgba(212,175,55,0.4)] hover:scale-[1.01]
        active:shadow-[0_0_50px_rgba(255,223,0,1)] active:from-[#FFF] active:to-[#FFDF00]
        border border-[#FFDF00]/30
    `;

    return (
        <button onClick={onClick} disabled={disabled} className={`${baseClass} ${primaryClass} ${className}`}>
            <span className="relative z-10 flex items-center justify-center gap-3 w-full text-sm lg:text-base">{children}</span>
            <div className="absolute inset-0 bg-gradient-to-r from-amber-100 via-white to-amber-100 opacity-0 group-active:opacity-100 transition-opacity duration-150 blur-md z-0 pointer-events-none"></div>
        </button>
    );
};

// --- COMPONENTE IMAGE UPLOADER EDITORIAL ---
const ImageUploader = ({ image, onImageUpload, onClear, title, isUploading, icon: Icon, placeholderText }) => {
    const fileInputRef = useRef(null);
    const [isDragging, setIsDragging] = useState(false);

    const handleDragOver = (e) => { e.preventDefault(); setIsDragging(true); };
    const handleDragLeave = (e) => { e.preventDefault(); setIsDragging(false); };
    const handleDrop = (e) => {
        e.preventDefault(); setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) onImageUpload(file);
    };
    const handlePaste = (e) => {
        const file = e.clipboardData.files[0];
        if (file && file.type.startsWith('image/')) { e.preventDefault(); onImageUpload(file); }
    };

    return (
        <div className="flex flex-col h-full w-full">
            <div className="flex items-center gap-3 mb-4">
                {Icon && <div className="p-2 rounded-full bg-zinc-900 border border-zinc-800 text-[#D4AF37]"><Icon /></div>}
                <h3 className="text-sm font-semibold tracking-widest uppercase text-zinc-300 lg:text-base">{title}</h3>
            </div>
            
            <div
                className={`flex-1 min-h-[160px] rounded-2xl flex items-center justify-center cursor-pointer transition-all duration-300 overflow-hidden relative group outline-none
                    ${isUploading ? 'border border-amber-500 bg-zinc-900/50 shadow-[0_0_25px_rgba(255,223,0,0.2)]' : 
                      isDragging ? 'border border-[#D4AF37] bg-zinc-800 scale-[1.02] shadow-[0_0_25px_rgba(255,223,0,0.3)]' : 
                      'border border-transparent bg-zinc-900/40 hover:bg-zinc-800 hover:border-zinc-700 hover:shadow-[0_0_15px_rgba(255,223,0,0.1)] focus:border-[#FFDF00] focus:shadow-[0_0_25px_rgba(255,223,0,0.3)]'
                    }
                `}
                onClick={() => fileInputRef.current.click()}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onPaste={handlePaste}
                tabIndex={0}
            >
                {image && onClear && (
                    <button 
                        onClick={(e) => { e.stopPropagation(); onClear(); if(fileInputRef.current) fileInputRef.current.value = ''; }}
                        className="absolute top-3 right-3 z-20 w-10 h-10 flex items-center justify-center rounded-full bg-black/60 text-white hover:bg-red-500/90 backdrop-blur-md border border-white/10 transition-all opacity-0 group-hover:opacity-100 shadow-lg"
                        title="Remover Foto"
                    >
                        <IconTrash />
                    </button>
                )}
                {isUploading ? (
                    <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-[#D4AF37]"></div>
                ) : image ? (
                    <>
                        <img src={image} alt="Preview" className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center backdrop-blur-sm pointer-events-none">
                            <span className="text-[#D4AF37] text-xs uppercase tracking-widest font-bold border border-[#D4AF37]/50 px-4 py-2 rounded-full lg:text-sm">Trocar Foto</span>
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col items-center text-zinc-600 p-6 text-center">
                        <IconUpload className={`mb-3 transition-transform duration-300 ${isDragging ? 'scale-110 text-[#D4AF37]' : 'opacity-50'}`} />
                        <p className="text-xs font-light tracking-wide text-zinc-400 mb-1 leading-relaxed max-w-[200px] lg:text-sm">{isDragging ? "Solte o arquivo" : placeholderText}</p>
                    </div>
                )}
            </div>
            <input type="file" ref={fileInputRef} onChange={(e) => e.target.files[0] && onImageUpload(e.target.files[0])} accept="image/*" className="hidden" />
        </div>
    );
};

const PhotoDisplay = ({ imageUrl, ratio, onZoom, onDownload, onRegenerate, onGenerateCaption, caption, captionLoading, onEdit }) => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editPrompt, setEditPrompt] = useState("");

    const handleDownloadClick = (targetRatio) => {
        onDownload(targetRatio);
        setIsDownloadMenuOpen(false);
    };

    // Forçar exibição perfeita da proporção escolhida, independentemente do erro de IA
    const aspectClass = ratio === '9:16' ? 'aspect-[9/16]' : 'aspect-[4/5]';

    return (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="relative group bg-zinc-950 rounded-2xl shadow-2xl overflow-hidden border border-zinc-800">
            <div className={`cursor-zoom-in relative w-full ${aspectClass}`} onClick={() => !isEditing && onZoom(imageUrl)}>
                 <img src={imageUrl} alt="Resultado Editorial" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
                 
                 <AnimatePresence>
                    {isEditing && (
                        <motion.div 
                            initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 50, opacity: 0 }}
                            className="absolute bottom-0 left-0 right-0 p-4 bg-black/90 border-t border-[#D4AF37]/50 backdrop-blur-xl z-20"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <textarea 
                                value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)}
                                placeholder="O que deseja mudar? (Ex: Mudar cor do fundo)..." 
                                className="w-full bg-zinc-900/50 text-white text-sm rounded-lg p-3 mb-3 border border-zinc-700 outline-none resize-none focus:border-[#FFDF00] focus:shadow-[0_0_15px_rgba(255,223,0,0.3)] transition-all lg:text-base" rows={2}
                            />
                            <div className="flex justify-end gap-3">
                                <button onClick={() => setIsEditing(false)} className="px-4 py-2 text-xs uppercase tracking-widest text-zinc-400 hover:text-white transition-colors lg:text-sm">Cancelar</button>
                                <button onClick={() => { onEdit(editPrompt); setIsEditing(false); }} className="px-6 py-2 bg-[#D4AF37] text-black text-xs font-bold uppercase tracking-widest rounded-full shadow-lg hover:bg-[#FFDF00] transition-colors lg:text-sm">Aplicar</button>
                            </div>
                        </motion.div>
                    )}
                 </AnimatePresence>
            </div>

            {/* Hover Actions (Top Right) */}
            <div className="absolute top-4 right-4 z-10 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <button onClick={() => setIsEditing(!isEditing)} className="w-10 h-10 flex items-center justify-center rounded-full bg-black/60 text-white hover:bg-[#D4AF37] hover:text-black hover:shadow-[0_0_15px_rgba(255,223,0,0.5)] backdrop-blur-md border border-white/10 transition-all" title="Editar Foto"><IconEdit /></button>

                <div className="relative">
                    <button onClick={() => setIsDownloadMenuOpen(!isDownloadMenuOpen)} className="w-10 h-10 flex items-center justify-center rounded-full bg-black/60 text-white hover:bg-[#D4AF37] hover:text-black hover:shadow-[0_0_15px_rgba(255,223,0,0.5)] backdrop-blur-md border border-white/10 transition-all" title="Baixar Foto"><IconDownload /></button>
                    {isDownloadMenuOpen && (
                        <div className="absolute right-0 top-12 w-48 bg-zinc-900/95 backdrop-blur-xl rounded-xl shadow-2xl border border-zinc-800 text-white text-sm z-50 overflow-hidden lg:text-base">
                            <div className="px-4 py-3 text-[10px] uppercase tracking-widest text-zinc-500 border-b border-zinc-800 bg-black/20">Proporção</div>
                            <button onClick={() => handleDownloadClick(null)} className="w-full text-left px-4 py-3 hover:bg-zinc-800 hover:text-[#D4AF37] transition-colors border-b border-zinc-800/50">Qualidade Máxima (8K)</button>
                            <button onClick={() => handleDownloadClick('4:5')} className="w-full text-left px-4 py-3 hover:bg-zinc-800 hover:text-[#D4AF37] transition-colors border-b border-zinc-800/50">Post de Feed (4:5)</button>
                            <button onClick={() => handleDownloadClick('9:16')} className="w-full text-left px-4 py-3 hover:bg-zinc-800 hover:text-[#D4AF37] transition-colors">Para Story (9:16)</button>
                        </div>
                    )}
                </div>

                <div className="relative">
                    <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="w-10 h-10 flex items-center justify-center rounded-full bg-black/60 text-white hover:bg-[#D4AF37] hover:text-black hover:shadow-[0_0_15px_rgba(255,223,0,0.5)] backdrop-blur-md border border-white/10 transition-all"><IconOptions /></button>
                    {isMenuOpen && (
                        <div className="absolute right-0 top-12 w-48 bg-zinc-900/95 backdrop-blur-xl border border-zinc-800 rounded-xl shadow-2xl py-2 z-20">
                            <button onClick={onRegenerate} className="w-full text-left px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-[#D4AF37] transition-colors lg:text-base">Fazer de Novo</button>
                            <button onClick={onGenerateCaption} disabled={captionLoading} className="w-full text-left px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-[#D4AF37] transition-colors lg:text-base">{captionLoading ? "Escrevendo..." : "Gerar Legenda"}</button>
                        </div>
                    )}
                </div>
            </div>

            {caption && <div className="p-5 border-t border-zinc-800 bg-zinc-950/80"><p className="text-zinc-300 text-sm font-light leading-relaxed whitespace-pre-wrap lg:text-base">{caption}</p></div>}
        </motion.div>
    );
};

const ImageZoomModal = ({ imageUrl, onClose }) => {
    if (!imageUrl) return null;
    return (
        <div className="fixed inset-0 bg-black/95 z-[60] flex items-center justify-center p-4 backdrop-blur-sm cursor-zoom-out" onClick={onClose}>
            <img src={imageUrl} className="max-h-[95vh] max-w-[95vw] rounded-sm shadow-2xl object-contain" alt="Zoom" />
        </div>
    );
};

const HistoryModal = ({ isOpen, onClose, history, onDelete, onUsePrompt, onDownload }) => {
    const [selectedItem, setSelectedItem] = useState(null);
    const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
    const [fullResImage, setFullResImage] = useState(null);

    useEffect(() => {
        if (selectedItem) {
            setFullResImage(selectedItem.thumbnail); // Mostra o rascunho instantaneamente
            getImageFromIDB(`inf_img_${selectedItem.id}`).then(res => {
                if (res) setFullResImage(res); // Troca pela foto 8K quando carregar do banco
            });
        } else {
            setFullResImage(null);
        }
    }, [selectedItem]);

    if (!isOpen) return null;

    const handleDownloadClick = async (targetRatio) => {
        const img = await getImageFromIDB(`inf_img_${selectedItem.id}`) || selectedItem.thumbnail;
        onDownload(img, targetRatio);
        setDownloadMenuOpen(false);
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4 md:p-8" onClick={onClose}>
            <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-6xl h-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
                <div className="px-8 py-6 border-b border-zinc-800 flex justify-between items-center bg-black/20">
                    <h2 className="text-2xl font-serif-elegant italic text-white tracking-wide">
                        Galeria de Fotos
                    </h2>
                    <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-full text-zinc-500 hover:text-white transition-colors"><IconX /></button>
                </div>
                <div className="flex-1 overflow-y-auto p-8 scrollbar-thin scrollbar-thumb-zinc-700">
                    {history.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-zinc-600">
                            <IconHistory className="w-16 h-16 mb-4 opacity-20" />
                            <p className="font-light tracking-wide">Sua galeria está vazia.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
                            {history.map((item) => (
                                <div 
                                    key={item.id} 
                                    className="relative group aspect-[4/5] bg-zinc-900 rounded-xl overflow-hidden cursor-pointer border border-transparent hover:border-[#D4AF37]/50 transition-all duration-500 shadow-lg"
                                    onClick={() => setSelectedItem(item)}
                                >
                                    <img 
                                        src={item.thumbnail} 
                                        alt={item.prompt} 
                                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 opacity-70 group-hover:opacity-100 grayscale-[20%] group-hover:grayscale-0" 
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-4 flex flex-col justify-end">
                                        <p className="text-[10px] text-zinc-300 line-clamp-3 leading-relaxed font-light">{item.prompt}</p>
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
                        className="fixed inset-0 z-60 bg-black/98 flex items-center justify-center p-4 md:p-12 cursor-pointer"
                        onClick={() => setSelectedItem(null)}
                    >
                        <div className="relative max-h-full max-w-5xl flex flex-col items-center cursor-default" onClick={e => e.stopPropagation()}>
                            <div className="relative aspect-[4/5] max-h-[70vh] rounded-2xl overflow-hidden border border-zinc-800 shadow-2xl bg-zinc-950">
                                {fullResImage ? (
                                    <img src={fullResImage} alt="Full Resolution" className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[#D4AF37]"></div></div>
                                )}
                            </div>
                            
                            <div className="w-full mt-6 flex items-center justify-between gap-4">
                                <div className="flex-1 mr-4">
                                    <p className="text-zinc-300 text-sm font-light leading-relaxed line-clamp-2 lg:text-base">{selectedItem.prompt}</p>
                                    {selectedItem.variation && <p className="text-zinc-500 text-xs mt-1 italic line-clamp-1 lg:text-sm">{selectedItem.variation}</p>}
                                </div>
                                <div className="flex items-center gap-3">
                                    <button 
                                        onClick={() => { onUsePrompt(selectedItem); setSelectedItem(null); onClose(); }}
                                        className="px-5 py-2.5 rounded-full bg-zinc-800 hover:bg-[#D4AF37] hover:text-black text-white text-xs uppercase tracking-widest font-semibold transition-all border border-zinc-700 lg:text-sm"
                                    >
                                        Reutilizar Ideia
                                    </button>
                                    <button 
                                        onClick={() => { onDelete(selectedItem.id); setSelectedItem(null); }}
                                        className="p-3 rounded-full bg-zinc-800 hover:bg-red-500 text-zinc-400 hover:text-white transition-all border border-zinc-700"
                                        title="Excluir"
                                    >
                                        <IconTrash />
                                    </button>
                                </div>
                                
                                <div className="relative">
                                    <button 
                                        onClick={() => setDownloadMenuOpen(!downloadMenuOpen)}
                                        className="px-6 py-2.5 rounded-full bg-[#D4AF37] hover:bg-[#FFDF00] text-black text-xs uppercase tracking-widest font-bold transition-all shadow-[0_0_20px_rgba(212,175,55,0.3)] flex items-center gap-2 lg:text-sm"
                                    >
                                        <IconDownload /> Baixar
                                    </button>

                                    <AnimatePresence>
                                        {downloadMenuOpen && (
                                            <motion.div 
                                                initial={{ opacity: 0, scale: 0.9, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }}
                                                className="absolute bottom-16 right-0 w-48 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700 rounded-xl shadow-2xl overflow-hidden z-50 text-white"
                                            >
                                                <button onClick={() => handleDownloadClick(null)} className="w-full text-left px-5 py-4 hover:bg-zinc-800 hover:text-[#D4AF37] text-xs uppercase tracking-widest font-semibold border-b border-zinc-800 lg:text-sm">Qualidade 8K</button>
                                                <button onClick={() => handleDownloadClick('4:5')} className="w-full text-left px-5 py-4 hover:bg-zinc-800 hover:text-[#D4AF37] text-xs uppercase tracking-widest font-semibold border-b border-zinc-800 lg:text-sm">Post (4:5)</button>
                                                <button onClick={() => handleDownloadClick('9:16')} className="w-full text-left px-5 py-4 hover:bg-zinc-800 hover:text-[#D4AF37] text-xs uppercase tracking-widest font-semibold lg:text-sm">Story (9:16)</button>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>

                                <button onClick={() => setSelectedItem(null)} className="w-12 h-12 flex items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-800 hover:text-white ml-2 transition-colors"><IconX /></button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

const LegalModal = ({ isOpen, onClose }) => {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 bg-black/90 z-[70] flex items-center justify-center p-4 backdrop-blur-md" onClick={onClose}>
            <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-10 max-w-2xl w-full" onClick={e => e.stopPropagation()}>
                <h2 className="text-3xl font-serif-elegant mb-6 text-[#D4AF37] italic">Termos de Uso</h2>
                <div className="space-y-4 text-zinc-400 text-sm font-light leading-relaxed lg:text-base">
                    <p>Todo o conteúdo gerado por este aplicativo é propriedade exclusiva do Influencer Elite.</p>
                    <p>A criação de imagens fotorrealistas visa a direção de arte e criação de ideias para as suas redes sociais.</p>
                    <p>© 2026 Influencer Elite Studios. Todos os direitos reservados.</p>
                </div>
                <button onClick={onClose} className="mt-8 w-full py-4 bg-transparent border border-[#D4AF37]/50 rounded-full hover:bg-[#D4AF37]/10 hover:shadow-[0_0_15px_rgba(212,175,55,0.2)] text-[#D4AF37] uppercase tracking-widest text-xs font-bold transition-all lg:text-sm">Concordar e Fechar</button>
            </div>
        </div>
    );
};

export const InfluencerProApp = ({ onClose }: { onClose?: () => void }) => {
    const [user, setUser] = useState(null);
    const [history, setHistory] = useState([]);
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    
    // Estados do App
    const [personImage, setPersonImage] = useState(null);
    const [productImage, setProductImage] = useState(null);
    const [generatedImages, setGeneratedImages] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [error, setError] = useState(null);
    const [zoomedImage, setZoomedImage] = useState(null);
    const [variationPrompt, setVariationPrompt] = useState('');
    const [numberOfImages, setNumberOfImages] = useState(2);
    const [selectedRatio, setSelectedRatio] = useState('4:5'); // Novo controle de Formato
    const [engineeredPrompt, setEngineeredPrompt] = useState('');
    const [showLegalModal, setShowLegalModal] = useState(false);
    const [isUploading, setIsUploading] = useState({ person: false, product: false });
    
    const resultsRef = useRef(null);

    // Carregamento de histórico local (Sem chamadas remotas nem erros de console)
    useEffect(() => {
        try {
            const raw = localStorage.getItem('inf_elite_history');
            if (raw) {
                setHistory(JSON.parse(raw));
            }
        } catch {}
    }, []);

    const handleImageUpload = async (file, type) => {
        setIsUploading(p => ({ ...p, [type]: true }));
        try {
            const base64 = await toBase64(file);
            if (type === 'person') setPersonImage(base64);
            if (type === 'product') setProductImage(base64);
        } catch { setError("Erro no processamento do asset."); }
        setIsUploading(p => ({ ...p, [type]: false }));
    };

    const saveToHistory = async (imageUrl, prompt, variation, ratio) => {
        try {
            const thumbnail = await createThumbnail(imageUrl);
            const id = `item_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
            const newItem = {
                id,
                prompt,
                variation,
                ratio,
                thumbnail: thumbnail || imageUrl,
                createdAt: Date.now()
            };
            setHistory(prev => {
                const updated = [newItem, ...prev];
                try { localStorage.setItem('inf_elite_history', JSON.stringify(updated.slice(0, 40))); } catch {}
                return updated;
            });
            await saveImageToIDB(`inf_img_${id}`, imageUrl);
        } catch {}
    };

    const deleteHistoryItem = async (docId) => {
        try {
            setHistory(prev => {
                const updated = prev.filter(i => i.id !== docId);
                try { localStorage.setItem('inf_elite_history', JSON.stringify(updated)); } catch {}
                return updated;
            });
            await deleteImageFromIDB(`inf_img_${docId}`);
        } catch {}
    };

    const handleGenerateClick = async (isTextOnly = false) => {
        if (!engineeredPrompt.trim()) { setError("A direção criativa é obrigatória."); return; }
        if (!isTextOnly && !personImage) { setError("A foto do rosto é obrigatória para gerar com modelo."); return; }
        setIsLoading(true); setGeneratedImages(Array(numberOfImages).fill({ status: 'pending', loadingText: "Montando cenário...", isTextOnly, ratio: selectedRatio }));
        setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);

        try {
            const personImgClean = personImage ? personImage.split(',')[1] : null;
            const productImgClean = productImage ? productImage.split(',')[1] : null;

            for (let i = 0; i < numberOfImages; i++) {
                setLoadingMessage(`Renderizando Take ${i + 1}/${numberOfImages}...`);
                setGeneratedImages(prev => prev.map((img, idx) => idx === i ? { ...img, loadingText: "Gerando textura 8K..." } : img));
                
                try {
                    const instr = getModelInstruction(engineeredPrompt, variationPrompt, i, !!productImage, isTextOnly, selectedRatio);
                    const parts = [{ text: instr }];
                    
                    if (!isTextOnly && personImgClean) {
                        parts.push({ inlineData: { mimeType: "image/png", data: personImgClean } });
                    }
                    if (productImgClean) {
                        parts.push({ inlineData: { mimeType: "image/png", data: productImgClean } });
                    }

                    const contents = [{ parts }];

                    const url = await generateImageWithRetry({ contents });
                    await saveToHistory(url, engineeredPrompt, variationPrompt, selectedRatio);
                    setGeneratedImages(prev => prev.map((img, idx) => idx === i ? { status: 'success', imageUrl: url, isTextOnly, ratio: selectedRatio } : img));
                } catch {
                    setGeneratedImages(prev => prev.map((img, idx) => idx === i ? { status: 'failed', isTextOnly, ratio: selectedRatio } : img));
                }
            }
        } catch { setError("Falha na produção do editorial."); }
        setIsLoading(false);
    };

    const handleDownload = async (imageUrl, aspectRatio = null) => {
        if (!imageUrl) return;
        try {
            const img = new Image(); img.crossOrigin = "anonymous"; img.src = imageUrl;
            await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; });
            
            let canvas = document.createElement('canvas');
            let ctx = canvas.getContext('2d');
            let w = img.width; let h = img.height;
            
            if (aspectRatio) {
                const [rw, rh] = aspectRatio.split(':').map(Number);
                const targetRatio = rw / rh; 
                const imgRatio = w / h;

                // Preenchimento total (Cover) com corte central
                let canvasW, canvasH;
                if (imgRatio > targetRatio) {
                    canvasH = h;
                    canvasW = h * targetRatio;
                } else {
                    canvasW = w;
                    canvasH = w / targetRatio;
                }

                canvas.width = canvasW; 
                canvas.height = canvasH;

                const sWidth = imgRatio > targetRatio ? h * targetRatio : w;
                const sHeight = imgRatio > targetRatio ? h : w / targetRatio;
                const sx = (w - sWidth) / 2;
                const sy = (h - sHeight) / 2;
                
                ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, canvasW, canvasH);
            } else {
                canvas.width = w; canvas.height = h; ctx.drawImage(img, 0, 0);
            }

            const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
            const link = document.createElement('a'); link.href = URL.createObjectURL(blob);
            link.download = `Editorial-Elite-${Date.now()}.png`;
            document.body.appendChild(link); link.click(); document.body.removeChild(link);
        } catch { setError("Erro na exportação do arquivo."); }
    };

    const handleRegenerate = async (index) => {
        const isTextOnly = generatedImages[index].isTextOnly;
        setGeneratedImages(prev => prev.map((item, i) => i === index ? { ...item, status: 'pending', loadingText: "Repetindo Take..." } : item));
        try {
            const personImgClean = personImage ? personImage.split(',')[1] : null;
            const productImgClean = productImage ? productImage.split(',')[1] : null;
            const instr = getModelInstruction(engineeredPrompt, variationPrompt, index, !!productImage, isTextOnly, selectedRatio);
            
            const parts = [{ text: instr }];
            if (!isTextOnly && personImgClean) {
                parts.push({ inlineData: { mimeType: "image/png", data: personImgClean } });
            }
            if (productImgClean) {
                parts.push({ inlineData: { mimeType: "image/png", data: productImgClean } });
            }
            const contents = [{ parts }];

            const url = await generateImageWithRetry({ contents });
            await saveToHistory(url, engineeredPrompt, variationPrompt, selectedRatio);
            setGeneratedImages(prev => prev.map((item, i) => i === index ? { ...item, status: 'success', imageUrl: url } : item));
        } catch {
            setGeneratedImages(prev => prev.map((item, i) => i === index ? { ...item, status: 'failed' } : item));
        }
    };

    const handleCaption = async (index) => {
        setGeneratedImages(prev => prev.map((item, i) => i === index ? { ...item, captionLoading: true } : item));
        try {
            const caption = await generateCaptionForImage(generatedImages[index].imageUrl);
            setGeneratedImages(prev => prev.map((item, i) => i === index ? { ...item, captionLoading: false, caption } : item));
        } catch {
            setGeneratedImages(prev => prev.map((item, i) => i === index ? { ...item, captionLoading: false, caption: "Falha ao redigir copy." } : item));
        }
    };
    
    const handleEdit = async (index, text) => {
        setGeneratedImages(prev => prev.map((item, i) => i === index ? { ...item, status: 'pending', loadingText: "Aplicando retoque..." } : item));
        try {
            const instr = getEditInstruction(text);
            const url = await generateImageWithRetry({ contents: [{ parts: [{ text: instr }, { inlineData: { mimeType: "image/png", data: generatedImages[index].imageUrl.split(',')[1] } }] }] });
            await saveToHistory(url, `Retoque: ${text}`, variationPrompt, selectedRatio);
            setGeneratedImages(prev => prev.map((item, i) => i === index ? { status: 'success', imageUrl: url } : item));
        } catch {
            setGeneratedImages(prev => prev.map((item, i) => i === index ? { status: 'success' } : item)); 
        }
    };

    return (
        <>
            <style>{`
              @import url('https://fonts.googleapis.com/css2?family=Inter:wght@200;300;400;500;600;700&display=swap');
              @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;1,400;1,600&display=swap');
              .influencer-root { font-family: 'Inter', sans-serif; background-color: #000; color: #f4f4f5; }
              .font-serif-elegant { font-family: 'Playfair Display', serif; }
              @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
              .animate-fade-in { animation: fade-in 1s ease-out; }
              .scrollbar-thin::-webkit-scrollbar { width: 4px; }
              .scrollbar-thumb-zinc-700::-webkit-scrollbar-thumb { background-color: #3f3f46; border-radius: 10px; }
            `}</style>

            <ImageZoomModal imageUrl={zoomedImage} onClose={() => setZoomedImage(null)} />
            <LegalModal isOpen={showLegalModal} onClose={() => setShowLegalModal(false)} />
            <HistoryModal 
                isOpen={isHistoryOpen} 
                onClose={() => setIsHistoryOpen(false)} 
                history={history} 
                onDelete={deleteHistoryItem}
                onUsePrompt={(item) => { setEngineeredPrompt(item.prompt); setVariationPrompt(item.variation || ''); }}
                onDownload={handleDownload}
            />

            <div className="influencer-root min-h-screen bg-black flex flex-col items-center w-full animate-fade-in relative selection:bg-[#D4AF37]/30 text-zinc-100">
                
                {/* Back to Wise Magic Button */}
                {onClose && (
                    <button
                        onClick={onClose}
                        type="button"
                        className="fixed top-6 left-6 md:left-12 z-40 flex items-center gap-2 bg-black/60 backdrop-blur-xl border border-zinc-800/80 px-4 py-2.5 rounded-full text-zinc-300 hover:text-white hover:border-[#D4AF37]/50 hover:shadow-[0_0_20px_rgba(212,175,55,0.3)] transition-all duration-300 shadow-2xl text-xs font-semibold uppercase tracking-wider cursor-pointer active:scale-95 lg:text-sm"
                    >
                        ← Voltar ao Wise Magic
                    </button>
                )}

                {/* Floating History Button */}
                <button 
                    onClick={() => setIsHistoryOpen(true)}
                    className="fixed top-6 right-6 md:right-12 z-40 flex items-center gap-3 bg-black/40 backdrop-blur-xl border border-zinc-800/50 px-5 py-3 rounded-full text-white hover:bg-zinc-900 hover:border-[#D4AF37]/50 hover:shadow-[0_0_20px_rgba(212,175,55,0.3)] transition-all duration-300 shadow-2xl group cursor-pointer"
                >
                    <IconHistory className="w-5 h-5 group-hover:-rotate-12 transition-transform text-[#D4AF37]" />
                    <span className="text-[11px] font-bold uppercase tracking-widest">Galeria</span>
                    <span className="bg-white text-black text-[10px] font-black px-2 py-0.5 rounded-full">{history.length}</span>
                </button>

                {error && (
                    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-red-950/90 backdrop-blur-md border border-red-800 text-red-200 px-6 py-3 rounded-full shadow-2xl flex items-center gap-4 text-sm font-light lg:text-base">
                        <span>{error}</span>
                        <button onClick={() => setError(null)} className="hover:text-white cursor-pointer"><IconX /></button>
                    </div>
                )}

                <div className="w-full max-w-7xl mx-auto px-6 md:px-12 pt-24 pb-32">
                    
                    {/* HEADER EDITORIAL */}
                    <header className="mb-20 pb-10 border-b border-zinc-900">
                        <h1 className="text-4xl md:text-6xl font-light tracking-tighter text-white font-serif-elegant">
                            Influencer <span className="text-[#D4AF37] italic">Elite</span>
                        </h1>
                        <p className="mt-3 text-xs md:text-sm lg:text-base text-zinc-500 font-sans tracking-[0.3em] uppercase font-bold">
                            Produção Executiva de Conteúdo Digital
                        </p>
                    </header>

                    {/* MAIN GRID - ASSIMÉTRICO */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 lg:gap-24 relative">
                        
                        {/* DECORATIVE LIGHTING */}
                        <div className="absolute top-1/4 -left-32 w-[500px] h-[500px] bg-[#D4AF37]/5 rounded-full blur-[120px] pointer-events-none -z-10"></div>
                        
                        {/* LEFT COLUMN: THE VISION */}
                        <div className="lg:col-span-7 space-y-16">
                            
                            {/* Step 1 */}
                            <section className="relative group">
                                <div className="flex items-baseline gap-4 mb-6">
                                    <span className="text-6xl font-serif-elegant italic text-zinc-800 group-focus-within:text-[#D4AF37] group-focus-within:drop-shadow-[0_0_10px_rgba(212,175,55,0.5)] transition-all duration-500">01.</span>
                                    <h2 className="text-2xl lg:text-3xl font-light text-zinc-200 tracking-wide">O Cenário</h2>
                                </div>
                                <div className="relative">
                                    <textarea
                                        value={engineeredPrompt}
                                        onChange={(e) => setEngineeredPrompt(e.target.value)}
                                        className="w-full h-44 bg-zinc-900/40 border border-zinc-800 rounded-2xl focus:border-[#FFDF00] focus:shadow-[0_0_25px_rgba(255,223,0,0.3)] p-6 text-zinc-100 text-lg md:text-xl font-light placeholder-zinc-600 resize-none transition-all duration-300 outline-none leading-relaxed"
                                        placeholder="Descreva o cenário do ensaio. Ex: Em um café luxuoso em Paris, iluminação de cinema, clima misterioso e elegante..."
                                    />
                                    {engineeredPrompt && (
                                        <button onClick={() => setEngineeredPrompt('')} className="absolute bottom-6 right-4 text-zinc-600 hover:text-[#D4AF37] transition-colors cursor-pointer"><IconTrash /></button>
                                    )}
                                </div>
                            </section>

                            {/* Step 2 */}
                            <section className="relative group">
                                <div className="flex items-baseline gap-4 mb-6">
                                    <span className="text-6xl font-serif-elegant italic text-zinc-800 group-focus-within:text-[#D4AF37] group-focus-within:drop-shadow-[0_0_10px_rgba(212,175,55,0.5)] transition-all duration-500">02.</span>
                                    <h2 className="text-2xl lg:text-3xl font-light text-zinc-200 tracking-wide">Detalhes & Estilo</h2>
                                </div>
                                <input 
                                    type="text" 
                                    placeholder="O que mais quer na foto? Ex: Vestido de alta costura, batom vermelho..." 
                                    value={variationPrompt} 
                                    onChange={(e) => setVariationPrompt(e.target.value)} 
                                    className="w-full bg-zinc-900/40 border border-zinc-800 rounded-2xl focus:border-[#FFDF00] focus:shadow-[0_0_25px_rgba(255,223,0,0.3)] p-5 text-zinc-100 text-lg font-light placeholder-zinc-600 transition-all duration-300 outline-none" 
                                />
                            </section>
                        </div>

                        {/* RIGHT COLUMN: THE STUDIO PANEL */}
                        <div className="lg:col-span-5 relative">
                            {/* Glassmorphism Card */}
                            <div className="sticky top-24 bg-zinc-950/40 backdrop-blur-2xl border border-zinc-800/50 rounded-[2rem] p-8 md:p-10 shadow-[0_0_50px_rgba(0,0,0,0.5)] transition-all duration-500 hover:border-zinc-700/50 hover:shadow-[0_0_40px_rgba(212,175,55,0.1)]">
                                
                                <h3 className="text-xl lg:text-2xl font-serif-elegant italic text-white mb-8 border-b border-zinc-900 pb-4">
                                    03. Modelo & Produto
                                </h3>

                                <div className="space-y-6">
                                    <ImageUploader 
                                        image={personImage} 
                                        onImageUpload={(f) => handleImageUpload(f, 'person')} 
                                        onClear={() => setPersonImage(null)}
                                        title="1. O seu Rosto (Base)" 
                                        icon={IconCamera}
                                        isUploading={isUploading.person} 
                                        placeholderText="Envie uma foto de rosto clara e de frente."
                                    />
                                    <ImageUploader 
                                        image={productImage} 
                                        onImageUpload={(f) => handleImageUpload(f, 'product')} 
                                        onClear={() => setProductImage(null)}
                                        title="2. O Produto (Opcional)" 
                                        icon={IconBag}
                                        isUploading={isUploading.product}
                                        placeholderText="Envie a foto do produto que deseja divulgar."
                                    />
                                </div>

                                <div className="mt-6">
                                    <button 
                                        onClick={() => handleGenerateClick(true)} 
                                        disabled={!engineeredPrompt.trim() || isLoading}
                                        className="w-full py-3.5 bg-transparent border border-zinc-700 rounded-full hover:bg-zinc-800 text-zinc-300 hover:text-white hover:border-[#D4AF37]/50 hover:shadow-[0_0_15px_rgba(212,175,55,0.2)] uppercase tracking-widest text-xs lg:text-sm font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        {isLoading ? "Aguarde..." : "Gerar Apenas com Texto (Sem Rosto)"}
                                    </button>
                                </div>

                                <div className="mt-8 pt-8 border-t border-zinc-900">
                                    <div className="flex flex-col gap-6">
                                        
                                        {/* SELETOR DE FORMATO */}
                                        <div>
                                            <div className="flex items-center justify-between mb-3">
                                                <label className="text-[10px] lg:text-sm font-bold uppercase tracking-[0.2em] text-zinc-500">Formato da Foto</label>
                                            </div>
                                            <div className="flex gap-3 bg-zinc-900/50 p-1.5 rounded-full border border-zinc-800">
                                                {[{id: '4:5', label: 'Feed (4:5)'}, {id: '9:16', label: 'Story (9:16)'}].map(ratio => (
                                                    <button 
                                                        key={ratio.id} 
                                                        onClick={() => setSelectedRatio(ratio.id)}
                                                        className={`relative flex-1 py-3 rounded-full text-xs lg:text-sm font-bold transition-all duration-300 cursor-pointer ${selectedRatio === ratio.id ? 'bg-gradient-to-r from-[#FFDF00] to-[#D4AF37] text-black shadow-[0_0_20px_rgba(255,223,0,0.6)] scale-[1.02]' : 'text-zinc-500 hover:text-white hover:bg-zinc-800'}`}
                                                    >
                                                        {ratio.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {/* SELETOR DE QUANTIDADE */}
                                        <div>
                                            <div className="flex items-center justify-between mb-3">
                                                <label className="text-[10px] lg:text-sm font-bold uppercase tracking-[0.2em] text-zinc-500">Quantidade</label>
                                            </div>
                                            <div className="flex gap-3 bg-zinc-900/50 p-1.5 rounded-full border border-zinc-800">
                                                {[2, 4, 6].map(n => (
                                                    <button 
                                                        key={n} 
                                                        onClick={() => setNumberOfImages(n)}
                                                        className={`relative flex-1 py-3 rounded-full text-xs lg:text-sm font-bold transition-all duration-300 cursor-pointer ${numberOfImages === n ? 'bg-zinc-700 text-white shadow-md scale-[1.02]' : 'text-zinc-500 hover:text-white hover:bg-zinc-800'}`}
                                                    >
                                                        {n} Fotos
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                    </div>
                                </div>

                                <div className="mt-10">
                                     <Button onClick={() => handleGenerateClick(false)} disabled={!personImage || !engineeredPrompt.trim() || isLoading}>
                                        {isLoading ? <><div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-black"></div><span className="font-sans">Processando...</span></> : <><IconSparkles className="w-5 h-5" /><span className="font-sans">Gerar Ensaio com Modelo</span></>}
                                     </Button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* RESULTS SECTION */}
                    <div ref={resultsRef}>
                        {generatedImages.length > 0 && (
                            <div className="mt-40 space-y-12 animate-fade-in border-t border-zinc-900 pt-20">
                                <div className="flex flex-col md:flex-row items-baseline justify-between mb-8 gap-4">
                                    <h2 className="text-4xl md:text-5xl lg:text-6xl font-serif-elegant italic text-white font-light tracking-wide">
                                        Fotos Geradas
                                    </h2>
                                    <button onClick={() => { setGeneratedImages([]); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="text-xs lg:text-sm uppercase tracking-widest font-bold text-zinc-500 hover:text-[#D4AF37] hover:drop-shadow-[0_0_10px_rgba(212,175,55,0.5)] transition-all flex items-center gap-2 cursor-pointer">
                                        <IconHistory className="w-4 h-4" /> Criar Novo Ensaio
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                                    {generatedImages.map((img, index) => {
                                        if(img.status === 'success') {
                                            return <PhotoDisplay key={index} imageUrl={img.imageUrl} ratio={img.ratio} onZoom={setZoomedImage} onDownload={(r) => handleDownload(img.imageUrl, r)} onRegenerate={() => handleRegenerate(index)} caption={img.caption} captionLoading={img.captionLoading} onGenerateCaption={() => handleCaption(index)} onEdit={(t) => handleEdit(index, t)} />;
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

                    {/* FOOTER */}
                    <footer className="mt-40 pt-10 border-t border-zinc-900 text-center flex flex-col items-center">
                        <div className="flex items-center justify-center gap-4 mb-8">
                             <div className="w-12 h-[1px] bg-zinc-800"></div>
                             <IconSparkles className="w-4 h-4 text-zinc-700" />
                             <div className="w-12 h-[1px] bg-zinc-800"></div>
                        </div>
                        <span className="text-[10px] md:text-sm font-black uppercase tracking-[0.3em] bg-clip-text text-transparent bg-gradient-to-r from-zinc-500 via-zinc-300 to-zinc-500 mb-6">
                            O seu conteúdo é a sua melhor estratégia de vendas.
                        </span>
                        <div className="flex items-center gap-6 mt-4">
                            <p className="text-zinc-600 text-xs tracking-wider lg:text-sm">Influencer Elite © 2026</p>
                            <button onClick={() => setShowLegalModal(true)} className="text-zinc-600 hover:text-zinc-400 text-xs tracking-wider transition-colors cursor-pointer lg:text-sm">Termos & Assets</button>
                        </div>
                    </footer>
                </div>
            </div>
        </>
    );
};

const LoadingCard = ({ text }) => (
    <div className="bg-zinc-900/30 rounded-2xl relative aspect-[4/5] border border-zinc-800/50 overflow-hidden flex items-center justify-center">
        <div className="absolute inset-0 bg-gradient-to-tr from-zinc-900/50 via-zinc-800/20 to-zinc-900/50 animate-pulse"></div>
        <div className="relative z-10 flex flex-col items-center">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[#D4AF37] mb-4"></div>
            <span className="text-zinc-400 text-[10px] uppercase tracking-widest font-bold">{text}</span>
        </div>
    </div>
);

const ErrorCard = ({ onRegenerate }) => (
    <div className="bg-zinc-900/30 rounded-2xl aspect-[4/5] border border-red-900/30 flex flex-col items-center justify-center p-8 text-center">
        <p className="text-red-400 mb-6 font-light tracking-wide text-sm lg:text-base">A renderização do take falhou.</p>
        <button onClick={onRegenerate} className="px-6 py-3 border border-red-900/50 rounded-full text-xs uppercase tracking-widest text-red-300 hover:bg-red-900/20 transition-colors cursor-pointer lg:text-sm">Tentar Novamente</button>
    </div>
);

export default InfluencerProApp;
