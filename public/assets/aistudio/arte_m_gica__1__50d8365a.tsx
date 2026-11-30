import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';

// --- ÍCONES SVG ---
const SparklesIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"/></svg>;
const MagicWandIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/><path d="M12 3v18"/><path d="M17.8 20.2 16 15l-1.8 5.2"/><path d="M9 12H4l2 3-2 3h5"/><path d="m15 12-3 3 3 3"/></svg>;
const DownloadIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>;
const UploadIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>;
const XIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>;
const CreateIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>;
const LayoutIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>;
const LayersIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>;
const CampaignIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 6V4H8"/><path d="M12 18v-2h4"/><path d="m18 12 4-4"/><path d="m6 12-4 4"/><path d="M12 12a6 6 0 0 0-6-6h0a6 6 0 0 0-6 6v0a6 6 0 0 0 6 6h0a6 6 0 0 0 6-6Z"/><path d="M12 12a6 6 0 0 1 6-6h0a6 6 0 0 1 6 6v0a6 6 0 0 1-6 6h0a6 6 0 0 1-6-6Z"/></svg>;
const ModelIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a4 4 0 0 0-4 4v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2h-2V6a4 4 0 0 0-4-4Z"/><path d="M6 10v2a6 6 0 0 0 12 0v-2"/></svg>;
const CaptionIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h12"/></svg>;
const ClipboardIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>;
const MockupIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><path d="M8 21h8"/><path d="M12 17v4"/></svg>;
const LockIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>;
const EyeIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>;
const EyeOffIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>;
const ScanIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2-2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/><path d="m16 16-1.9-1.9"/></svg>;
const PaletteIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>;
const ComicIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M13 8H7"/><path d="M17 12H7"/></svg>;
const MegaphoneIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>;
const SmartphoneIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>;
const FileTextIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>;
const TypeIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>;
const MoveIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="5 9 2 12 5 15"></polyline><polyline points="9 5 12 2 15 5"></polyline><polyline points="19 9 22 12 19 15"></polyline><polyline points="9 19 12 22 15 19"></polyline><line x1="2" y1="12" x2="22" y2="12"></line><line x1="12" y1="2" x2="12" y2="22"></line></svg>;
const Loader2Icon = () => <svg className="animate-spin" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>;

// --- COMPONENTE DE TRATAMENTO DE ERROS ---
class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }
    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }
    componentDidCatch(error, errorInfo) {
        console.error("Erro capturado pelo ErrorBoundary:", error, errorInfo);
    }
    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen bg-[#050505] flex items-center justify-center p-4">
                    <div className="bg-red-500/10 border border-red-500 p-8 rounded-xl max-w-lg w-full text-center">
                        <h2 className="text-xl font-bold text-red-500 mb-4">Ocorreu um problema na aplicação</h2>
                        <p className="text-red-200 text-sm break-words">{this.state.error?.message || "Erro desconhecido"}</p>
                        <button onClick={() => window.location.reload()} className="mt-6 px-6 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors">
                            Recarregar Página
                        </button>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

// --- CÓDIGO DE ACESSO ---
const ACCESS_CODE = "VIP2026";

// Função utilitária para retry
const fetchWithRetry = async (url, options, retries = 3, backoff = 1000) => {
    try {
        const response = await fetch(url, options);
        if (!response.ok) {
             let errorMessage = response.statusText || `HTTP ${response.status}`;
             try {
                 const errorData = await response.json();
                 if (errorData.error && errorData.error.message) {
                     errorMessage = errorData.error.message;
                 }
             } catch (e) {}

             if (retries > 0 && (response.status === 429 || response.status >= 500)) {
                 await new Promise(r => setTimeout(r, backoff));
                 return fetchWithRetry(url, options, retries - 1, backoff * 2);
             }
             throw new Error(errorMessage);
        }
        return response;
    } catch (err) {
        if (retries > 0) {
            await new Promise(r => setTimeout(r, backoff));
            return fetchWithRetry(url, options, retries - 1, backoff * 2);
        }
        throw err;
    }
};

const SidebarButton = ({ active, icon, label, onClick }) => (
    <button 
        onClick={onClick} 
        className={`w-full p-4 rounded-xl flex items-center gap-4 transition-all duration-300 group relative overflow-hidden border ${active ? 'border-pink-500/30 bg-zinc-900 shadow-lg shadow-purple-900/20' : 'border-transparent hover:bg-zinc-800/50 hover:border-zinc-700'}`}
    >
        {active && <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-purple-500 via-pink-500 to-orange-500"></div>}
        <div className={`p-2 rounded-lg transition-colors ${active ? 'bg-gradient-to-br from-purple-500/20 to-pink-500/20 text-pink-400' : 'bg-zinc-800 text-zinc-400 group-hover:text-zinc-200 group-hover:bg-zinc-700'}`}>
            {icon}
        </div>
        <span className={`text-left font-medium text-sm sm:text-base ${active ? 'text-white' : 'text-zinc-400 group-hover:text-zinc-200'} whitespace-nowrap`}>{label}</span>
        {active && <div className="absolute right-4 text-pink-500 animate-pulse"><SparklesIcon /></div>}
    </button>
);

const ImageUploader = ({ label, imagePreview, onFileChange, onRemove, id, isRequired = false }) => (
    <div className="space-y-2">
        <label className="font-semibold text-lg text-zinc-300">{label}</label>
        {imagePreview ? (
            <div className="relative group">
                <img src={imagePreview} alt="Prévia" className="rounded-lg w-full max-h-48 object-contain bg-zinc-900 border border-zinc-800" />
                <button onClick={onRemove} className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-2 opacity-0 group-hover:opacity-100 transition-all hover:bg-red-500" title="Remover imagem"><XIcon /></button>
            </div>
        ) : (
            <div className="relative border-2 border-dashed border-zinc-800 hover:border-pink-500/50 rounded-xl p-8 text-center transition-colors bg-zinc-900/50 group cursor-pointer">
                <div className="mx-auto h-12 w-12 text-zinc-600 group-hover:text-pink-500 transition-colors flex items-center justify-center">
                    <UploadIcon />
                </div>
                <label htmlFor={id} className="relative cursor-pointer mt-4 block text-sm font-semibold text-pink-500 hover:text-pink-400 w-full h-full">
                    <span>Clique para enviar imagem</span>
                    <input id={id} name={id} type="file" className="sr-only" onChange={onFileChange} accept="image/*" />
                </label>
                <p className="text-xs text-zinc-500 mt-1">PNG, JPG até 10MB</p>
            </div>
        )}
    </div>
);

const cropImageToAspectRatio = (imageBase64, ratioStr) => {
    return new Promise((resolve) => {
        const img = new Image();
        img.src = imageBase64.startsWith('data:') ? imageBase64 : `data:image/png;base64,${imageBase64}`;
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            let targetRatio = 1;
            if (ratioStr === '16:9') targetRatio = 16/9;
            else if (ratioStr === '9:16') targetRatio = 9/16;
            
            let sourceWidth = img.width;
            let sourceHeight = img.height;
            let sourceRatio = sourceWidth / sourceHeight;
            
            let drawWidth = sourceWidth;
            let drawHeight = sourceHeight;
            let startX = 0;
            let startY = 0;

            if (sourceRatio > targetRatio) {
                // Imagem original é mais larga que o alvo (ex: input 16:9, alvo 9:16)
                drawWidth = sourceHeight * targetRatio;
                startX = (sourceWidth - drawWidth) / 2;
                drawHeight = sourceHeight; // Mantém altura original
            } else {
                // Imagem original é mais alta que o alvo
                drawHeight = sourceWidth / targetRatio;
                startY = (sourceHeight - drawHeight) / 2;
                drawWidth = sourceWidth; // Mantém largura original
            }

            canvas.width = drawWidth;
            canvas.height = drawHeight;
            
            ctx.drawImage(img, startX, startY, drawWidth, drawHeight, 0, 0, drawWidth, drawHeight);
            resolve(canvas.toDataURL('image/png').split(',')[1]);
        };
    });
};

// --- LOGICA DE BALÕES COMIC FLOW ---
const BUBBLE_CONFIG = {
    fontSizeRatio: 0.038, 
    paddingRatio: 0.03,   
    maxWidthRatio: 0.5,   
    borderRadiusRatio: 0.08,      
    tailSizeRatio: 0.05   
};

const drawBubble = (ctx, text, width) => {
    if (!text) return; // Proteção adicional
    
    const fontSize = width * BUBBLE_CONFIG.fontSizeRatio; 
    const lineHeight = fontSize * 1.2; 
    const paddingH = width * BUBBLE_CONFIG.paddingRatio * 1.5; 
    const paddingV = width * BUBBLE_CONFIG.paddingRatio; 
    const borderWidth = width * 0.005; 

    ctx.font = `bold ${fontSize}px "Comic Sans MS", "Comic Neue", cursive`; 
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    const maxTextWidth = width * BUBBLE_CONFIG.maxWidthRatio; 
    const words = text.split(' ');
    let line = '';
    const lines = [];
    
    for(let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + ' ';
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxTextWidth && n > 0) {
            lines.push(line);
            line = words[n] + ' ';
        } else {
            line = testLine;
        }
    }
    lines.push(line);

    let maxLineWidth = 0;
    lines.forEach(l => {
        const w = ctx.measureText(l).width;
        if (w > maxLineWidth) maxLineWidth = w;
    });

    const bubbleWidth = maxLineWidth + (paddingH * 2);
    const bubbleHeight = (lines.length * lineHeight) + (paddingV * 2);
    const bubbleX = width - bubbleWidth - (width * 0.05); 
    const bubbleY = width * 0.025; // EMPURRADO MAIS PARA CIMA (era 0.05)
    const r = width * BUBBLE_CONFIG.borderRadiusRatio; 
    const effectiveR = Math.min(r, bubbleHeight / 2);

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.3)";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 3;

    ctx.beginPath();
    ctx.moveTo(bubbleX + effectiveR, bubbleY);
    ctx.lineTo(bubbleX + bubbleWidth - effectiveR, bubbleY);
    ctx.quadraticCurveTo(bubbleX + bubbleWidth, bubbleY, bubbleX + bubbleWidth, bubbleY + effectiveR);
    ctx.lineTo(bubbleX + bubbleWidth, bubbleY + bubbleHeight - effectiveR);
    ctx.quadraticCurveTo(bubbleX + bubbleWidth, bubbleY + bubbleHeight, bubbleX + bubbleWidth - effectiveR, bubbleY + bubbleHeight);
    ctx.lineTo(bubbleX + effectiveR, bubbleY + bubbleHeight);
    ctx.quadraticCurveTo(bubbleX, bubbleY + bubbleHeight, bubbleX, bubbleY + bubbleHeight - effectiveR);
    ctx.lineTo(bubbleX, bubbleY + effectiveR);
    ctx.quadraticCurveTo(bubbleX, bubbleY, bubbleX + effectiveR, bubbleY);
    ctx.closePath();

    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore(); 

    ctx.lineWidth = borderWidth;
    ctx.strokeStyle = '#000000';
    ctx.stroke();

    const tailBaseW = width * 0.04;
    const tailH = width * 0.045; // CAUDA MENOR PARA NÃO BATER NO ROSTO (era 0.06)
    const tailStartX = bubbleX + (bubbleWidth * 0.3); 
    const tailStartY = bubbleY + bubbleHeight - (borderWidth / 2); 
    const tipX = tailStartX - (width * 0.05); 
    const tipY = tailStartY + tailH;

    ctx.beginPath();
    ctx.moveTo(tailStartX, tailStartY); 
    ctx.quadraticCurveTo(tailStartX - (tailBaseW * 0.2), tailStartY + (tailH * 0.5), tipX, tipY);
    ctx.quadraticCurveTo(tailStartX + (tailBaseW * 0.5), tailStartY + (tailH * 0.3), tailStartX + tailBaseW, tailStartY);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    
    ctx.beginPath();
    ctx.moveTo(tailStartX, tailStartY);
    ctx.quadraticCurveTo(tailStartX - (tailBaseW * 0.2), tailStartY + (tailH * 0.5), tipX, tipY);
    ctx.quadraticCurveTo(tailStartX + (tailBaseW * 0.5), tailStartY + (tailH * 0.3), tailStartX + tailBaseW, tailStartY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(tailStartX + borderWidth, tailStartY);
    ctx.lineTo(tailStartX + tailBaseW - borderWidth, tailStartY);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = borderWidth + 2;
    ctx.stroke();

    ctx.fillStyle = '#000000';
    const textBlockCenterY = bubbleY + (bubbleHeight / 2) + (fontSize * 0.1); 
    const textBlockCenterX = bubbleX + (bubbleWidth / 2);

    lines.forEach((l, i) => {
        const lineOffset = (i - (lines.length - 1) / 2) * lineHeight;
        ctx.fillText(l.trim(), textBlockCenterX, textBlockCenterY + lineOffset);
    });
};

const generateCompositeImage = (panel, aspectRatio) => {
    return new Promise((resolve, reject) => {
        if (!panel.imageUrl) { reject("No image"); return; }
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = panel.imageUrl;
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            let targetWidth = 1080;
            let targetHeight = aspectRatio === '9:16' ? 1920 : 1080;
            canvas.width = targetWidth;
            canvas.height = targetHeight;
            const scale = Math.max(targetWidth / img.naturalWidth, targetHeight / img.naturalHeight);
            const x = (targetWidth / 2) - (img.naturalWidth / 2) * scale;
            const y = (targetHeight / 2) - (img.naturalHeight / 2) * scale;
            ctx.drawImage(img, x, y, img.naturalWidth * scale, img.naturalHeight * scale);
            drawBubble(ctx, panel.text, targetWidth);
            resolve(canvas.toDataURL('image/jpeg', 0.95));
        };
        img.onerror = (e) => reject(e);
    });
};

// --- FUNÇÕES E CONSTANTES DO ADS STUDIO PRO ---
const TYPOGRAPHY_STYLES = {
  'Revista/Dourado': {
    linha1: { font: '600 32px "Montserrat", sans-serif', color: '#E2B753', shadow: 10, uppercase: true },
    linha2: { font: '900 130px "Playfair Display", serif', color: '#FFFFFF', stroke: 'transparent', shadow: 15, uppercase: true },
    linha3: { font: 'italic 600 42px "Playfair Display", serif', color: '#E2B753', shadow: 10, uppercase: false },
    align: 'center'
  },
  'Moderno/Elegante': {
    linha1: { font: '500 36px "Montserrat", sans-serif', color: '#FFFFFF', shadow: 10, uppercase: false },
    linha2: { font: 'italic 900 125px "Playfair Display", serif', color: '#E3D3BA', stroke: 'transparent', shadow: 15, uppercase: true },
    linha3: { font: '300 28px "Montserrat", sans-serif', color: '#FFFFFF', shadow: 10, uppercase: false },
    align: 'center'
  },
  'Impacto Cursivo': {
    linha1: { font: '700 65px "Dancing Script", cursive', color: '#FFFFFF', shadow: 12, uppercase: false },
    linha2: { font: '900 140px "Montserrat", sans-serif', color: '#FFFFFF', stroke: 'transparent', shadow: 15, uppercase: true },
    linha3: { font: '700 24px "Montserrat", sans-serif', color: '#FFFFFF', shadow: 10, uppercase: true, letterSpacing: 4 },
    align: 'center'
  }
};

const scaleFontString = (fontStr, scalePercent) => {
    const scale = scalePercent / 100;
    return fontStr.replace(/(\d+)px/, (match, p1) => `${Math.round(parseInt(p1) * scale)}px`);
};

const getFontSize = (fontString) => {
    const match = fontString.match(/(\d+)px/);
    return match ? parseInt(match[1], 10) : 40;
};

const measureTextHeight = (ctx, text, maxWidth, lineHeight, font, letterSpacing = 0) => {
    if (!text) return 0;
    ctx.font = font;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${letterSpacing}px`;
    
    const words = text.split(' ');
    let line = '';
    let lines = 1;
    for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + ' ';
        if (ctx.measureText(testLine).width > maxWidth && n > 0) {
            lines++;
            line = words[n] + ' ';
        } else {
            line = testLine;
        }
    }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; 
    return lines * lineHeight;
};

const renderActualText = (ctx, line, y, offsetX, maxWidth, width, config, typography) => {
    const padding = (width - maxWidth) / 2;
    let drawX = typography.align === 'center' ? (width / 2) + offsetX : padding + offsetX;

    ctx.fillStyle = config.color;

    if (config.gradient) {
        const textMetrics = ctx.measureText(line);
        const safeWidth = isNaN(textMetrics.width) ? 100 : textMetrics.width;
        const startX = typography.align === 'center' ? drawX - safeWidth/2 : drawX;
        
        const gradient = ctx.createLinearGradient(startX, y - 50, startX + safeWidth, y + 20);
        gradient.addColorStop(0, config.gradient[0]);
        gradient.addColorStop(1, config.gradient[1]);
        ctx.fillStyle = gradient;
    }

    if (config.stroke && config.stroke !== 'transparent') {
        ctx.strokeStyle = config.stroke;
        ctx.lineWidth = 4;
        ctx.strokeText(line, drawX, y);
    }
    
    ctx.fillText(line, drawX, y);
};

const drawTextLine = (ctx, text, y, offsetX, maxWidth, width, config, typography, scalePercent) => {
    if (!text) return y;
    
    const scaledFont = scaleFontString(config.font, scalePercent);
    ctx.font = scaledFont;
    ctx.textAlign = typography.align;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${config.letterSpacing || 0}px`;
    
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = config.shadow;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 3;

    const words = text.split(' ');
    let line = '';
    let currentY = y;
    const lineHeight = getFontSize(scaledFont) * 1.2;

    for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + ' ';
        if (ctx.measureText(testLine).width > maxWidth && n > 0) {
            renderActualText(ctx, line.trim(), currentY, offsetX, maxWidth, width, config, typography);
            line = words[n] + ' ';
            currentY += lineHeight;
        } else {
            line = testLine;
        }
    }
    renderActualText(ctx, line.trim(), currentY, offsetX, maxWidth, width, config, typography);
    
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; 
    return currentY + lineHeight;
};


const LIFESTYLE_SCENARIOS_PRODUCT = [
    "posicionado elegantemente sobre uma mesa de madeira rústica com luz natural suave incidindo pela janela",
    "em destaque sobre um balcão de mármore branco em um ambiente minimalista e luxuoso",
    "sendo segurado delicadamente por mãos humanas (foco no produto) em um contexto de uso real",
    "em uma prateleira decorada com plantas sutis ao fundo, criando uma atmosfera acolhedora",
    "sobre um tecido de linho amassado artisticamente, destacando a textura do material",
    "em um ambiente de estúdio com fundo infinito colorido suave que complementa a cor do objeto",
    "em uma cena de piquenique ao ar livre, com grama desfocada e luz do sol filtrada",
    "sobre uma mesa de centro moderna com livros de arte e uma vela ao fundo (profundidade de campo)",
    "em um cenário noturno aconchegante, iluminado por luzes quentes (fairy lights) ao fundo",
    "exposto em um nicho de parede com iluminação direcionada de galeria de arte",
    "próximo a uma janela com gotas de chuva, criando uma atmosfera nostálgica e reflexiva",
    "em uma composição flat-lay (vista de cima) organizado com elementos botânicos secos"
];

const LIFESTYLE_SCENARIOS_PERSON = [
    "sentada em um café charmoso em Paris, com luz natural iluminando o rosto, segurando uma xícara de porcelana",
    "caminhando por uma rua urbana arborizada em um dia de sol, com movimento natural no cabelo",
    "em um ambiente de home office clean e moderno, sorrindo espontaneamente enquanto olha para algo fora da câmera",
    "relaxando em um sofá confortável em uma sala de estar bem decorada, lendo um livro ou revista",
    "em um jardim botânico ou parque com muitas flores e verde ao redor, com luz dourada do fim da tarde",
    "encostada em uma parede de tijolinhos brancos em um loft industrial, com pose de moda casual",
    "em uma livraria antiga e aconchegante, folheando um livro com expressão interessada",
    "tomando um suco ou drink colorido em um terraço com vista para a cidade ao fundo",
    "em uma cozinha gourmet iluminada, preparando algo ou interagindo com alimentos frescos",
    "em frente a uma vitrine de loja elegante, vendo seu reflexo ou admirando algo",
    "sentada em uma escadaria de prédio histórico com arquitetura clássica",
    "em um estúdio de arte ou atelier, cercada por tintas e quadros, com uma vibe criativa"
];


// Componente principal do aplicativo
function MainApp() {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [accessInput, setAccessInput] = useState('');
    const [loginError, setLoginError] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const apiKey = ""; 

    const [mode, setMode] = useState('create');
    const [prompt, setPrompt] = useState('');
    const [engineeredPrompt, setEngineeredPrompt] = useState('');
    const [selectedStyle, setSelectedStyle] = useState('Livre');
    
    const [aspectRatio, setAspectRatio] = useState('1:1');
    const aspectRatios = useMemo(() => ['1:1', '16:9', '9:16'], []);

    const [generatedImage, setGeneratedImage] = useState(null);
    const [campaignResults, setCampaignResults] = useState([]);
    const [contentPackage, setContentPackage] = useState(null);
    const [editableContent, setEditableContent] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [primaryImage, setPrimaryImage] = useState(null);
    const [primaryImagePreview, setPrimaryImagePreview] = useState(null);
    
    const [secondaryImage, setSecondaryImage] = useState(null);
    const [secondaryImagePreview, setSecondaryImagePreview] = useState(null);
    const [logoImage, setLogoImage] = useState(null);
    const [logoImagePreview, setLogoImagePreview] = useState(null);
    const [paletteColors, setPaletteColors] = useState([]); 
    const [colorExplosionGender, setColorExplosionGender] = useState('Mulher');

    const [selectedScenario, setSelectedScenario] = useState('Estúdio (Fundo Neutro)');
    const [selectedPhotoStyle, setSelectedPhotoStyle] = useState('Packshot Comercial (Fundo Branco)'); 
    const [adTopic, setAdTopic] = useState('');
    const [customScenario, setCustomScenario] = useState('');
    const [campaignSceneMode, setCampaignSceneMode] = useState('Automático');
    const [copiedText, setCopiedText] = useState(null);
    const [interaction, setInteraction] = useState('Segurando o produto');
    
    const [modelGender, setModelGender] = useState('Feminino');
    const [modelBodyType, setModelBodyType] = useState('Padrão');
    const [modelAge, setModelAge] = useState('26-35 anos');
    const [modelSkinTone, setModelSkinTone] = useState('Parda');
    const [modelEthnicity, setModelEthnicity] = useState('Latina');
    const [modelHairColor, setModelHairColor] = useState('Castanho');
    const [modelHairStyle, setModelHairStyle] = useState('Longo Liso');
    const [modelPose, setModelPose] = useState('Em pé');
    const [addModel, setAddModel] = useState(false);

    const [selectedProduct, setSelectedProduct] = useState('Caneca');
    const [campaignImageCount, setCampaignImageCount] = useState(6);
    const [includeModelInColors, setIncludeModelInColors] = useState(true);

    // Comic Flow State
    const [comicStep, setComicStep] = useState('input');
    const [comicPanels, setComicPanels] = useState([]);
    const [comicTitle, setComicTitle] = useState('');

    // --- ADS STUDIO PRO STATE ---
    const [adsProductDesc, setAdsProductDesc] = useState('');
    const [adsObjective, setAdsObjective] = useState('Neutro');
    const [adsCustomObjective, setAdsCustomObjective] = useState('');
    const [adsNiche, setAdsNiche] = useState('Neutro');
    const [adsCustomNiche, setAdsCustomNiche] = useState('');
    const [adsStyle, setAdsStyle] = useState('Neutro');
    const [adsCustomStyle, setAdsCustomStyle] = useState('');
    const [adsFormat, setAdsFormat] = useState('story');
    const [adsStatus, setAdsStatus] = useState('idle');
    const [adsProgressText, setAdsProgressText] = useState('');
    const [adsErrorMsg, setAdsErrorMsg] = useState('');
    const [adsEditorCards, setAdsEditorCards] = useState([]);
    const [adsImagesLoaded, setAdsImagesLoaded] = useState(false);
    const [adsDraggingIndex, setAdsDraggingIndex] = useState(null);
    const [adsDragStart, setAdsDragStart] = useState({ x: 0, y: 0, target: null, initialOffsetX: 0, initialOffsetY: 0 });
    const [adsCanvasUrlsState, setAdsCanvasUrlsState] = useState([]);
    
    const adsCanvasRefs = useRef([]);
    const adsLoadedImagesRef = useRef([]);
    const adsHitBoxesRef = useRef([{}, {}, {}, {}]);

    const posterRef = useRef(null);

    const modeTitles = useMemo(() => ({
        create: 'Estúdio Criativo',
        recreate: 'Recriar & Prompt',
        caption: 'Gerador de Legendas',
        campaign: 'Vitrini IA',
        colors: 'Ensaio Temático', 
        model: 'Modelo Mágico',
        scene: 'Cena Mágica',
        mockup: 'Mockup Profissional',
        comic: 'Comic Flow',
        ads: 'Ads Studio PRO'
    }), []);

    useEffect(() => {
        const scriptId = 'html2canvas-script';
        if (!document.getElementById(scriptId)) {
            const script = document.createElement('script');
            script.id = scriptId;
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
            script.async = true;
            document.head.appendChild(script);
        }
    }, []);

    useEffect(() => {
        const linkId = 'ads-fonts-script';
        if (!document.getElementById(linkId)) {
            const link = document.createElement('link');
            link.id = linkId;
            link.href = 'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Dancing+Script:wght@700&family=Montserrat:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,400&family=Playfair+Display:ital,wght@0,600;0,700;0,900;1,600;1,700;1,900&family=Poppins:wght@400;600;800;900&display=swap';
            link.rel = 'stylesheet';
            document.head.appendChild(link);
        }
    }, []);
    
    useEffect(() => {
        setEditableContent(contentPackage);
    }, [contentPackage]);

    useEffect(() => {
        setGeneratedImage(null);
        setCampaignResults([]);
        setContentPackage(null);
        setError(null);
        setIsLoading(false);
        setPrimaryImage(null);
        setPrimaryImagePreview(null);
        setSecondaryImage(null);
        setSecondaryImagePreview(null);
        setLogoImage(null);
        setLogoImagePreview(null);
        setPrompt('');
        setEngineeredPrompt('');
        setPaletteColors([]);
        
        // Comic Reset
        setComicStep('input');
        setComicPanels([]);
        setComicTitle('');

        // Ads Reset
        setAdsStatus('idle');
        setAdsEditorCards([]);
        setAdsImagesLoaded(false);
        setAdsErrorMsg('');
        adsCanvasRefs.current = [];
        adsLoadedImagesRef.current = [];
        adsHitBoxesRef.current = [{}, {}, {}, {}];
        setAdsCanvasUrlsState([]);

    }, [mode]);

    const handleLogin = (e) => {
        e.preventDefault();
        if (accessInput.trim().toUpperCase() === ACCESS_CODE) {
            setIsAuthenticated(true);
            setLoginError('');
        } else {
            setLoginError('Código de acesso inválido. Tente novamente.');
        }
    };

    const copyToClipboardPrompt = () => {
        if (!engineeredPrompt) return;
        const textArea = document.createElement("textarea");
        textArea.value = engineeredPrompt;
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            alert('Prompt copiado para a área de transferência!');
        } catch (err) {
            console.error('Falha ao copiar texto: ', err);
        }
        document.body.removeChild(textArea);
    };
    
    const styles = useMemo(() => [
        { name: 'Livre', modifier: '' }, 
        { name: 'Boneca 3D', modifier: 'sophisticated cute 3D stylized illustration, Pixar/Disney inspired but ADULT aesthetic, using the uploaded photo as main face reference, maintaining total fidelity to facial identity, high quality 8k render, elegant, polished, no text, clean background' },
        { name: 'Realista 4K', modifier: 'ultra realistic 4k photography, cinematic lighting, sharp focus, professional photo' },
        { name: 'Anime', modifier: 'anime art style, japanese animation, 2d, high quality drawing, vibrant colors' },
        { name: 'Estilo Disney', modifier: 'classic 2D Disney animation style, hand drawn, cel animation, flat color' },
        { name: 'Disney Pixar', modifier: '3D Disney Pixar animation style, 3d render, cute, expressive eyes, smooth textures, 3d modeling, volumetric lighting' },
        { name: 'Cartoon', modifier: 'western cartoon style, bold outlines, vibrant flat colors, caricature' },
        { name: 'HQ Clássico', modifier: 'classic comic book style, bold inks, ben-day dots, action packed, retro' },
        { name: 'Doodle Art', modifier: 'doodle art style, intricate and abstract patterns, black and white, hand-drawn lines' },
        { name: 'Ilustração Digital', modifier: 'digital painting, stylized realism portrait, beautiful lighting, character art, trending on artstation' },
        { name: 'Caricatura', modifier: 'exaggerated caricature style, funny, expressive features, cartoonish portrait' },
        { name: 'Adesivo', modifier: 'vector art sticker, thick white outline, die-cut' },
        { name: 'Logo', modifier: 'modern and simple logo design, clean background, vector, minimalist logo' },
        { name: 'Desenho', modifier: 'detailed pencil sketch, black and white, hand-drawn shading' },
        { name: 'Bordado', modifier: 'embroidery style, stitched texture, fabric background, detailed thread work' },
        { name: 'Livro Infantil', modifier: 'childrens book illustration, sweet and colorful, whimsical style' },
        { name: 'Minimalista', modifier: 'minimalist style, clean lines, few colors, lots of white space' },
        { name: 'Fantasia', modifier: 'magical fantasy art, ethereal, glowing lights, enchanted atmosphere' },
        { name: 'Aquarela', modifier: 'watercolor painting, soft edges, paper texture' },
        { name: 'Pintura Digital', modifier: 'digital concept art, dramatic lighting, rich details' },
        { name: 'Desenhado à Mão', modifier: 'intricate ink illustration, hand-drawn, vintage feel' },
        { name: 'Texturizado', modifier: 'mixed media collage, textured, abstract patterns' },
        { name: 'Cores Pastel', modifier: 'soft pastel color palette, dreamy, light and gentle aesthetic' },
        { name: 'Arte Chibi', modifier: 'japanese chibi style, super cute, big head, small body' },
        { name: 'Chibi Moderno', modifier: 'modern fashion chibi character, detailed hair, big expressive eyes, stylish outfit, full body character design, clean vector art' },
        { name: 'Estilo Boneca', modifier: 'estilo de ilustração digital de boneca fofa, olhos grandes e expressivos, pele lisa, cabelo detalhado, arte de personagem super fofa' },
        { name: 'Personagem Fofo', modifier: 'kawaii character design, adorable, friendly, cute' },
        { name: 'Kawaii', modifier: 'extreme kawaii style, japanese pop culture, sparkles, sweet colors' },
        { name: 'Cyberpunk', modifier: 'cyberpunk style, futuristic city, neon lights, high tech, dystopian atmosphere' },
        { name: 'Caricatura Realista', modifier: 'ilustração digital caricatural-realista no estilo criativo' },
        { name: 'Pixel Art', modifier: 'pixel art style, 8-bit, retro video game aesthetic, pixelated' },
        { name: 'Arte Gótica', modifier: 'gothic art style, dark, mysterious, medieval architecture, dramatic atmosphere' },
        { name: 'Padrão Contínuo', modifier: 'seamless pattern, repeating tile, wallpaper' },
    ], []);

    const scenarios = useMemo(() => [
        { name: 'Estúdio (Fundo Neutro)', modifier: 'in a professional photo studio with a clean, neutral background and soft lighting' },
        { name: 'Vista Superior (Flat Lay)', modifier: 'professional top-down flat lay photography, directly from above, on a clean aesthetic desk surface with soft natural lighting' },
        { name: 'Mesa de Trabalho (Notebook e Café)', modifier: 'on a desk with a laptop, a cup of coffee, and fresh flowers arranged on the side, creating a cozy and professional workspace atmosphere' },
        { name: 'Sala Moderna', modifier: 'in a modern and stylish living room, with contemporary furniture and decor' },
        { name: 'Escritório Moderno', modifier: 'in a sleek, modern office environment, with a clean desk and professional background elements' },
        { name: 'Varanda Aconchegante', modifier: 'on a beautiful balcony with a city or nature view, during a sunny day' },
        { name: 'Cenário Natalino', modifier: 'a festive Christmas scene, with a decorated christmas tree, twinkling lights, and presents' },
        { name: 'Praça Arborizada', modifier: 'in a beautiful city park with many trees, benches, and soft sunlight' },
        { name: 'Rua Urbana Descolada', modifier: 'on a stylish city street with a blurred background, possibly with graffiti or modern architecture' },
        { name: 'Floresta Encantada', modifier: 'in an enchanted forest with magical glowing lights, mossy trees, and a fantasy atmosphere' },
        { name: 'Mesa de Festa', modifier: 'on a decorated party table with confetti, balloons, and festive items in the background' },
        { name: 'Cafeteria Aconchegante', modifier: 'a cozy and charming coffee shop interior with warm lighting and wooden furniture' },
        { name: 'Praia Tropical', modifier: 'on a sunny tropical beach with clear turquoise water and white sand' },
        { name: 'Quarto Infantil', modifier: 'in a playful and colorful children\'s bedroom with toys and soft lighting' },
        { name: 'Jardim Botânico', modifier: 'inside a lush botanical garden greenhouse with exotic plants and flowers' },
        { name: 'Madeira Rústica', modifier: 'on a rustic wooden surface, like a tabletop or against a wooden wall' },
        { name: 'Luxo (Mármore e Ouro)', modifier: 'on a luxurious white marble surface with subtle gold accents' },
        { name: 'Cozinha Moderna', modifier: 'a bright, modern kitchen with clean countertops' },
        { name: 'Capa de Revista', modifier: 'a high-fashion magazine cover shot, with dramatic lighting and a bold background' },
        { name: 'Fundo de Natureza', modifier: 'an outdoor nature setting, surrounded by lush green foliage and flowers' },
        { name: 'Outro (Descrever)', modifier: 'custom' },
    ], []);
    
    const photoStyles = useMemo(() => [
        { name: 'Fotografia Realista (Estúdio Profissional)', modifier: 'hyper-realistic, professional studio photography, 8k, sharp focus' },
        { name: 'Cinematográfico (Luz Dramática)', modifier: 'cinematic lighting, dramatic shadows, movie scene look, color grading' },
        { name: 'Editorial de Moda (High Fashion)', modifier: 'high fashion magazine style, vogue, bold pose, sophisticated' },
        { name: 'Retrato Corporativo (LinkedIn/Business)', modifier: 'professional headshot, business attire, clean background, confident look' },
        { name: 'Lifestyle Natural (Luz do Dia)', modifier: 'candid shot, natural sunlight, organic feel, authentic moment' },
        { name: 'Preto e Branco Clássico (Fine Art)', modifier: 'black and white photography, fine art, high contrast, timeless' },
        { name: 'Minimalismo Arquitetônico', modifier: 'clean lines, geometric composition, negative space, modern architecture' },
        { name: 'Vintage Editorial (Anos 90)', modifier: '90s fashion style, film grain, retro aesthetic, analog camera look' },
        { name: 'Fotografia de Rua (Documental)', modifier: 'street photography, urban candid, raw, documentary style' },
        { name: 'Dark Moody (Contraste Alto)', modifier: 'low key lighting, deep shadows, emotional, atmospheric' },
        { name: 'Comercial / Publicitário (Clean)', modifier: 'clean product photography, bright lighting, advertising standard, sharp' },
        { name: 'Golden Hour (Luz Solar Suave)', modifier: 'warm lighting, sunset glow, soft shadows, magical atmosphere' },
        { name: 'Fotografia de Produto (Macro/Detalhe)', modifier: 'macro shot, extreme detail, close-up, texture focus' },
        { name: 'Estilo Nórdico (Tons Terrosos e Neutros)', modifier: 'scandinavian style, neutral tones, earth colors, cozy, minimalist' },
        { name: 'Lookbook de Moda (Urbano)', modifier: 'urban fashion lookbook, street style, trendy, full body shot' },
    ], []);

    const interactions = useMemo(() => [
        'Segurando o produto',
        'Ao lado do produto',
        'Usando o produto',
        'Apontando para o produto',
        'Olhando para o produto',
    ], []);

    const mockupProducts = useMemo(() => ({
        "Canecas e Copos": ["Caneca", "2 Canecas", "Caneca Mágica", "Caneca Coração", "Caneca Esmaltada", "Garrafa Térmica", "Copo Térmico", "Squeeze", "Porta-Copo"],
        "Vestuário": ["Camiseta", "Moletom", "Regata", "Body de Bebê", "Avental", "Chinelo"],
        "Decoração e Casa": ["Almofada", "Azulejo", "Toalha", "Quebra-Cabeça", "Relógio de Parede"],
        "Acessórios e Papelaria": ["Ecobag", "Sacochila Infantil", "Necessaire Slim", "Mousepad", "Capa de Celular", "Chaveiro", "Caderno"],
    }), []);

    // --- FUNÇÕES DE API ---

    const handleAnalyzeProduct = useCallback(async () => {
        setIsLoading(true); setError(null);
        if (!primaryImage) { setError("Por favor, envie a imagem do produto primeiro."); setIsLoading(false); return; }

        try {
            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
            const systemPrompt = `Você é um diretor de arte especialista em fotografia de produtos.
            Sua tarefa:
            1. Analise a imagem do produto enviada.
            2. Identifique o tipo de produto (ex: bolsa maternidade, mochila escolar, caneca, roupa).
            3. Com base no tipo, defina quem é o público-alvo (ex: mãe e bebê, criança, adulto no escritório).
            4. Crie uma descrição visual curta e rica para uma foto de vitrine (marketing), incluindo o produto e o modelo/contexto ideal.
            Retorne APENAS a descrição sugerida, sem introduções.`;

            const imageWithoutPrefix = primaryImage.data;
            const payload = {
                contents: [{ parts: [{ text: "Analise este produto e sugira o cenário." }, { inlineData: { mimeType: primaryImage.type, data: imageWithoutPrefix } }] }],
                systemInstruction: { parts: [{ text: systemPrompt }] },
            };
            
            const response = await fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await response.json();
            const suggestion = result.candidates?.[0]?.content?.parts?.[0]?.text;
            
            if (suggestion) setPrompt(suggestion.trim());
            else throw new Error("Não foi possível analisar o produto.");
        } catch (err) { setError(err.message); } finally { setIsLoading(false); }
    }, [primaryImage]);

    const handleSuggestCreativeScene = useCallback(async () => {
        setIsLoading(true); setError(null);
        if (!primaryImage) { setError("Por favor, envie a imagem do produto primeiro."); setIsLoading(false); return; }

        try {
            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
            const systemPrompt = `Você é um Diretor de Arte Criativo de alto nível para E-commerce.
            SUA TAREFA: Olhe para a imagem do produto e crie um ROTEIRO VISUAL (Prompt) para uma foto de lifestyle incrível e vendedora.
            Retorne APENAS o parágrafo descritivo do cenário sugerido. Seja criativo e específico nos elementos (comida, objetos, texturas).
            REGRA ABSOLUTA: O cenário DEVE ser específico e fazer sentido para o tipo de produto que está na foto. NUNCA repita cenários genéricos.`;

            const imageWithoutPrefix = primaryImage.data;
            const payload = {
                contents: [{ parts: [{ text: "Identifique exatamente qual é este produto e crie um cenário fotográfico rico, criativo e ÚNICO que combine especificamente com ele. Descreva apenas a cena visual." }, { inlineData: { mimeType: primaryImage.type, data: imageWithoutPrefix } }] }],
                systemInstruction: { parts: [{ text: systemPrompt }] },
            };
            
            const response = await fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await response.json();
            const suggestion = result.candidates?.[0]?.content?.parts?.[0]?.text;
            
            if (suggestion) setPrompt(suggestion.trim());
            else throw new Error("Não foi possível gerar a sugestão criativa.");
        } catch (err) { setError(err.message); } finally { setIsLoading(false); }
    }, [primaryImage]);

    const handleMagicPrompt = useCallback(async () => {
        setIsLoading(true); setError(null);
        if (!prompt) { setError('Por favor, insira uma ideia primeiro.'); setIsLoading(false); return; }
        const systemPrompt = "Você é um assistente criativo. Sua tarefa é pegar a ideia simples de um usuário e reescrevê-la em um prompt muito mais rico.";
        try {
            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
            const payload = { contents: [{ parts: [{ text: prompt }] }], systemInstruction: { parts: [{ text: systemPrompt }] }, };
            const response = await fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await response.json();
            const enhancedPrompt = result.candidates?.[0]?.content?.parts?.[0]?.text;
            if (enhancedPrompt) setPrompt(enhancedPrompt.trim());
            else throw new Error("Não foi possível aprimorar a sugestão.");
        } catch (err) { setError(err.message); } finally { setIsLoading(false); }
    }, [prompt]);

    const handleAnalyzeScene = useCallback(async () => {
        setIsLoading(true); setError(null);
        if (!primaryImage) { setError("Por favor, envie a imagem de referência primeiro."); setIsLoading(false); return; }
        try {
            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
            const systemPrompt = "Analise esta imagem minuciosamente e descreva a cena, ignorando a pessoa (foco no cenário, pose e estilo).";
            const imageWithoutPrefix = primaryImage.data;
            const payload = {
                contents: [{ parts: [{ text: "Analise esta imagem e crie o prompt da cena." }, { inlineData: { mimeType: primaryImage.type, data: imageWithoutPrefix } }] }],
                systemInstruction: { parts: [{ text: systemPrompt }] },
            };
            const response = await fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await response.json();
            const text = result.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) setEngineeredPrompt(text.trim());
            else throw new Error("Não foi possível analisar a imagem.");
        } catch (err) { setError(err.message); } finally { setIsLoading(false); }
    }, [primaryImage]);

    // Função única e segura para gerar imagens (apenas Gemini ou Imagen 4.0 fallback)
    const callImageGenerationAPI = useCallback(async (finalPrompt, imageParts = [], aspectRatio = '1:1') => {
        if (imageParts.length === 0) {
            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${apiKey}`;
            const payload = {
                instances: [{ prompt: finalPrompt }],
                parameters: { sampleCount: 1, aspectRatio: aspectRatio }
            };
             const response = await fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
             const result = await response.json();
             if (result.predictions && result.predictions[0]?.bytesBase64Encoded) {
                 return `data:image/png;base64,${result.predictions[0].bytesBase64Encoded}`;
             }
             throw new Error('A API (Imagen) não retornou dados de imagem.');
        } else {
            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${apiKey}`;
            const payload = {
                contents: [{ parts: [{ text: finalPrompt }, ...imageParts] }],
                generationConfig: { responseModalities: ['IMAGE'] },
            };
            const response = await fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await response.json();
            const imagePart = result?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
            if (imagePart) return `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
            throw new Error('A API (Gemini) não retornou dados de imagem.');
        }
    }, []);

    const handleRecreateBatch = useCallback(async () => {
        setIsLoading(true); setError(null); setCampaignResults([]);
        if (!engineeredPrompt) { setError("Por favor, analise a cena primeiro."); setIsLoading(false); return; }

        try {
            let imageParts = [];
            // Só envia a imagem 2 (pessoa) se existir. A imagem 1 NÃO é enviada.
            if (secondaryImage) {
                 imageParts.push({ inlineData: { mimeType: secondaryImage.type, data: secondaryImage.data } });
            }

            const promises = Array(campaignImageCount).fill(null).map((_, i) => {
                const variationIndex = i % 6; 
                const variation = ["Pose exata", "Sorrindo p/ camera", "Espontânea", "Close-up", "Corpo inteiro", "Dinâmica"][variationIndex];
                
                // Prompt ajustado para: IGNORAR CABELO/ROSTO DO TEXTO SE TIVER IMAGEM 2
                let promptToUse = secondaryImage 
                    ? `[FORMATO: ${aspectRatio}] TAREFA: TROCA DE ROSTO. Use APENAS o rosto da imagem fornecida. CENA: "${engineeredPrompt}". Variação: ${variation}.`
                    : `[FORMATO: ${aspectRatio}] Crie uma imagem realista: "${engineeredPrompt}". Variação: ${variation}. Alta qualidade.`;
                    
                return callImageGenerationAPI(promptToUse, imageParts, aspectRatio);
            });
            const results = await Promise.all(promises);
            setCampaignResults(results);
        } catch (err) { setError(`Erro: ${err.message}`); } finally { setIsLoading(false); }
    }, [engineeredPrompt, secondaryImage, aspectRatio, callImageGenerationAPI, campaignImageCount]);

    const handleGenerateImage = () => {
        if (!prompt) { setError('Digite sua ideia.'); return; }
        const style = styles.find(s => s.name === selectedStyle);
        setIsLoading(true); setError(null); setGeneratedImage(null);
        (async () => {
            try {
                let finalPrompt = style.name === 'Livre' ? `${prompt}, ${aspectRatio} aspect ratio` : `${prompt}, ${style.modifier}, ${aspectRatio} aspect ratio`;
                let imageParts = [];
                if (primaryImage) {
                    const cropped = await cropImageToAspectRatio(primaryImage.data, aspectRatio);
                    imageParts.push({ inlineData: { mimeType: 'image/png', data: cropped } });
                    const imageUrl = await callImageGenerationAPI(finalPrompt, imageParts, aspectRatio);
                    setGeneratedImage(imageUrl);
                } else {
                     const imageUrl = await callImageGenerationAPI(finalPrompt, [], aspectRatio);
                     setGeneratedImage(imageUrl);
                }
            } catch (err) { setError(`Erro: ${err.message}`); } finally { setIsLoading(false); }
        })();
    };

    const handleSceneGeneration = useCallback(async () => {
        setIsLoading(true); setError(null); setCampaignResults([]);
        if (!primaryImage || !secondaryImage) { setError("Envie as duas imagens."); setIsLoading(false); return; }
        let scenarioInfo = scenarios.find(s => s.name === selectedScenario);
        let scenarioModifier = scenarioInfo ? scenarioInfo.modifier : scenarios[0].modifier;
        if (selectedScenario === 'Outro (Descrever)') scenarioModifier = customScenario;

        const variations = [
            `FOTOMONTAGEM REALISTA. Pessoa da img 1 interagindo com produto da img 2. Ação: "${interaction}". Cenário: "${scenarioModifier}". Manter rostos.`,
            `Versão cinematográfica. Pessoa da img 1 e produto da img 2. Interação: "${interaction}". Cenário: "${scenarioModifier}".`,
            `Ângulo diferente. Pessoa da img 1 e produto da img 2. Interação: "${interaction}". Cenário: "${scenarioModifier}".`,
            `Close-up. Pessoa da img 1 e produto da img 2. Interação: "${interaction}". Cenário: "${scenarioModifier}".`
        ];
        try {
            const croppedP = await cropImageToAspectRatio(primaryImage.data, aspectRatio);
            const croppedS = await cropImageToAspectRatio(secondaryImage.data, aspectRatio);
            const imageParts = [{ inlineData: { mimeType: 'image/png', data: croppedP } }, { inlineData: { mimeType: 'image/png', data: croppedS } }];
            const promises = variations.map(p => callImageGenerationAPI(`${p} Aspect Ratio: ${aspectRatio} FORCE CROP`, imageParts, aspectRatio));
            const results = await Promise.all(promises);
            setCampaignResults(results);
        } catch (err) { setError(err.message); } finally { setIsLoading(false); }
    }, [primaryImage, secondaryImage, scenarios, selectedScenario, customScenario, aspectRatio, interaction, callImageGenerationAPI]);
    
    const handleMockupGeneration = useCallback(async () => {
        setIsLoading(true); setError(null); setCampaignResults([]);
        
        let scenarioInfo = scenarios.find(s => s.name === selectedScenario);
        let scenarioModifier = scenarioInfo ? scenarioInfo.modifier : scenarios[0].modifier;
        if (selectedScenario === 'Outro (Descrever)') scenarioModifier = customScenario;
        
        const modelDetailsString = `Gênero: ${modelGender}, Tipo de Corpo: ${modelBodyType}, Faixa Etária: ${modelAge}, Tom de Pele: ${modelSkinTone}`;

        try {
            const croppedImage = await cropImageToAspectRatio(primaryImage.data, aspectRatio);
            const imageParts = [{ inlineData: { mimeType: 'image/png', data: croppedImage } }];

            const promises = Array(4).fill(null).map((_, i) => {
                const variation = ["Frontal view", "Slight angle", "Lifestyle context", "Close up details"][i];
                let imageToImagePrompt = "";
                
                if (addModel) {
                     imageToImagePrompt = `
                     PROFESSIONAL MOCKUP WITH HUMAN MODEL - VARIATION ${i+1}.
                     PRODUCT: ${selectedProduct}
                     MODEL SPECS (STRICT): ${modelDetailsString}
                     SCENE: ${scenarioModifier}
                     INSTRUCTIONS:
                     1. Generate a realistic photo of the model listed above.
                     2. **CLOTHING RULE (CRITICAL):** The model must wear the product if it is clothing. **IF THE PRODUCT IS A TANK TOP/SHIRT: THE MODEL MUST WEAR IT DIRECTLY ON THEIR SKIN. NO UNDERSHIRT.** The product is the only top layer.
                     3. The model MUST be interacting with the product.
                     4. Apply the design from the Input Image onto the product.
                     5. Photorealistic, high fashion or casual lifestyle.
                     Variation: ${variation}
                     `;
                } else {
                     imageToImagePrompt = `Mockup realista de ${selectedProduct}. Cenário: ${scenarioModifier}. Arte aplicada sem distorção. Variação: ${variation}.`;
                }
                
                return callImageGenerationAPI(imageToImagePrompt, imageParts, aspectRatio);
            });

            const results = await Promise.all(promises);
            setCampaignResults(results);

        } catch (err) {
            setError(`Ocorreu um erro ao gerar o mockup: ${err.message}`);
        } finally {
            setIsLoading(false);
        }
    }, [scenarios, selectedScenario, customScenario, modelGender, modelBodyType, modelAge, modelSkinTone, selectedProduct, addModel, primaryImage, aspectRatio, callImageGenerationAPI]);

    const extractColorsFromPalette = useCallback(() => {
        if (!secondaryImagePreview) return;
        const img = new Image();
        img.src = secondaryImagePreview;
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = 100;
            canvas.height = (img.height / img.width) * 100;
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            const colorMap = {};
            for (let i = 0; i < imageData.length; i += 40) {
                const r = imageData[i];
                const g = imageData[i + 1];
                const b = imageData[i + 2];
                const key = `${Math.round(r/50)*50},${Math.round(g/50)*50},${Math.round(b/50)*50}`;
                if (!colorMap[key]) colorMap[key] = { r, g, b, count: 0 };
                colorMap[key].count++;
            }
            const sortedColors = Object.values(colorMap).sort((a, b) => b.count - a.count).slice(0, 6).map(c => `rgb(${c.r}, ${c.g}, ${c.b})`);
            setPaletteColors(sortedColors);
        };
    }, [secondaryImagePreview]);

    const handlePaletteUpload = (e) => handleFileChange(e, setSecondaryImage, setSecondaryImagePreview);
    
    useEffect(() => {
        if (mode === 'colors' && secondaryImagePreview) extractColorsFromPalette();
    }, [secondaryImagePreview, mode, extractColorsFromPalette]);

    const handleColorExplosionGeneration = useCallback(async () => {
        setIsLoading(true); setError(null); setCampaignResults([]);
        if(!primaryImage) { setError("Por favor, envie a foto."); setIsLoading(false); return; }
        if(!secondaryImage) { setError("Por favor, envie a paleta."); setIsLoading(false); return; }
        
        const description = prompt || "Destaque principal"; 
        const finalAspectRatio = aspectRatio;
        const count = campaignImageCount || 6;
        let styleInfo = photoStyles.find(s => s.name === selectedPhotoStyle);
        const styleModifier = styleInfo ? styleInfo.modifier : "high fashion editorial";
        const colorString = paletteColors.length > 0 ? paletteColors.join(', ') : "Cores da imagem enviada";

        try {
            const croppedPrimaryImage = await cropImageToAspectRatio(primaryImage.data, finalAspectRatio);
            const imageParts = [{ inlineData: { mimeType: 'image/png', data: croppedPrimaryImage } }];

            const colorPrompts = Array(count).fill(null).map((_, i) => {
                const isStory = finalAspectRatio === '9:16';
                const storyInstruction = isStory ? " [FORMATO OBRIGATÓRIO: VERTICAL 9:16 - STORY]. A imagem de entrada pode ser horizontal, mas a SAÍDA TEM QUE SER VERTICAL. Expanda o cenário para cima e para baixo. " : "";
                
                let currentScenario = "";
                if (colorExplosionGender === 'Apenas Produto') {
                     currentScenario = LIFESTYLE_SCENARIOS_PRODUCT[i % LIFESTYLE_SCENARIOS_PRODUCT.length];
                } else {
                     currentScenario = LIFESTYLE_SCENARIOS_PERSON[i % LIFESTYLE_SCENARIOS_PERSON.length];
                }
                
                if (campaignSceneMode === 'Outro (Descrever)') {
                    currentScenario = adTopic;
                } else if (campaignSceneMode !== 'Automático') {
                     const selectedSceneObj = scenarios.find(s => s.name === campaignSceneMode);
                     if (selectedSceneObj) currentScenario = selectedSceneObj.modifier;
                }
                
                let ageInstruction = "";
                if (colorExplosionGender === 'Criança' || colorExplosionGender === 'Menina' || colorExplosionGender === 'Menino') {
                    ageInstruction = " CRITICAL: The person MUST be a CHILD (approx 5-10 years old), NOT an adult.";
                }

                const modelInstruction = colorExplosionGender !== 'Apenas Produto'
                    ? `TAREFA: INSERIR PESSOA + PRODUTO. 
1. MANTENHA o objeto da imagem de entrada EXATAMENTE igual (mesmas cores, formato, textura).
2. OBRIGATÓRIO: Você DEVE gerar uma pessoa (${colorExplosionGender}) na cena segurando, vestindo ou interagindo diretamente com este objeto.
3. REGRA DE FÍSICA CRÍTICA: O objeto NÃO PODE ficar flutuando ou voando no ar de forma mágica. Ele DEVE estar firmemente seguro pelas mãos da pessoa (${colorExplosionGender}) ou apoiado numa mesa/superfície.
Cenário base: ${currentScenario}. ${ageInstruction}` 
                    : `TAREFA: INSERÇÃO DE PRODUTO EM NOVO CENÁRIO PREMIUM. 
1. A imagem de entrada é a REFERÊNCIA IMUTÁVEL DO PRODUTO. Você DEVE preservar a identidade visual do produto.
2. PROIBIDO colocar pessoas, braços, pernas ou mãos na imagem. Apenas o produto.
3. REGRA DE FÍSICA CRÍTICA: O objeto NÃO PODE ficar solto ou flutuando no ar mágico. Ele DEVE estar fisicamente apoiado de forma realista em uma superfície sólida (mesa, chão, prateleira) do cenário.
Cenário base: ${currentScenario}.`;

                return `
                ${storyInstruction} PROPORÇÃO DA IMAGEM: ${finalAspectRatio}.
                DIRETRIZES TÉCNICAS E ESTÉTICAS:
                1. ${modelInstruction}
                2. ESTILO FOTOGRÁFICO: ${selectedPhotoStyle} (${styleModifier}). Fotografia publicitária 8k, alta resolução, criativa e com foco nítido.
                3. PALETA DE CORES OBRIGATÓRIA: Construa o cenário, a iluminação e os elementos decorativos de fundo utilizando EXCLUSIVAMENTE ou PREDOMINANTEMENTE estas cores: ${colorString}. O ambiente deve transpirar o "mood" destas cores.
                4. INTEGRAÇÃO REALISTA: O objeto/pessoa deve estar pousado naturalmente, respeitando a iluminação, reflexos e sombras do novo ambiente criado.
                **Descrição Adicional do Usuário:** ${description}
                [IMPORTANTE FINAL: A IMAGEM DEVE TER O FORMATO ${finalAspectRatio}].
                `;
            });

            const promises = colorPrompts.map(p => callImageGenerationAPI(p, imageParts, finalAspectRatio));
            const results = await Promise.all(promises);
            setCampaignResults(results);
        } catch (err) { setError(`Erro: ${err.message}`); } finally { setIsLoading(false); }
    }, [primaryImage, secondaryImage, prompt, aspectRatio, campaignImageCount, colorExplosionGender, selectedPhotoStyle, photoStyles, callImageGenerationAPI, paletteColors, campaignSceneMode, adTopic, scenarios]);

    const handleFileChange = (event, setImage, setPreview) => {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setImage({ type: file.type, data: reader.result.split(',')[1] });
                setPreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };
    
    // --- GERADOR DE LEGENDAS ---
    const handleContentGeneration = useCallback(async () => {
        setIsLoading(true); setError(null);
        if (!primaryImage) { setError("Envie a imagem."); setIsLoading(false); return; }

        try {
            const textGenUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
            const systemPromptForContent = `Você é um Copywriter Especialista em Marketing e Vendas.
            Sua tarefa é criar um pacote de conteúdo persuasivo para redes sociais baseado na imagem e na descrição.
            APLIQUE A METODOLOGIA SPIN SELLING (focar na dor e apresentar o produto como solução) de forma totalmente IMPLÍCITA e natural.
            
            REGRAS CRÍTICAS:
            1. É ESTRITAMENTE PROIBIDO escrever as palavras "Situação:", "Problema:", "Implicação:" ou "Necessidade:". O texto deve fluir naturalmente sem esses rótulos.
            2. Não faça textos gigantes. Seja objetivo, focado em conversão.
            3. "feedCaption": Legenda persuasiva para o feed (tamanho médio).
            4. "reelsIdea": Apenas a legenda CURTA para acompanhar o vídeo (nada de roteiro longo).
            5. "storiesIdea": Textos CURTOS e diretos para colar na tela de 3 ou 4 stories curtos.
            6. "whatsappMessage": Mensagem MUITO CURTA, amigável e direta para disparar no WhatsApp.

            Retorne APENAS um JSON válido com a seguinte estrutura:
            {
                "feedCaption": "Texto da legenda do feed...",
                "hashtags": "#exemplo #vendas",
                "reelsIdea": "Legenda curta para o reels...",
                "storiesIdea": "Textos curtos para os stories...",
                "whatsappMessage": "Mensagem curta de whatsapp..."
            }`;
            
            const payload = {
                contents: [{ parts: [{ text: `Gere o conteúdo completo aplicando SPIN Selling. Detalhes do produto/cenário desejado: ${prompt}` }, { inlineData: { mimeType: primaryImage.type, data: primaryImage.data } }] }],
                systemInstruction: { parts: [{ text: systemPromptForContent }] },
                generationConfig: { responseMimeType: "application/json" }
            };

            const response = await fetchWithRetry(textGenUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await response.json();
            
            let rawText = result.candidates[0].content.parts[0].text;
            rawText = rawText.replace(/```json\n?|```/g, '').trim();
            const contentData = JSON.parse(rawText);

            const croppedImage = await cropImageToAspectRatio(primaryImage.data, '1:1'); 
            const imagePartsForSocial = [{ inlineData: { mimeType: 'image/png', data: croppedImage } }];
            
            const imagePrompt = `Esta é uma tarefa de EDIÇÃO RIGOROSA. MANTENHA O PRODUTO DA IMAGEM FORNECIDA EXATAMENTE COMO ELE É.
É ESTRITAMENTE PROIBIDO substituir o produto por outro objeto. Não desenhe objetos novos por conta própria. O produto (formato, cor, tipo) deve permanecer idêntico ao da foto de entrada.
Sua única tarefa é criar um novo fundo e um cenário lindão ao redor deste exato produto existente.
Cenário desejado: "${prompt || 'Cenário de estúdio super luxuoso e chamativo para redes sociais'}".
Fotografia publicitária 8k, iluminação profissional.`;
            
            const newImageUrl = await callImageGenerationAPI(imagePrompt, imagePartsForSocial, '1:1');

            setContentPackage({ image: newImageUrl, ...contentData });

        } catch (err) {
             setError(`Erro ao gerar conteúdo: ${err.message}`);
             console.error("Content Gen Error:", err);
        } finally {
            setIsLoading(false);
        }
    }, [primaryImage, prompt, callImageGenerationAPI]);
    
    // --- LÓGICA DO COMIC FLOW ---
    const handleComicGeneration = useCallback(async () => {
        setIsLoading(true); setError(null); setComicStep('processing');
        if (!prompt) { setError("Por favor, descreva a história."); setIsLoading(false); setComicStep('input'); return; }

        try {
            // 1. GERAR ROTEIRO (SCRIPT)
            const textGenUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
            const systemPrompt = `Você é um diretor de arte e roteirista focado em dinamismo visual e neutralidade de gênero na descrição dos personagens.
            Crie um roteiro de 5 cenas sobre: "${prompt}".
            
            REGRA VISUAL CRÍTICA:
            1. O usuário fornecerá uma foto dele ou do produto. 
            2. Por isso, nas suas descrições visuais, USE TERMOS NEUTROS como "O Protagonista" ou "O Objeto".
            3. JAMAIS escreva "Um homem", "Uma mulher", "Loiro", "Morena". Deixe a aparência física em aberto para a IA de imagem preencher com a foto do usuário.
            
            ESTRUTURA (MÉTODO SPIN):
            1. Situação (Plano Aberto - Estabelecendo o cenário)
            2. Problema (Plano Médio - Expressão de preocupação/dor)
            3. Implicação (Plano Holandês/Inclinado - Caos/Tensão)
            4. Necessidade/Solução (Plano Americano - Ação de mudança/descoberta)
            5. Chamada para Ação (Plano Médio - Feliz/Confiante)
            Estilo: Dramático e Dinâmico.

            Retorne APENAS um JSON válido no formato exato:
            {
                "title": "Um título chamativo para a sequência",
                "panels": [
                    {
                        "id": 1,
                        "text": "O diálogo ou legenda curto e impactante (máx 12 palavras).",
                        "visualDescription": "Descrição visual da cena focando em AÇÃO e MUDANÇA DE CENÁRIO (ex: 'O protagonista correndo', 'O sujeito digitando')."
                    }
                ]
            }`;
            
            const payload = {
                contents: [{ parts: [{ text: "Crie o roteiro JSON com 5 painéis focados em conversão." }] }],
                systemInstruction: { parts: [{ text: systemPrompt }] },
                generationConfig: { responseMimeType: "application/json" }
            };

            const response = await fetchWithRetry(textGenUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await response.json();
            
            let rawText = result.candidates[0].content.parts[0].text.replace(/```json\n?|```/g, '').trim();
            const scriptData = JSON.parse(rawText);
            setComicTitle(scriptData.title);

            let newPanels = scriptData.panels.map(p => ({ ...p, isLoadingImage: true }));
            setComicPanels(newPanels);
            setComicStep('result');

            // 2. GERAR IMAGENS SEQUENCIAIS
            let currentReferenceImage = primaryImage;

            for (let i = 0; i < newPanels.length; i++) {
                try {
                    let referenceInstruction = "";
                    let imageParts = [];
                    
                    if (currentReferenceImage) {
                        referenceInstruction = `
*** REFERENCE IDENTITY LOCK (HIGHEST PRIORITY) ***
1. LOOK AT IMAGE 1. That person/object is the "Protagonist".
2. You MUST draw THAT EXACT SAME PERSON/OBJECT in this new scene.
3. OVERRIDE any gender or appearance cues in the text prompt if they differ from Image 1.
4. KEEP: Facial features, hair style, hair color, body type, distinct accessories.
5. CHANGE: The pose, facial expression, and environment to match the scene description below.`;
                        
                        const croppedData = await cropImageToAspectRatio(currentReferenceImage.data, aspectRatio);
                        imageParts.push({ inlineData: { mimeType: 'image/png', data: croppedData } });
                    }

                    const headroomInstruction = aspectRatio === '1:1' 
                        ? "- LEAVE MASSIVE HEADROOM: Keep the top 35% of the image COMPLETELY EMPTY (just background). Draw the character lower in the frame so the head does not touch the top area."
                        : "- LEAVE HEADROOM: Keep the top 20% of the image mostly clear (sky, ceiling, background) for text placement.";

                    const visualPrompt = `[FORMATO: ${aspectRatio}] Create a FULL-SCREEN DIGITAL ILLUSTRATION.
SCENE DESCRIPTION: ${newPanels[i].visualDescription}

${referenceInstruction}

ART STYLE: Modern Graphic Novel / Webtoon style. High definition, crisp lines. Vibrant, professional coloring.

COMPOSITION RULES (STRICT):
- CAMERA: **MEDIUM SHOT (Waist Up)** or **WIDE SHOT**.
- **DO NOT ZOOM IN ON THE FACE.**
${headroomInstruction}
- The character should be centered or slightly off-center.
- NO BORDERS. NO FRAMES.

NEGATIVE PROMPT: extreme close up, face macro, speech bubbles, text inside image, bad anatomy.`;

                    const imageUrl = await callImageGenerationAPI(visualPrompt, imageParts, aspectRatio);
                    
                    newPanels[i] = { ...newPanels[i], imageUrl, isLoadingImage: false };
                    setComicPanels([...newPanels]);

                    if (!currentReferenceImage && i === 0 && imageUrl.startsWith('data:')) {
                        const base64Data = imageUrl.split(',')[1];
                        currentReferenceImage = { type: 'image/jpeg', data: base64Data };
                    }

                } catch (err) {
                    console.error("Erro no painel " + i, err);
                    newPanels[i] = { ...newPanels[i], isLoadingImage: false };
                    setComicPanels([...newPanels]);
                }
            }

        } catch (err) {
             setError(`Erro ao gerar quadrinho: ${err.message}`);
             setComicStep('input');
        } finally {
            setIsLoading(false);
        }
    }, [primaryImage, prompt, aspectRatio, callImageGenerationAPI]);

    const handleDownloadPanel = async (panel) => {
        try {
            const dataUrl = await generateCompositeImage(panel, aspectRatio);
            const link = document.createElement('a');
            link.href = dataUrl;
            link.download = `comic-flow-${comicTitle.replace(/\s+/g, '-').toLowerCase()}-${panel.id}.jpg`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (e) {
            console.error("Failed to generate download", e);
            alert("Não foi possível baixar a imagem.");
        }
    };

    const handleDownloadAllComics = async () => {
        for (const panel of comicPanels) {
            if (panel.imageUrl) {
                await handleDownloadPanel(panel);
                await new Promise(r => setTimeout(r, 500));
            }
        }
    };

    // --- LÓGICA DO ADS STUDIO PRO ---
    const generateAdsCampaign = async () => {
        if (!primaryImage) return;
        setAdsStatus('analyzing');
        setAdsImagesLoaded(false);
        setAdsProgressText('1/3 Estudando o Storytelling e definindo opções...');
        setAdsErrorMsg('');

        const finalObjective = adsObjective === 'Outro (Descrever)' ? adsCustomObjective : adsObjective;
        const finalNiche = adsNiche === 'Outro (Descrever)' ? adsCustomNiche : adsNiche;
        const finalStyle = adsStyle === 'Outro (Descrever)' ? adsCustomStyle : adsStyle;

        const promptText = `
        Você é um Copywriter Especialista. Produto: ${prompt ? prompt : "Identifique pela foto."}
        Nicho: ${finalNiche}. Objetivo: ${finalObjective}. Estilo: ${finalStyle}.
        
        Crie uma campanha de 4 posts usando o método de venda.
        Post 1: SITUAÇÃO (O gancho inicial).
        Post 2: PROBLEMA (A dor).
        Post 3: IMPLICAÇÃO (O que acontece se não resolver).
        Post 4: NECESSIDADE + CTA FORTE (A solução).

        PARA CADA POST, você DEVE FORNECER EXATAMENTE 3 VARIAÇÕES DE TEXTO diferentes.
        Divida as frases em 3 linhas para o design:
        - linha1: Apoio topo
        - linha2: DESTAQUE ENORME (Máx 2 palavras)
        - linha3: Conclusão ou CTA

        Regras de Imagem:
        - Crie 1 imagePrompt em inglês para cada post (Descreva um cenário combinando com a fase).
        - OBRIGATÓRIO: Se houver uma pessoa, mude a pose e rosto em todos eles.
        
        JSON VÁLIDO EXATO (DEVE CONTER 4 OBJETOS):
        [
            { 
            "textos": [
                { "linha1": "Opção A 1", "linha2": "Opção A 2", "linha3": "Opção A 3" },
                { "linha1": "Opção B 1", "linha2": "Opção B 2", "linha3": "Opção B 3" },
                { "linha1": "Opção C 1", "linha2": "Opção C 2", "linha3": "Opção C 3" }
            ],
            "imagePrompt": "Aesthetic scene description..." 
            }
        ]
        `;

        try {
            const textResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: promptText }, { inlineData: { mimeType: primaryImage.type, data: primaryImage.data } }] }],
                    generationConfig: { responseMimeType: "application/json" }
                })
            });

            if (!textResponse.ok) throw new Error("Erro na geração de texto.");
            const textData = await textResponse.json();
            
            const rawText = textData.candidates?.[0]?.content?.parts?.[0]?.text || "";
            const jsonMatch = rawText.match(/\[[\s\S]*\]/);
            if (!jsonMatch) throw new Error("A IA não retornou os dados no formato esperado.");
            
            const parsedData = JSON.parse(jsonMatch[0]);
            
            const initialEditors = parsedData.map((d, index) => {
                const styleKey = index % 3 === 0 ? 'Revista/Dourado' : (index % 3 === 1 ? 'Moderno/Elegante' : 'Impacto Cursivo');
                
                let textOptions = (d.textos && Array.isArray(d.textos) && d.textos.length >= 3) 
                ? d.textos 
                : [
                    {linha1: d.linha1 || "T1A", linha2: d.linha2 || "T2A", linha3: d.linha3 || "T3A"},
                    {linha1: "Nova Abordagem", linha2: "OFERTA", linha3: "Confira as vantagens"},
                    {linha1: "Não perca", linha2: "EXCLUSIVO", linha3: "Disponível hoje"}
                    ];
                
                return {
                textos: textOptions,
                currentTextIndex: 0,
                currentImageIndex: 0,
                imageOptions: [], 
                linha1: textOptions[0].linha1,
                linha2: textOptions[0].linha2,
                linha3: textOptions[0].linha3,
                style: styleKey,
                fontScales: { linha1: 100, linha2: 100, linha3: 100 },
                offsets: { linha1: { x: 0, y: 0 }, linha2: { x: 0, y: 0 }, linha3: { x: 0, y: 0 } },
                imagePrompt: d.imagePrompt || "Beautiful product photography"
                };
            });

            setAdsStatus('generating_images');
            
            const imageParts = [{ inlineData: { mimeType: primaryImage.type, data: primaryImage.data } }];

            for (let i = 0; i < 4; i++) {
                setAdsProgressText(`2/3 Renderizando 3 variações simultâneas para o Post ${i+1}/4 (Aguarde)...`);
                
                if (i === 0) {
                const opt1 = `data:${primaryImage.type};base64,${primaryImage.data}`;
                const [opt2, opt3] = await Promise.all([
                    callImageGenerationAPI(`CRITICAL INSTRUCTION: KEEP THE MAIN PRODUCT EXACTLY THE SAME. If there is a PERSON, YOU MUST CHANGE THEIR POSE, FACIAL EXPRESSION, AND CLOTHING. Scenario: ${initialEditors[i].imagePrompt} - subtle clean variation`, imageParts, adsFormat === 'story' ? '9:16' : '1:1'),
                    callImageGenerationAPI(`CRITICAL INSTRUCTION: KEEP THE MAIN PRODUCT EXACTLY THE SAME. If there is a PERSON, YOU MUST CHANGE THEIR POSE, FACIAL EXPRESSION, AND CLOTHING. Scenario: ${initialEditors[i].imagePrompt} - aesthetic lifestyle shot`, imageParts, adsFormat === 'story' ? '9:16' : '1:1')
                ]);
                initialEditors[i].imageOptions = [opt1, opt2, opt3];
                } else {
                const imgOpts = await Promise.all([
                    callImageGenerationAPI(`CRITICAL INSTRUCTION: KEEP THE MAIN PRODUCT EXACTLY THE SAME. If there is a PERSON, YOU MUST CHANGE THEIR POSE, FACIAL EXPRESSION, AND CLOTHING. Scenario: ${initialEditors[i].imagePrompt} - Style A`, imageParts, adsFormat === 'story' ? '9:16' : '1:1'),
                    callImageGenerationAPI(`CRITICAL INSTRUCTION: KEEP THE MAIN PRODUCT EXACTLY THE SAME. If there is a PERSON, YOU MUST CHANGE THEIR POSE, FACIAL EXPRESSION, AND CLOTHING. Scenario: ${initialEditors[i].imagePrompt} - Style B, alternative angle`, imageParts, adsFormat === 'story' ? '9:16' : '1:1'),
                    callImageGenerationAPI(`CRITICAL INSTRUCTION: KEEP THE MAIN PRODUCT EXACTLY THE SAME. If there is a PERSON, YOU MUST CHANGE THEIR POSE, FACIAL EXPRESSION, AND CLOTHING. Scenario: ${initialEditors[i].imagePrompt} - Style C, dynamic look`, imageParts, adsFormat === 'story' ? '9:16' : '1:1')
                ]);
                initialEditors[i].imageOptions = imgOpts;
                }
            }
            
            setAdsEditorCards(initialEditors);
            setAdsStatus('rendering'); 
            
        } catch (err) {
            console.error(err);
            setAdsErrorMsg("Erro durante a geração. Tente novamente.");
            setAdsStatus('error');
        }
    };

    useEffect(() => {
        if (adsStatus === 'rendering' && adsEditorCards.length > 0 && !adsImagesLoaded) {
            setAdsProgressText('3/3 Carregando estúdio gráfico em tempo real...');
            
            Promise.all(adsEditorCards.map(card => 
            Promise.all(card.imageOptions.map(src => new Promise(resolve => {
                const img = new window.Image();
                img.crossOrigin = "anonymous";
                img.onload = () => resolve(img);
                img.onerror = () => resolve(null);
                img.src = src;
            })))
            )).then(imgs2d => {
            adsLoadedImagesRef.current = imgs2d; 
            setAdsImagesLoaded(true);
            setAdsStatus('done');
            });
        }
    }, [adsStatus, adsEditorCards, adsImagesLoaded]);

    const updateAdsCard = (index, field, value) => {
        setAdsEditorCards(prev => {
            const newCards = [...prev];
            newCards[index][field] = value;
            return newCards;
        });
    };

    const cycleAdsText = (index, direction) => {
        setAdsEditorCards(prev => {
            const newCards = [...prev];
            const card = newCards[index];
            const max = card.textos.length;
            if (max <= 1) return newCards;
            
            let nextIdx = (card.currentTextIndex + direction + max) % max;
            card.currentTextIndex = nextIdx;
            card.linha1 = card.textos[nextIdx].linha1;
            card.linha2 = card.textos[nextIdx].linha2;
            card.linha3 = card.textos[nextIdx].linha3;
            return newCards;
        });
    };

    const cycleAdsImage = (index, direction) => {
        setAdsEditorCards(prev => {
            const newCards = [...prev];
            const card = newCards[index];
            const max = card.imageOptions.length;
            if (max <= 1) return newCards;
            
            card.currentImageIndex = (card.currentImageIndex + direction + max) % max;
            return newCards;
        });
    };

    const handleAdsMouseDown = (e, index) => {
        const canvas = adsCanvasRefs.current[index];
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        
        const mouseX = (e.clientX - rect.left) * scaleX;
        const mouseY = (e.clientY - rect.top) * scaleY;

        const hitBoxes = adsHitBoxesRef.current[index];
        let target = null;
        const pad = 30; 
        
        if (mouseY >= hitBoxes.linha1?.top - pad && mouseY <= hitBoxes.linha1?.bottom + pad) target = 'linha1';
        else if (mouseY >= hitBoxes.linha2?.top - pad && mouseY <= hitBoxes.linha2?.bottom + pad) target = 'linha2';
        else if (mouseY >= hitBoxes.linha3?.top - pad && mouseY <= hitBoxes.linha3?.bottom + pad) target = 'linha3';

        if (target) {
            setAdsDraggingIndex(index);
            setAdsDragStart({ 
            x: mouseX, 
            y: mouseY, 
            target: target,
            initialOffsetX: adsEditorCards[index].offsets[target].x, 
            initialOffsetY: adsEditorCards[index].offsets[target].y 
            });
        }
    };

    const handleAdsMouseMove = (e, index) => {
        if (adsDraggingIndex !== index || !adsDragStart.target) return;
        
        const canvas = adsCanvasRefs.current[index];
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        
        const mouseX = (e.clientX - rect.left) * scaleX;
        const mouseY = (e.clientY - rect.top) * scaleY;

        const dx = mouseX - adsDragStart.x;
        const dy = mouseY - adsDragStart.y;

        setAdsEditorCards(prev => {
            const newCards = [...prev];
            newCards[index] = {
            ...newCards[index],
            offsets: {
                ...newCards[index].offsets,
                [adsDragStart.target]: {
                x: adsDragStart.initialOffsetX + dx,
                y: adsDragStart.initialOffsetY + dy
                }
            }
            };
            return newCards;
        });
    };

    const handleAdsMouseUp = () => {
        setAdsDraggingIndex(null);
    };

    useEffect(() => {
        if (adsStatus === 'done' && adsImagesLoaded && adsEditorCards.length === 4) {
            document.fonts.ready.then(() => {
            const width = 1080;
            const height = adsFormat === 'feed' ? 1080 : 1920;
            const newUrls = [...adsCanvasUrlsState]; 
            
            for (let i = 0; i < 4; i++) {
                const canvas = adsCanvasRefs.current[i];
                const cardData = adsEditorCards[i];
                
                const imgObj = adsLoadedImagesRef.current[i][cardData.currentImageIndex];
                if (!canvas || !imgObj) continue;
                
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                
                const typography = TYPOGRAPHY_STYLES[cardData.style];

                const scale = Math.max(width / imgObj.width, height / imgObj.height);
                const drawW = imgObj.width * scale;
                const drawH = imgObj.height * scale;
                const drawX = (width - drawW) / 2;
                const drawY = (height - drawH) / 2;
                ctx.drawImage(imgObj, drawX, drawY, drawW, drawH);

                const padding = 80;
                const maxWidth = width - (padding * 2);
                
                const font1 = scaleFontString(typography.linha1.font, cardData.fontScales.linha1);
                const font2 = scaleFontString(typography.linha2.font, cardData.fontScales.linha2);
                const font3 = scaleFontString(typography.linha3.font, cardData.fontScales.linha3);

                const t1 = typography.linha1.uppercase ? cardData.linha1.toUpperCase() : cardData.linha1;
                const t2 = typography.linha2.uppercase ? cardData.linha2.toUpperCase() : cardData.linha2;
                const t3 = typography.linha3.uppercase ? cardData.linha3.toUpperCase() : cardData.linha3;

                const h1 = measureTextHeight(ctx, t1, maxWidth, getFontSize(font1) * 1.2, font1, typography.linha1.letterSpacing);
                const h2 = measureTextHeight(ctx, t2, maxWidth, getFontSize(font2) * 1.2, font2, typography.linha2.letterSpacing);
                const h3 = measureTextHeight(ctx, t3, maxWidth, getFontSize(font3) * 1.2, font3, typography.linha3.letterSpacing);
                
                const gap = 30; 
                const totalHeight = h1 + h2 + h3 + (gap * 2);

                const baseStartY = height - totalHeight - padding - 150; 
                
                const y1_base = baseStartY + getFontSize(font1);
                const y2_base = y1_base + h1 - getFontSize(font1) + gap + getFontSize(font2);
                const y3_base = y2_base + h2 - getFontSize(font2) + gap + getFontSize(font3);

                const y1 = y1_base + cardData.offsets.linha1.y;
                const y2 = y2_base + cardData.offsets.linha2.y;
                const y3 = y3_base + cardData.offsets.linha3.y;

                adsHitBoxesRef.current[i] = {
                linha1: { top: y1 - getFontSize(font1), bottom: y1 + h1 - getFontSize(font1) },
                linha2: { top: y2 - getFontSize(font2), bottom: y2 + h2 - getFontSize(font2) },
                linha3: { top: y3 - getFontSize(font3), bottom: y3 + h3 - getFontSize(font3) }
                };

                [ {y: y1, h: h1, text: t1}, {y: y2, h: h2, text: t2}, {y: y3, h: h3, text: t3} ].forEach(item => {
                if (item.text.trim() === '') return;
                const shadowGradient = ctx.createRadialGradient(width/2, item.y + (item.h/2) - (item.h/4), 0, width/2, item.y + (item.h/2) - (item.h/4), width * 0.5);
                shadowGradient.addColorStop(0, 'rgba(0,0,0,0.5)');
                shadowGradient.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = shadowGradient;
                ctx.fillRect(0, 0, width, height);
                });

                drawTextLine(ctx, t1, y1, cardData.offsets.linha1.x, maxWidth, width, typography.linha1, typography, cardData.fontScales.linha1);
                drawTextLine(ctx, t2, y2, cardData.offsets.linha2.x, maxWidth, width, typography.linha2, typography, cardData.fontScales.linha2);
                drawTextLine(ctx, t3, y3, cardData.offsets.linha3.x, maxWidth, width, typography.linha3, typography, cardData.fontScales.linha3);
                
                newUrls[i] = canvas.toDataURL('image/jpeg', 0.95);
            }
            setAdsCanvasUrlsState(newUrls);
            });
        }
    }, [adsStatus, adsImagesLoaded, adsEditorCards, adsFormat]); 

    const downloadAdsCard = (index) => {
        const canvas = adsCanvasRefs.current[index];
        if (canvas) {
            const url = canvas.toDataURL('image/jpeg', 0.95);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Ads_Studio_${index + 1}.jpg`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }
    };

    const downloadAllAds = () => {
        for (let i = 0; i < 4; i++) {
            setTimeout(() => downloadAdsCard(i), i * 300);
        }
    };


    const copyToClipboard = (text) => {
        const textArea = document.createElement("textarea");
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        try { document.execCommand('copy'); setCopiedText('Copiado!'); setTimeout(() => setCopiedText(null), 2000); } catch (err) {}
        document.body.removeChild(textArea);
    };

    const handleDownloadPoster = () => {
        const elementToCapture = posterRef.current;
        if (elementToCapture && typeof html2canvas !== 'undefined') {
            html2canvas(elementToCapture, { useCORS: true, backgroundColor: null }).then(canvas => {
                const link = document.createElement('a');
                link.download = `arte-magica-${mode}.png`;
                link.href = canvas.toDataURL('image/png');
                link.click();
            });
        } else { alert("Erro ao baixar."); }
    };

    const handleStyleSelect = (styleName) => setSelectedStyle(styleName);
    
    const handleCampaignGeneration = useCallback(async () => {
        setIsLoading(true); setError(null); setCampaignResults([]);
        if(!primaryImage) { setError("Por favor, envie a foto do produto."); setIsLoading(false); return; }
        if(!prompt) { setError("Por favor, descreva seu produto."); setIsLoading(false); return; }

        const productDescription = prompt;
        const finalAspectRatio = aspectRatio;

        let promptsToGenerate = [];
        const isUserDetailedScene = prompt.length > 30;

        if (campaignSceneMode === 'Automático') {
            if (isUserDetailedScene) {
                promptsToGenerate = [
                    `${productDescription}. Iluminação natural suave, foco no uso do produto.`,
                    `${productDescription}. Ângulo detalhado (close-up) mostrando a textura.`,
                    `${productDescription}. Vista superior (flat-lay) organizada sobre a superfície.`,
                    `${productDescription}. Cena ampla mostrando o ambiente ao redor.`,
                    `${productDescription}. Iluminação dramática e cinematográfica.`,
                    `${productDescription}. Estilo editorial de revista lifestyle.`
                ];
            } else {
                promptsToGenerate = [
                    `${productDescription} em uma cafeteria aconchegante com luz quente.`,
                    `${productDescription} em cenário 'Boho Chic' com plantas e luz natural.`,
                    `${productDescription} em vista superior (flat-lay) sobre mármore branco.`,
                    `${productDescription} ao ar livre em um parque ensolarado (lifestyle).`,
                    `${productDescription} em estúdio com fundo infinito e luz profissional.`,
                    `${productDescription} sobre mesa de madeira rústica com decoração artesanal.`
                ];
            }
        } else if (campaignSceneMode === 'Outro (Descrever)') {
             const baseScene = adTopic;
             promptsToGenerate = Array(6).fill(0).map((_, i) => `${productDescription}. Cenário: ${baseScene}. Variação ${i+1}.`);
        } else {
             const selectedSceneObj = scenarios.find(s => s.name === campaignSceneMode);
             const sceneMod = selectedSceneObj ? selectedSceneObj.modifier : "";
             promptsToGenerate = Array(6).fill(0).map((_, i) => `${productDescription}. Cenário: ${sceneMod}. Variação de ângulo ${i+1}.`);
        }
        
        const finalPrompts = promptsToGenerate.slice(0, campaignImageCount);

        try {
            const croppedPrimaryImageData = await cropImageToAspectRatio(primaryImage.data, finalAspectRatio);

            const promises = finalPrompts.map(scenePrompt => {
                const isStory = finalAspectRatio === '9:16';
                const storyInstruction = isStory ? " [FORMATO OBRIGATÓRIO: VERTICAL 9:16 - STORY]. A imagem de entrada pode ser horizontal, mas a SAÍDA TEM QUE SER VERTICAL. Expanda o cenário para cima e para baixo. " : "";

                let finalPrompt = `${storyInstruction} PROPORÇÃO DA IMAGEM: ${finalAspectRatio}.
                Crie uma imagem profissional de produto. 
                O OBJETO PRINCIPAL é baseado na imagem enviada: "${productDescription}".
                CONTEXTO E CENA: ${scenePrompt}.
                
                DIRETRIZES TÉCNICAS:
                1. INTEGRAÇÃO REALISTA: O objeto deve estar pousado naturalmente na superfície ou sendo segurado corretamente. Respeite a gravidade e a perspectiva da cena.
                2. ILUMINAÇÃO: A luz e as sombras do objeto devem corresponder perfeitamente ao novo ambiente.
                3. FIDELIDADE: Mantenha as características visuais do produto (cores, logos, estampas) o mais fiel possível à imagem de referência, mas ajuste a perspectiva para encaixar na cena.
                4. QUALIDADE: Fotografia 8k, alta resolução, foco nítido.
                [IMPORTANTE: A IMAGEM DEVE TER O FORMATO ${finalAspectRatio}].`;

                const imageParts = [{ inlineData: { mimeType: 'image/png', data: croppedPrimaryImageData } }];
                
                if (secondaryImage) {
                    imageParts.push({ inlineData: { mimeType: secondaryImage.type, data: secondaryImage.data } });
                    finalPrompt += ` INSTRUÇÃO ADICIONAL: Use a segunda imagem fornecida como referência visual adicional (verso do produto ou detalhe) para compor a cena com precisão.`;
                }
                
                if (logoImage) {
                    imageParts.push({ inlineData: { mimeType: logoImage.type, data: logoImage.data } });
                    finalPrompt += ` INSTRUÇÃO CRÍTICA DE BRANDING: A terceira imagem fornecida é a LOGOMARCA OFICIAL. Aplique esta logo como uma MARCA D'ÁGUA nítida e profissional em um dos CANTOS da imagem (preferencialmente canto inferior direito ou esquerdo). NÃO coloque a logo em cima do produto, nem em cima da modelo/pessoa. A logo deve ficar sobreposta ao cenário de fundo, como uma assinatura da marca.`;
                }

                return callImageGenerationAPI(finalPrompt, imageParts, finalAspectRatio);
            });
            const results = await Promise.all(promises);
            setCampaignResults(results);
        } catch (err) { setError(`Erro: ${err.message}`); } 
        finally { setIsLoading(false); }
    }, [primaryImage, secondaryImage, logoImage, prompt, adTopic, aspectRatio, callImageGenerationAPI, campaignSceneMode, scenarios, campaignImageCount]);
    
    const handleModelGeneration = useCallback(async () => {
        setIsLoading(true); setError(null); setCampaignResults([]);
        if (!primaryImage) { setError("Envie a roupa."); setIsLoading(false); return; }
        
        let scenarioInfo = scenarios.find(s => s.name === selectedScenario);
        let scenarioModifier = scenarioInfo ? scenarioInfo.modifier : scenarios[0].modifier;
        if (selectedScenario === 'Outro (Descrever)') scenarioModifier = customScenario;

        const modelDetails = `Gênero: ${modelGender}, Etnia: ${modelEthnicity}, Corpo: ${modelBodyType}, Idade: ${modelAge}, Pele: ${modelSkinTone}, Cabelo: ${modelHairColor} ${modelHairStyle}`;

        try {
            const croppedP = await cropImageToAspectRatio(primaryImage.data, aspectRatio);
            let imageParts = [{ inlineData: { mimeType: 'image/png', data: croppedP } }];
            
            if (secondaryImage) {
                imageParts.push({ inlineData: { mimeType: secondaryImage.type, data: secondaryImage.data } });
            }

            const promises = Array(4).fill(null).map((_, i) => {
                const variation = ["Corpo inteiro", "Plano médio", "Em movimento", "Detalhe"][i];
                let promptToUse = "";
                
                if (secondaryImage) {
                    promptToUse = `
                    FASHION TASK: DRESS THE PERSON.
                    Input 1: Clothing/Outfit.
                    Input 2: Person (Reference for Face/Body).
                    
                    INSTRUCTIONS:
                    1. Generate an image of the Person from Input 2. **PRESERVE THEIR FACE AND BODY TYPE EXACTLY.**
                    2. Dress them in the Outfit from Input 1. **INCLUDE ALL ITEMS: DRESS, HAT, GLASSES, BAGS.** If a hat is in Input 1, put it on their head. If glasses are in Input 1, put them on their face.
                    3. Scenario: ${scenarioModifier}.
                    4. Variation: ${variation}.
                    5. High fidelity, photorealistic 8k.
                    `;
                } else {
                    promptToUse = `
                    FASHION TASK: GENERATE MODEL WITH OUTFIT.
                    Input 1: Clothing/Outfit/Accessories.
                    
                    INSTRUCTIONS:
                    1. Generate a realistic model: ${modelDetails}.
                    2. Dress the model in the Outfit from Input 1. **INCLUDE ALL ITEMS: DRESS, HAT, GLASSES, BAGS.** If a hat is in Input 1, put it on their head. If glasses are in Input 1, put them on their face.
                    3. Scenario: ${scenarioModifier}.
                    4. Variation: ${variation}.
                    5. High fidelity, photorealistic 8k.
                    `;
                }
                
                return callImageGenerationAPI(promptToUse, imageParts, aspectRatio);
            });
            const results = await Promise.all(promises);
            setCampaignResults(results);
        } catch (err) { setError(`Erro: ${err.message}`); } finally { setIsLoading(false); }
    }, [primaryImage, secondaryImage, scenarios, selectedScenario, customScenario, aspectRatio, modelGender, modelBodyType, modelAge, modelSkinTone, modelPose, modelEthnicity, modelHairColor, modelHairStyle, callImageGenerationAPI]);

    // --- PAINÉIS DE RENDERIZAÇÃO ---
    const renderCreatePanel = () => (
        <>
            <div className="space-y-2">
                <label htmlFor="prompt-input" className="font-semibold text-lg text-zinc-300">1. Descreva sua ideia</label>
                <div className="relative group">
                    <textarea id="prompt-input" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Ex: Uma bonequinha dentista fofa..." className="w-full h-24 p-3 bg-zinc-900 border border-zinc-700 rounded-xl focus:ring-2 focus:ring-pink-500 transition-all resize-none text-zinc-200 shadow-inner group-hover:border-zinc-600"/>
                    <button onClick={handleMagicPrompt} disabled={isLoading} className="absolute bottom-3 right-3 bg-gradient-to-r from-purple-500 to-pink-500 p-2 rounded-full"><SparklesIcon /></button>
                </div>
            </div>
            <ImageUploader label="2. (Opcional) Referência" imagePreview={primaryImagePreview} onFileChange={(e) => handleFileChange(e, setPrimaryImage, setPrimaryImagePreview)} onRemove={() => { setPrimaryImage(null); setPrimaryImagePreview(null); }} id="file-primary" />
            
            <div className="space-y-3 mt-4">
                <h2 className="font-semibold text-lg text-zinc-300">3. Estilo</h2>
                <div className="grid grid-cols-3 gap-2">{styles.map((style) => (
                    <button key={style.name} onClick={() => handleStyleSelect(style.name)} className={`p-2 text-sm rounded-lg border ${selectedStyle === style.name ? 'bg-gradient-to-r from-purple-600 to-pink-500 border-transparent text-white' : 'bg-zinc-900 border-zinc-800 text-zinc-400'}`}>{style.name}</button>
                ))}</div>
            </div>
            <div className="space-y-3 mt-4">
                <h2 className="font-semibold text-lg text-zinc-300">4. Proporção</h2>
                <div className="flex bg-zinc-900 rounded-xl p-1 border border-zinc-800">
                    {aspectRatios.map((ratio) => (
                        <button key={ratio} onClick={() => setAspectRatio(ratio)} className={`w-full py-2 text-sm rounded-lg ${aspectRatio === ratio ? 'bg-zinc-800 text-white' : 'text-zinc-500'} ${aspectRatio === ratio ? 'ring-2 ring-purple-500 bg-zinc-800' : ''}`}>{ratio}</button>
                    ))}
                </div>
            </div>
            <button onClick={handleGenerateImage} disabled={isLoading} className="w-full py-4 text-lg font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-orange-500 rounded-xl mt-6 text-white">{isLoading ? 'Criando...' : 'CRIAR ARTE'}</button>
        </>
    );

    const renderRecreatePanel = () => (
        <>
            <ImageUploader label="1. Imagem Referência" imagePreview={primaryImagePreview} onFileChange={(e) => handleFileChange(e, setPrimaryImage, setPrimaryImagePreview)} onRemove={() => { setPrimaryImage(null); setPrimaryImagePreview(null); }} id="file-primary" isRequired />
             <ImageUploader label="2. Foto Pessoa (Opcional)" imagePreview={secondaryImagePreview} onFileChange={(e) => handleFileChange(e, setSecondaryImage, setSecondaryImagePreview)} onRemove={() => { setSecondaryImage(null); setSecondaryImagePreview(null); }} id="file-secondary" />
            <div className="space-y-4 pt-4 border-t border-zinc-800">
                <h2 className="font-semibold text-lg text-zinc-300">3. Análise e Prompt</h2>
                <div className="relative group">
                    <textarea value={engineeredPrompt} onChange={(e) => setEngineeredPrompt(e.target.value)} placeholder="Clique em Analisar..." className="w-full h-32 p-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-200 text-sm"/>
                     <div className="absolute bottom-3 right-3 flex gap-2">
                        <button onClick={copyToClipboardPrompt} className="bg-zinc-800 text-zinc-300 p-2 rounded-lg"><ClipboardIcon /></button>
                        <button onClick={handleAnalyzeScene} disabled={isLoading || !primaryImage} className="bg-gradient-to-r from-blue-500 to-purple-500 text-white p-2 px-4 rounded-lg text-xs font-bold"><ScanIcon /> Analisar</button>
                    </div>
                </div>
            </div>
            <div className="space-y-3 mt-4">
                <h2 className="font-semibold text-lg text-zinc-300">4. Quantidade de Fotos</h2>
                <div className="flex bg-zinc-900 rounded-xl p-1 border border-zinc-800">
                    {[2, 4, 6].map((count) => (
                        <button key={count} onClick={() => setCampaignImageCount(count)} className={`w-full py-2 text-sm rounded-lg ${campaignImageCount === count ? 'bg-zinc-800 text-white' : 'text-zinc-500'} ${campaignImageCount === count ? 'ring-2 ring-purple-500 bg-zinc-800' : ''}`}>{count} Fotos</button>
                    ))}
                </div>
            </div>

            <div className="space-y-3 mt-4">
                <h2 className="font-semibold text-lg text-zinc-300">5. Proporção</h2>
                <div className="flex bg-zinc-900 rounded-xl p-1 border border-zinc-800">
                    {aspectRatios.map((ratio) => (
                        <button key={ratio} onClick={() => setAspectRatio(ratio)} className={`w-full py-2 text-sm rounded-lg ${aspectRatio === ratio ? 'bg-zinc-800 text-white' : 'text-zinc-500'} ${aspectRatio === ratio ? 'ring-2 ring-purple-500 bg-zinc-800' : ''}`}>{ratio}</button>
                    ))}
                </div>
            </div>
            <button onClick={handleRecreateBatch} disabled={isLoading || !engineeredPrompt} className="w-full py-4 text-lg font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-orange-500 rounded-xl mt-4 text-white">{isLoading ? 'Recriando...' : `RECRIAR (${campaignImageCount} IMAGENS)`}</button>
        </>
    );

    const renderScenePanel = () => (
         <>
            <ImageUploader label="1. Pessoa" imagePreview={primaryImagePreview} onFileChange={(e) => handleFileChange(e, setPrimaryImage, setPrimaryImagePreview)} onRemove={() => { setPrimaryImage(null); setPrimaryImagePreview(null); }} id="file-primary" />
            <ImageUploader label="2. Produto" imagePreview={secondaryImagePreview} onFileChange={(e) => handleFileChange(e, setSecondaryImage, setSecondaryImagePreview)} onRemove={() => { setSecondaryImage(null); setSecondaryImagePreview(null); }} id="file-secondary" />
            <div className="space-y-2 pt-4">
                <label className="text-zinc-300">Interação</label>
                <select value={interaction} onChange={(e) => setInteraction(e.target.value)} className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-300">{interactions.map(i => <option key={i} value={i}>{i}</option>)}</select>
            </div>
            <div className="space-y-2 pt-4">
                <label className="text-zinc-300">Cenário</label>
                <select value={selectedScenario} onChange={(e) => setSelectedScenario(e.target.value)} className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-300">{scenarios.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}</select>
            </div>
             {selectedScenario === 'Outro (Descrever)' && (
                <textarea 
                    value={customScenario} 
                    onChange={(e) => setCustomScenario(e.target.value)} 
                    placeholder="Descreva o cenário da cena..." 
                    className="w-full h-20 p-3 bg-zinc-900 border border-zinc-700 rounded-xl mt-2 text-zinc-200 text-sm"
                />
            )}
            <div className="space-y-3 mt-4">
                <h2 className="font-semibold text-lg text-zinc-300">Proporção</h2>
                <div className="flex bg-zinc-900 rounded-xl p-1 border border-zinc-800">
                    {aspectRatios.map((ratio) => (
                        <button key={ratio} onClick={() => setAspectRatio(ratio)} className={`w-full py-2 text-sm rounded-lg ${aspectRatio === ratio ? 'bg-zinc-800 text-white' : 'text-zinc-500'} ${aspectRatio === ratio ? 'ring-2 ring-purple-500 bg-zinc-800' : ''}`}>{ratio}</button>
                    ))}
                </div>
            </div>
            <button onClick={handleSceneGeneration} disabled={isLoading} className="w-full py-4 mt-4 bg-gradient-to-r from-purple-600 to-orange-500 rounded-xl text-white font-bold">{isLoading ? 'Gerando...' : 'GERAR CENA'}</button>
         </>
    );

    const renderCampaignPanel = () => (
         <>
            <ImageUploader label="1. Produto" imagePreview={primaryImagePreview} onFileChange={(e) => handleFileChange(e, setPrimaryImage, setPrimaryImagePreview)} onRemove={() => { setPrimaryImage(null); setPrimaryImagePreview(null); }} id="file-primary" />
            <ImageUploader label="2. Detalhe/Verso (Opcional)" imagePreview={secondaryImagePreview} onFileChange={(e) => handleFileChange(e, setSecondaryImage, setSecondaryImagePreview)} onRemove={() => { setSecondaryImage(null); setSecondaryImagePreview(null); }} id="file-secondary" />
            <ImageUploader label="3. Logo (Opcional)" imagePreview={logoImagePreview} onFileChange={(e) => handleFileChange(e, setLogoImage, setLogoImagePreview)} onRemove={() => { setLogoImage(null); setLogoImagePreview(null); }} id="file-logo" />

            <div className="space-y-2 pt-4">
                <div className="flex justify-between items-center">
                    <label className="text-zinc-300">4. Descrição</label>
                    <div className="flex gap-1">
                        <button 
                            onClick={handleAnalyzeProduct} 
                            disabled={isLoading || !primaryImage}
                            className="text-[10px] bg-zinc-800 text-zinc-300 hover:bg-zinc-700 px-2 py-1 rounded border border-zinc-700 transition-colors"
                            title="Análise básica do produto"
                        >
                            Analisar Produto
                        </button>
                        <button 
                            onClick={handleSuggestCreativeScene} 
                            disabled={isLoading || !primaryImage}
                            className="text-[10px] bg-purple-600/30 text-purple-300 hover:bg-purple-600 hover:text-white px-2 py-1 rounded border border-purple-500/50 transition-colors flex items-center gap-1 border-purple-500/50 ml-2"
                            title="Sugestão criativa com cenário e elementos"
                        >
                            <MagicWandIcon width={12} height={12} /> Ideia Criativa
                        </button>
                    </div>
                </div>
                <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Ex: Estojo escolar em formato de carro, menino usando em uma mesa de estudos..." className="w-full h-24 p-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-200 text-sm"/>
                <p className="text-[10px] text-zinc-500">*Dica: Descreva o cenário completo aqui para personalizar as fotos.</p>
            </div>
             <div className="space-y-2 pt-4">
                <label className="text-zinc-300">5. Cenário</label>
                <select value={campaignSceneMode} onChange={(e) => setCampaignSceneMode(e.target.value)} className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-300">
                    <option value="Automático">Automático (Usa sua descrição ou variações)</option>
                    {scenarios.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
                </select>
            </div>
            {campaignSceneMode === 'Outro (Descrever)' && <textarea value={adTopic} onChange={(e) => setAdTopic(e.target.value)} placeholder="Descreva o cenário..." className="w-full h-20 p-3 bg-zinc-900 border border-zinc-700 rounded-xl mt-2 text-zinc-200"/>}
            
            <div className="space-y-3 pt-4">
                <label className="text-zinc-300">6. Quantidade de Fotos</label>
                <div className="flex bg-zinc-900 rounded-xl p-1 border border-zinc-800">
                    {[2, 4, 6].map((count) => (
                        <button key={count} onClick={() => setCampaignImageCount(count)} className={`w-full py-2 text-sm rounded-lg ${campaignImageCount === count ? 'bg-zinc-800 text-white' : 'text-zinc-500'} ${campaignImageCount === count ? 'ring-2 ring-purple-500 bg-zinc-800' : ''}`}>{count} Fotos</button>
                    ))}
                </div>
            </div>

            <div className="space-y-3 pt-4">
                <h2 className="font-semibold text-lg text-zinc-300">7. Formato</h2>
                <div className="flex bg-zinc-900 rounded-xl p-1 border border-zinc-800">
                    {aspectRatios.map((ratio) => (
                        <button key={ratio} onClick={() => setAspectRatio(ratio)} className={`w-full py-2 text-sm rounded-lg ${aspectRatio === ratio ? 'bg-zinc-800 text-white' : 'text-zinc-500'} ${aspectRatio === ratio ? 'ring-2 ring-purple-500 bg-zinc-800' : ''}`}>{ratio}</button>
                    ))}
                </div>
            </div>

            <button onClick={handleCampaignGeneration} disabled={isLoading} className="w-full py-4 mt-4 bg-gradient-to-r from-purple-600 to-orange-500 rounded-xl text-white font-bold">{isLoading ? 'GERAR VITRINE' : 'GERAR VITRINE'}</button>
         </>
    );

    const renderColorsPanel = () => (
         <>
            <ImageUploader label="1. Você ou Produto" imagePreview={primaryImagePreview} onFileChange={(e) => handleFileChange(e, setPrimaryImage, setPrimaryImagePreview)} onRemove={() => { setPrimaryImage(null); setPrimaryImagePreview(null); }} id="file-primary" />
            <ImageUploader label="2. Paleta de Cores" imagePreview={secondaryImagePreview} onFileChange={handlePaletteUpload} onRemove={() => { setSecondaryImage(null); setSecondaryImagePreview(null); setPaletteColors([]); }} id="file-secondary" />
            
             {/* BOLINHAS DE CORES VISUAIS REAIS */}
                {secondaryImagePreview && (
                    <div className="flex gap-2 mt-2 p-2 bg-zinc-900 rounded-lg border border-zinc-800 justify-center">
                         {paletteColors.length > 0 ? (
                            paletteColors.map((color, idx) => (
                                <div key={idx} className="w-8 h-8 rounded-full border border-white/20 shadow-md transform hover:scale-110 transition-transform" style={{ backgroundColor: color }} title={`Cor detectada ${idx+1}`}></div>
                            ))
                         ) : (
                             <span className="text-xs text-zinc-500 animate-pulse">Identificando cores...</span>
                         )}
                    </div>
                )}
            
            <div className="mt-4">
                <label className="text-zinc-300">3. Descrição (Opcional)</label>
                <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Descreva detalhes específicos se quiser..." className="w-full h-20 p-3 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-200 text-sm mt-1"/>
            </div>
            
            <div className="mt-4">
                <label className="text-zinc-300">4. Tipo de Fotografia</label>
                <select value={selectedPhotoStyle} onChange={(e) => setSelectedPhotoStyle(e.target.value)} className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded mt-1">{photoStyles.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}</select>
            </div>
            
            <div className="mt-4">
                <label className="text-zinc-300">5. Modelo / Gênero</label>
                <select value={colorExplosionGender} onChange={(e) => setColorExplosionGender(e.target.value)} className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded mt-1">{['Mulher', 'Homem', 'Criança', 'Menina', 'Menino', 'Apenas Produto'].map(g => <option key={g} value={g}>{g}</option>)}</select>
            </div>
             
             {/* ADDED: Scenario Selector for Colors Panel */}
            <div className="mt-4">
                <label className="text-zinc-300 text-xs">Cenário</label>
                <select value={campaignSceneMode} onChange={(e) => setCampaignSceneMode(e.target.value)} className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded text-zinc-300 mt-1">
                    <option value="Automático">Automático (Variações)</option>
                    <option value="Outro (Descrever)">Outro (Descrever)</option>
                    {scenarios.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
                </select>
            </div>
            {campaignSceneMode === 'Outro (Descrever)' && (
                <textarea 
                    value={adTopic} 
                    onChange={(e) => setAdTopic(e.target.value)} 
                    placeholder="Descreva o cenário do ensaio..." 
                    className="w-full h-20 p-3 bg-zinc-900 border border-zinc-700 rounded-xl mt-2 text-zinc-200 text-sm"
                />
            )}
            
            <div className="flex gap-2 mt-4">{aspectRatios.map(r => <button key={r} onClick={() => setAspectRatio(r)} className={`p-2 rounded border ${aspectRatio === r ? 'border-purple-500' : 'border-zinc-800'}`}>{r}</button>)}</div>
            <button onClick={handleColorExplosionGeneration} disabled={isLoading} className="w-full py-4 mt-6 bg-purple-600 rounded-xl font-bold">GERAR ENSAIO</button>
         </>
    );

    const renderModelPanel = () => (
         <>
            <ImageUploader label="1. Roupa" imagePreview={primaryImagePreview} onFileChange={(e) => handleFileChange(e, setPrimaryImage, setPrimaryImagePreview)} onRemove={() => { setPrimaryImage(null); setPrimaryImagePreview(null); }} id="file-primary" />
            <ImageUploader label="2. Foto Pessoa (Opcional)" imagePreview={secondaryImagePreview} onFileChange={(e) => handleFileChange(e, setSecondaryImage, setSecondaryImagePreview)} onRemove={() => { setSecondaryImage(null); setSecondaryImagePreview(null); }} id="file-secondary" />
             <div className="grid grid-cols-2 gap-2 mt-2">
                <div><label className="text-zinc-300 text-xs">Gênero</label><select value={modelGender} onChange={(e) => setModelGender(e.target.value)} className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-300 text-sm"><option>Feminino</option><option>Masculino</option></select></div>
                <div><label className="text-zinc-300 text-xs">Corpo</label><select value={modelBodyType} onChange={(e) => setModelBodyType(e.target.value)} className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-300 text-sm"><option>Padrão</option><option>Midsize</option><option>Plus Size</option><option>Gestante</option><option>Musculoso(a)</option><option>Magro(a)</option></select></div>
                <div><label className="text-zinc-300 text-xs">Idade</label><select value={modelAge} onChange={(e) => setModelAge(e.target.value)} className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-300 text-sm">{['Bebê', 'Criança', 'Adolescente', '18-25 anos', '26-35 anos', '36-45 anos', '46+ anos'].map(a => <option key={a}>{a}</option>)}</select></div>
                 <div><label className="text-zinc-300 text-xs">Etnia</label><select value={modelEthnicity} onChange={(e) => setModelEthnicity(e.target.value)} className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-300 text-sm"><option>Latina</option><option>Caucasiana</option><option>Negra</option><option>Asiática</option><option>Indígena</option></select></div>
                <div><label className="text-zinc-300 text-xs">Pele</label><select value={modelSkinTone} onChange={(e) => setModelSkinTone(e.target.value)} className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-300 text-sm"><option>Clara</option><option>Morena</option><option>Parda</option><option>Negra</option><option>Bronzeada</option></select></div>
                <div><label className="text-zinc-300 text-xs">Cabelo</label><select value={modelHairColor} onChange={(e) => setModelHairColor(e.target.value)} className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-300 text-sm"><option>Castanho</option><option>Loiro</option><option>Preto</option><option>Ruivo</option><option>Grisalho</option></select></div>
            </div>
            <div className="mt-2"><label className="text-zinc-300">Estilo Cabelo</label><select value={modelHairStyle} onChange={(e) => setModelHairStyle(e.target.value)} className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-300"><option>Longo Liso</option><option>Longo Ondulado</option><option>Curto Moderno</option><option>Cacheado Volumoso</option><option>Trançado</option><option>Preso / Coque</option></select></div>
            <div className="mt-2"><label className="text-zinc-300">Pose</label><select value={modelPose} onChange={(e) => setModelPose(e.target.value)} className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-300"><option>Em pé</option><option>Andando</option><option>Sentado(a)</option><option>Mão na Cintura</option><option>Braços Cruzados</option></select></div>
            <div className="mt-2"><label className="text-zinc-300">Cenário</label><select value={selectedScenario} onChange={(e) => setSelectedScenario(e.target.value)} className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-300">{scenarios.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}</select></div>
            
            {selectedScenario === 'Outro (Descrever)' && (<textarea value={customScenario} onChange={(e) => setCustomScenario(e.target.value)} placeholder="Descreva o cenário..." className="w-full h-20 p-3 bg-zinc-900 border border-zinc-700 rounded-xl mt-2 text-zinc-200 text-sm"/>)}
            <div className="flex gap-2 mt-4">{aspectRatios.map(r => <button key={r} onClick={() => setAspectRatio(r)} className={`p-2 rounded border ${aspectRatio === r ? 'border-purple-500' : 'border-zinc-800'}`}>{r}</button>)}</div>
            <button onClick={handleModelGeneration} disabled={isLoading} className="w-full py-4 mt-6 bg-purple-600 rounded-xl font-bold">GERAR FOTOS</button>
         </>
    );

    const renderCaptionPanel = () => (
         <>
            <ImageUploader label="Imagem" imagePreview={primaryImagePreview} onFileChange={(e) => handleFileChange(e, setPrimaryImage, setPrimaryImagePreview)} onRemove={() => { setPrimaryImage(null); setPrimaryImagePreview(null); }} id="file-primary" />
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} className="w-full h-24 p-3 bg-zinc-900 border border-zinc-700 rounded-xl mt-4"/>
            <button onClick={handleContentGeneration} disabled={isLoading} className="w-full py-4 mt-6 bg-purple-600 rounded-xl font-bold">GERAR CONTEÚDO</button>
         </>
    );

    const renderMockupPanel = () => (
         <>
            <ImageUploader label="Arte" imagePreview={primaryImagePreview} onFileChange={(e) => handleFileChange(e, setPrimaryImage, setPrimaryImagePreview)} onRemove={() => { setPrimaryImage(null); setPrimaryImagePreview(null); }} id="file-primary" />
            <div className="mt-4"><select value={selectedProduct} onChange={(e) => setSelectedProduct(e.target.value)} className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded">{Object.values(mockupProducts).flat().map(p => <option key={p} value={p}>{p}</option>)}</select></div>
             <div className="flex items-center gap-2 mt-4"><input type="checkbox" checked={addModel} onChange={() => setAddModel(!addModel)} id="addModel"/><label htmlFor="addModel" className="text-zinc-300">Adicionar Modelo?</label></div>
             {addModel && (
                 <div className="grid grid-cols-2 gap-2 mt-2 p-2 border border-zinc-700 rounded-lg">
                    <select value={modelGender} onChange={(e) => setModelGender(e.target.value)} className="p-2 bg-zinc-900 border border-zinc-700 rounded text-xs"><option>Feminino</option><option>Masculino</option></select>
                    <select value={modelBodyType} onChange={(e) => setModelBodyType(e.target.value)} className="p-2 bg-zinc-900 border border-zinc-700 rounded text-xs"><option>Padrão</option><option>Midsize</option><option>Plus Size</option><option>Gestante</option><option>Musculoso</option><option>Magro</option></select>
                    <select value={modelAge} onChange={(e) => setModelAge(e.target.value)} className="p-2 bg-zinc-900 border border-zinc-700 rounded text-xs">{['Bebê', 'Criança', 'Menino', 'Menina', 'Adolescente', '18-25', '26-35', '36-45', '46+'].map(a => <option key={a}>{a}</option>)}</select>
                    <select value={modelSkinTone} onChange={(e) => setModelSkinTone(e.target.value)} className="p-2 bg-zinc-900 border border-zinc-700 rounded text-xs"><option>Clara</option><option>Morena</option><option>Parda</option><option>Negra</option></select>
                 </div>
             )}
             <div className="mt-2"><select value={selectedScenario} onChange={(e) => setSelectedScenario(e.target.value)} className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded">{scenarios.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}</select></div>
             {selectedScenario === 'Outro (Descrever)' && (<textarea value={customScenario} onChange={(e) => setCustomScenario(e.target.value)} placeholder="Descreva o cenário..." className="w-full h-20 p-3 bg-zinc-900 border border-zinc-700 rounded-xl mt-2 text-zinc-200 text-sm"/>)}
             <div className="flex gap-2 mt-4">{aspectRatios.map(r => <button key={r} onClick={() => setAspectRatio(r)} className={`p-2 rounded border ${aspectRatio === r ? 'border-purple-500' : 'border-zinc-800'}`}>{r}</button>)}</div>
            <button onClick={handleMockupGeneration} disabled={isLoading} className="w-full py-4 mt-6 bg-purple-600 rounded-xl font-bold">GERAR MOCKUP (4 IMAGENS)</button>
         </>
    );

    const renderComicPanel = () => (
        <>
            <ImageUploader label="Imagem de Referência (Opcional)" imagePreview={primaryImagePreview} onFileChange={(e) => handleFileChange(e, setPrimaryImage, setPrimaryImagePreview)} onRemove={() => { setPrimaryImage(null); setPrimaryImagePreview(null); }} id="file-primary" />
            <div className="mt-4">
                <label className="text-zinc-300">Sobre o que é a história?</label>
                <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Ex: Alguém tentando emagrecer até encontrar uma nova rotina..." className="w-full h-24 p-3 bg-zinc-900 border border-zinc-700 rounded-xl mt-2 text-zinc-200 text-sm"/>
            </div>
            <div className="flex gap-2 mt-4">
                {['1:1', '9:16'].map(r => (
                    <button key={r} onClick={() => setAspectRatio(r)} className={`w-full py-2 text-sm rounded-lg ${aspectRatio === r ? 'bg-zinc-800 text-white ring-2 ring-purple-500' : 'text-zinc-500 bg-zinc-900 border border-zinc-800'}`}>{r === '9:16' ? 'Story (9:16)' : 'Feed (1:1)'}</button>
                ))}
            </div>
            <button onClick={handleComicGeneration} disabled={isLoading || !prompt} className="w-full py-4 mt-6 bg-gradient-to-r from-pink-600 via-purple-600 to-orange-500 rounded-xl font-bold text-white shadow-xl flex justify-center items-center gap-2">
                {isLoading ? 'Criando Mágica...' : <><SparklesIcon /> Gerar Quadrinho</>}
            </button>
        </>
    );

    const renderAdsPanel = () => (
        <>
            <ImageUploader label="1. Sua Imagem" imagePreview={primaryImagePreview} onFileChange={(e) => handleFileChange(e, setPrimaryImage, setPrimaryImagePreview)} onRemove={() => { setPrimaryImage(null); setPrimaryImagePreview(null); }} id="file-primary" isRequired />
            
            <div className="space-y-4 pt-4 border-t border-zinc-800 mt-4">
                <h2 className="font-semibold text-lg text-zinc-300 flex items-center gap-2">
                    <FileTextIcon /> 2. Contexto Completo
                </h2>
                <div>
                    <label className="block text-xs text-gray-400 mb-1 font-medium">O que é o produto?</label>
                    <input type="text" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Ex: Necessaire feminina florida..." className="w-full bg-[#0D0D12] border border-gray-700 rounded-xl p-3 text-white focus:outline-none focus:border-[#A855F7] transition-colors text-sm" />
                </div>
                <div>
                    <label className="block text-xs text-gray-400 mb-1 font-medium">Qual o objetivo do post?</label>
                    <select value={adsObjective} onChange={(e) => setAdsObjective(e.target.value)} className="w-full bg-[#0D0D12] border border-gray-700 rounded-xl p-3 text-white focus:outline-none focus:border-[#A855F7] transition-colors text-sm">
                        <option value="Neutro">Neutro</option>
                        <option value="Vendas / Conversão">Vendas / Conversão</option>
                        <option value="Captura de Leads">Captura de Leads</option>
                        <option value="Alto CTR">Alto CTR</option>
                        <option value="Reconhecimento de Marca">Reconhecimento de Marca</option>
                        <option value="Remarketing">Remarketing</option>
                        <option value="Tráfego para Loja">Tráfego para Loja</option>
                        <option value="Inscrição em Evento">Inscrição em Evento</option>
                        <option value="Promoção Exclusiva">Promoção Exclusiva</option>
                        <option value="Autoridade">Autoridade</option>
                        <option value="Outro (Descrever)">Outro (Descrever)...</option>
                    </select>
                </div>
                {adsObjective === 'Outro (Descrever)' && (
                    <input type="text" value={adsCustomObjective} onChange={(e) => setAdsCustomObjective(e.target.value)} placeholder="Descreva seu objetivo..." className="w-full bg-[#0D0D12] border border-[#F97316]/50 rounded-xl p-3 text-white focus:outline-none focus:border-[#F97316] text-sm" />
                )}
                <div>
                    <label className="block text-xs text-gray-400 mb-1 font-medium">Qual o seu nicho?</label>
                    <select value={adsNiche} onChange={(e) => setAdsNiche(e.target.value)} className="w-full bg-[#0D0D12] border border-gray-700 rounded-xl p-3 text-white focus:outline-none focus:border-[#A855F7] transition-colors text-sm">
                        <option value="Neutro">Neutro</option>
                        <option value="E-commerce">E-commerce</option>
                        <option value="Vlog/Lifestyle">Vlog/Lifestyle</option>
                        <option value="SaaS">SaaS</option>
                        <option value="Real Estate">Real Estate</option>
                        <option value="Dropshipping">Dropshipping</option>
                        <option value="Religioso / Igreja">Religioso / Igreja</option>
                        <option value="Infoprodutos">Infoprodutos</option>
                        <option value="Saúde & Bem-estar">Saúde & Bem-estar</option>
                        <option value="Educação / Cursos">Educação / Cursos</option>
                        <option value="Negócio Local">Negócio Local</option>
                        <option value="Pets">Pets</option>
                        <option value="Outro (Descrever)">Outro (Descrever)...</option>
                    </select>
                </div>
                {adsNiche === 'Outro (Descrever)' && (
                    <input type="text" value={adsCustomNiche} onChange={(e) => setAdsCustomNiche(e.target.value)} placeholder="Descreva seu nicho..." className="w-full bg-[#0D0D12] border border-[#EC4899]/50 rounded-xl p-3 text-white focus:outline-none focus:border-[#EC4899] text-sm" />
                )}
                <div>
                    <label className="block text-xs text-gray-400 mb-1 font-medium">Estilo da Copy?</label>
                    <select value={adsStyle} onChange={(e) => setAdsStyle(e.target.value)} className="w-full bg-[#0D0D12] border border-gray-700 rounded-xl p-3 text-white focus:outline-none focus:border-[#A855F7] transition-colors text-sm">
                        <option value="Neutro">Neutro</option>
                        <option value="Realista/Cinematográfico">Realista/Cinematográfico</option>
                        <option value="Alto Contraste / Clickbait">Alto Contraste / Clickbait</option>
                        <option value="Minimalista">Minimalista</option>
                        <option value="Neon/Cyberpunk">Neon/Cyberpunk</option>
                        <option value="Clean Moderno">Clean Moderno</option>
                        <option value="Vibrante e Ousado">Vibrante e Ousado</option>
                        <option value="Retrô / Vintage">Retrô / Vintage</option>
                        <option value="Luxo / Elegante">Luxo / Elegante</option>
                        <option value="Flat Design">Flat Design</option>
                        <option value="Outro (Descrever)">Outro (Descrever)...</option>
                    </select>
                </div>
                {adsStyle === 'Outro (Descrever)' && (
                    <input type="text" value={adsCustomStyle} onChange={(e) => setAdsCustomStyle(e.target.value)} placeholder="Descreva o estilo..." className="w-full bg-[#0D0D12] border border-[#A855F7]/50 rounded-xl p-3 text-white focus:outline-none focus:border-[#A855F7] text-sm" />
                )}
            </div>

            <div className="space-y-4 pt-4 border-t border-zinc-800 mt-4">
                <h2 className="font-semibold text-lg text-zinc-300 flex items-center gap-2">
                    <LayoutIcon /> 3. Formato
                </h2>
                <div className="flex gap-4 pt-2">
                    <button onClick={() => setAdsFormat('story')} className={`flex-1 py-3 px-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${adsFormat === 'story' ? 'bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F97316] text-white shadow-lg' : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'}`}>
                        <SmartphoneIcon /> Story (9:16)
                    </button>
                    <button onClick={() => setAdsFormat('feed')} className={`flex-1 py-3 px-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${adsFormat === 'feed' ? 'bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F97316] text-white shadow-lg' : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'}`}>
                        <LayoutIcon /> Feed (1:1)
                    </button>
                </div>
            </div>

            <button onClick={generateAdsCampaign} disabled={!primaryImage || adsStatus === 'analyzing' || adsStatus === 'generating_images'} className="w-full py-5 px-6 bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F97316] hover:opacity-90 text-white rounded-3xl font-black text-lg flex items-center justify-center gap-3 shadow-[0_0_30px_rgba(236,72,153,0.3)] transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-6">
                {adsStatus === 'analyzing' || adsStatus === 'generating_images' ? (
                    <><Loader2Icon /> Criando...</>
                ) : (
                    <><MagicWandIcon /> Criar Campanha</>
                )}
            </button>
            {adsErrorMsg && <p className="text-red-400 text-sm text-center mt-2">{adsErrorMsg}</p>}
        </>
    );

    if (!isAuthenticated) {
        return (
            <div className="min-h-screen bg-[#050505] flex items-center justify-center p-4">
                <div className="w-full max-w-md bg-[#0a0a0a] rounded-2xl border border-zinc-800 p-8 shadow-2xl">
                    <div className="text-center mb-8"><LockIcon className="mx-auto text-white w-12 h-12 mb-4" /><h1 className="text-3xl font-bold text-white">Arte Mágica</h1></div>
                    <form onSubmit={handleLogin} className="space-y-6">
                        <div className="relative">
                            <input type={showPassword ? "text" : "password"} value={accessInput} onChange={(e) => setAccessInput(e.target.value)} className="w-full p-4 bg-zinc-900 border border-zinc-700 rounded-xl text-white text-center text-lg" placeholder="Senha" />
                            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 transform -translate-y-1/2 text-zinc-500">{showPassword ? <EyeOffIcon /> : <EyeIcon />}</button>
                        </div>
                        <div className="flex justify-center"><a href="https://wa.me/558695614665?text=Ol%C3%A1%2C%20gostaria%20de%20adquirir%20o%20acesso%20ao%20Arte%20M%C3%A1gica." target="_blank" rel="noreferrer" className="text-sm text-green-500 hover:text-green-400 font-bold transition-colors uppercase tracking-wide">NÃO TEM A SENHA CLIQUE AQUI</a></div>
                        <button type="submit" className="w-full py-4 bg-gradient-to-r from-purple-600 to-orange-500 rounded-xl text-white font-bold">ENTRAR</button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <ErrorBoundary>
            <div className="bg-[#050505] text-zinc-200 min-h-screen font-sans flex flex-col md:flex-row">
                <aside className="w-full md:w-[320px] bg-[#0a0a0a] flex flex-col shrink-0 border-r border-zinc-800/50 md:h-screen z-20">
                    <div className="p-6 pb-2 md:pb-4 border-b border-zinc-800/50">
                        <h1 className="text-3xl md:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-pink-500 to-orange-400">Arte Mágica</h1>
                        <p className="text-zinc-500 text-xs mt-3 font-medium tracking-wide uppercase">TRANSFORME IDEIAS EM ARTES PROFISSIONAIS</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 p-2 md:flex md:flex-col md:overflow-y-auto md:p-4 custom-scrollbar">
                        <SidebarButton active={mode === 'create'} onClick={() => setMode('create')} icon={<CreateIcon />} label="Estúdio Criativo" />
                        <SidebarButton active={mode === 'recreate'} onClick={() => setMode('recreate')} icon={<SparklesIcon />} label="Recriar & Prompt" />
                        <SidebarButton active={mode === 'caption'} onClick={() => setMode('caption')} icon={<CaptionIcon />} label="Gerador de Legendas" />
                        <SidebarButton active={mode === 'campaign'} onClick={() => setMode('campaign')} icon={<CampaignIcon />} label="Vitrini IA" />
                        <SidebarButton active={mode === 'colors'} onClick={() => setMode('colors')} icon={<PaletteIcon />} label="Ensaio Temático" />
                        <SidebarButton active={mode === 'model'} onClick={() => setMode('model')} icon={<ModelIcon />} label="Modelo Mágico" />
                        <SidebarButton active={mode === 'scene'} onClick={() => setMode('scene')} icon={<LayersIcon />} label="Cena Mágica" />
                        <SidebarButton active={mode === 'mockup'} onClick={() => setMode('mockup')} icon={<MockupIcon />} label="Mockup Profissional" />
                        <SidebarButton active={mode === 'comic'} onClick={() => setMode('comic')} icon={<ComicIcon />} label="Comic Flow" />
                        <SidebarButton active={mode === 'ads'} onClick={() => setMode('ads')} icon={<MegaphoneIcon />} label="Ads Studio PRO" />
                    </div>
                </aside>
                <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
                    <div className="w-full md:w-[400px] bg-[#121212] border-r border-zinc-800/50 flex flex-col h-auto md:h-screen md:overflow-hidden order-1">
                        <div className="p-4 border-b border-zinc-800/50 bg-[#121212] sticky top-0 z-10"><h2 className="text-xl font-bold text-white flex items-center gap-2">{modeTitles[mode]}</h2></div>
                        <div className="flex-1 overflow-y-auto p-4 space-y-6 pb-20 md:pb-6 custom-scrollbar">
                            {mode === 'create' && renderCreatePanel()}
                            {mode === 'recreate' && renderRecreatePanel()}
                            {mode === 'scene' && renderScenePanel()}
                            {mode === 'campaign' && renderCampaignPanel()}
                            {mode === 'colors' && renderColorsPanel()}
                            {mode === 'model' && renderModelPanel()}
                            {mode === 'caption' && renderCaptionPanel()}
                            {mode === 'mockup' && renderMockupPanel()}
                            {mode === 'comic' && renderComicPanel()}
                            {mode === 'ads' && renderAdsPanel()}
                            {error && <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">🚨 {error}</div>}
                        </div>
                    </div>
                    <main className="flex-1 bg-[#050505] flex flex-col h-auto min-h-[50vh] md:h-screen md:overflow-hidden relative order-2">
                        <div className="flex-1 overflow-y-auto p-4 md:p-8 flex items-center justify-start custom-scrollbar flex-col">
                            
                            {/* RESULTADOS ESPECÍFICOS DO COMIC FLOW */}
                            {mode === 'comic' && (comicStep === 'processing' || comicStep === 'result') && (
                                <div className="w-full flex flex-col items-center">
                                    {comicTitle && <div className="w-full max-w-6xl mb-6 flex justify-between items-center">
                                        <h2 className="text-3xl font-bold text-white">{comicTitle}</h2>
                                        <button onClick={handleDownloadAllComics} className="px-4 py-2 rounded-lg bg-gradient-to-r from-pink-500 to-orange-400 text-white font-semibold flex items-center gap-2 hover:opacity-90">
                                            <DownloadIcon /> Baixar Tudo
                                        </button>
                                    </div>}
                                    <div className="w-full overflow-x-auto pb-12 px-4 scrollbar-hide flex flex-nowrap md:flex-wrap justify-center gap-6 min-w-max md:min-w-0">
                                        {comicPanels.map((panel, index) => (
                                            <div key={panel.id} className={`relative flex-shrink-0 ${aspectRatio === '9:16' ? 'aspect-[9/16] max-w-[300px]' : 'aspect-square max-w-[400px]'} w-full bg-[#1a1a1a] rounded-xl overflow-hidden shadow-2xl group`}>
                                                <div className="absolute inset-0 w-full h-full">
                                                    {panel.isLoadingImage ? (
                                                        <div className="w-full h-full flex flex-col items-center justify-center bg-[#202020] animate-pulse">
                                                            <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                                                            <span className="text-gray-500 text-sm font-medium">Desenhando Painel {index + 1}...</span>
                                                        </div>
                                                    ) : panel.imageUrl ? (
                                                        <img src={panel.imageUrl} alt={`Painel ${panel.id}`} className="w-full h-full object-cover" crossOrigin="anonymous" />
                                                    ) : (
                                                        <div className="w-full h-full bg-gray-800 flex items-center justify-center text-gray-600 flex-col gap-2"><span>Erro ao gerar</span></div>
                                                    )}
                                                </div>
                                                <div className="absolute bottom-3 left-3 bg-black/70 backdrop-blur-sm text-white text-xs font-bold px-2 py-1 rounded-md border border-gray-700 z-30">{index + 1} / 5</div>
                                                {!panel.isLoadingImage && panel.imageUrl && (
                                                    <button onClick={() => handleDownloadPanel(panel)} className="absolute bottom-3 right-3 bg-white text-black p-2 rounded-full shadow-lg opacity-80 hover:opacity-100 hover:scale-110 transition-all z-30" title="Baixar Imagem">
                                                        <DownloadIcon />
                                                    </button>
                                                )}
                                                {/* HTML Preview Overlay para os balões */}
                                                <div className="absolute top-[5%] right-[5%] max-w-[50%] flex flex-col items-end pointer-events-none z-20">
                                                    <div className="comic-speech-bubble" style={{ fontSize: 'clamp(10px, 2.5cqw, 14px)' }}>
                                                        {panel.text}
                                                        <svg className="absolute -bottom-4 left-[20%] w-6 h-6 text-white drop-shadow-[2px_2px_0_rgba(0,0,0,0.3)]" viewBox="0 0 40 40" fill="none" style={{ transform: "scaleX(-1)" }}>
                                                            <path d="M35 0 Q35 25 10 35 Q20 15 0 0" stroke="black" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="white" />
                                                            <path d="M-2 0 L37 0" stroke="white" strokeWidth="4" />
                                                        </svg>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* RESULTADOS ESPECÍFICOS DO ADS STUDIO PRO */}
                            {mode === 'ads' && (
                                <div className="w-full flex flex-col">
                                    <div className="flex justify-between items-end mb-6 w-full max-w-6xl mx-auto">
                                        {adsStatus !== 'idle' && (
                                            <div>
                                                <h2 className="text-2xl font-bold text-white">Estúdio de Edição Ao Vivo</h2>
                                                <p className="text-gray-400">Clique e arraste cada frase. Use as setas para ver as 3 opções de foto e texto.</p>
                                            </div>
                                        )}
                                        {adsStatus === 'done' && adsImagesLoaded && (
                                            <button onClick={downloadAllAds} className="py-3 px-6 bg-white text-gray-900 rounded-full font-bold flex items-center gap-2 hover:bg-gray-200 transition-colors shadow-lg">
                                                <DownloadIcon /> Baixar Campanha
                                            </button>
                                        )}
                                    </div>

                                    {adsStatus === 'idle' && (
                                        <div className="w-full h-full min-h-[400px] flex flex-col items-center justify-center text-gray-500 border-2 border-dashed border-gray-700 bg-[#0D0D12] rounded-2xl py-32">
                                            <SparklesIcon className="mb-4 text-gray-600 opacity-50 w-16 h-16" />
                                            <p className="font-medium text-xl">Envie a imagem e crie a campanha para liberar o Editor.</p>
                                        </div>
                                    )}

                                    {(adsStatus === 'analyzing' || adsStatus === 'generating_images' || (adsStatus === 'rendering' && !adsImagesLoaded)) && (
                                        <div className="w-full h-full min-h-[400px] flex flex-col items-center justify-center text-[#EC4899] bg-[#0D0D12] rounded-2xl border border-gray-800 py-32 px-4">
                                            <Loader2Icon />
                                            <p className="font-bold text-2xl animate-pulse text-center text-white max-w-md mt-6">{adsProgressText}</p>
                                            <div className="mt-8 text-sm text-gray-500 max-w-sm text-center">Protegendo seu produto, criando variações e definindo poses dinâmicas para as modelos. Pode levar até 1 minuto.</div>
                                        </div>
                                    )}

                                    {adsStatus === 'done' && adsImagesLoaded && (
                                        <div className="space-y-12 w-full max-w-6xl mx-auto pb-12">
                                            {adsEditorCards.map((card, index) => {
                                                const spinLabels = ["Situação (Gancho)", "Problema (Dor)", "Implicação (Agravamento)", "Necessidade (Chamada para Ação)"];
                                                return (
                                                    <div key={index} className="grid grid-cols-1 xl:grid-cols-2 gap-8 bg-[#0D0D12] p-6 rounded-3xl border border-gray-800">
                                                        
                                                        {/* Preview do Post */}
                                                        <div className="flex flex-col items-center gap-4">
                                                            <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-gray-700 bg-black flex justify-center group w-full max-w-[350px]">
                                                                <canvas 
                                                                    ref={el => adsCanvasRefs.current[index] = el} 
                                                                    className="w-full h-auto object-cover cursor-move touch-none"
                                                                    onMouseDown={(e) => handleAdsMouseDown(e, index)}
                                                                    onMouseMove={(e) => handleAdsMouseMove(e, index)}
                                                                    onMouseUp={handleAdsMouseUp}
                                                                    onMouseLeave={handleAdsMouseUp}
                                                                />
                                                                <div className="absolute top-4 bg-black/70 backdrop-blur text-white px-4 py-2 rounded-full text-xs font-bold pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2">
                                                                    <MoveIcon /> Arraste qualquer frase
                                                                </div>
                                                                <button 
                                                                    onClick={() => downloadAdsCard(index)}
                                                                    className="absolute bottom-4 right-4 bg-[#EC4899] text-white p-3 rounded-full hover:bg-pink-600 transition shadow-xl"
                                                                >
                                                                    <DownloadIcon />
                                                                </button>
                                                            </div>

                                                            <div className="flex flex-wrap justify-center gap-2 w-full max-w-[350px]">
                                                                {card.imageOptions.length > 1 && (
                                                                    <div className="flex items-center justify-between bg-[#1A1A24] px-3 py-1.5 rounded-full border border-gray-700 flex-1">
                                                                        <button onClick={() => cycleAdsImage(index, -1)} className="text-gray-400 hover:text-white px-2">&lt;</button>
                                                                        <span className="text-[11px] font-medium text-gray-300">Foto {card.currentImageIndex + 1}/{card.imageOptions.length}</span>
                                                                        <button onClick={() => cycleAdsImage(index, 1)} className="text-gray-400 hover:text-white px-2">&gt;</button>
                                                                    </div>
                                                                )}
                                                                {card.textos && card.textos.length > 1 && (
                                                                    <div className="flex items-center justify-between bg-[#1A1A24] px-3 py-1.5 rounded-full border border-gray-700 flex-1">
                                                                        <button onClick={() => cycleAdsText(index, -1)} className="text-gray-400 hover:text-white px-2">&lt;</button>
                                                                        <span className="text-[11px] font-medium text-gray-300">Texto {card.currentTextIndex + 1}/{card.textos.length}</span>
                                                                        <button onClick={() => cycleAdsText(index, 1)} className="text-gray-400 hover:text-white px-2">&gt;</button>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* EDITOR DE TEXTO E TAMANHO */}
                                                        <div className="space-y-6 flex flex-col justify-center">
                                                            <div className="flex items-center gap-2 mb-2">
                                                                <span className="bg-[#A855F7]/20 text-[#A855F7] px-3 py-1 rounded-full text-xs font-bold border border-[#A855F7]/30">
                                                                    Post {index + 1}: {spinLabels[index]}
                                                                </span>
                                                            </div>

                                                            <div className="space-y-2">
                                                                <label className="flex items-center gap-2 text-sm text-gray-400 font-medium"><MagicWandIcon /> Estilo da Tipografia</label>
                                                                <div className="flex bg-[#1A1A24] p-1 rounded-xl border border-gray-700">
                                                                    {Object.keys(TYPOGRAPHY_STYLES).map(styleName => (
                                                                        <button
                                                                            key={styleName}
                                                                            onClick={() => updateAdsCard(index, 'style', styleName)}
                                                                            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${card.style === styleName ? 'bg-gray-700 text-white shadow' : 'text-gray-400 hover:text-gray-200'}`}
                                                                        >
                                                                            {styleName}
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            </div>

                                                            <div className="space-y-4">
                                                                <div className="grid grid-cols-1 gap-3">
                                                                    <div>
                                                                        <label className="block text-xs text-gray-500 mb-1">LINHA 1 (TOPO)</label>
                                                                        <input 
                                                                            type="text" value={card.linha1} onChange={(e) => updateAdsCard(index, 'linha1', e.target.value)}
                                                                            className="w-full bg-[#1A1A24] border border-gray-700 rounded-lg p-3 text-white focus:border-[#A855F7] outline-none text-sm"
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label className="block text-xs text-[#EC4899] font-bold mb-1">LINHA 2 (DESTAQUE)</label>
                                                                        <input 
                                                                            type="text" value={card.linha2} onChange={(e) => updateAdsCard(index, 'linha2', e.target.value)}
                                                                            className="w-full bg-[#1A1A24] border border-[#EC4899]/50 rounded-lg p-3 text-white focus:border-[#EC4899] outline-none text-sm font-bold"
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label className="block text-xs text-gray-500 mb-1">LINHA 3 (RODAPÉ)</label>
                                                                        <input 
                                                                            type="text" value={card.linha3} onChange={(e) => updateAdsCard(index, 'linha3', e.target.value)}
                                                                            className="w-full bg-[#1A1A24] border border-gray-700 rounded-lg p-3 text-white focus:border-[#A855F7] outline-none text-sm"
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            <div className="pt-4 border-t border-gray-800">
                                                                <div className="flex items-center gap-2 mb-3 text-sm text-gray-400 font-medium">
                                                                    <TypeIcon /> TAMANHOS INDEPENDENTES
                                                                </div>
                                                                <div className="grid grid-cols-1 gap-4">
                                                                    <div className="flex items-center gap-4">
                                                                        <label className="text-xs text-gray-500 w-16">Topo:</label>
                                                                        <input 
                                                                            type="range" min="30" max="250" value={card.fontScales.linha1}
                                                                            onChange={(e) => {
                                                                                setAdsEditorCards(prev => {
                                                                                    const newCards = [...prev];
                                                                                    newCards[index] = {...newCards[index], fontScales: {...newCards[index].fontScales, linha1: parseInt(e.target.value)}};
                                                                                    return newCards;
                                                                                });
                                                                            }}
                                                                            className="flex-1 h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-[#A855F7]"
                                                                        />
                                                                    </div>
                                                                    <div className="flex items-center gap-4">
                                                                        <label className="text-xs text-[#EC4899] font-bold w-16">Meio:</label>
                                                                        <input 
                                                                            type="range" min="30" max="250" value={card.fontScales.linha2}
                                                                            onChange={(e) => {
                                                                                setAdsEditorCards(prev => {
                                                                                    const newCards = [...prev];
                                                                                    newCards[index] = {...newCards[index], fontScales: {...newCards[index].fontScales, linha2: parseInt(e.target.value)}};
                                                                                    return newCards;
                                                                                });
                                                                            }}
                                                                            className="flex-1 h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-[#EC4899]"
                                                                        />
                                                                    </div>
                                                                    <div className="flex items-center gap-4">
                                                                        <label className="text-xs text-gray-500 w-16">Rodapé:</label>
                                                                        <input 
                                                                            type="range" min="30" max="250" value={card.fontScales.linha3}
                                                                            onChange={(e) => {
                                                                                setAdsEditorCards(prev => {
                                                                                    const newCards = [...prev];
                                                                                    newCards[index] = {...newCards[index], fontScales: {...newCards[index].fontScales, linha3: parseInt(e.target.value)}};
                                                                                    return newCards;
                                                                                });
                                                                            }}
                                                                            className="flex-1 h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-[#F97316]"
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </div>

                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* RESULTADOS DAS OUTRAS ABAS */}
                            {mode === 'caption' && contentPackage && (
                                <div className="w-full max-w-2xl bg-zinc-900 rounded-xl shadow-2xl border border-zinc-800 p-6 space-y-6 mb-8">
                                    {contentPackage.image && (
                                        <div className="relative group mb-6">
                                            <img src={contentPackage.image} className="w-full max-h-80 object-contain rounded-lg shadow-lg bg-black/20" alt="Imagem gerada para o post" />
                                            <a href={contentPackage.image} download="social-post.png" className="absolute bottom-2 right-2 bg-white text-black p-2 rounded-full shadow-lg hover:bg-zinc-200 transition-colors"><DownloadIcon /></a>
                                        </div>
                                    )}
                                    <div className="space-y-2"><label className="text-sm text-zinc-500 font-bold uppercase">Legenda do Feed</label><div className="bg-black/50 p-4 rounded-lg text-zinc-300 whitespace-pre-wrap font-mono text-sm border border-zinc-800 relative group">{contentPackage.feedCaption}<button onClick={() => copyToClipboard(contentPackage.feedCaption)} className="absolute top-2 right-2 p-2 bg-zinc-800 rounded hover:bg-zinc-700 text-white opacity-0 group-hover:opacity-100 transition-opacity"><ClipboardIcon /></button></div></div>
                                    <div className="space-y-2 mt-4"><label className="text-sm text-zinc-500 font-bold uppercase">Ideia de Reels</label><div className="bg-black/50 p-4 rounded-lg text-purple-300 whitespace-pre-wrap font-mono text-sm border border-zinc-800 relative group">{contentPackage.reelsIdea}<button onClick={() => copyToClipboard(contentPackage.reelsIdea)} className="absolute top-2 right-2 p-2 bg-zinc-800 rounded hover:bg-zinc-700 text-white opacity-0 group-hover:opacity-100 transition-opacity"><ClipboardIcon /></button></div></div>
                                    <div className="space-y-2 mt-4"><label className="text-sm text-zinc-500 font-bold uppercase">Legendas para Stories</label><div className="bg-black/50 p-4 rounded-lg text-pink-300 whitespace-pre-wrap font-mono text-sm border border-zinc-800 relative group">{contentPackage.storiesIdea}<button onClick={() => copyToClipboard(contentPackage.storiesIdea)} className="absolute top-2 right-2 p-2 bg-zinc-800 rounded hover:bg-zinc-700 text-white opacity-0 group-hover:opacity-100 transition-opacity"><ClipboardIcon /></button></div></div>
                                    <div className="space-y-2 mt-4"><label className="text-sm text-zinc-500 font-bold uppercase">Mensagem WhatsApp</label><div className="bg-black/50 p-4 rounded-lg text-green-300 whitespace-pre-wrap font-mono text-sm border border-zinc-800 relative group">{contentPackage.whatsappMessage}<button onClick={() => copyToClipboard(contentPackage.whatsappMessage)} className="absolute top-2 right-2 p-2 bg-zinc-800 rounded hover:bg-zinc-700 text-white opacity-0 group-hover:opacity-100 transition-opacity"><ClipboardIcon /></button></div></div>
                                </div>
                            )}
                            {mode !== 'caption' && mode !== 'comic' && mode !== 'ads' && generatedImage ? (
                                <div className="relative w-full max-w-2xl group"><img src={generatedImage} className="w-full max-h-[80vh] object-contain rounded-xl shadow-2xl" /><a href={generatedImage} download="arte.png" className="absolute bottom-4 right-4 bg-white text-black px-4 py-2 rounded-full font-bold shadow-lg flex items-center gap-2 hover:bg-zinc-200 transition-colors"><DownloadIcon /> Baixar</a></div>
                            ) : mode !== 'caption' && mode !== 'comic' && mode !== 'ads' && campaignResults.length > 0 ? (
                                <div className="grid grid-cols-2 gap-4 w-full max-w-4xl">{campaignResults.map((src, i) => (<div key={i} className="relative group"><img src={src} className="w-full rounded-xl" /><a href={src} download={`img-${i}.png`} className="absolute bottom-2 right-2 bg-white text-black p-2 rounded-full"><DownloadIcon /></a></div>))}</div>
                            ) : !contentPackage && mode !== 'comic' && mode !== 'ads' && (<div className="text-center text-zinc-600"><MagicWandIcon className="w-16 h-16 mx-auto mb-4" /><p>Sua arte aparecerá aqui</p></div>)}
                            
                            {isLoading && mode !== 'comic' && mode !== 'ads' && <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-50"><div className="animate-spin w-12 h-12 border-4 border-purple-500 rounded-full border-t-transparent"></div></div>}
                        </div>
                    </main>
                </div>
                <style>{`
                    .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; } 
                    .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #333; border-radius: 10px; }
                    .comic-speech-bubble {
                        position: relative;
                        background: #ffffff;
                        border-radius: 2rem;
                        border: 3px solid #000;
                        box-shadow: 4px 4px 0px rgba(0,0,0,0.2);
                        z-index: 10;
                        display: inline-block;
                        padding: 0.85rem 1.5rem;
                        font-family: 'Comic Sans MS', 'Comic Neue', cursive;
                        font-weight: 700;
                        color: black;
                        text-align: center;
                        line-height: 1.2;
                    }
                    .scrollbar-hide::-webkit-scrollbar { display: none; }
                    .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
                `}</style>
            </div>
        </ErrorBoundary>
    );
}

export default MainApp;