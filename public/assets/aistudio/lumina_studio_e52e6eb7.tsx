import React, { useState, useRef, useEffect, useCallback } from 'react';

// --- CONFIGURAÇÃO DE ACESSO ---
const ACCESS_CODES = [
    'LUMINA2026', 'VIP2026', 'TESTE' 
];

// --- Funções Auxiliares de Imagem ---
const toBase64 = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
});

const urlToBase64 = async (url) => {
    try {
        const response = await fetch(url);
        const blob = await response.blob();
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    } catch (e) {
        console.error("Erro conversão URL", e);
        return null;
    }
};

// FUNÇÃO DE FUSÃO (Estabilidade para Produto + Modelo)
const createCompositeImage = async (base64Img1, base64Img2) => {
    return new Promise((resolve, reject) => {
        const img1 = new Image();
        const img2 = new Image();
        
        img1.onload = () => {
            img2.onload = () => {
                const canvas = document.createElement('canvas');
                // Limita tamanho para não travar a API 
                const targetHeight = 1024;
                const scale1 = targetHeight / img1.height;
                const scale2 = targetHeight / img2.height;

                const w1 = img1.width * scale1;
                const w2 = img2.width * scale2;
                
                canvas.width = w1 + w2;
                canvas.height = targetHeight;
                
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = "#FFFFFF"; 
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                
                ctx.drawImage(img1, 0, 0, w1, targetHeight);
                ctx.drawImage(img2, w1, 0, w2, targetHeight);
                
                resolve(canvas.toDataURL('image/jpeg', 0.9));
            };
            img2.src = base64Img2;
        };
        img1.src = base64Img1;
    });
};

const fetchWithRetry = (url, options, retries = 3, backoff = 2000) => {
    return new Promise((resolve, reject) => {
        const attempt = async (retryCount, delay) => {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 60000); 
                
                const response = await fetch(url, { ...options, signal: controller.signal });
                clearTimeout(timeoutId);

                if (!response.ok) {
                    if (response.status === 429 && retryCount > 0) {
                        setTimeout(() => attempt(retryCount - 1, delay * 2), delay);
                    } else if (response.status === 503 && retryCount > 0) {
                        setTimeout(() => attempt(retryCount - 1, delay * 2), delay);
                    } else {
                        reject(new Error(`Erro API (${response.status})`));
                    }
                } else {
                    const data = await response.json();
                    resolve(data);
                }
            } catch (error) {
                if (retryCount > 0) {
                    setTimeout(() => attempt(retryCount - 1, delay * 2), delay);
                } else {
                    reject(error instanceof Error ? error : new Error("Erro desconhecido"));
                }
            }
        };
        attempt(retries, backoff);
    });
};

// --- SERVIÇOS DE IA ---

const analyzeSceneImage = async (base64Image) => {
    const apiKey = ""; 
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
    const imageWithoutPrefix = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;
    const payload = {
        contents: [{ parts: [{ text: "Describe the scene style and lighting for reproduction. English." }, { inlineData: { mimeType: "image/png", data: imageWithoutPrefix } }] }]
    };
    try {
        const result = await fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        return result.candidates?.[0]?.content?.parts?.[0]?.text || "Cinematic scene";
    } catch { return "Cinematic scene"; }
};

const analyzeImageDetails = async (base64Image, type) => {
    const apiKey = ""; 
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
    const prompt = type === 'product' ? "Describe this product FORENSICALLY (material, color hex, shape, logo). Ignore background. English." : "Describe person features (hair, face). English.";
    const imageWithoutPrefix = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;
    const payload = {
        contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: "image/png", data: imageWithoutPrefix } }] }]
    };
    try {
        const result = await fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        return result.candidates?.[0]?.content?.parts?.[0]?.text || "Detailed subject";
    } catch { return "Detailed subject"; }
};

const generateCaptionForImage = async (base64Image) => {
    const apiKey = ""; 
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
    const imageWithoutPrefix = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;
    const payload = { contents: [{ parts: [{ text: "Crie uma legenda curta e vendedora para Instagram sobre esta imagem. Use emojis." }, { inlineData: { mimeType: "image/png", data: imageWithoutPrefix } }] }] };
    try {
        const result = await fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        return result.candidates?.[0]?.content?.parts?.[0]?.text || "Confira esta novidade! ✨";
    } catch { return "Nova coleção disponível! ✨"; }
};

const generateImageWithRetry = async (payload, totalAttempts = 2) => {
    for (let attempt = 1; attempt <= totalAttempts; attempt++) {
        try {
            const apiKey = ""; 
            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${apiKey}`;
            const result = await fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const base64Data = result?.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
            if (base64Data) return `data:image/png;base64,${base64Data}`;
        } catch (e) {
            console.warn(`Tentativa ${attempt} falhou.`);
        }
        if (attempt < totalAttempts) await new Promise(res => setTimeout(res, 2000));
    }
    throw new Error("Não foi possível gerar a imagem. O servidor pode estar ocupado.");
};

const getModelInstruction = (engineeredPrompt, variationPrompt, index, total, mode, productType, aiModel, isComposite) => {
    const qualitySettings = "Output Quality: 8K Ultra HD. Style: High-end Commercial Photography. Format: RAW.";
    let subjectDirective = "";
    let compositeInstruction = "";

    if (isComposite) {
        compositeInstruction = `
        *** COMPOSITE SOURCE MODE ***
        The input image is a collage of TWO parts:
        1. LEFT SIDE: The MODEL (Person).
        2. RIGHT SIDE: The PRODUCT (Item/Clothing).
        TASK: GENERATE A NEW IMAGE where the MODEL (left) is WEARING/HOLDING the PRODUCT (right) naturally.
        - PRESERVE the Model's identity (face, hair).
        - PRESERVE the Product's look (color, texture, details).
        - Merge them naturally into the scene described below.
        `;
    }

    let personDescription = "The person in reference.";
    if (aiModel && productType !== 'still' && !isComposite) {
        const modelMap = {
            'woman': 'a stunning female fashion model', 'man': 'a handsome male fashion model',
            'boy': 'a young boy model', 'girl': 'a young girl model'
        };
        personDescription = modelMap[aiModel] || "a professional model";
    }

    if (mode === 'product') {
        if (productType === 'still') {
            subjectDirective = "SUBJECT: The product shown in reference. NO PEOPLE. Product Photography.";
        } else {
            if (!isComposite) subjectDirective = `SUBJECT: ${personDescription} wearing/using the product described.`;
        }
    } else {
        subjectDirective = `SUBJECT: ${personDescription}.`;
    }

    const scenarios = ["Clean minimalist studio", "Golden hour outdoor", "Modern luxury urban", "Chic interior", "Abstract geometric", "High-contrast editorial", "Soft pastel", "Dark moody"];
    const currentScenario = scenarios[index % scenarios.length];

    return `${qualitySettings}
${compositeInstruction || subjectDirective}
CRITICAL: VISUAL FIDELITY. Do not change product color/shape.
PROMPT: "${engineeredPrompt}"
SCENE: ${currentScenario}
VARIATION: ${variationPrompt || "Professional fashion pose"}
Image ${index + 1} of ${total}. Make it unique.`;
};

const getEditInstruction = (editPrompt) => `EDIT TASK: "${editPrompt}". KEEP IDENTITY & QUALITY.`;

// --- COMPONENTES UI ---

const LoginScreen = ({ onLogin }) => {
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const handleSubmit = (e) => { e.preventDefault(); if (ACCESS_CODES.includes(code.toUpperCase().trim())) onLogin(); else setError('Código inválido.'); };
    return (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center p-6">
            <div className="bg-neutral-900 border border-neutral-800 p-8 rounded-3xl shadow-2xl shadow-emerald-900/20 max-w-sm w-full text-center animate-fade-in">
                <h1 className="text-5xl font-bold mb-2 font-cinzel bg-gradient-to-r from-emerald-400 via-orange-500 to-pink-500 bg-clip-text text-transparent">Lumina Studio</h1>
                <p className="text-neutral-400 mb-8 text-sm uppercase tracking-widest">Acesso Exclusivo</p>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <input type="text" value={code} onChange={(e) => { setCode(e.target.value); setError(''); }} placeholder="CÓDIGO VIP" className="w-full bg-neutral-950 border border-neutral-700 rounded-xl px-4 py-4 text-center text-white focus:border-emerald-500 outline-none uppercase tracking-widest font-bold" />
                    {error && <p className="text-red-500 text-xs">{error}</p>}
                    <button type="submit" className="w-full bg-gradient-to-r from-emerald-600 via-orange-500 to-pink-600 text-white font-bold py-4 rounded-xl shadow-lg hover:shadow-emerald-500/20 uppercase tracking-widest text-sm transform active:scale-95 transition-all">Entrar</button>
                </form>
            </div>
        </div>
    );
};

const Button = ({ children, onClick, disabled, primary = false, className = '' }) => {
    // ESTILO: Gradiente Verde (Esmeralda) / Laranja / Rosa
    const themeClass = primary 
        ? "bg-gradient-to-r from-emerald-600 via-orange-500 to-pink-600 text-white shadow-lg shadow-emerald-900/40 hover:shadow-orange-500/30" 
        : "bg-neutral-800 border-neutral-700 text-neutral-300 hover:bg-neutral-700 hover:text-white hover:border-emerald-500/50 border";
    return <button onClick={onClick} disabled={disabled} className={`px-6 py-3 rounded-full font-semibold tracking-wide transition-all disabled:opacity-50 hover:shadow-xl active:scale-95 ${themeClass} ${className}`}>{children}</button>;
};

const ImageUploader = ({ image, onImageUpload, title, isUploading, icon: Icon }) => {
    const fileInputRef = useRef(null);
    return (
        <div className="flex flex-col h-full">
            <h2 className="text-sm font-bold mb-3 text-white tracking-widest uppercase font-cinzel">{title}</h2>
            <div className={`flex-grow w-full min-h-[200px] border-2 border-dashed rounded-2xl flex items-center justify-center cursor-pointer transition-all bg-neutral-900/50 overflow-hidden relative group ${image ? 'border-emerald-500' : 'border-neutral-700 hover:border-orange-500/50'}`} onClick={() => fileInputRef.current?.click()}>
                {isUploading ? 
                    <div className="flex flex-col items-center"><div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-500 mb-2"></div><span className="text-xs text-neutral-400">Processando...</span></div> 
                : image ? 
                    <><img src={image} alt="Preview" className="w-full h-full object-cover" /><div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"><span className="text-white text-xs font-bold uppercase">Trocar</span></div></> 
                : 
                    <div className="flex flex-col items-center p-4 text-center text-neutral-500"><div className="mb-2 text-3xl opacity-50 text-emerald-500">{Icon}</div><p className="text-xs font-medium">Toque para enviar</p></div>
                }
            </div>
            <input type="file" ref={fileInputRef} onChange={e => e.target.files[0] && onImageUpload(e.target.files[0])} accept="image/png, image/jpeg, image/webp" className="hidden" />
        </div>
    );
};

const PhotoDisplay = ({ imageUrl, onDownload, onRegenerate, caption, captionLoading, onGenerateCaption }) => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editPrompt, setEditPrompt] = useState("");
    const menuRef = useRef(null);
    const downloadMenuRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) setIsMenuOpen(false);
            if (downloadMenuRef.current && !downloadMenuRef.current.contains(event.target)) setIsDownloadMenuOpen(false);
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleEditSubmit = () => {
        if (editPrompt.trim()) { onEdit(editPrompt); setIsEditing(false); setEditPrompt(""); }
    };

    return (
        <div className="relative group bg-neutral-900 rounded-xl shadow-lg border border-neutral-800 overflow-hidden animate-fade-in hover:border-emerald-500/30 transition-all">
            <div className="cursor-zoom-in relative" onClick={() => !isEditing && onZoom(imageUrl)}>
                 <img src={imageUrl} alt="Resultado" className="w-full h-auto transition-transform duration-500 group-hover:scale-105" />
                 {isEditing && (
                    <div className="absolute bottom-0 left-0 right-0 p-3 bg-neutral-900 border-t border-emerald-500/50 backdrop-blur-md z-20 cursor-auto animate-slide-up">
                        <textarea value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)} placeholder="O que deseja mudar?" className="w-full bg-neutral-950 text-white text-sm rounded p-2 mb-2 border border-neutral-700 outline-none resize-none" rows={2} />
                        <div className="flex justify-end gap-2"><button onClick={(e) => { e.stopPropagation(); setIsEditing(false); }} className="p-1.5 bg-neutral-800 rounded text-white hover:bg-neutral-700"><IconX /></button><button onClick={(e) => { e.stopPropagation(); handleEditSubmit(); }} className="p-1.5 bg-gradient-to-r from-emerald-600 to-pink-600 rounded text-white hover:opacity-90"><IconCheck /></button></div>
                    </div>
                )}
            </div>
            <div className="absolute top-3 right-3 z-10 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => setIsEditing(!isEditing)} className="p-2 rounded-full bg-black/60 text-white hover:bg-emerald-500 border border-white/10"><IconEdit /></button>
                
                <div className="relative" ref={downloadMenuRef}>
                    <button onClick={() => setIsDownloadMenuOpen(!isDownloadMenuOpen)} className="p-2 rounded-full bg-black/60 text-white hover:bg-emerald-500 border border-white/10"><IconDownload /></button>
                    {isDownloadMenuOpen && (
                        <div className="absolute right-0 top-12 mt-2 w-40 bg-neutral-900 rounded-lg shadow-2xl border border-neutral-700 p-1 z-50">
                            <div className="px-3 py-2 text-[10px] font-bold text-neutral-500 uppercase border-b border-neutral-800 mb-1">Formato</div>
                            <button onClick={() => onDownload(null)} className="text-left w-full px-3 py-2 hover:bg-neutral-800 text-white text-sm rounded">Original 8K</button>
                            <button onClick={() => onDownload('9:16')} className="text-left w-full px-3 py-2 hover:bg-neutral-800 text-white text-sm rounded">Story (Tela Cheia)</button>
                        </div>
                    )}
                </div>
                
                <div className="relative" ref={menuRef}>
                    <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="p-2 rounded-full bg-black/60 text-white hover:bg-orange-500 border border-white/10"><IconOptions /></button>
                    {isMenuOpen && (
                        <div className="absolute right-0 top-12 w-48 bg-neutral-900 rounded-lg shadow-2xl border border-neutral-700 p-1 z-50">
                            <button onClick={onRegenerate} className="w-full text-left px-3 py-2 text-sm text-neutral-300 hover:bg-neutral-800 rounded">Refazer Variação</button>
                            <button onClick={onGenerateCaption} className="w-full text-left px-3 py-2 text-sm text-neutral-300 hover:bg-neutral-800 rounded flex items-center gap-2"><IconSparkles /> Gerar Legenda</button>
                        </div>
                    )}
                </div>
            </div>
             {(caption || captionLoading) && <div className="p-4 border-t border-neutral-800 bg-neutral-950/50">{captionLoading ? <div className="flex items-center gap-2 text-sm text-emerald-500 animate-pulse"><IconSparkles /> Escrevendo...</div> : <p className="text-neutral-300 text-sm whitespace-pre-wrap">{caption}</p>}</div>}
        </div>
    );
};

const LoadingCard = ({ text = "Gerando..." }) => (
    <div className="bg-neutral-900 rounded-xl shadow-md relative aspect-[3/4] border border-neutral-800">
        <div className="animate-pulse bg-neutral-800 rounded-xl w-full h-full"></div>
        <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-500 mb-3"></div>
            <span className="text-neutral-300 text-sm font-medium tracking-wide">{text}</span>
            <span className="text-[10px] text-neutral-500 mt-2 tracking-widest uppercase font-bold">Lumina Engine</span>
        </div>
    </div>
);

const ErrorCard = ({ onRegenerate }) => (
    <div className="relative transition-all duration-500 ease-in-out group bg-neutral-900 rounded-xl shadow-md aspect-[3/4] border border-neutral-800">
        <div className="flex flex-col items-center justify-center text-center p-4 rounded-xl bg-neutral-800 border-2 border-dashed border-red-500/20 w-full h-full">
            <p className="text-red-400 font-medium mb-4 text-sm">Falha na criação</p>
            {onRegenerate && <Button onClick={onRegenerate} primary>Tentar novamente</Button>}
        </div>
    </div>
);

const ErrorNotification = ({ message, onDismiss }) => {
    if (!message) return null;
    const msg = typeof message === 'string' ? message : (message.message || "Ocorreu um erro inesperado.");
    return (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-red-900/90 text-white px-6 py-3 rounded-full shadow-xl border border-red-500/50 flex items-center gap-4 animate-fade-in-down backdrop-blur-md">
            <span className="text-sm">{msg}</span>
            <button onClick={onDismiss} className="hover:text-red-200">✕</button>
        </div>
    );
};

const ImageZoomModal = ({ imageUrl, onClose }) => {
    if (!imageUrl) return null;
    return (
        <div className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4" onClick={onClose}>
            <img src={imageUrl} className="max-h-[90vh] max-w-[90vw] rounded-lg shadow-2xl border border-neutral-800" alt="Zoom" />
            <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 bg-black/80 px-4 py-1.5 rounded-full text-xs text-emerald-400 border border-emerald-500/20 backdrop-blur-md tracking-widest uppercase">
                Lumina Studio • 8K Raw
            </div>
        </div>
    );
};

const LegalModal = ({ isOpen, onClose }) => {
     if (!isOpen) return null;
    return (
        <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-8 max-w-2xl w-full max-h-[80vh] overflow-y-auto scrollbar-thin scrollbar-thumb-neutral-600" onClick={e => e.stopPropagation()}>
                <h2 className="text-2xl font-bold mb-6 text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-orange-500 to-pink-500 font-cinzel">Termos de Uso</h2>
                <div className="space-y-6 text-neutral-400 text-sm leading-relaxed">
                    <section>
                        <h3 className="text-base font-semibold text-neutral-200 mb-2">1. Sobre o Serviço</h3>
                        <p>Este aplicativo utiliza inteligência artificial avançada para geração e edição de imagens. Todo o conteúdo é processado de forma automatizada.</p>
                    </section>
                    <div className="pt-4 mt-6 border-t border-neutral-800 text-center text-neutral-600 text-xs">
                        <p>© 2026 Lumina Studio. Todos os direitos reservados.</p>
                    </div>
                </div>
                <button onClick={onClose} className="mt-6 w-full py-3 bg-neutral-800 text-neutral-300 rounded-lg hover:bg-neutral-700 transition-colors">Fechar</button>
            </div>
        </div>
    );
};

// --- ÍCONES ---
const IconText = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" /></svg>;
const IconImage = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" /></svg>;
const IconShoppingBag = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007ZM8.625 10.5a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm7.5 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" /></svg>;
const IconLock = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-12 h-12 text-emerald-500 mb-4"><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0V10.5m-1.5 0h12a2.25 2.25 0 0 1 2.25 2.25v7.5a2.25 2.25 0 0 1-2.25 2.25h-12a2.25 2.25 0 0 1-2.25-2.25v-7.5a2.25 2.25 0 0 1 2.25-2.25Z" /></svg>;
const IconCamera = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z" /><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z" /></svg>;
const IconUser = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" /></svg>;
const IconUserGroup = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z" /></svg>;
const IconUpload = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8 opacity-50"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" /></svg>;
const IconSparkles = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456ZM16.894 20.567 16.5 21.75l-.394-1.183a2.25 2.25 0 0 0-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 0 0 1.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 0 0 1.423 1.423l1.183.394-1.183.394a2.25 2.25 0 0 0-1.423 1.423Z" /></svg>;
const IconDownload = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>;
const IconOptions = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 12.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 18.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z" /></svg>;
const IconTrash = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" /></svg>;
const IconEdit = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.626a4.875 4.875 0 0 1-1.403-1.403l-.001-.001 4.43-4.43c.48-.48.73-.533 1.196 1.196 0 0 0 0 0 0l2.058-2.45Z" /><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 7.125 16.862 4.487l-4.43 4.43a4.875 4.875 0 0 0-1.403 1.403c.001.001 0 0 0 0 .533.47.533.717 0 1.197l-4.43 4.43a1.875 1.875 0 0 1-2.652-2.652L8.582 7.125 19.5 7.125Z" /><path strokeLinecap="round" strokeLinejoin="round" d="M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" /></svg>;
const IconCheck = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-emerald-400"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>;
const IconX = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>;

const App = () => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [personImage, setPersonImage] = useState(null);
    const [sceneImage, setSceneImage] = useState(null);
    const [productImage, setProductImage] = useState(null); 
    const [generatedImages, setGeneratedImages] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [error, setError] = useState(null);
    const [zoomedImage, setZoomedImage] = useState(null);
    const [variationPrompt, setVariationPrompt] = useState('');
    const [numberOfImages, setNumberOfImages] = useState(8); 
    const [engineeredPrompt, setEngineeredPrompt] = useState('');
    const [showLegalModal, setShowLegalModal] = useState(false);
    const [isUploading, setIsUploading] = useState({ person: false, scene: false, product: false });
    const [inputMode, setInputMode] = useState('text');
    const [productType, setProductType] = useState('model');
    const [modelSource, setModelSource] = useState('upload');
    const [selectedModel, setSelectedModel] = useState(null);
    const resultsRef = useRef(null);

    const handleStartOver = () => {
        setPersonImage(null); setSceneImage(null); setProductImage(null); setGeneratedImages([]); setEngineeredPrompt(''); window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleImageUpload = async (file, type) => {
        setIsUploading(prev => ({ ...prev, [type]: true }));
        try {
            const base64 = await toBase64(file);
            if (type === 'person') setPersonImage(base64);
            if (type === 'scene') setSceneImage(base64);
            if (type === 'product') setProductImage(base64);
            setError(null);
        } catch { setError("Erro ao carregar."); } 
        finally { setIsUploading(prev => ({ ...prev, [type]: false })); }
    };

    const handleGenerateClick = async () => {
        if (inputMode === 'product' && productType === 'still' && !productImage) return setError("Envie a foto do produto.");
        if (inputMode === 'text' && !engineeredPrompt.trim()) return setError("Descreva a cena.");
        if (inputMode === 'image' && !sceneImage) return setError("Envie o cenário.");
        
        setIsLoading(true); setError(null);
        setGeneratedImages(Array.from({ length: numberOfImages }, () => ({ status: 'pending', loadingText: "Aguardando...", caption: '', captionLoading: false })));
        setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);

        try {
            let finalPrompt = engineeredPrompt;
            let parts = []; 
            let hasDoubleReference = false;
            let isComposite = false;

            if (inputMode === 'image') {
                setLoadingMessage("Analisando cenário...");
                finalPrompt = await analyzeSceneImage(sceneImage);
                parts.push({ inlineData: { mimeType: "image/png", data: sceneImage.split(',')[1] } });
            } else if (inputMode === 'product') {
                setLoadingMessage("Processando produto...");
                const productDesc = await analyzeImageDetails(productImage, 'product');
                const productData = productImage.split(',')[1];
                
                if (productType === 'still') {
                    finalPrompt = `Product photography of ${productDesc}. Cinematic lighting.`;
                    parts.push({ inlineData: { mimeType: "image/png", data: productData } });
                } else {
                    let personDesc = "professional model";
                    if (modelSource === 'upload' && personImage) {
                         setLoadingMessage("Fundindo imagens...");
                         personDesc = await analyzeImageDetails(personImage, 'person');
                         const composite = await createCompositeImage(personImage, productImage);
                         parts.push({ inlineData: { mimeType: "image/png", data: composite.split(',')[1] } }); 
                         
                         isComposite = true; 
                         hasDoubleReference = true;
                         finalPrompt = `Fashion shot. ${personDesc} wearing ${productDesc}. Natural integration.`;
                    } else {
                         parts.push({ inlineData: { mimeType: "image/png", data: productData } });
                         finalPrompt = `Fashion shot. A model wearing ${productDesc}.`;
                    }
                }
            } else if (inputMode === 'text') {
                if (modelSource === 'upload' && personImage) {
                    const personData = personImage.split(',')[1];
                    parts.push({ inlineData: { mimeType: "image/png", data: personData } });
                }
            }

            if (parts.length === 0 && !selectedModel) {
                 throw new Error("Referência visual necessária.");
            }

            if (!parts.length && modelSource === 'ai') {
                throw new Error("Para usar Modelo IA com Texto, envie uma referência de estilo/cenário.");
            }

            const imageWithoutPrefix = parts.length > 0 ? parts[0].inlineData.data : null;
            
            if (!imageWithoutPrefix) {
                throw new Error("Para criar com modelo IA via texto, envie uma imagem de referência de estilo.");
            }
            
            const generationPromises = Array(numberOfImages).fill(null).map((_, i) => {
                return (async () => {
                    try {
                        setGeneratedImages(prev => prev.map((img, idx) => idx === i ? { ...img, loadingText: "Criando..." } : img));
                        const modelInstruction = getModelInstruction(finalPrompt, variationPrompt, i, numberOfImages, inputMode, productType, modelSource === 'ai' ? selectedModel : null, isComposite);
                        
                        const payload = { contents: [{ parts: [{ text: modelInstruction }, { inlineData: { mimeType: "image/png", data: imageWithoutPrefix } }] }] };
                        const imageUrl = await generateImageWithRetry(payload);
                        return { status: 'success', imageUrl };
                    } catch { return { status: 'failed' }; }
                })();
            });
            
            for (let i = 0; i < generationPromises.length; i++) {
                setLoadingMessage(`Gerando imagem ${i + 1}/${numberOfImages}...`);
                const result = await generationPromises[i];
                setGeneratedImages(prev => prev.map((img, index) => index === i ? result : img));
            }

        } catch (err) { 
            const msg = err instanceof Error ? err.message : "Erro inesperado.";
            setError(msg); 
            setGeneratedImages([]); 
        } 
        finally { setIsLoading(false); setLoadingMessage(''); }
    };

    const regenerateImageAtIndex = async (index) => {
         setGeneratedImages(prev => prev.map((img, i) => i === index ? { status: 'pending', loadingText: "Recriando..." } : img));
         try {
             let refImage = null;
             let isComposite = false;

             if (inputMode === 'image') refImage = sceneImage;
             else if (inputMode === 'product') {
                 if (productType === 'still') refImage = productImage;
                 else if (modelSource === 'upload' && personImage) {
                     refImage = await createCompositeImage(personImage, productImage);
                     isComposite = true;
                 } else refImage = productImage;
             } else if (modelSource === 'upload') refImage = personImage;

             if (!refImage) {
                 setGeneratedImages(prev => prev.map((img, i) => i === index ? { status: 'failed' } : img));
                 return;
             }

             const modelInstruction = getModelInstruction(engineeredPrompt || "Recriação", variationPrompt, index, numberOfImages, inputMode, productType, modelSource === 'ai' ? selectedModel : null, isComposite);
             const payload = { contents: [{ parts: [{ text: modelInstruction }, { inlineData: { mimeType: "image/png", data: refImage.split(',')[1] } }] }] };
             const imageUrl = await generateImageWithRetry(payload);
             setGeneratedImages(prev => prev.map((img, i) => i === index ? { status: 'success', imageUrl, caption: '', captionLoading: false } : img));
         } catch {
             setGeneratedImages(prev => prev.map((img, i) => i === index ? { status: 'failed' } : img));
         }
    };
    
    const handleEditImage = async (index, txt) => {
        const originalImg = generatedImages[index];
        if (!originalImg || !originalImg.imageUrl) return;
        setGeneratedImages(prev => prev.map((img, i) => i === index ? { ...img, status: 'pending', loadingText: "Editando..." } : img));
        try {
            let base64Input = originalImg.imageUrl;
            if (originalImg.imageUrl.startsWith('blob:')) base64Input = await urlToBase64(originalImg.imageUrl);
            const imageWithoutPrefix = base64Input.includes(',') ? base64Input.split(',')[1] : base64Input;
            const editInstruction = getEditInstruction(txt);
            const payload = { contents: [{ parts: [{ text: editInstruction }, { inlineData: { mimeType: "image/png", data: imageWithoutPrefix } }] }] };
            const newImageUrl = await generateImageWithRetry(payload);
            setGeneratedImages(prev => prev.map((img, i) => i === index ? { ...originalImg, status: 'success', imageUrl: newImageUrl, caption: '', captionLoading: false } : img));
        } catch {
            setGeneratedImages(prev => prev.map((img, i) => i === index ? { ...originalImg, status: 'success' } : img));
        }
    };

    const handleDownload = async (imageUrl, aspectRatio) => {
        try {
            const img = new Image(); img.crossOrigin = "anonymous"; img.src = imageUrl;
            await new Promise(r => img.onload = r);
            const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d');
            
            if (aspectRatio === '9:16') {
                canvas.width = 1080; canvas.height = 1920;
                const scale = Math.max(canvas.width / img.width, canvas.height / img.height);
                const x = (canvas.width / 2) - (img.width / 2) * scale;
                const y = (canvas.height / 2) - (img.height / 2) * scale;
                ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
            } else {
                canvas.width = img.width; canvas.height = img.height;
                ctx.drawImage(img, 0, 0);
            }
            
            const link = document.createElement('a'); link.href = canvas.toDataURL('image/png');
            link.download = `Lumina-${Date.now()}.png`; document.body.appendChild(link); link.click(); document.body.removeChild(link);
        } catch { setError("Erro ao baixar."); }
    };
    
    const onRegenerate = (index) => handleGenerateClick(); 
    const onGenerateCaption = (index) => handleGenerateCaption(index);

    if (!isAuthenticated) return <LoginScreen onLogin={() => setIsAuthenticated(true)} />;

    return (
        <div className="min-h-screen bg-black text-white font-sans selection:bg-emerald-500/30">
            <div className="max-w-6xl mx-auto px-4 py-12">
                <header className="text-center mb-16">
                    <h1 className="text-6xl font-bold mb-4 font-cinzel bg-gradient-to-r from-emerald-400 via-orange-500 to-pink-500 bg-clip-text text-transparent animate-gradient">Lumina Studio</h1>
                    <div className="flex items-center justify-center gap-2 mt-6 text-neutral-400 text-sm tracking-widest uppercase"><span>By</span><span className="font-bold text-emerald-500">Diane Artes</span></div>
                </header>

                <div className="bg-neutral-900 p-8 rounded-3xl shadow-2xl shadow-emerald-900/10 border border-neutral-800 mb-20">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                        <div className="flex flex-col">
                            <h2 className="text-lg font-semibold mb-6 text-neutral-200 tracking-wider uppercase font-cinzel">1. Modo de Criação</h2>
                            <div className="flex bg-neutral-950 p-1.5 rounded-xl mb-6 border border-neutral-800">
                                <button onClick={() => setInputMode('text')} className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg transition-all ${inputMode === 'text' ? 'bg-gradient-to-r from-emerald-600 via-orange-500 to-pink-600 text-white shadow-lg' : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'}`}><IconText /> <span>Texto</span></button>
                                <button onClick={() => setInputMode('image')} className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg transition-all ${inputMode === 'image' ? 'bg-gradient-to-r from-emerald-600 via-orange-500 to-pink-600 text-white shadow-lg' : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'}`}><IconImage /> <span>Imagem</span></button>
                                <button onClick={() => setInputMode('product')} className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg transition-all ${inputMode === 'product' ? 'bg-gradient-to-r from-emerald-600 via-orange-500 to-pink-600 text-white shadow-lg' : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'}`}><IconShoppingBag /> <span>Produto</span></button>
                            </div>

                            <div className="relative w-full h-full min-h-[350px] flex-grow">
                                {inputMode === 'text' && <div className="h-full relative group"><textarea value={engineeredPrompt} onChange={(e) => setEngineeredPrompt(e.target.value)} className="w-full h-full bg-neutral-950 p-4 rounded-xl border border-neutral-700 focus:border-emerald-500 outline-none text-sm min-h-[120px] placeholder-neutral-600 transition-colors text-white" placeholder="Descreva sua ideia..." /></div>}
                                {inputMode === 'image' && <ImageUploader image={sceneImage} onImageUpload={(f) => handleImageUpload(f, 'scene')} title="Foto do Cenário" isUploading={isUploading.scene} icon={<IconImage />} />}
                                {inputMode === 'product' && <div className="flex flex-col h-full"><div className="flex gap-2 mb-4"><button onClick={() => setProductType('model')} className={`flex-1 py-2 text-[10px] font-bold uppercase rounded-lg border ${productType === 'model' ? 'border-emerald-500 text-emerald-500 bg-emerald-500/10' : 'border-neutral-700 text-neutral-500'}`}>Com Modelo</button><button onClick={() => setProductType('still')} className={`flex-1 py-2 text-[10px] font-bold uppercase rounded-lg border ${productType === 'still' ? 'border-emerald-500 text-emerald-500 bg-emerald-500/10' : 'border-neutral-700 text-neutral-500'}`}>Só Produto</button></div><ImageUploader image={productImage} onImageUpload={(f) => handleImageUpload(f, 'product')} title="Foto do Produto" isUploading={isUploading.product} icon={<IconShoppingBag />} /></div>}
                            </div>
                        </div>

                        <div className="flex flex-col">
                             <h2 className="text-lg font-semibold mb-6 text-neutral-200 tracking-wider uppercase font-cinzel">{inputMode === 'product' && productType === 'still' ? '2. Estilo (Opcional)' : '2. Modelo'}</h2>
                             <div className="flex-grow h-full min-h-[350px]">
                                {inputMode === 'product' && productType === 'still' ? (
                                     <div className="h-full relative group"><textarea value={variationPrompt} onChange={(e) => setVariationPrompt(e.target.value)} className="w-full h-full bg-neutral-950 p-4 rounded-xl border border-neutral-700 focus:border-emerald-500 outline-none text-sm min-h-[120px] placeholder-neutral-600 transition-colors text-white" placeholder="Descreva o fundo (ex: mármore, praia)..." /></div>
                                ) : (
                                    <div className="flex flex-col h-full">
                                        <div className="flex bg-neutral-950 p-1.5 rounded-xl mb-4 border border-neutral-800">
                                            <button onClick={() => setModelSource('upload')} className={`flex-1 py-2 text-xs font-bold uppercase rounded-lg ${modelSource === 'upload' ? 'bg-neutral-800 text-white border border-neutral-600' : 'text-neutral-600 border border-transparent'}`}>Minha Foto</button>
                                            <button onClick={() => setModelSource('ai')} className={`flex-1 py-2 text-xs font-bold uppercase rounded-lg ${modelSource === 'ai' ? 'bg-neutral-800 text-white border border-neutral-600' : 'text-neutral-600 border border-transparent'}`}>Modelo IA</button>
                                        </div>
                                        {modelSource === 'upload' ? <ImageUploader image={personImage} onImageUpload={(f) => handleImageUpload(f, 'person')} title="Foto da Pessoa" isUploading={isUploading.person} icon={<IconUpload />} /> : <div className="grid grid-cols-2 gap-4 h-full content-start">{['woman', 'man', 'girl', 'boy'].map((model) => (<button key={model} onClick={() => setSelectedModel(model)} className={`aspect-square rounded-xl border-2 flex flex-col items-center justify-center gap-3 transition-all ${selectedModel === model ? 'border-emerald-500 bg-emerald-900/20 text-white' : 'border-neutral-800 bg-neutral-900 text-neutral-500 hover:border-neutral-600'}`}><IconUserGroup /><span className="uppercase text-xs font-bold">{model}</span></button>))}</div>}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    
                    <div className="mt-12 border-t border-neutral-800 pt-10">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                            <div><label className="block text-xs font-bold text-neutral-500 mb-2 uppercase tracking-widest">Detalhes Extras</label><input type="text" placeholder="Ex: Sorrindo, luz do sol..." value={variationPrompt} onChange={(e) => setVariationPrompt(e.target.value)} className="w-full bg-neutral-950 border border-neutral-700 rounded-lg py-3 px-4 focus:outline-none focus:border-emerald-500 text-white placeholder-neutral-600 transition-colors" disabled={inputMode === 'product' && productType === 'still'} /></div>
                            <div><label className="block text-xs font-bold text-neutral-500 mb-2 uppercase tracking-widest">Quantidade</label><select value={numberOfImages} onChange={(e) => setNumberOfImages(Number(e.target.value))} className="w-full bg-neutral-950 border border-neutral-700 rounded-lg py-3 px-4 focus:outline-none focus:border-emerald-500 text-white transition-colors cursor-pointer"><option value={2}>2 Fotos</option><option value={4}>4 Fotos</option><option value={8}>8 Fotos</option></select></div>
                        </div>
                        <div className="text-center">
                             <Button onClick={handleGenerateClick} disabled={isLoading} primary className="text-lg px-16 py-4 shadow-xl hover:shadow-2xl transition-all duration-500 font-cinzel font-bold">
                             <div className="flex items-center gap-3">{isLoading ? <><div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-black"></div><span className="tracking-wider">PROCESSANDO</span></> : <><IconSparkles /><span className="tracking-wider">GERAR IMAGENS</span></>}</div>
                             </Button>
                             {error && <p className="text-red-500 text-center text-xs mt-4 bg-red-500/10 py-2 rounded-lg border border-red-500/20">{error}</p>}
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-12" ref={resultsRef}>
                    {generatedImages.length > 0 ? (
                        <div className="mt-24 space-y-10">
                             <div className="flex items-center justify-between border-b border-neutral-800 pb-6"><h2 className="text-3xl font-light text-white tracking-tight font-cinzel">Galeria Gerada</h2><button onClick={handleStartOver} className="text-sm text-emerald-500 hover:text-emerald-400 transition-colors uppercase tracking-widest font-bold">Nova Sessão</button></div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                {generatedImages.map((img, i) => (
                                    img.status === 'success' ? 
                                    <PhotoDisplay key={i} imageUrl={img.imageUrl} onDownload={(ratio) => handleDownload(img.imageUrl, ratio)} onRegenerate={() => handleGenerateClick()} caption={img.caption} captionLoading={img.captionLoading} onGenerateCaption={() => handleGenerateCaption(i)} /> 
                                    : img.status === 'failed' ? 
                                    <ErrorCard key={i} onRegenerate={() => handleGenerateClick()} /> 
                                    : <LoadingCard key={i} text={img.loadingText} />
                                ))}
                            </div>
                        </div>
                    ) : null}
                </div>

                <div className="text-center pb-8 border-t border-neutral-900 pt-8 mt-16">
                    <button onClick={() => setShowLegalModal(true)} className="text-neutral-600 text-xs hover:text-white uppercase tracking-widest transition-colors">Termos de Uso</button>
                    <p className="text-neutral-700 text-[10px] mt-2 font-mono">© 2026 Lumina Studio</p>
                </div>
            </div>

            <LegalModal isOpen={showLegalModal} onClose={() => setShowLegalModal(false)} />
            <ErrorNotification message={error} onDismiss={() => setError(null)} />
            <ImageZoomModal imageUrl={zoomedImage} onClose={() => setZoomedImage(null)} />
        </div>
    );
};

export default App;