// @ts-nocheck
import { sessionTokenHeaders } from "../../lib/space-client";
import React, { useState, useRef, useEffect, useCallback } from 'react';

import { motion, AnimatePresence } from 'framer-motion';

import { initializeApp, getApps } from "firebase/app";

import { getAuth, signInWithCustomToken, signInAnonymously, onAuthStateChanged } from "firebase/auth";

import { 

    getFirestore, 

    collection, 

    addDoc, 

    onSnapshot, 

    query,

    deleteDoc, 

    doc 

} from "firebase/firestore";



// --- Inicialização do Firebase (Fora do Componente para evitar Tela Branca) ---

let auth = null;

let db = null;

let appId = 'default-app-id';



try {

    if (typeof __firebase_config !== 'undefined') {

        const firebaseConfig = JSON.parse(__firebase_config);

        const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

        auth = getAuth(app);

        db = getFirestore(app);

    }

    if (typeof __app_id !== 'undefined') {

        appId = __app_id;

    }

} catch (error) {

    console.warn("Modo Offline ativado (Firebase init falhou):", error);

}



// --- Funções Auxiliares ---

const toBase64 = file => new Promise((resolve, reject) => {

    const reader = new FileReader();

    reader.readAsDataURL(file);

    reader.onload = () => resolve(reader.result);

    reader.onerror = error => reject(error);

});



// Separa o data URL no tipo real (a foto do celular é JPEG) e no base64:
// mandar JPEG rotulado como image/png faz o Google recusar a imagem.
const splitDataUrl = (dataUrl) => {

    const m = /^data:([^;]+);base64,(.*)$/s.exec(dataUrl || '');

    if (m) return { mimeType: m[1], data: m[2] };

    return { mimeType: 'image/png', data: (dataUrl || '').split(',')[1] || '' };

};



// Função para carregar scripts externos dinamicamente (Fix para erro de importação)

const loadExternalScript = (src) => {

    return new Promise((resolve, reject) => {

        if (document.querySelector(`script[src="${src}"]`)) {

            resolve();

            return;

        }

        const script = document.createElement('script');

        script.src = src;

        script.onload = resolve;

        script.onerror = reject;

        document.head.appendChild(script);

    });

};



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

        console.error("Erro ao converter URL para Base64:", e);

        return null;

    }

};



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



// --- GERAÇÃO DE COLAGEM PARA INSTAGRAM ---

const createCollage = async (images, format = 'stories', quality = 'high') => {

    return new Promise(async (resolve) => {

        if (!images || images.length === 0) {

            resolve(null);

            return;

        }



        const canvas = document.createElement('canvas');

        const ctx = canvas.getContext('2d');



        // Definições de Tamanho (Alta Qualidade)

        let width, height;

        if (format === 'stories') {

            width = 1080;

            height = 1920;

        } else { // feed

            width = 1080;

            height = 1350;

        }



        canvas.width = width;

        canvas.height = height;



        // Fundo

        const gradient = ctx.createLinearGradient(0, 0, 0, height);

        gradient.addColorStop(0, '#1a1a1a');

        gradient.addColorStop(1, '#000000');

        ctx.fillStyle = gradient;

        ctx.fillRect(0, 0, width, height);



        // Grid Logic

        const count = images.length;

        let cols, rows;



        if (count === 1) { cols = 1; rows = 1; }

        else if (count === 2) { cols = 1; rows = 2; }

        else if (count <= 4) { cols = 2; rows = 2; }

        else if (count <= 6) { cols = 2; rows = 3; }

        else if (count <= 9) { cols = 3; rows = 3; }

        else { cols = 3; rows = 4; } // Max 12 no grid simples



        const padding = 20;

        const cellWidth = (width - (padding * (cols + 1))) / cols;

        const cellHeight = (height - (padding * (rows + 1))) / rows;



        // Carregar imagens

        const imageObjects = await Promise.all(images.map(src => {

            return new Promise((res) => {

                const img = new Image();

                img.crossOrigin = "anonymous";

                img.src = src;

                img.onload = () => res(img);

                img.onerror = () => res(null);

            });

        }));



        let idx = 0;

        for (let r = 0; r < rows; r++) {

            for (let c = 0; c < cols; c++) {

                if (idx >= imageObjects.length) break;

                const img = imageObjects[idx];

                if (img) {

                    const x = padding + c * (cellWidth + padding);

                    const y = padding + r * (cellHeight + padding);



                    // Aspect Ratio Crop (Cover)

                    const imgRatio = img.width / img.height;

                    const cellRatio = cellWidth / cellHeight;



                    let drawW, drawH, drawX, drawY;



                    if (imgRatio > cellRatio) {

                        drawH = img.height;

                        drawW = img.height * cellRatio;

                        drawX = (img.width - drawW) / 2;

                        drawY = 0;

                    } else {

                        drawW = img.width;

                        drawH = img.width / cellRatio;

                        drawX = 0;

                        drawY = (img.height - drawH) / 2;

                    }



                    ctx.save();

                    // Rounded Corners Clip

                    ctx.beginPath();

                    ctx.roundRect(x, y, cellWidth, cellHeight, 15);

                    ctx.clip();



                    ctx.drawImage(img, drawX, drawY, drawW, drawH, x, y, cellWidth, cellHeight);



                    // Border

                    ctx.strokeStyle = "rgba(255,255,255,0.1)";

                    ctx.lineWidth = 2;

                    ctx.strokeRect(x, y, cellWidth, cellHeight);



                    ctx.restore();

                }

                idx++;

            }

        }



        // Watermark

        ctx.fillStyle = "rgba(255, 255, 255, 0.5)";

        ctx.font = "bold 20px Sans-Serif";

        ctx.textAlign = "center";

        ctx.fillText("Magic Studio", width / 2, height - 30);



        canvas.toBlob((blob) => {

            resolve(blob);

        }, 'image/png', 1.0);

    });

};



// --- LÓGICA DE CONEXÃO ROBUSTA ---

const fetchWithRetry = (url, options, retries = 5, backoff = 1000) => {

    return new Promise((resolve, reject) => {

        const attempt = async (retryCount, delay) => {

            try {

                const response = await fetch(url, options);

                if (!response.ok) {

                    const errorData = await response.json().catch(() => ({}));

                    if (response.status !== 429) console.error('API Error:', errorData);



                    if (response.status === 429 && retryCount > 0) {

                        setTimeout(() => attempt(retryCount - 1, delay * 2), delay);

                    } else if (response.status === 401) {

                        reject(new Error(`A solicitação da API falhou com o status 401: Não autorizado.`));

                    } else {

                        reject(new Error(`A solicitação da API falhou com o status ${response.status}: ${errorData.error?.message || 'Erro desconhecido'}`));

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



// --- LÓGICA DE GERAÇÃO BLINDADA ---

// A chave do Gemini fica SÓ no servidor: a geração vai para
// /api/gemini/generate-image, que usa a chave salva no Admin API. O
// fallback direto para o Google foi removido — ele exigia a chave no
// navegador (VITE_GEMINI_API_KEY), e chave no JS do navegador vaza.
const generateImageWithRetry = async (payload, totalAttempts = 3) => {
    let lastError = new Error('A geração falhou. Verifique sua conexão e tente novamente.');

    for (let attempt = 1; attempt <= totalAttempts; attempt++) {
        try {
            const textPart = payload?.contents?.[0]?.parts?.find(p => p.text)?.text || '';
            const imageParts = payload?.contents?.[0]?.parts?.filter(p => p.inlineData) || [];
            const srvRes = await fetch('/api/gemini/generate-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
                body: JSON.stringify({
                    prompt: textPart,
                    imageParts: imageParts,
                    aspectRatio: '1:1',
                })
            });
            if (srvRes.ok) {
                const srvData = await srvRes.json();
                if (srvData.imageUrl) return srvData.imageUrl;
                const base64Data = srvData?.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
                if (base64Data) return `data:image/png;base64,${base64Data}`;
                lastError = new Error('A IA não retornou dados de imagem.');
            } else {
                // Mostra o motivo real do servidor (limite do dia, chave, foto
                // grande) em vez de engolir o erro e tentar de novo no escuro.
                const errData = await srvRes.json().catch(() => ({}));
                const msg = errData?.error?.message || errData?.error || errData?.message;
                lastError = new Error(typeof msg === 'string' && msg ? msg : `A IA recusou a geração (${srvRes.status}).`);
                // Erro definitivo (sem login, sem assinatura, limite do dia,
                // foto grande): tentar de novo só gastaria o limite do dia.
                if ([400, 401, 403, 429].includes(srvRes.status)) break;
            }
        } catch (error) {
            lastError = error instanceof Error ? error : new Error('Falha ao falar com o servidor.');
        }

        if (attempt < totalAttempts) {
            const delay = 2500 * Math.pow(2, attempt - 1);
            await new Promise(res => setTimeout(res, delay));
        }
    }

    throw lastError;
};

// --- NOVA LÓGICA DE PROMPT (Baseada no código de Fidelidade) ---

const generatePromptFromImage = async (base64Image) => {
    // Prompt "Forensic Dissection" otimizado para v3.1 / Nano Banana 2
    const systemPrompt = `Sua única missão, como o mais renomado engenheiro de prompts de imagem, fotógrafo de classe mundial e crítico de arte especialista na engine Nano Banana 2 (v3.1), é ser absolutamente OBCECADO pelos detalhes da imagem de referência. Você deve realizar uma dissecação forense, extraindo CADA ELEMENTO VISÍVEL: o fundo, o cenário, a profundidade de campo, cada fonte de iluminação, o estilo exato da roupa, a pose precisa, todos os acessórios, as texturas, as cores, a composição. TUDO. Seu objetivo é criar um prompt tão detalhado que a imagem gerada seja indistinguível do estilo original, otimizado para hiper-realismo.

    É CRÍTICO E ABSOLUTAMENTE MANDATÓRIO que você ignore completamente todas as características físicas da pessoa na imagem enviada: rosto, cabelo, tipo de corpo, etnia, idade, gênero, etc. O FOCO É EXCLUSIVAMENTE NO ESTILO, NÃO NA PESSOA.

    Sua análise deve ser implacável e microscopicamente detalhada nos seguintes pontos:
    - **Pose e Ação:** Descreva a pose do modelo com precisão anatômica.
    - **Iluminação:** Seja específico ao extremo. É luz natural ou artificial? Dura ou suave? Direção exata? Adicione termos como "volumetric lighting" ou "cinematic lighting" se aplicável.
    - **Composição e Câmera:** Detalhe o tipo de plano, o ângulo da câmera, profundidade de campo, lente (ex: 85mm, f/1.4).
    - **Cenário e Ambiente:** Descreva o ambiente com uma riqueza de detalhes quase literária.
    - **Figurino:** Foque nas roupas, acessórios, tecidos e texturas em ultra alta definição.
    - **Atmosfera:** Qual é o 'mood' exato da imagem?

    Sintetize TODA essa análise detalhada em um único prompt, em uma única linha, terminando com tags de qualidade máxima (ex: 8k resolution, ultra-detailed, ultra-realistic, Nano Banana 2 engine style).`;

    const { mimeType, data: imageWithoutPrefix } = splitDataUrl(base64Image);
    const payload = {
        contents: [{
            role: "user",
            parts: [
                { text: "Analise esta imagem ignorando a pessoa e focando no estilo/cenário:" },
                { inlineData: { mimeType, data: imageWithoutPrefix } }
            ]
        }],
        systemInstruction: { parts: [{ text: systemPrompt }] },
    };

    // Tenta backend do servidor primeiro
    try {
        const srvRes = await fetch('/api/gemini/generate-content', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
            body: JSON.stringify(payload)
        });
        if (srvRes.ok) {
            const srvData = await srvRes.json();
            const text = srvData.text || srvData.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) return text.trim();
        }
    } catch (e) {
        console.warn('[Magic Studio] generatePrompt fallback client:', e);
    }

    throw new Error('Serviço de análise de imagem indisponível.');
};

const generateCaptionFromImage = async (base64Image) => {
    const { mimeType, data: imageWithoutPrefix } = splitDataUrl(base64Image);
    const payload = {
        contents: [{
            role: "user",
            parts: [
                { text: "Crie uma legenda curta, envolvente e moderna (estilo Instagram). Inclua 3 hashtags. Apenas a legenda." },
                { inlineData: { mimeType, data: imageWithoutPrefix } }
            ]
        }]
    };

    try {
        const srvRes = await fetch('/api/gemini/generate-content', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
            body: JSON.stringify(payload)
        });
        if (srvRes.ok) {
            const srvData = await srvRes.json();
            const text = srvData.text || srvData.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) return text.trim();
        }
    } catch (e) {}

    return "Ensaio fotográfico exclusivo gerado no Magic Studio ✨ #fotografia #ensaio #ia";
};



// --- LÓGICA DE DOWNLOAD ROBUSTA ---

const robustDownload = async (imgSrc, ratio, filename) => {

    try {

        const img = new Image();

        img.crossOrigin = "anonymous";

        img.src = imgSrc;



        await new Promise((resolve, reject) => {

            img.onload = resolve;

            img.onerror = reject;

        });



        const canvas = document.createElement('canvas');

        const ctx = canvas.getContext('2d');



        ctx.imageSmoothingEnabled = true;

        ctx.imageSmoothingQuality = 'high';



        let srcW = img.naturalWidth || img.width;

        let srcH = img.naturalHeight || img.height;

        let srcX = 0;

        let srcY = 0;



        if (ratio && ratio !== 'original' && typeof ratio === 'string') {

            const [rw, rh] = ratio.split(':').map(Number);

            const targetRatio = rw / rh;

            const currentRatio = srcW / srcH;



            if (currentRatio > targetRatio) {

                const newWidth = srcH * targetRatio;

                srcX = (srcW - newWidth) / 2;

                srcW = newWidth;

            } else {

                const newHeight = srcW / targetRatio;

                srcY = (srcH - newHeight) * 0.5; 

                srcH = newHeight;

            }

        }



        srcX = Math.floor(srcX);

        srcY = Math.floor(srcY);

        srcW = Math.floor(srcW);

        srcH = Math.floor(srcH);



        canvas.width = srcW;

        canvas.height = srcH;



        ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, srcW, srcH);



        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 1.0));

        const objectUrl = URL.createObjectURL(blob);



        const link = document.createElement('a');

        link.href = objectUrl;

        link.download = filename;

        document.body.appendChild(link);

        link.click();



        setTimeout(() => {

            document.body.removeChild(link);

            URL.revokeObjectURL(objectUrl);

        }, 100);



    } catch (err) {

        const a = document.createElement('a');

        a.href = imgSrc;

        a.download = filename;

        a.click();

    }

};



// --- Ícones ---

const IconClock = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>;

const IconCopy = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>;

const IconDownload = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>;

const IconRefresh = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>;

const IconText = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="14" y2="13"/></svg>;

const IconZoom = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>;

const IconClose = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>;

const IconCloud = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"></path></svg>;

const IconEdit = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>;

const IconMagic = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 8 5-5 5 5"/><path d="m10 3 5 5-5 5-5-5"/><path d="M10 21V13"/><path d="M18 13h-4"/><path d="M6 13h4"/></svg>;

const IconArrowUp = () => <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>;

const IconShield = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>;

const IconHistory = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>;

const IconTrash = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>;

const IconInfo = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>;

const IconStar = () => <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="text-yellow-400"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>;

const IconGrid = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>;

const IconZip = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 2v16"/><path d="M14 2v16"/><path d="M20 18v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2"/><path d="M4 6V4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2"/></svg>;



// --- Componentes UI ---

const GlassCard = ({ children, className = "" }) => (

    <div className={`bg-[#1c1c24] border border-[#2a2b36] rounded-2xl shadow-xl ${className}`}>

        {children}

    </div>

);



const GlassButton = ({ children, onClick, disabled, primary = false, className = "" }) => (

    <button 

        onClick={onClick} 

        disabled={disabled} 

        className={`relative px-6 py-3 rounded-full font-bold tracking-wide uppercase transition-all duration-300 active:scale-95 disabled:opacity-50 overflow-hidden text-[11px]

            ${primary ? "bg-gradient-to-r from-[#4b3589] to-[#802f67] text-white shadow-lg border border-purple-500/30 hover:shadow-purple-500/20" : "bg-[#2a2b36] hover:bg-[#3f404d] text-white/80 border border-[#3f404d]"}

            ${className}`}

    >

        <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>

    </button>

);



const ZoomModal = ({ imgSrc, onClose }) => {

    return (

        <motion.div 

            initial={{ opacity: 0 }} 

            animate={{ opacity: 1 }} 

            exit={{ opacity: 0 }}

            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 cursor-pointer"

            onClick={onClose}

        >

            <div className="relative max-w-full max-h-full">

                <motion.img 

                    initial={{ scale: 0.9 }} 

                    animate={{ scale: 1 }} 

                    src={imgSrc} 

                    className="max-h-[90vh] max-w-[90vw] object-contain rounded-lg shadow-2xl border border-white/10 cursor-default"

                    alt="Zoom"

                    onClick={(e) => e.stopPropagation()} 

                />

                <button 

                    onClick={onClose}

                    className="absolute -top-12 right-0 p-2 text-white/70 hover:text-white bg-white/10 rounded-full hover:bg-white/20 transition-all"

                >

                    <IconClose />

                </button>

            </div>

        </motion.div>

    );

};



// Modal de Termos Legais

const TermsModal = ({ onClose }) => {

    return (

        <motion.div 

            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}

            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-lg p-4"

            onClick={onClose}

        >

            <div className="bg-[#121212] border border-white/10 rounded-3xl p-8 w-full max-w-2xl relative shadow-2xl max-h-[85vh] overflow-y-auto custom-scrollbar" onClick={e => e.stopPropagation()}>

                <div className="flex items-center gap-3 mb-6 border-b border-white/10 pb-4">

                    <IconShield />

                    <h2 className="text-xl font-bold uppercase tracking-wider text-white">Propriedade Intelectual e Proteção Contra Cópia</h2>

                </div>

                 <div className="space-y-6 text-sm text-white/80 leading-relaxed font-light lg:text-base">

                    <section>

                        <h3 className="font-bold text-white mb-2 uppercase text-xs tracking-widest text-purple-400 lg:text-sm">1. Propriedade Exclusiva</h3>

                        <p>O aplicativo Magic Studio e seus elementos de interface devem ser utilizados conforme estas condições. Marcas, conteúdos e tecnologias de terceiros permanecem pertencendo aos respectivos titulares.</p>

                    </section>

                    <section>

                        <h3 className="font-bold text-white mb-2 uppercase text-xs tracking-widest text-purple-400 lg:text-sm">2. Proibições Expressas</h3>

                        <p className="mb-2">É expressamente proibido:</p>

                        <ul className="list-disc pl-5 space-y-1 marker:text-purple-500">

                            <li>Copiar, reproduzir ou clonar este aplicativo, total ou parcialmente</li>

                            <li>Replicar a estrutura, layout, fluxo ou funcionalidades</li>

                            <li>Criar aplicativos semelhantes ou derivados</li>

                            <li>Utilizar prompts, textos ou lógica interna para fins comerciais</li>

                            <li>Distribuir, editar, publicar ou compartilhar partes do app</li>

                            <li>Ensinar ou auxiliar terceiros a copiar este aplicativo</li>

                        </ul>

                    </section>

                    <section>

                        <h3 className="font-bold text-white mb-2 uppercase text-xs tracking-widest text-purple-400 lg:text-sm">3. Proibição de Engenharia Reversa</h3>

                        <p>É estritamente proibido realizar engenharia reversa, inspeção de código-fonte, tentativa de recriação ou modelagem deste aplicativo em qualquer plataforma, incluindo, mas não se limitando a, ferramentas de desenvolvimento como Gemini ou similares.</p>

                    </section>

                    <section>

                        <h3 className="font-bold text-white mb-2 uppercase text-xs tracking-widest text-purple-400 lg:text-sm">4. Uso Autorizado</h3>

                        <p>O acesso concedido ao usuário é exclusivamente para uso pessoal do Magic Studio. Este acesso não concede nenhum direito de reutilização, modificação, replicação, distribuição ou comercialização do conteúdo ou estrutura do aplicativo.</p>

                    </section>

                    <section>

                        <h3 className="font-bold text-white mb-2 uppercase text-xs tracking-widest text-purple-400 lg:text-sm">5. Penalidades</h3>

                        <p>O descumprimento destas condições poderá resultar em responsabilização civil e criminal conforme a legislação vigente, incluindo indenização por danos materiais e morais.</p>

                    </section>

                    <div className="pt-4 border-t border-white/10 text-center text-xs text-white/50 lg:text-sm">

                        <p>© 2026 Magic Studio. Todos os direitos reservados.</p>

                        <p className="mt-1">Protegido pela Lei nº 9.610/98 – Lei de Direitos Autorais do Brasil</p>

                    </div>

                </div>

                <button onClick={onClose} className="absolute top-6 right-6 p-2 text-white/50 hover:text-white transition-colors"><IconClose /></button>

            </div>

        </motion.div>

    );

};



// --- MODAL DE HISTÓRICO COMPLETA ---

const HistoryModal = ({ isOpen, onClose, history, onDelete, onUsePrompt, onDownload }) => {

    const [selectedItem, setSelectedItem] = useState(null);

    const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);



    const getFullImage = (item) => {

        try {

            const cached = localStorage.getItem(`magicStudio_img_${item.id}`);

            return cached || item.thumbnail;

        } catch (e) {

            return item.thumbnail;

        }

    };



    const handleDownloadClick = (ratio) => {

        const img = getFullImage(selectedItem);

        onDownload(img, ratio);

        setDownloadMenuOpen(false);

    };



    return (

        <motion.div 

            initial={{ opacity: 0 }} 

            animate={{ opacity: 1 }} 

            exit={{ opacity: 0 }} 

            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-sm flex items-center justify-center p-4" 

            onClick={onClose}

        >

            <div className="bg-[#1c1c24] border border-[#2a2b36] rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl shadow-purple-900/20" onClick={e => e.stopPropagation()}>

                <div className="p-6 border-b border-[#2a2b36] flex justify-between items-center bg-[#1c1c24]">

                    <h2 className="text-xl font-bold text-white flex items-center gap-3"><IconHistory /> Galeria</h2>

                    <button onClick={onClose} className="p-2 hover:bg-[#2a2b36] rounded-full text-white/50 hover:text-white"><IconClose /></button>

                </div>



                <div className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-purple-600">

                    {history.length === 0 ? (

                        <div className="text-center py-20 text-white/30"><IconHistory className="w-16 h-16 mx-auto mb-4 opacity-20" /><p>Seu histórico está vazio.</p></div>

                    ) : (

                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">

                            {history.map((item) => (

                                <div key={item.id} className="relative group aspect-[3/4] bg-black rounded-lg overflow-hidden border border-[#2a2b36] cursor-pointer hover:border-purple-500 transition-all">

                                    <img src={item.thumbnail || getFullImage(item)} onClick={() => setSelectedItem(item)} alt={item.prompt} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 opacity-80 group-hover:opacity-100" />

                                    {/* Botão de Excluir Flutuante (Visível no Hover) */}

                                    <button 

                                        onClick={(e) => { e.stopPropagation(); onDelete(item.id); }} 

                                        className="absolute top-2 right-2 p-1.5 bg-black/60 backdrop-blur-md rounded-full text-white/50 hover:text-red-400 hover:bg-black/80 opacity-0 group-hover:opacity-100 transition-all border border-white/10"

                                        title="Excluir"

                                    >

                                        <IconTrash className="w-4 h-4" />

                                    </button>

                                </div>

                            ))}

                        </div>

                    )}

                </div>

            </div>



            <AnimatePresence>

                {selectedItem ? (

                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] bg-black flex items-center justify-center" onClick={() => { setSelectedItem(null); setDownloadMenuOpen(false); }}>

                        <div className="relative max-w-full max-h-full p-4 flex items-center justify-center">

                            <img src={getFullImage(selectedItem)} className="max-h-[85vh] max-w-full rounded shadow-2xl object-contain" alt="Zoom History" onClick={(e) => e.stopPropagation()} />

                            <div className="absolute top-8 right-8" onClick={(e) => e.stopPropagation()}>

                                <div className="relative">

                                    <button onClick={() => setDownloadMenuOpen(!downloadMenuOpen)} className="w-14 h-14 bg-white/10 hover:bg-purple-600 backdrop-blur-md border border-white/20 rounded-full flex items-center justify-center text-white shadow-2xl transition-all" title="Baixar"><IconDownload /></button>

                                    <AnimatePresence>

                                        {downloadMenuOpen ? (

                                            <motion.div initial={{ opacity: 0, scale: 0.9, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} className="absolute right-0 top-16 w-56 bg-gray-900/95 backdrop-blur-xl border border-gray-700 rounded-xl shadow-2xl overflow-hidden z-50 text-white">

                                                <button onClick={() => handleDownloadClick('9:16')} className="w-full text-left px-4 py-3 hover:bg-gray-800 text-sm border-b border-gray-800 font-medium lg:text-base">Stories 9:16 Instagram</button>

                                                <button onClick={() => handleDownloadClick('4:5')} className="w-full text-left px-4 py-3 hover:bg-gray-800 text-sm border-b border-gray-800 font-medium lg:text-base">Feed 4:5 Instagram</button>

                                                <button onClick={() => handleDownloadClick('2:3')} className="w-full text-left px-4 py-3 hover:bg-gray-800 text-sm border-b border-gray-800 font-medium lg:text-base">Vertical 2:3</button>

                                                <button onClick={() => handleDownloadClick(null)} className="w-full text-left px-4 py-3 hover:bg-gray-800 text-xs text-white/50 lg:text-sm">Tamanho Original</button>

                                            </motion.div>

                                        ) : null}

                                    </AnimatePresence>

                                </div>

                            </div>

                        </div>

                        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-4 bg-black/60 backdrop-blur-md px-6 py-3 rounded-full border border-gray-800" onClick={(e) => e.stopPropagation()}>

                            <button onClick={() => { onDelete(selectedItem.id); setSelectedItem(null); }} className="flex items-center gap-2 text-red-400 px-2"><IconTrash /> Excluir</button>

                            <div className="w-px bg-gray-700"></div>

                            <button onClick={() => { onUsePrompt(selectedItem); setSelectedItem(null); onClose(); }} className="flex items-center gap-2 text-purple-400 px-2"><IconEdit /> Usar Prompt</button>

                            <div className="w-px bg-gray-700"></div>

                            <button onClick={() => setSelectedItem(null)} className="flex items-center gap-2 text-white px-2"><IconClose /> Fechar</button>

                        </div>

                    </motion.div>

                ) : null}

            </AnimatePresence>

        </motion.div>

    );

};



// Modal de Edição Individual

const EditorModal = ({ image, onClose, onSave }) => {

    const [editPrompt, setEditPrompt] = useState("");

    const [isProcessing, setIsProcessing] = useState(false);



    const handleEdit = async () => {

        if (!editPrompt) return;

        setIsProcessing(true);

        await onSave(editPrompt);

        setIsProcessing(false);

    };



    return (

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={onClose}>

            <div className="bg-[#1a1a1a] border border-white/10 rounded-2xl p-4 w-full max-w-md relative shadow-2xl flex flex-col gap-4" onClick={e => e.stopPropagation()}>

                <div className="flex items-start gap-4">

                    <div className="w-20 h-20 rounded-lg overflow-hidden border border-white/10 flex-shrink-0 bg-black/50"><img src={image} className="w-full h-full object-cover" alt="Para editar" /></div>

                    <div className="flex-1 space-y-2">

                        <div className="flex justify-between items-center"><h3 className="text-sm font-bold text-white flex items-center gap-2 lg:text-base"><IconEdit /> Edição Rápida</h3><button onClick={onClose} className="p-1 text-white/40 hover:text-white"><IconClose /></button></div>

                        <textarea value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)} placeholder="O que mudar? (ex: cabelo loiro...)" className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-sm text-white focus:border-purple-500/50 outline-none h-20 resize-none lg:text-base" autoFocus />

                    </div>

                </div>

                <GlassButton primary onClick={handleEdit} disabled={isProcessing || !editPrompt} className="w-full py-2 text-sm lg:text-base">{isProcessing ? "Processando..." : "Gerar Edição"}</GlassButton>

            </div>

        </motion.div>

    );

};



const ResultCard = ({ img, index, onRegenerate, onZoom, onEdit, onSetScene, onSetPerson, onDelete }) => {

    const [caption, setCaption] = useState("");

    const [loadingCaption, setLoadingCaption] = useState(false);

    const [isRegenerating, setIsRegenerating] = useState(false);

    const [showDownloads, setShowDownloads] = useState(false);



    const handleRegenerateClick = async (e) => {

        e.stopPropagation();

        setIsRegenerating(true);

        await onRegenerate(index);

        setIsRegenerating(false);

        setCaption("");

    };



    const handleCaptionClick = async (e) => {

        e.stopPropagation();

        if (caption) return;

        setLoadingCaption(true);

        try {

            const text = await generateCaptionFromImage(img);

            setCaption(text);

        } catch (error) { console.error(error); } finally { setLoadingCaption(false); }

    };



    const handleDownload = (e, ratio, filename) => {

        e.stopPropagation();

        robustDownload(img, ratio, filename);

        setShowDownloads(false);

    };



    return (

        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="flex flex-col gap-3" onMouseLeave={() => setShowDownloads(false)}>

            <div className="aspect-[3/4] relative rounded-2xl overflow-hidden bg-white/5 border border-white/10 group">

                {!img || isRegenerating ? (

                    <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm z-20"><div className="w-8 h-8 border-2 border-purple-500/20 border-t-purple-500 rounded-full animate-spin" /></div>

                ) : (

                    <>

                        <img src={img} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 cursor-pointer" alt="Geração" onClick={() => onZoom(img)} />

                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-between p-3 pointer-events-none">

                            <div className="flex justify-between items-start pointer-events-auto">

                                 <button onClick={(e) => {e.stopPropagation(); onEdit(img, index);}} className="p-2 bg-purple-600/20 hover:bg-purple-600 backdrop-blur-md rounded-full text-white shadow-lg border border-purple-500/30"><IconMagic /></button>

                                <div className="flex items-start gap-2">

                                    <button onClick={(e) => {e.stopPropagation(); if (onDelete) onDelete(index);}} className="p-2 bg-black/60 hover:bg-red-500/80 backdrop-blur-md rounded-full text-white shadow-lg border border-white/10" title="Excluir resultado"><IconTrash /></button>

                                <div className="relative">

                                    <button onClick={(e) => {e.stopPropagation(); setShowDownloads(!showDownloads);}} className={`p-2 backdrop-blur-md rounded-full transition-colors text-white shadow-lg ${showDownloads ? 'bg-white/30' : 'bg-white/10 hover:bg-white/20'}`}><IconDownload /></button>

                                    <AnimatePresence>

                                        {showDownloads ? (

                                            <motion.div initial={{ opacity: 0, y: -10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.9 }} className="absolute right-0 top-full mt-2 bg-[#1c1c24] backdrop-blur-xl border border-[#2a2b36] rounded-xl p-1.5 flex flex-col gap-1 min-w-[150px] shadow-2xl z-50">

                                                <button onClick={(e) => handleDownload(e, '9:16', `Copiador_${index}_Stories.png`)} className="px-3 py-2 text-left hover:bg-white/5 rounded-lg text-[10px] font-bold text-white uppercase border-b border-[#2a2b36]">Stories 9:16</button>

                                                <button onClick={(e) => handleDownload(e, '4:5', `Copiador_${index}_Feed.png`)} className="px-3 py-2 text-left hover:bg-white/5 rounded-lg text-[10px] font-bold text-white uppercase border-b border-[#2a2b36]">Feed 4:5</button>

                                                <button onClick={(e) => handleDownload(e, '2:3', `Copiador_${index}_Vertical.png`)} className="px-3 py-2 text-left hover:bg-white/5 rounded-lg text-[10px] font-bold text-white uppercase border-b border-[#2a2b36]">Vertical 2:3</button>

                                                <button onClick={(e) => handleDownload(e, 'original', `Copiador_${index}_Orig.png`)} className="px-3 py-2 text-left hover:bg-white/5 rounded-lg text-[9px] text-white/60 uppercase">Original</button>

                                            </motion.div>

                                        ) : null}

                                    </AnimatePresence>

                                </div>

                                </div>

                            </div>

                            <div className="flex justify-between items-end pointer-events-auto">

                                <button onClick={handleCaptionClick} className="p-2 bg-purple-600/80 hover:bg-purple-600 backdrop-blur-md rounded-full text-white shadow-lg"><IconText /></button>

                                <button onClick={handleRegenerateClick} className="p-2 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-full text-white shadow-lg hover:rotate-180 duration-500"><IconRefresh /></button>

                            </div>

                        </div>

                    </>

                )}

            </div>

            <AnimatePresence>

                {caption ? (

                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="bg-white/5 border border-white/10 rounded-xl p-3">

                        <p className="text-xs text-white/80 leading-relaxed font-light italic lg:text-sm">"{caption}"</p>

                        <button onClick={() => { navigator.clipboard.writeText(caption); }} className="mt-2 text-[9px] font-bold text-purple-400 hover:text-purple-300 uppercase tracking-wider flex items-center gap-1"><IconCopy /> Copiar</button>

                    </motion.div>

                ) : null}

            </AnimatePresence>

        </motion.div>

    );

};



// --- Modal de Opções de Download ---

const DownloadOptionsModal = ({ onClose, onConfirm }) => {

    const [name, setName] = useState("");



    return (

        <motion.div 

            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}

            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"

            onClick={onClose}

        >

            <div className="bg-[#121212] border border-white/10 rounded-3xl p-6 w-full max-w-sm relative shadow-2xl" onClick={e => e.stopPropagation()}>

                <div className="flex items-center gap-3 mb-4">

                    <IconDownload />

                    <h2 className="text-lg font-bold uppercase tracking-wider text-white">Opções de Download</h2>

                </div>



                <div className="space-y-4">

                    <div>

                        <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest px-1 block mb-2">Nome do Projeto</label>

                        <input 

                            type="text" 

                            value={name} 

                            onChange={(e) => setName(e.target.value)} 

                            placeholder="Ex: Projeto Cyberpunk..." 

                            className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-sm text-white focus:border-purple-500/50 outline-none transition-all lg:text-base" 

                            autoFocus

                        />

                    </div>



                    <div className="h-px bg-white/10 my-2"></div>



                    <div className="grid grid-cols-1 gap-2">

                        <button onClick={() => name && onConfirm(name, 'zip')} disabled={!name} className="flex items-center justify-between p-3 bg-white/5 hover:bg-purple-600/20 border border-white/10 hover:border-purple-500/50 rounded-xl group transition-all disabled:opacity-50">

                            <div className="flex items-center gap-3">

                                <div className="p-2 bg-white/10 rounded-lg group-hover:bg-purple-500 group-hover:text-white transition-colors"><IconZip /></div>

                                <div className="text-left">

                                    <div className="text-sm font-bold text-white lg:text-base">Baixar Tudo (ZIP)</div>

                                    <div className="text-[10px] text-white/50">Alta Qualidade PNG</div>

                                </div>

                            </div>

                        </button>



                        <div className="grid grid-cols-2 gap-2">

                            <button onClick={() => name && onConfirm(name, 'feed')} disabled={!name} className="flex flex-col items-center justify-center p-3 bg-white/5 hover:bg-blue-600/20 border border-white/10 hover:border-blue-500/50 rounded-xl group transition-all disabled:opacity-50">

                                <IconGrid className="mb-2 text-white/50 group-hover:text-blue-400" />

                                <span className="text-xs font-bold text-white lg:text-sm">Amostra Feed</span>

                                <span className="text-[9px] text-white/40">4:5</span>

                            </button>

                            <button onClick={() => name && onConfirm(name, 'stories')} disabled={!name} className="flex flex-col items-center justify-center p-3 bg-white/5 hover:bg-pink-600/20 border border-white/10 hover:border-pink-500/50 rounded-xl group transition-all disabled:opacity-50">

                                <div className="mb-2 text-white/50 group-hover:text-pink-400"><IconGrid /></div>

                                <span className="text-xs font-bold text-white lg:text-sm">Amostra Stories</span>

                                <span className="text-[9px] text-white/40">9:16</span>

                            </button>

                        </div>

                    </div>

                </div>



                <button onClick={onClose} className="absolute top-4 right-4 p-2 text-white/30 hover:text-white transition-colors"><IconClose /></button>

            </div>

        </motion.div>

    );

};



export interface MagicStudioProps {
    onClose?: () => void;
}

const App: React.FC<MagicStudioProps> = ({ onClose }) => {

    const [user, setUser] = useState(null);

    const [sceneImage, setSceneImage] = useState(null);

    const [personImage, setPersonImage] = useState(null);

    const [prompt, setPrompt] = useState("");

    const [fineTunePrompt, setFineTunePrompt] = useState("");

    const [quantity, setQuantity] = useState(3);

    const [isGenerating, setIsGenerating] = useState(false);

    const [generateError, setGenerateError] = useState('');

    const [storageWarning, setStorageWarning] = useState('');

    const [results, setResults] = useState([]);

    const [isAnalyzing, setIsAnalyzing] = useState(false);

    const [copyFeedback, setCopyFeedback] = useState(false);

    const [zoomedImage, setZoomedImage] = useState(null);

    const [editingImage, setEditingImage] = useState(null);

    const [showTerms, setShowTerms] = useState(false);

    const [history, setHistory] = useState([]);

    const [isHistoryOpen, setIsHistoryOpen] = useState(false);



    // Novos estados para download

    const [showDownloadOptions, setShowDownloadOptions] = useState(false);

    const [isDownloading, setIsDownloading] = useState(false);

    const [libsLoaded, setLibsLoaded] = useState(false);



    const quantityOptions = [3, 6, 9, 12];



    // Persistência com Try/Catch para evitar erros em navegadores privados

    useEffect(() => {

        try {

            const savedScene = localStorage.getItem('magicStudio_sceneImage');

            const savedPerson = localStorage.getItem('magicStudio_personImage');

            const savedPrompt = localStorage.getItem('magicStudio_prompt');

            if (savedScene) setSceneImage(savedScene);

            if (savedPerson) setPersonImage(savedPerson);

            if (savedPrompt) setPrompt(savedPrompt);

        } catch (e) { /* Silencioso */ }

    }, []);



    // Carregar Scripts Externos (JSZip e FileSaver)

    useEffect(() => {

        const loadLibs = async () => {

            try {

                await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');

                await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/FileSaver.js/2.0.5/FileSaver.min.js');

                setLibsLoaded(true);

            } catch (error) {

                console.error("Falha ao carregar bibliotecas externas:", error);

            }

        };

        loadLibs();

    }, []);



    // Salvar no navegador pode falhar (ex.: quota do localStorage com base64):
    // em vez de falhar em silêncio, devolve false e mostra um aviso visível.
    const safeSetItem = (key, value) => {

        try { localStorage.setItem(key, value); return true; } catch (e) { setStorageWarning('O armazenamento do navegador está cheio: esta foto pode não ser lembrada depois de fechar a página. Apague fotos antigas da Galeria e tente de novo.'); return false; }

    };



    // Quando a foto é apagada (vira null), remove a chave salva: sem isso o
    // F5 sempre restaurava a foto antiga e não havia como trocar.
    useEffect(() => { if (sceneImage) safeSetItem('magicStudio_sceneImage', sceneImage); else { try { localStorage.removeItem('magicStudio_sceneImage'); } catch (e) {} } }, [sceneImage]);

    useEffect(() => { if (personImage) safeSetItem('magicStudio_personImage', personImage); else { try { localStorage.removeItem('magicStudio_personImage'); } catch (e) {} } }, [personImage]);

    useEffect(() => { if (prompt) safeSetItem('magicStudio_prompt', prompt); }, [prompt]);



    useEffect(() => {

        // Sem Firebase no site (não existe __firebase_config fora do AI
        // Studio): define o usuário local aqui. A geração é liberada pelo
        // token da sessão no servidor, não pelo Firebase.
        if (!auth) { setUser({ uid: 'artisan_local_user', isAnonymous: true }); return; }



        // --- BLINDAGEM DE AUTH ---

        // Se a autenticação falhar (token inválido, rede), o catch captura o erro

        // e o app continua sem crashar.

        const initAuth = async () => {

            try {

                if (auth) {
                    if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
                        await signInWithCustomToken(auth, __initial_auth_token);
                    } else {
                        await signInAnonymously(auth);
                    }
                } else {
                    setUser({ uid: 'artisan_local_user', isAnonymous: true });
                }
            } catch (error) {
                console.warn("Auth falhou, tentando modo anônimo de fallback:", error);
                try {
                    if (auth) await signInAnonymously(auth);
                    else setUser({ uid: 'artisan_local_user', isAnonymous: true });
                } catch (fallbackError) {
                    console.error("Auth totalmente offline. App funcionará apenas localmente.", fallbackError);
                    setUser({ uid: 'artisan_local_user', isAnonymous: true });
                }
            }
        };

        initAuth();
        if (auth) {
            const unsubscribe = onAuthStateChanged(auth, (u) => {
                setUser(u || { uid: 'artisan_local_user', isAnonymous: true });
            });
            return () => unsubscribe();
        } else {
            setUser({ uid: 'artisan_local_user', isAnonymous: true });
        }
    }, []);

    useEffect(() => {
        if (!user) return;

        // Se Firebase Firestore não estiver disponível, carrega histórico do localStorage
        if (!db) {
            try {
                const storedLocal = localStorage.getItem('magicStudio_local_history');
                if (storedLocal) {
                    setHistory(JSON.parse(storedLocal));
                }
            } catch (e) {}
            return;
        }

        // --- BLINDAGEM DO FIRESTORE ---
        try {
            const q = query(collection(db, 'artifacts', appId, 'users', user.uid, 'image_history'));

            const unsubscribe = onSnapshot(q, (snapshot) => {
                const loaded = snapshot.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdAt - a.createdAt);
                setHistory(loaded);
            }, (error) => {

                // Callback de erro do Snapshot: Apenas loga aviso, NÃO quebra a UI

                console.warn("Nuvem indisponível temporariamente (Snapshot Error):", error);

            });



            return () => unsubscribe();

        } catch (e) {

            // Se falhar ao criar a query (ex: db não inicializado), loga e segue

            console.error("Erro ao inicializar conexão com Firestore:", e);

        }

    }, [user]);



    const saveToHistory = async (imageUrl, promptText, variation) => {

        if (!user || !imageUrl) return;

        const tempId = Date.now().toString() + Math.random().toString(36).slice(2, 7);



        safeSetItem(`magicStudio_img_${tempId}`, imageUrl);



        try {

            if (db) {

                const thumbnail = await createThumbnail(imageUrl);

                const docRef = await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'image_history'), {

                    prompt: promptText, variation: variation || null, thumbnail: thumbnail || null, createdAt: Date.now(), tempId

                });



                const stored = localStorage.getItem(`magicStudio_img_${tempId}`);

                if (stored) {

                    safeSetItem(`magicStudio_img_${docRef.id}`, stored);

                    localStorage.removeItem(`magicStudio_img_${tempId}`);

                }

            } else {

                // Sem Firebase no site, a Galeria lê o histórico local
                // ('magicStudio_local_history'), mas nada nunca escrevia
                // nessa chave — por isso ela ficava vazia mesmo com
                // resultados na tela. Salva aqui, na mesma chave que ela lê.
                const thumbnail = await createThumbnail(imageUrl);

                const item = { id: tempId, prompt: promptText, variation: variation || null, thumbnail: thumbnail || null, createdAt: Date.now(), tempId };

                let storedLocal = [];

                try { storedLocal = JSON.parse(localStorage.getItem('magicStudio_local_history') || '[]'); } catch (e) { storedLocal = []; }

                if (!Array.isArray(storedLocal)) storedLocal = [];

                const nextLocal = [item, ...storedLocal].slice(0, 30);

                const dropped = storedLocal.slice(29);

                if (!safeSetItem('magicStudio_local_history', JSON.stringify(nextLocal))) {

                    // Sem espaço: guarda só na memória da sessão, para a
                    // Galeria funcionar agora, e o aviso já está na tela.
                    setHistory(prev => [item, ...prev].slice(0, 30));

                    return;

                }

                dropped.forEach((old) => { try { localStorage.removeItem(`magicStudio_img_${old.id}`); } catch (e) {} });

                setHistory(prev => [item, ...prev].slice(0, 30));

            }

        } catch (e) {

            console.warn("Falha ao salvar no histórico da nuvem (ignorando):", e);

        }

    };



    const deleteHistoryItem = async (docId) => {

        if (!user) return;

        // Sem Firebase no site, a lixeira da Galeria não fazia nada (o
        // retorno era antes de apagar): apaga do histórico local.
        if (!db) {

            try {

                const storedLocal = JSON.parse(localStorage.getItem('magicStudio_local_history') || '[]');

                if (Array.isArray(storedLocal)) safeSetItem('magicStudio_local_history', JSON.stringify(storedLocal.filter((i) => i.id !== docId)));

            } catch (e) {}

            try { localStorage.removeItem(`magicStudio_img_${docId}`); } catch (e) {}

            setHistory(prev => prev.filter((i) => i.id !== docId));

            return;

        }

        try {

            await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'image_history', docId));

            localStorage.removeItem(`magicStudio_img_${docId}`);

        } catch(e) { console.warn(e); }

    };



    const handleUseHistoryPrompt = (item) => {

        setPrompt(item.prompt);

        setFineTunePrompt(item.variation || '');

        setIsHistoryOpen(false);

        window.scrollTo({ top: 0, behavior: 'smooth' });

    };



    const handleDownload = (imgSrc, ratio) => {

        const filename = `Magic_Studio_Imagem_HD_${Date.now()}.png`;

        robustDownload(imgSrc, ratio || 'original', filename);

    };



    const handleUpload = async (type, file) => {

        if (!file || !file.type.startsWith('image/')) return;

        const b64 = await toBase64(file);

        // Foto do celular vem gigante: reduz para no máximo 1024 px antes de
        // enviar para a IA (evita o teto de tamanho e o envio lento).
        const small = await createThumbnail(b64, 1024);
        const photo = typeof small === 'string' && small ? small : b64;

        if (type === 'scene') {

            setSceneImage(photo);

            setPrompt("");

        }

        else setPersonImage(photo);

    };



    const handleSetReference = (type, imgBase64) => {

        if (type === 'scene') { setSceneImage(imgBase64); setPrompt(""); } 

        else { setPersonImage(imgBase64); }

    };



    // Lixeira da Foto 1 / Foto 2: limpa a tela e o localStorage (o efeito
    // acima remove a chave salva quando a foto vira null). Sem isso o F5
    // sempre trazia a foto de volta.
    const handleClearPhoto = (type) => {

        if (!window.confirm('Excluir esta foto? Você vai precisar enviar outra para gerar de novo.')) return;

        if (type === 'scene') setSceneImage(null);

        else setPersonImage(null);

    };



    // Lixeira de cada resultado gerado: tira só da lista de resultados.
    const handleDeleteResult = (index) => {

        setResults(prev => prev.filter((_, i) => i !== index));

    };



    const handleCopyPrompt = () => {

        const textArea = document.createElement("textarea");

        textArea.value = prompt;

        document.body.appendChild(textArea);

        textArea.select();

        try { document.execCommand('copy'); } catch (err) { console.error(err); }

        document.body.removeChild(textArea);

        setCopyFeedback(true);

        setTimeout(() => setCopyFeedback(false), 2000);

    };



    const handleAnalyze = async () => {

        setIsAnalyzing(true);

        try {

            const p = await generatePromptFromImage(sceneImage);

            setPrompt(p);

        } catch (e) { console.error(e); }

        finally { setIsAnalyzing(false); }

    };



    // --- NOVA BIBLIOTECA AESTHETIC & EDITORIAL (30 Variações Únicas e Sem Conflito de Cenário) ---

    const AESTHETIC_VARIATIONS = [

        "Estética de momento espontâneo, movimento natural capturado no ar, olhando de relance com atitude, braços soltos.",

        "Vibe editorial 'high fashion', mãos ajustando levemente a roupa ou cabelo, peso apoiado em uma perna, olhar misterioso.",

        "Postura 'effortless chic' (elegância sem esforço), relaxando o peso sutilmente de forma assimétrica, sorriso confiante e moderno.",

        "Movimento fluido, interagindo levemente com o espaço ao redor, corpo com leve rotação.",

        "Ângulo dinâmico e cinematográfico, mãos repousando naturalmente, ombros relaxados, atitude 'cool'.",

        "Estilo 'Pinterest aesthetic', olhar charmoso por cima do ombro, tronco levemente torcido, iluminação valorizando contornos.",

        "Pose de capa de revista, alongando a silhueta, uma mão tocando suavemente o rosto, queixo ou pescoço, hiper-realista.",

        "Movimento capturado, como se estivesse rindo, sorrindo ou falando com alguém fora da câmera, energia calorosa e autêntica.",

        "Atitude de poder relaxada (contrapposto), distribuição de peso num só quadril, queixo levemente erguido, olhar magnético.",

        "Estética minimalista e elegante, braços caindo com naturalidade mas com presença visual, olhar fixo para a lente.",

        "Pose interativa e delicada, ajeitando uma mecha de cabelo de forma natural, expressão serena, profundidade de campo rasa.",

        "Dinâmica de deslocamento, passo ou leve movimento lateral capturado, postura de campanha publicitária premium.",

        "Postura intimista e crua, leve inclinação da cabeça, braços cruzados de forma muito frouxa e orgânica.",

        "Atitude moderna, mãos repousando no quadril ou pernas de forma extremamente suave (não posada), presença imponente.",

        "Estilo 'lifestyle' autêntico, olhar contemplativo em ângulo 3/4, perfil suave e iluminação natural.",

        "Pose editorial dramática, usando as mãos para criar emolduramento sutil perto do rosto, olhar cortante.",

        "Atitude descontraída, rindo naturalmente com os olhos quase fechados, ombros levemente encolhidos, energia vibrante.",

        "Postura altiva e escultural, pescoço alongado, olhar focado no horizonte acima da lente, vibe de alta costura.",

        "Movimento de virada, cabelo capturado com leve movimento, surpresa agradável no olhar, realismo visual impecável.",

        "Pose de observador, uma mão apoiando levemente o queixo ou lábios, olhar pensativo e profundo, estética moody.",

        "Corpo levemente inclinado para frente em direção à câmera, olhar convidativo e intenso, foco absoluto nos olhos.",

        "Mãos sutilmente entrelaçadas à frente do corpo, postura reta mas relaxada, elegância clássica e atemporal.",

        "Ajustando um acessório, gola ou manga da roupa, olhar distraído para baixo, vibe 'behind the scenes' editorial.",

        "Braços abertos de forma sutil ou gesticulando suavemente, expressão de quem está no meio de uma conversa cativante.",

        "Olhar oblíquo, rosto virado quase de perfil, luz destacando a linha da mandíbula, postura enigmática.",

        "Brincando com a textura da própria roupa, olhar suave e direto, postura corporal assimétrica e relaxada.",

        "Leve inclinação de cabeça para o lado, sorriso de canto de boca, postura amigável porém com aura premium.",

        "Passo congelado, peso na perna de trás, postura de quem acabou de parar para posar, atitude fashion week.",

        "Olhar por baixo dos cílios com a cabeça levemente abaixada, atitude 'femme fatale' ou 'cool guy', energia intensa.",

        "Silhueta relaxada, ombros caídos com estilo, expressão neutra e blase, estética hiper-contemporânea e limpa."

    ];



    // --- NOVA LÓGICA DE GERAÇÃO: RECEBE A VARIAÇÃO EXATA PARA NÃO REPETIR ---

    const generateSingleImage = async (index, specificPrompt, dynamicVariation) => {

        if (!personImage) return null;



        // Seed hiper-randomizada combinada com timestamp para garantir ruptura de padrões repetitivos

        const seedHint = `${Math.floor(Math.random() * 10000000)}_${Date.now()}_${index}`;



        // Variação Instrucional que Libera o Movimento AESTHETIC

        let variationInstruction = "";

        if (fineTunePrompt) {

             variationInstruction = `Ajuste Fino: "${fineTunePrompt}". ATENÇÃO: Mantenha o TIPO de postura base (ex: em pé, sentada) E O CENÁRIO EXATO da referência. APLIQUE A SEGUINTE DINÂMICA 'AESTHETIC' para criar uma imagem 100% única: ${dynamicVariation}.`;

        } else {

             variationInstruction = `Dinâmica Estética Única (Imagem ${index + 1}): "${dynamicVariation}". ATENÇÃO ABSOLUTA: Você DEVE manter a pessoa no mesmo TIPO de postura (em pé, sentada) e NO MESMO CENÁRIO DA CENA DE REFERÊNCIA (se for estúdio, mantenha estúdio. Se rua, mantenha rua). É OBRIGATÓRIO alterar a posição dos braços, mãos e ângulo do rosto sem descaracterizar o ambiente.`;

        }



        // --- RACIOCÍNIO EXTRAÍDO DO "MUSA" (Nano Banana Pro + Texture Mandates) ---

        const nanoBananaQuality = "NANO BANANA PRO MODE: ON. Output Resolution: 8K Ultra HD. Details: Extreme. Texture: Hyper-realistic Skin & Fabrics. Lighting: Cinematic Ray-tracing. Visual Style: High-end Editorial Aesthetic. High-detail image output.";



        const textureMandates = `MAXIMUM PRIORITY TEXTURE & DETAIL COMMANDS:

        - Fibras da íris + vasos sanguíneos no olho (Iris fibers + blood vessels)

        - Poros abertos + pelos finos + oleosidade natural (Open pores + vellus hair + natural oiliness)

        - Linhas verticais dos lábios + micro rachaduras (Vertical lip lines + micro cracks)

        - Pele fina + capilares aparentes + sombra do sulco (Thin skin + visible capillaries)

        - Poros + fios nascendo + textura sem suavização (Pores + emerging hairs + raw texture)

        - Pigmentação irregular + sardas reais + poros visíveis (Irregular pigmentation + real freckles)



        CRITICAL: These textures must be visible. NO SMOOTHING allowed. RAW REALISM ONLY.`;



        const identityMandate = `PRIORIDADE ABSOLUTA: Preservar a identidade física do sujeito. Você DEVE manter o rosto, traços faciais, corpo, cor da pele e cabelo EXATAMENTE como na imagem original. Realize modificações APENAS no cenário (fundo), iluminação ambiente ou elementos externos. NUNCA gere uma nova pessoa; apenas edite o contexto ao redor da pessoa original.`;



        const instruction = `${nanoBananaQuality}

        ${textureMandates}



        *** STRICT IDENTITY, AESTHETIC POSE & ENVIRONMENT PROTOCOL ***

        ${identityMandate}

        CRITICAL PRIORITY 1: IDENTITY (Face of the provided user image must be absolutely IDENTICAL).

        CRITICAL PRIORITY 2: ENVIRONMENT LOCK (The setting MUST strictly obey the PROMPT DA CENA. If it describes a studio, keep it a studio. If it describes an outdoor street, keep it an outdoor street. NEVER change the location type to fit the pose).

        CRITICAL PRIORITY 3: BASE STANCE (Keep the general stance of the scene - e.g., Standing, Sitting. Do not change a standing person to sitting).

        CRITICAL PRIORITY 4: UNIQUE AESTHETIC MOVEMENT (Apply the requested dynamic aesthetic movement. Change limb placement, add natural asymmetry, make it look like a high-end authentic editorial photo. NO REPETITIVE POSES).

        CRITICAL PRIORITY 5: TEXTURE (Skin details must be raw and hyper-realistic. NO AI SMOOTHING).



        TAREFA PRINCIPAL:

        Insira a pessoa da imagem de referência no cenário e iluminação abaixo. Aplique a dinâmica de movimento 'Aesthetic' descrita para garantir uma representação visual fluida, realista e não-posada.



        PROMPT DA CENA (Referência de Estilo/Cenário e Postura Base):

        "${specificPrompt}"



        INSTRUÇÃO DE VARIAÇÃO (OBRIGATÓRIO APLICAR PARA GERAR MOVIMENTO ÚNICO):

        ${variationInstruction}



        Seed Force: ${seedHint}`;



        return await generateImageWithRetry({

            contents: [{

                role: "user",

                parts: [

                    { text: instruction },

                    { inlineData: { mimeType: splitDataUrl(personImage).mimeType, data: splitDataUrl(personImage).data } }

                ]

            }],

            generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }

        });

    };



    const handleGenerate = async () => {

        // A liberação é o token da sessão no servidor (login + Premium);
        // o usuário do Firebase não pode travar o botão.
        if (!personImage) return;

        setIsGenerating(true);
        setGenerateError('');

        const newResults = Array(quantity).fill(null);

        setResults(newResults);



        // Embaralha as 15 variações estéticas para garantir que as imagens do lote sejam únicas

        const shuffledVariations = [...AESTHETIC_VARIATIONS].sort(() => 0.5 - Math.random());



        try {

            const promises = Array.from({ length: quantity }).map(async (_, i) => {

                // Pega uma variação garantidamente diferente para cada imagem no loop

                const currentVariation = shuffledVariations[i % shuffledVariations.length];



                const res = await generateSingleImage(i, prompt, currentVariation);

                setResults(prev => { const next = [...prev]; next[i] = res; return next; });

                if (res) await saveToHistory(res, prompt, fineTunePrompt);

                return res;

            });

            await Promise.all(promises);

        } catch (e) { console.error(e); setGenerateError(e instanceof Error ? e.message : 'A geração falhou. Tente de novo.'); }

        finally { setIsGenerating(false); }

    };



    const handleRegenerateOne = async (index) => {

        try {

            // Se o usuário clicar em regenerar apenas uma, sorteia uma estética aleatória

            const randomVar = AESTHETIC_VARIATIONS[Math.floor(Math.random() * AESTHETIC_VARIATIONS.length)];

            const res = await generateSingleImage(index, prompt, randomVar);

            setResults(prev => { const next = [...prev]; next[index] = res; return next; });

            if(res) await saveToHistory(res, prompt, fineTunePrompt);

        } catch (e) { console.error("Erro ao regenerar", e); }

    };



    const handleEditImage = async (editPromptText) => {

        if (!editingImage) return;

        try {

            let sourceImageBase64;

            if (editingImage.src.startsWith('data:')) {

                sourceImageBase64 = editingImage.src.split(',')[1];

            } else {

                const converted = await urlToBase64(editingImage.src);

                if (converted) sourceImageBase64 = converted.split(',')[1];

                else throw new Error("Falha ao processar imagem para edição");

            }



            // --- LÓGICA DE EDIÇÃO EXTRAÍDA DO "MUSA" ---

            const qualityKeywords = "NANO BANANA PRO: 8k resolution, ultra-realistic, masterpiece, sharp focus, highly detailed, cinematic lighting, HDR, high-detail image, 8k uhd, soft lighting, high quality, film grain, Ultra HD.";



            const textureMandates = `MAXIMUM PRIORITY TEXTURE COMMANDS:

            - Fibras da íris + vasos sanguíneos no olho

            - Poros abertos + pelos finos + oleosidade natural

            - Linhas verticais dos lábios + micro rachaduras

            - Pele fina + capilares aparentes + sombra do sulco

            - Poros + fios nascendo + textura sem suavização

            - Pigmentação irregular + sardas reais + poros visíveis`;



            const identityMandate = `PRIORIDADE ABSOLUTA: Preservar a identidade física do sujeito da imagem. Você DEVE manter o rosto, traços faciais, corpo, cor da pele e cabelo EXATAMENTE como na imagem original. Realize modificações apenas no contexto ao redor. NUNCA gere uma nova pessoa.`;



            const instruction = `ATENÇÃO: TAREFA DE EDIÇÃO NANO BANANA PRO - PRIORIDADE DE IDENTIDADE E TEXTURA.



            COMANDO DE ALTERAÇÃO: "${editPromptText}"



            INSTRUÇÕES CRÍTICAS:

            1. Aplicar a alteração solicitada de forma perfeita.

            2. STRICT IDENTITY LOCK: ${identityMandate}

            3. TEXTURE LOCK: Mantenha a textura de pele biológica (poros, pelos, oleosidade) visível e nítida. MANTENHA O RESTO DA CENA ESTÁVEL.

            4. APLICAR DIRETRIZES: ${textureMandates}



            Estilo: ${qualityKeywords}`;



            const res = await generateImageWithRetry({

                contents: [{

                    role: "user",

                    parts: [

                        { text: instruction },

                        { inlineData: { mimeType: "image/png", data: sourceImageBase64 } }

                    ]

                }],

                generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }

            });



            setResults(prev => { const next = [...prev]; next[editingImage.index] = res; return next; });

            if(res) await saveToHistory(res, `Edição: ${editPromptText}`, fineTunePrompt);

            setEditingImage(null);

        } catch (error) { console.error("Erro ao editar imagem:", error); }

    };



    // --- MANIPULADORES DE DOWNLOAD EM MASSA ---

    const handleBulkDownloadConfirm = async (name, type) => {

        if (!libsLoaded) {

            alert("Aguarde, as bibliotecas de download ainda estão carregando...");

            return;

        }



        setIsDownloading(true);

        setShowDownloadOptions(false);



        try {

            // Filtrar apenas resultados válidos (não nulos)

            const validResults = results.filter(r => r !== null);



            if (validResults.length === 0) {

                alert("Nenhuma imagem gerada para baixar.");

                setIsDownloading(false);

                return;

            }



            if (type === 'zip') {

                // Usa o objeto global window.JSZip que foi carregado via script

                const zip = new window.JSZip();

                const folder = zip.folder(name.replace(/[^a-z0-9]/gi, '_'));



                await Promise.all(validResults.map(async (dataUrl, index) => {

                    const response = await fetch(dataUrl);

                    const blob = await response.blob();

                    folder.file(`${name}_${index + 1}.png`, blob);

                }));



                const content = await zip.generateAsync({ type: "blob" });

                const saveBlob = (blobData, filename) => {
                    if (typeof window !== 'undefined' && window.saveAs) {
                        window.saveAs(blobData, filename);
                        return;
                    }
                    const link = document.createElement('a');
                    link.href = URL.createObjectURL(blobData);
                    link.download = filename;
                    document.body.appendChild(link);
                    link.click();
                    setTimeout(() => {
                        document.body.removeChild(link);
                        URL.revokeObjectURL(link.href);
                    }, 100);
                };

                saveBlob(content, `${name}_Magic_Studio_Completo.zip`);

            } else {

                // Collage (Feed ou Stories)

                const collageBlob = await createCollage(validResults, type);

                if (collageBlob) {

                    saveBlob(collageBlob, `${name}_Amostra_${type}.png`);

                }

            }

        } catch (error) {

            console.error("Erro no download:", error);

            alert("Erro ao processar download. Tente novamente.");

        } finally {

            setIsDownloading(false);

        }

    };



    return (

        <div className="min-h-screen bg-[#0d0e15] text-white font-sans selection:bg-purple-500/30 overflow-x-hidden flex flex-col">

            <AnimatePresence>

                {zoomedImage ? <ZoomModal key="zoom-modal" imgSrc={zoomedImage} onClose={() => setZoomedImage(null)} /> : null}

                {editingImage ? <EditorModal key="editor-modal" image={editingImage.src} onClose={() => setEditingImage(null)} onSave={handleEditImage} /> : null}

                {showTerms ? <TermsModal key="terms-modal" onClose={() => setShowTerms(false)} /> : null}

                {isHistoryOpen ? <HistoryModal key="history-modal" isOpen={isHistoryOpen} onClose={() => setIsHistoryOpen(false)} history={history} onDelete={deleteHistoryItem} onUsePrompt={handleUseHistoryPrompt} onDownload={handleDownload} /> : null}

                {showDownloadOptions ? <DownloadOptionsModal key="download-modal" onClose={() => setShowDownloadOptions(false)} onConfirm={handleBulkDownloadConfirm} /> : null}

            </AnimatePresence>



            <div className="flex-1 w-full max-w-5xl mx-auto px-6 py-10 relative z-10 md:max-w-6xl">

                <header className="relative flex flex-col md:flex-row items-center justify-between mb-8 gap-4">

                    <div className="flex items-center gap-4 flex-wrap">

                        {onClose && (
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 bg-[#1c1c24] border border-[#2a2b36] hover:bg-white/10 hover:border-purple-500/50 rounded-xl transition-all flex items-center gap-2 text-[11px] font-bold text-white/80 hover:text-white uppercase tracking-widest cursor-pointer shadow-md"
                            >
                                <span>←</span>
                                <span>Voltar</span>
                            </button>
                        )}

                        <h1 className="text-3xl md:text-4xl font-black tracking-wide uppercase bg-gradient-to-r from-[#63b4ff] via-[#b070ff] to-[#ff7eb6] bg-clip-text text-transparent flex items-center gap-4">

                            MAGIC STUDIO

                        </h1>


                    </div>

                    <button onClick={() => setIsHistoryOpen(true)} className="px-4 py-2 bg-transparent border border-[#2a2b36] hover:bg-white/5 rounded-xl transition-all flex items-center gap-2 text-[11px] font-bold text-white/70 uppercase tracking-widest">

                        <IconHistory /> Galeria

                        {history.length > 0 ? <span className="w-2 h-2 bg-purple-500 rounded-full ml-1 animate-pulse" /> : null}

                    </button>

                </header>



                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

                    <div className="lg:col-span-12 transition-all duration-500">

                        <GlassCard className="p-8">

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">

                                <Uploader label="Foto 1 - Imagem de Referência (Copiar Cena / Pose / Roupa)" image={sceneImage} onUpload={(f) => handleUpload('scene', f)} onClear={() => handleClearPhoto('scene')} text="Enviar foto da cena que deseja copiar" />

                                <Uploader label="Foto 2 - Minha Foto (Seu Rosto / Identidade)" image={personImage} onUpload={(f) => handleUpload('person', f)} onClear={() => handleClearPhoto('person')} text="Enviar minha foto" />

                            </div>



                            <div className="mb-6 relative group space-y-4">

                                <div>

                                    <div className="flex justify-between items-center mb-2 px-2"><label className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Descrição da Cena (Modo Estilo Puro)</label><button onClick={handleCopyPrompt} className="flex items-center gap-1.5 text-[10px] font-bold text-[#808080] hover:text-white transition-colors uppercase tracking-widest"><IconCopy /> {copyFeedback ? "Copiado!" : "Copiar"}</button></div>

                                    <textarea 

                                        value={prompt} 

                                        onChange={(e) => setPrompt(e.target.value)} 

                                        placeholder="A descrição detalhada da cena da Foto 1 aparecerá aqui automaticamente após o upload para que você possa ler e editar..."

                                        className="w-full bg-transparent border border-[#2a2b36] rounded-xl p-4 text-sm leading-relaxed text-white/70 focus:border-[#4b3589] outline-none transition-all h-28 resize-none custom-scrollbar lg:text-base" 

                                    />

                                </div>

                                <div>

                                    <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest px-2 mb-2 block">Ajuste Fino (Opcional)</label>

                                    <input type="text" value={fineTunePrompt} onChange={(e) => setFineTunePrompt(e.target.value)} placeholder="Ex: Adicionar óculos escuros, alterar cor do batom..." className="w-full bg-transparent border border-[#2a2b36] rounded-xl p-4 text-sm text-white/90 focus:border-[#4b3589] outline-none transition-all lg:text-base" />

                                </div>

                            </div>



                            <div className="flex flex-col md:flex-row items-center justify-between gap-6 mt-8 pt-6 border-t border-[#2a2b36]">

                                <div className="flex items-center gap-2 bg-[#2a2b36]/50 p-1.5 rounded-full border border-[#2a2b36]">

                                    {quantityOptions.map(opt => (

                                        <button key={opt} onClick={() => setQuantity(opt)} className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold transition-all lg:text-sm ${quantity === opt ? 'bg-[#4b3589] text-white shadow-lg' : 'text-white/40 hover:text-white/80 hover:bg-white/5'}`}>{opt}</button>

                                    ))}

                                </div>

                                {!prompt ? (

                                    <GlassButton primary onClick={handleAnalyze} disabled={!sceneImage || isAnalyzing} className="w-full md:w-auto md:px-12">{isAnalyzing ? "Extraindo Estilo..." : "Analisar Estilo"}</GlassButton>

                                ) : (

                                    <GlassButton primary onClick={handleGenerate} disabled={!personImage || isGenerating} className="w-full md:w-auto md:px-12">{isGenerating ? `Gerando ${quantity} imagens...` : "Gerar Minha Cena"}</GlassButton>

                                )}

                            </div>

                            {generateError ? (
                                <p className="mt-4 text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl p-3 lg:text-base">{generateError}</p>
                            ) : null}

                            {storageWarning ? (
                                <p className="mt-4 text-sm text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 lg:text-base">{storageWarning}</p>
                            ) : null}

                        </GlassCard>



                        {/* RESULTADOS */}

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">

                            {results.map((img, i) => (

                                <ResultCard key={i} img={img} index={i} onRegenerate={handleRegenerateOne} onZoom={(src) => setZoomedImage(src)} onEdit={(src, idx) => setEditingImage({ src, index: idx })} onSetScene={(src) => handleSetReference('scene', src)} onSetPerson={(src) => handleSetReference('person', src)} onDelete={handleDeleteResult} />

                            ))}

                        </div>



                        {/* BOTÃO DE AÇÃO EM MASSA FIXO ABAIXO DOS RESULTADOS (NÃO FLUTUANTE) */}

                        <AnimatePresence>

                            {results.length > 0 && results.some(r => r !== null) ? (

                                <motion.div 

                                    initial={{ opacity: 0, y: 20 }} 

                                    animate={{ opacity: 1, y: 0 }} 

                                    exit={{ opacity: 0, y: 20 }}

                                    className="mt-12 flex justify-center w-full"

                                >

                                    <button 

                                        onClick={() => setShowDownloadOptions(true)} 

                                        disabled={isDownloading}

                                        className="bg-[#4b3589] hover:bg-[#5e43aa] text-white font-bold px-8 py-4 rounded-full shadow-lg shadow-[#4b3589]/20 flex items-center gap-3 active:scale-95 transition-all text-xs tracking-widest uppercase border border-purple-500/20 lg:text-sm"

                                    >

                                        {isDownloading ? (

                                            <>

                                                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />

                                                Processando...

                                            </>

                                        ) : (

                                            <>

                                                <IconDownload />

                                                Baixar Tudo / Amostra

                                            </>

                                        )}

                                    </button>

                                </motion.div>

                            ) : null}

                        </AnimatePresence>



                    </div>

                </div>

            </div>

            <footer className="w-full py-6 mt-12 text-center relative z-10 border-t border-[#2a2b36]">

                <button onClick={() => setShowTerms(true)} className="text-[10px] text-[#808080] hover:text-white/60 transition-colors font-bold uppercase tracking-widest">Magic Studio © 2026. Todos os direitos reservados.</button>

            </footer>

             <style>{`.custom-scrollbar::-webkit-scrollbar { width: 4px; } .custom-scrollbar::-webkit-scrollbar-track { background: transparent; } .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }`}</style>

        </div>

    );

};



const Uploader = ({ label, image, onUpload, onClear, text }) => {

    const [isDragging, setIsDragging] = useState(false);

    const inputRef = useRef(null);

    const handleDrag = (e) => { e.preventDefault(); e.stopPropagation(); if (e.type === "dragenter" || e.type === "dragover") setIsDragging(true); else if (e.type === "dragleave") setIsDragging(false); };

    const handleDrop = (e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); const files = e.dataTransfer.files; if (files && files.length > 0) onUpload(files[0]); };



    return (

        <div className="space-y-3">

            <span className="text-[10px] font-bold text-white/50 uppercase tracking-widest px-2">{label}</span>

            <div onClick={() => inputRef.current.click()} onDragEnter={handleDrag} onDragOver={handleDrag} onDragLeave={handleDrag} onDrop={handleDrop} className={`relative h-64 rounded-2xl border border-dashed transition-all duration-300 cursor-pointer overflow-hidden group ${image ? 'border-purple-500/40 bg-purple-500/5' : 'border-[#3f404d] bg-transparent'} ${isDragging ? 'border-[#4b3589] scale-[1.02] bg-[#4b3589]/5' : 'hover:border-[#4b3589]/50'}`}>

                {image ? (<><img src={image} className="w-full h-full object-cover" alt="Upload" /><button type="button" onClick={(e) => { e.stopPropagation(); if (inputRef.current) inputRef.current.value = ''; if (onClear) onClear(); }} className="absolute top-2 right-2 p-2 bg-black/60 backdrop-blur-md rounded-full text-white/70 hover:text-red-400 hover:bg-black/80 border border-white/10" title="Excluir foto"><IconTrash /></button></>) : (

                    <div className="absolute inset-0 flex flex-col items-center justify-center text-[#808080] group-hover:text-white/60 transition-colors">

                        <div className="w-12 h-12 rounded-full border border-[#3f404d] flex items-center justify-center mb-4 text-2xl font-light group-hover:border-[#4b3589]/50 transition-colors">+</div>

                        <span className="text-[10px] font-bold uppercase tracking-wider text-center px-4">{text}</span>

                    </div>

                )}

                <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => onUpload(e.target.files[0])} />

                {isDragging && <div className="absolute inset-0 bg-[#4b3589]/10 backdrop-blur-[2px] pointer-events-none flex items-center justify-center"><div className="px-4 py-2 bg-[#4b3589] text-white text-[10px] font-black uppercase rounded-lg shadow-xl">Soltar Agora</div></div>}

            </div>

        </div>

    );

};



export default App;
export { App as MagicStudioApp };