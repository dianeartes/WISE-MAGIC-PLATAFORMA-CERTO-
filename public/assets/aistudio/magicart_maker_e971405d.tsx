import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// --- Funções Auxiliares ---

const toBase64 = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
});

// Sistema de tentativas automáticas para contornar falhas temporárias
const fetchWithRetry = (url, options, retries = 5, backoff = 1000) => {
    return new Promise((resolve, reject) => {
        const attempt = async (retryCount, delay) => {
            try {
                const response = await fetch(url, options);
                if (!response.ok) {
                    if (retryCount > 0) {
                        setTimeout(() => attempt(retryCount - 1, delay * 2), delay);
                    } else {
                        const errorData = await response.json().catch(() => ({}));
                        reject(new Error(`A solicitação da API falhou com o status ${response.status}: ${errorData.error?.message || 'Erro de comunicação.'}`));
                    }
                } else {
                    resolve(await response.json());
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

// --- Funções da API Gemini & Imagen ---

const generatePromptFromImage = async (base64ImageData) => {
    const apiKey = ""; 
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
    
    const userInstruction = `Sua única missão, como o mais renomado engenheiro de prompts de imagem, fotógrafo de classe mundial e crítico de arte, é ser absolutamente OBCECADO pelos detalhes da imagem de referência. Você deve realizar uma dissecação forense, extraindo CADA ELEMENTO VISÍVEL: o fundo, o cenário, a profundidade de campo, cada fonte de iluminação, o estilo exato da roupa, a pose precisa, todos os acessórios, as texturas, as cores, a composição. TUDO. Seu objetivo é criar um prompt tão detalhado que a imagem generada seja indistinguível do estilo original.

É CRÍTICO E ABSOLUTAMENTE MANDATÓRIO que você ignore completamente todas as características físicas da pessoa na foto: rosto, cabelo, tipo de corpo, etnia, idade, gênero, etc. O FOCO É EXCLUSIVAMENTE NO ESTILO, NÃO NA PESSOA.

Sua análise deve ser implacável e microscopicamente detalhada nos seguintes pontos:
- **Pose e Ação:** Descreva a pose do modelo com precisão anatômica. Qual é a inclinação da cabeça, a posição dos braços, mãos, pernas e pés? A pose transmite que emoção ou atitude? Descreva-a como se estivesse instruindo um ator.
- **Iluminação:** Seja específico ao extremo. É luz natural ou artificial? Dura ou suave? Qual a direção exata (frontal, lateral alta, contraluz de recorte)? Qual a temperatura da cor em Kelvin, se possível? Há reflexos, brilhos de lente (lens flare) ou sombras projetadas específicas?
- **Composição e Câmera:** Detalhe o tipo de plano (close-up extremo, plano americano), o ângulo da câmera (plongée, contra-plongée, ao nível dos olhos), a profundidade de campo (bokeh intenso, tudo em foco) e o tipo de lente implícito (85mm f/1.4, 35mm).
- **Cenário e Ambiente:** Descreva o ambiente com uma riqueza de detalhes quase literária. Inclua a paleta de cores dominante, texturas (madeira rústica, concreto liso), objetos de cena, elementos da natureza (folhagens específicas, tipo de terreno) e a hora do dia implícita.
- **Figurino (Roupas, Acessórios e Texturas):** Foque nas roupas, acessórios, tecidos e texturas. Descreva o estilo (boho, minimalista, formal), o caimento (justo, solto), os materiais (seda, linho, couro) e todos os acessórios visíveis, por menores que sejam.
- **Atmosfera:** Qual é o 'mood' exato da imagem? Dramático, sereno, cinematográfico, melancólico, etéreo, enérgico? Use adjetivos precisos.

Sintetize TODA essa análise detalhada em um único prompt, em uma única linha, seguindo o modelo. Preencha cada campo com o máximo de detalhes que puder extrair. Seja denso e específico em suas descrições. Evite usar palavras que possam disparar filtros de segurança para nudez, violência ou temas sensíveis.

Modelo de Prompt:
A photorealistic [shot type] of a person wearing [detailed clothing and accessories], in a [very specific pose or action] pose, set in [hyper-detailed environment with objects and nature]. The scene is illuminated by [extremely specific lighting description], creating a [precise mood] atmosphere. Captured with a [specific camera/lens details], emphasizing [key textures and details]. The image should be in a [aspect ratio] format.`;

    const payload = {
        contents: [{
            parts: [
                { text: userInstruction },
                { inlineData: { mimeType: "image/png", data: base64ImageData } }
            ]
        }],
    };

    const result = await fetchWithRetry(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    const text = result.candidates?.[0]?.content?.parts?.[0]?.text;
    if (text) {
        return text.replace("Modelo de Prompt:", "").trim();
    } else {
        throw new Error("A API não retornou um prompt de texto.");
    }
};

const extractUserFeatures = async (base64ImageData) => {
    const apiKey = ""; 
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
    
    const userInstruction = `Analyze this person's face. Write an extremely detailed physical description of their face (gender, age, ethnicity, face shape, jawline, nose shape, lip shape, eye shape and color, eyebrow shape, skin tone, exact hair color, hair style and length, facial hair if any, and any distinctive marks). Do not describe their expression, clothing, or the background. Write a single, highly dense paragraph in English designed to perfectly recreate their exact likeness in a text-to-image AI.`;

    const payload = {
        contents: [{
            parts: [
                { text: userInstruction },
                { inlineData: { mimeType: "image/png", data: base64ImageData } }
            ]
        }],
    };

    const result = await fetchWithRetry(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    const text = result.candidates?.[0]?.content?.parts?.[0]?.text;
    if (text) {
        return text.trim();
    } else {
        throw new Error("A API não conseguiu analisar as características da sua foto.");
    }
};

const generateImageWithImagen = async (stylePrompt, userFeatures, extraInstructions) => {
    const apiKey = "";
    // Usando o Imagen 4.0 que é nativamente blindado contra erros de autorização 401 neste ambiente
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${apiKey}`;

    const finalPrompt = `A photorealistic portrait photograph. Subject: ${userFeatures}. Setting, lighting, clothing, and atmosphere exactly as described here: ${stylePrompt}. ${extraInstructions ? `Mandatory modifications: ${extraInstructions}` : ''}. High resolution, highly detailed face.`;

    const payload = {
        instances: { prompt: finalPrompt },
        parameters: { sampleCount: 1 }
    };

    const result = await fetchWithRetry(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (result.predictions && result.predictions[0]) {
        return `data:image/png;base64,${result.predictions[0].bytesBase64Encoded}`;
    } else if (result.error) {
        throw new Error(result.error.message || "Erro na geração da imagem.");
    } else {
        throw new Error("A API não retornou dados de imagem válidos.");
    }
};


// --- Ícones ---

const IconUpload = ({className="w-8 h-8"}) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" /></svg>;
const IconClipboard = ({className="w-5 h-5"}) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0 0 13.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v3.042m-7.416 0v3.042a2.25 2.25 0 0 0 2.25 2.25h3a2.25 2.25 0 0 0 2.25-2.25V6.25c0-.212.03-.418.084-.612m0 0a2.25 2.25 0 0 0-2.25-2.25h-3a2.25 2.25 0 0 0-2.25 2.25m9 7.5H9" /></svg>;
const IconCheck = ({className="w-5 h-5"}) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>;
const IconWand = ({className="w-5 h-5"}) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M9.528 1.718a.75.75 0 0 1 .162.819A8.97 8.97 0 0 0 9 6a9 9 0 0 0 9 9 8.97 8.97 0 0 0 3.463-.69a.75.75 0 0 1 .819.162l4.5 3.5a.75.75 0 0 1-.445 1.282l-5.09 1.414a.75.75 0 0 1-.942-.589l-1.414-5.09a.75.75 0 0 1 1.282-.445l3.5 4.5Z" /></svg>;
const IconDownload = ({className="w-6 h-6"}) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>;
const IconHeart = ({className="w-6 h-6", solid=false}) => solid ? <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}><path d="M11.645 20.91a.75.75 0 0 1-1.29 0C8.343 17.657 6 15.157 6 12.5A4.5 4.5 0 0 1 10.5 8a4.502 4.502 0 0 1 3.5 1.518c.951-.978 2.23-1.518 3.5-1.518A4.5 4.5 0 0 1 22.5 12.5c0 2.657-2.343 5.157-4.355 8.41a.75.75 0 0 1-1.29 0Z" /></svg> : <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" /></svg>;
const IconXMark = ({className="w-6 h-6"}) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>;
const IconChevronDown = ({className="w-5 h-5"}) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" /></svg>;
const IconArrowPath = ({className="w-6 h-6"}) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 11.664 0l3.181-3.183m-3.181-4.991-3.181-3.183a8.25 8.25 0 0 0-11.664 0l-3.181 3.183" /></svg>;


// --- Componentes UI ---

const Button = ({ children, onClick, disabled, primary = false, className = '' }) => {
    const baseClass = "px-5 py-2.5 rounded-lg font-semibold text-sm transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 relative overflow-hidden z-10";
    const themeClass = primary 
        ? "bg-gradient-to-r from-orange-500 via-pink-500 to-purple-600 text-white hover:opacity-90 shadow-lg shadow-pink-700/30" 
        : "bg-gray-800 text-gray-200 hover:bg-gray-700 border border-gray-700";
    
    return <button onClick={onClick} disabled={disabled} className={`${baseClass} ${themeClass} ${className}`}>{children}</button>;
};

const ErrorNotification = ({ message, onDismiss }) => {
    if (!message) return null;
    
    const displayMessage = typeof message === 'object' ? (message.message || JSON.stringify(message)) : message;

    return (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 w-full max-w-md p-4 bg-gray-900/95 border border-orange-500 text-white rounded-lg shadow-2xl flex items-center justify-between animate-fade-in-down backdrop-blur-sm">
            <span className="text-orange-100">{displayMessage}</span>
            <button onClick={onDismiss} className="p-1 rounded-full hover:bg-white/10 transition-colors ml-4">
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>
            </button>
        </div>
    );
};

const StepCard = ({ number, title, children, status }) => {
    const statusClasses = {
        active: 'border-orange-500 ring-1 ring-orange-500/50', 
        complete: 'border-pink-500',
        inactive: 'border-gray-800'
    };
    
    const numberBgClass = status === 'complete' ? 'bg-pink-500 text-white' : 'bg-gradient-to-br from-orange-500 to-purple-500 text-white';

    return(
        <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className={`bg-black/40 border ${statusClasses[status]} p-6 rounded-2xl shadow-lg transition-colors backdrop-blur-md`}
        >
            <div className="flex items-center gap-4 mb-4">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${numberBgClass}`}>
                    {status === 'complete' ? <IconCheck className="w-5 h-5" /> : number}
                </div>
                <h3 className="text-xl font-semibold text-white">{title}</h3>
            </div>
            {children}
        </motion.div>
    );
};

const ImageModal = ({ imageUrl, imageIndex, isLiked, onClose, onDownload, onLike }) => {
    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.3 } }}
            exit={{ opacity: 0, transition: { duration: 0.3, delay: 0.15 } }}
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex items-center justify-center p-4"
            onClick={onClose}
        >
            <motion.div
                className="relative shadow-2xl"
                onClick={e => e.stopPropagation()}
            >
                <motion.img
                    layoutId={`card-image-${imageIndex}`}
                    src={imageUrl}
                    alt="Visualização ampliada"
                    className="block object-contain max-w-[90vw] max-h-[90vh] rounded-xl shadow-2xl shadow-purple-900/20"
                />
                <motion.div 
                    className="absolute top-3 right-3 flex gap-2"
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: 0.3 } }}
                    exit={{ opacity: 0 }}
                >
                      <button onClick={onLike} className="p-2 rounded-full bg-black/60 text-white hover:text-pink-500 hover:bg-black/80 transition-colors backdrop-blur-md border border-white/10">
                        <IconHeart solid={isLiked} className="w-6 h-6" />
                    </button>
                    <button onClick={onDownload} className="p-2 rounded-full bg-black/60 text-white hover:text-orange-400 hover:bg-black/80 transition-colors backdrop-blur-md border border-white/10">
                        <IconDownload className="w-6 h-6" />
                    </button>
                    <button onClick={onClose} className="p-2 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors backdrop-blur-md border border-white/10">
                        <IconXMark className="w-6 h-6" />
                    </button>
                </motion.div>
            </motion.div>
        </motion.div>
    );
};

const App = () => {
    const [referenceImage, setReferenceImage] = useState(null);
    const [userImage, setUserImage] = useState(null);
    const [userFeatures, setUserFeatures] = useState(''); // Guarda as características extraídas da foto
    const [generatedPrompt, setGeneratedPrompt] = useState('');
    const [finalImages, setFinalImages] = useState([]);
    const [selectedImage, setSelectedImage] = useState(null);
    const [numImages, setNumImages] = useState(4);
    const [extraInstructions, setExtraInstructions] = useState('');
    
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState(null);
    const [copied, setCopied] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [showDownloadOptions, setShowDownloadOptions] = useState(false);

    const refFileInputRef = useRef(null);
    const userFileInputRef = useRef(null);

    const processReferenceFile = async (file) => {
        if (!file || !file.type.startsWith('image/')) {
            setError("Por favor, envie um arquivo de imagem válido.");
            return;
        }

        setReferenceImage(null);
        setGeneratedPrompt('');
        setFinalImages([]);
        setError(null);
        setIsAnalyzing(true);

        try {
            const base64 = await toBase64(file);
            setReferenceImage(base64);
            const prompt = await generatePromptFromImage(base64.split(',')[1]);
            setGeneratedPrompt(prompt);
        } catch (err) {
            console.error("Erro na análise da imagem de referência:", err);
            setError("Não foi possível analisar a imagem. Tente uma diferente.");
            setReferenceImage(null);
        } finally {
            setIsAnalyzing(false);
        }
    };

    const handleReferenceUpload = (event) => {
        const file = event.target.files[0];
        if (file) {
            processReferenceFile(file);
        }
    };

    const handleUserImageUpload = async (event) => {
        const file = event.target.files[0];
        if (!file) return;
        setFinalImages([]);
        setUserFeatures(''); // Limpa a fisionomia antiga ao enviar nova foto
        try {
            const base64 = await toBase64(file);
            setUserImage(base64);
        } catch (err) {
            console.error("Erro no upload da imagem do usuário:", err);
            setError("Não foi possível carregar sua imagem.");
        }
    };

    const handleGenerateClick = async () => {
        if (!userImage || !generatedPrompt) {
            setError("Por favor, envie a foto de referência e a sua foto.");
            return;
        }
        setIsGenerating(true);
        setFinalImages(Array(numImages).fill({ status: 'pending', imageUrl: null, liked: false, errorMsg: null }));
        setError(null);

        try {
            // Extrai as características faciais da foto do usuário (se ainda não tiver extraído)
            let currentUserFeatures = userFeatures;
            if (!currentUserFeatures) {
                currentUserFeatures = await extractUserFeatures(userImage.split(',')[1]);
                setUserFeatures(currentUserFeatures);
            }

            // Geração estritamente sequencial com Imagen 4.0
            for (let i = 0; i < numImages; i++) {
                try {
                    const resultUrl = await generateImageWithImagen(generatedPrompt, currentUserFeatures, extraInstructions);
                    setFinalImages(prev => prev.map((img, idx) => idx === i ? { ...img, status: 'success', imageUrl: resultUrl, liked: false } : img));
                } catch (err) {
                    console.error(`Erro na geração da imagem ${i + 1}:`, err);
                    setFinalImages(prev => prev.map((img, idx) => idx === i ? { ...img, status: 'failed', imageUrl: null, errorMsg: err.message } : img));
                }
                
                // Pausa de 2 segundos para segurança
                if (i < numImages - 1) {
                    await new Promise(resolve => setTimeout(resolve, 2000));
                }
            }
        } catch (err) {
            console.error("Erro geral na análise/geração:", err);
            setError("Falha ao analisar a sua foto: " + err.message);
            setFinalImages(Array(numImages).fill({ status: 'failed', imageUrl: null, errorMsg: err.message }));
        }
        
        setIsGenerating(false);
    };
    
    const handleRetryGeneration = async (indexToRetry) => {
        if (!userImage || !generatedPrompt) {
            setError("Faltam informações para gerar a imagem. Verifique os passos 1 e 2.");
            return;
        }
        
        setFinalImages(prev => prev.map((img, idx) =>
            idx === indexToRetry ? { ...img, status: 'pending' } : img
        ));

        try {
            let currentUserFeatures = userFeatures;
            if (!currentUserFeatures) {
                currentUserFeatures = await extractUserFeatures(userImage.split(',')[1]);
                setUserFeatures(currentUserFeatures);
            }

            const resultUrl = await generateImageWithImagen(generatedPrompt, currentUserFeatures, extraInstructions);
            setFinalImages(prev => prev.map((img, idx) =>
                idx === indexToRetry ? { ...img, status: 'success', imageUrl: resultUrl, liked: false } : img
            ));
        } catch (err) {
            setFinalImages(prev => prev.map((img, idx) =>
                idx === indexToRetry ? { ...img, status: 'failed', errorMsg: err.message } : img
            ));
        }
    };
    
    const handleCopyPrompt = () => {
        const textArea = document.createElement("textarea");
        textArea.value = generatedPrompt;
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Falha ao copiar texto: ', err);
            setError('Não foi possível copiar o prompt.');
        }
        document.body.removeChild(textArea);
    };

     const handleDownload = async (imageUrl) => {
        try {
            const response = await fetch(imageUrl);
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'MagicArt-Maker-4K.png';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch (err) {
            console.error('Erro ao baixar a imagem:', err);
            setError('Não foi possível iniciar o download da imagem.');
        }
    };

    const handleToggleLike = (indexToToggle) => {
        setFinalImages(prev => prev.map((img, idx) => 
            idx === indexToToggle ? { ...img, liked: !img.liked } : img
        ));
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) {
            processReferenceFile(file);
        }
    };

    const handleDownloadPreview = async (aspectRatio) => {
        const successfulImages = finalImages.filter(img => img.status === 'success').map(img => img.imageUrl);
        if (successfulImages.length === 0) {
            setError("Nenhuma imagem foi gerada com sucesso para criar a prévia.");
            return;
        }
    
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const outputWidth = 1080;
        let outputHeight;
    
        if (aspectRatio === '2:3') {
            outputHeight = outputWidth * (3 / 2);
        } else { // 9:16
            outputHeight = outputWidth * (16 / 9);
        }
    
        canvas.width = outputWidth;
        canvas.height = outputHeight;
    
        // 1. Background (Deep Black)
        ctx.fillStyle = '#050505';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    
        // 2. Title
        const titleText = "MagicArt Maker";
        ctx.font = 'bold 50px Inter, sans-serif';
        const titleMetrics = ctx.measureText(titleText);
        const titleY = 120;
        
        // Updated Canvas Gradient to match the new theme (Orange -> Pink -> Purple)
        const gradient = ctx.createLinearGradient(
            (canvas.width - titleMetrics.width) / 2, 0, 
            (canvas.width + titleMetrics.width) / 2, 0
        );
        gradient.addColorStop(0, '#f97316'); // Orange-500
        gradient.addColorStop(0.5, '#ec4899'); // Pink-500
        gradient.addColorStop(1, '#a855f7'); // Purple-500
        ctx.fillStyle = gradient;
        ctx.textAlign = 'center';
        ctx.fillText(titleText, canvas.width / 2, titleY);
    
        // 4. Load Images
        const loadedImages = await Promise.all(
            successfulImages.map(src => new Promise((resolve, reject) => {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = src;
            }))
        );
    
        // 5. Calculate Grid layout
        const topMargin = titleY + 40; // Space below title
        const bottomMargin = 80; // Space above watermark (kept for spacing, but watermark is gone)
        const availableHeight = canvas.height - topMargin - bottomMargin;
        const availableWidth = canvas.width;
    
        const cols = 3;
        const rows = Math.ceil(loadedImages.length / cols);
        const cellAspectRatio = 2/3;
        
        let gridWidth = availableWidth;
        let cellWidth = gridWidth / cols;
        let cellHeight = cellWidth / cellAspectRatio;
        let gridHeight = cellHeight * rows;
    
        if (gridHeight > availableHeight) {
            gridHeight = availableHeight;
            cellHeight = gridHeight / rows;
            cellWidth = cellHeight * cellAspectRatio;
            gridWidth = cellWidth * cols;
        }
    
        const startX = (canvas.width - gridWidth) / 2;
        const startY = topMargin + (availableHeight - gridHeight) / 2;
        
        // 6. Draw Images
        loadedImages.forEach((img, index) => {
            const row = Math.floor(index / cols);
            const col = index % cols;
            const dx = startX + col * cellWidth;
            const dy = startY + row * cellHeight;
            
            const imgRatio = img.width / img.height;
            const cellDrawRatio = cellWidth / cellHeight;
            let sx, sy, sWidth, sHeight;
    
            if (imgRatio > cellDrawRatio) {
                sHeight = img.height;
                sWidth = sHeight * cellDrawRatio;
                sx = (img.width - sWidth) / 2;
                sy = 0;
            } else {
                sWidth = img.width;
                sHeight = sWidth / cellDrawRatio;
                sx = 0;
                sy = (img.height - sHeight) / 2;
            }
    
            ctx.drawImage(img, sx, sy, sWidth, sHeight, dx, dy, cellWidth, cellHeight);
        });
    
        // 7. Download
        canvas.toBlob((blob) => {
            if (!blob) {
                setError("Não foi possível criar o arquivo de prévia.");
                return;
            }
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `previa-magicart-maker-${aspectRatio.replace(':', 'x')}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            setShowDownloadOptions(false);
            
        }, 'image/png');
    };

    // --- Função getStatus ---
    const getStatus = (step) => {
        if (step === 1) {
            if (referenceImage && generatedPrompt) return 'complete';
            if (isAnalyzing || referenceImage) return 'active';
            return 'inactive';
        }
        if (step === 2) {
             if (userImage && generatedPrompt) return 'complete';
             if (referenceImage && generatedPrompt) return 'active';
             return 'inactive';
        }
        if (step === 3) {
            if (finalImages.length > 0 && finalImages.every(img => img.status !== 'pending')) return 'complete';
            if(userImage && generatedPrompt) return 'active';
            return 'inactive';
        }
    };

    const handleReset = () => {
        setReferenceImage(null);
        setUserImage(null);
        setGeneratedPrompt('');
        setFinalImages([]);
        setSelectedImage(null);
        setUserFeatures('');
        setExtraInstructions('');
        setError(null);
    };

    return (
        <>
            <style>{`
                @keyframes gradient-animation {
                    0% { background-position: 0% 50%; }
                    50% { background-position: 100% 50%; }
                    100% { background-position: 0% 50%; }
                }
                @keyframes gradient-text-flow { 
                    0% { background-position: 0% 50%; } 
                    50% { background-position: 100% 50%; } 
                    100% { background-position: 0% 50%; } 
                }
                body {
                    font-family: 'Inter', sans-serif;
                    background: linear-gradient(-45deg, #000000, #1a0505, #2d0b2e, #000000);
                    background-size: 400% 400%;
                    animation: gradient-animation 15s ease infinite;
                }
                .animate-fade-in-down { animation: fade-in-down 0.5s ease-out forwards; }
                @keyframes fade-in-down {
                  from { opacity: 0; transform: translateY(-1rem); }
                  to { opacity: 1; transform: translateY(0); }
                }
                .dashed-border {
                    background-image: url("data:image/svg+xml,%3csvg width='100%25' height='100%25' xmlns='http://www.w3.org/2000/svg'%3e%3crect width='100%25' height='100%25' fill='none' rx='16' ry='16' stroke='%234B5563' stroke-width='3' stroke-dasharray='12%2c 12' stroke-dashoffset='0' stroke-linecap='square'/%3e%3c/svg%3e");
                }
            `}</style>

            <div className="text-gray-200 min-h-screen p-4 sm:p-8 font-inter">
                <ErrorNotification message={error} onDismiss={() => setError(null)} />
                <AnimatePresence>
                    {selectedImage && (
                        <ImageModal
                            imageUrl={selectedImage.imageUrl}
                            imageIndex={selectedImage.index}
                            isLiked={finalImages[selectedImage.index]?.liked}
                            onClose={() => setSelectedImage(null)}
                            onDownload={() => handleDownload(selectedImage.imageUrl)}
                            onLike={() => handleToggleLike(selectedImage.index)}
                        />
                    )}
                </AnimatePresence>
                
                <header className="text-center my-12 sm:my-16">
                    <h1 className="text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight mb-2 
                                   text-transparent bg-clip-text bg-gradient-to-r from-orange-500 via-pink-500 to-purple-500 bg-[length:200%_auto] animate-[gradient-text-flow_3s_ease_infinite]">
                        MagicArt Maker
                    </h1>
                    
                    <h2 className="text-2xl md:text-3xl font-bold tracking-wide mb-4 
                                   text-gray-100">
                        Seu Prompt criado com magia
                    </h2>

                    <p className="text-sm text-gray-400 mb-2 font-medium tracking-wider uppercase">
                        POR <span className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-pink-500 to-purple-500 bg-[length:200%_auto] animate-[gradient-text-flow_3s_ease_infinite]">
                            Diane Arts
                        </span>
                    </p>
                </header>

                <main className="max-w-4xl mx-auto grid grid-cols-1 gap-8">
                    {/* --- Passo 1: Foto de Referência --- */}
                    <StepCard number="1" title="Foto de Referência" status={getStatus(1)}>
                        <p className="text-gray-400 text-sm mb-4">Envie ou arraste uma imagem para extrair o estilo fotográfico como um prompt.</p>
                        <div className="flex items-center gap-4">
                             <div 
                                className={`w-32 h-32 rounded-xl flex-shrink-0 bg-gray-900/50 flex items-center justify-center cursor-pointer hover:bg-gray-800/50 transition-all duration-300 dashed-border overflow-hidden backdrop-blur-md ${isDragging ? 'ring-2 ring-orange-500 scale-105 bg-gray-800/50' : ''}`}
                                onClick={() => refFileInputRef.current.click()}
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={handleDrop}
                            >
                                {isAnalyzing ? (
                                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-orange-500"></div> 
                                ) : referenceImage ? (
                                    <img src={referenceImage} alt="Referência" className="w-full h-full object-cover" />
                                ) : (
                                    <div className="text-center text-gray-500">
                                        <IconUpload className="w-8 h-8 mx-auto" />
                                        <span className="text-xs mt-1 block">Enviar</span>
                                    </div>
                                )}
                            </div>
                            <div className="w-full">
                                <AnimatePresence mode="wait">
                                {generatedPrompt ? (
                                    <motion.div
                                        key="prompt"
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -10 }}
                                        className="bg-black/40 p-3 rounded-lg text-xs text-gray-300 relative backdrop-blur-sm border border-gray-800 flex flex-col gap-2"
                                    >
                                        <label className="font-semibold text-orange-400">Prompt Gerado (Você pode editar e adicionar detalhes):</label>
                                        <textarea 
                                            value={generatedPrompt} 
                                            onChange={(e) => setGeneratedPrompt(e.target.value)}
                                            className="w-full bg-black/50 p-2 rounded border border-gray-700 text-gray-300 text-xs resize-y min-h-[100px] outline-none focus:border-orange-500 transition-colors"
                                        />
                                        <button 
                                            onClick={handleCopyPrompt}
                                            className="absolute top-2 right-2 p-1.5 rounded-md bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white transition-colors"
                                            title="Copiar Prompt"
                                        >
                                            {copied ? <IconCheck className="text-green-500" /> : <IconClipboard />}
                                        </button>
                                    </motion.div>
                                ) : (
                                     <motion.div
                                        key="placeholder"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        exit={{ opacity: 0 }}
                                     >
                                        <p className="text-gray-500">{isAnalyzing ? 'Analisando a imagem...' : 'O prompt extraído aparecerá aqui.'}</p>
                                        {isAnalyzing && <div className="mt-2 w-full bg-gray-800 rounded-full h-1.5 overflow-hidden"><div className="bg-gradient-to-r from-orange-500 to-pink-500 h-1.5 rounded-full w-1/2 animate-pulse"></div></div>}
                                     </motion.div>
                                )}
                                </AnimatePresence>
                            </div>
                        </div>
                        <input type="file" ref={refFileInputRef} onChange={handleReferenceUpload} accept="image/png, image/jpeg" className="hidden" />
                    </StepCard>

                    {/* --- Passo 2: Sua Foto --- */}
                    <AnimatePresence>
                    {generatedPrompt && (
                        <motion.div
                             initial={{ opacity: 0, height: 0, marginTop: 0 }}
                             animate={{ opacity: 1, height: 'auto', marginTop: '2rem' }}
                             exit={{ opacity: 0, height: 0, marginTop: 0 }}
                             transition={{ duration: 0.5, ease: "easeInOut" }}
                        >
                            <StepCard number="2" title="Sua Foto" status={getStatus(2)}>
                                <p className="text-gray-400 text-sm mb-4">Agora, envie a foto que você deseja transformar.</p>
                                <div 
                                    className="w-full h-48 bg-gray-900/50 rounded-xl flex items-center justify-center cursor-pointer hover:bg-gray-800/50 transition-colors dashed-border overflow-hidden backdrop-blur-md"
                                    onClick={() => userFileInputRef.current.click()}
                                >
                                    {userImage ? (
                                        <img src={userImage} alt="Sua foto" className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="text-center text-gray-500">
                                            <IconUpload className="w-10 h-10 mx-auto" />
                                            <p className="mt-2 text-gray-500">Clique para enviar sua foto</p>
                                        </div>
                                    )}
                                </div>
                                <input type="file" ref={userFileInputRef} onChange={handleUserImageUpload} accept="image/png, image/jpeg" className="hidden" />
                                
                                {userImage && (
                                    <motion.div 
                                        className="mt-6"
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.2 }}
                                    >
                                        <label className="block text-sm font-medium text-gray-300 mb-2 text-center">
                                            Deseja mudar algo? (Opcional)
                                        </label>
                                        <textarea
                                            value={extraInstructions}
                                            onChange={(e) => setExtraInstructions(e.target.value)}
                                            placeholder="Ex: Mudar cabelo para ruivo, fundo noturno, usar jaqueta de couro..."
                                            className="w-full bg-black/50 p-3 rounded-xl border border-gray-700 text-gray-300 text-sm resize-y min-h-[80px] outline-none focus:border-orange-500 transition-colors"
                                        />
                                    </motion.div>
                                )}
                            </StepCard>
                        </motion.div>
                    )}
                    </AnimatePresence>
                    
                     {/* --- Passo 3: Gerar --- */}
                     <AnimatePresence>
                     {userImage && generatedPrompt && (
                         <motion.div
                            initial={{ opacity: 0, height: 0, marginTop: 0 }}
                            animate={{ opacity: 1, height: 'auto', marginTop: '2rem' }}
                            exit={{ opacity: 0, height: 0, marginTop: 0 }}
                            transition={{ duration: 0.5, ease: "easeInOut" }}
                         >
                            <StepCard number="3" title="Resultado" status={getStatus(3)}>
                                <div className="flex flex-col items-center w-full">
                                    <p className="text-gray-400 text-sm mb-4">Pronto! Escolha a quantidade e clique abaixo para criar suas novas imagens.</p>
                                    
                                    <div className="mb-6 w-full max-w-sm">
                                        <label className="block text-sm font-medium text-gray-300 mb-3 text-center">Quantidade de Imagens</label>
                                        <div className="flex justify-center gap-3">
                                            {[2, 4, 6, 9].map(num => (
                                                <button
                                                    key={num}
                                                    onClick={() => setNumImages(num)}
                                                    className={`w-12 h-12 rounded-xl text-lg font-bold transition-all duration-300 ${numImages === num ? 'bg-gradient-to-br from-orange-500 to-pink-500 text-white shadow-lg shadow-pink-500/30 scale-110' : 'bg-gray-800 text-gray-400 hover:bg-gray-700 border border-gray-700'}`}
                                                >
                                                    {num}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <Button onClick={handleGenerateClick} disabled={isGenerating} primary className="w-full max-w-sm text-lg py-3">
                                        {isGenerating ? 'Gerando...' : 'Aplicar Estilo'}
                                        {isGenerating 
                                            ? <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-white"></div>
                                            : <IconWand className="w-6 h-6" />
                                        }
                                    </Button>
                                    
                                    <AnimatePresence>
                                    {(isGenerating || finalImages.length > 0) && (
                                        <motion.div
                                            key="results-grid"
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            exit={{ opacity: 0, height: 0 }}
                                            className="w-full"
                                        >
                                            <div className="w-full grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6">
                                                {finalImages.map((image, index) => (
                                                    <div key={index} 
                                                         className="group aspect-[2/3] bg-black/40 rounded-lg flex items-center justify-center overflow-hidden relative cursor-pointer border border-gray-800"
                                                         onClick={() => image.status === 'success' && setSelectedImage({ imageUrl: image.imageUrl, index })}
                                                    >
                                                        {image.status === 'pending' && <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-orange-500"></div>}
                                                        {image.status === 'success' && <>
                                                            <motion.img 
                                                                layoutId={`card-image-${index}`}
                                                                src={image.imageUrl} 
                                                                alt={`Resultado ${index + 1}`} 
                                                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                             />
                                                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 sm:gap-4">
                                                                <button onClick={(e) => {e.stopPropagation(); handleRetryGeneration(index)}} title="Tentar Novamente" className="text-white p-2 rounded-full hover:bg-white/20 transition-colors"><IconArrowPath className="w-5 h-5 sm:w-6 sm:h-6"/></button>
                                                                <button onClick={(e) => {e.stopPropagation(); handleDownload(image.imageUrl)}} title="Baixar" className="text-white p-2 rounded-full hover:bg-white/20 transition-colors"><IconDownload className="w-5 h-5 sm:w-6 sm:h-6"/></button>
                                                                <button onClick={(e) => {e.stopPropagation(); handleToggleLike(index)}} title="Curtir" className={`text-white p-2 rounded-full hover:bg-white/20 transition-colors ${image.liked ? 'text-pink-500' : ''}`}><IconHeart solid={image.liked} className="w-5 h-5 sm:w-6 sm:h-6"/></button>
                                                            </div>
                                                        </>}
                                                        {image.status === 'failed' && (
                                                            <div className="text-center text-gray-400 p-2 flex flex-col items-center justify-center h-full">
                                                                <p className="text-xs mb-2 text-orange-400 text-center px-1">
                                                                    {image.errorMsg === 'Filtro de segurança' ? 'Bloqueado (Segurança)' : 'Falhou'}
                                                                </p>
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation(); 
                                                                        handleRetryGeneration(index);
                                                                    }}
                                                                    className="bg-gray-800 hover:bg-orange-600 text-white font-bold p-2 rounded-full transition-colors duration-200"
                                                                    title="Tentar Novamente"
                                                                >
                                                                    <IconArrowPath className="w-5 h-5" />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>

                                            <div className="mt-6 text-center">
                                                <p className="text-sm text-gray-400 font-medium tracking-wider uppercase">
                                                    POR <span className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-pink-500 to-purple-500 bg-[length:200%_auto] animate-[gradient-text-flow_3s_ease_infinite]">
                                                        Diane Arts
                                                    </span>
                                                </p>
                                            </div>

                                            {finalImages.length > 0 && finalImages.some(img => img.status === 'success') && !isGenerating && (
                                                <div className="mt-6 flex justify-center w-full">
                                                    <div className="relative">
                                                        <Button onClick={() => setShowDownloadOptions(prev => !prev)}>
                                                            Baixar Prévia
                                                            <IconChevronDown />
                                                        </Button>
                                                        <AnimatePresence>
                                                            {showDownloadOptions && (
                                                                <motion.div
                                                                    initial={{ opacity: 0, y: -10 }}
                                                                    animate={{ opacity: 1, y: 0 }}
                                                                    exit={{ opacity: 0, y: -10 }}
                                                                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 bg-gray-900/95 border border-gray-700 rounded-lg shadow-xl overflow-hidden z-10 backdrop-blur-md"
                                                                >
                                                                    <button onClick={() => handleDownloadPreview('2:3')} className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-orange-500/20 transition-colors">Formato 2:3</button>
                                                                    <button onClick={() => handleDownloadPreview('9:16')} className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-orange-500/20 transition-colors">Formato 9:16 (Story)</button>
                                                                </motion.div>
                                                            )}
                                                        </AnimatePresence>
                                                    </div>
                                                </div>
                                            )}
                                        </motion.div>
                                    )}
                                    </AnimatePresence>
                                </div>
                            </StepCard>
                        </motion.div>
                     )}
                     </AnimatePresence>

                     <AnimatePresence>
                        {(referenceImage || userImage) && (
                            <motion.div 
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="flex justify-center mt-4"
                            >
                                <button 
                                    onClick={handleReset} 
                                    className="px-6 py-3 bg-gray-900/80 border border-gray-800 text-gray-400 hover:bg-red-900/50 hover:text-red-400 hover:border-red-800 rounded-xl transition-all duration-300 font-semibold flex items-center gap-2 backdrop-blur-sm"
                                >
                                    <IconArrowPath className="w-5 h-5" />
                                    Começar Novamente
                                </button>
                            </motion.div>
                        )}
                     </AnimatePresence>
                </main>
            </div>
        </>
    );
};

export default App;