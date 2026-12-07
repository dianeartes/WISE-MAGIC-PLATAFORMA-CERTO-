// @ts-nocheck
import { sessionTokenHeaders } from "../../lib/space-client";
import React, { useState, useRef, useEffect, useCallback } from 'react';

// --- Constantes de Estilo (GRADIENTE NEUTRO: Laranja -> Rosa -> Cinzento) ---
const ANIMATED_GRADIENT_TEXT_CLASSES = "bg-clip-text text-transparent bg-gradient-to-r from-orange-400 via-pink-500 to-neutral-500 bg-[length:200%_auto] animate-[gradient-animation_5s_ease_infinite]";
const ANIMATED_GRADIENT_BG_CLASSES = "bg-gradient-to-r from-orange-400 via-pink-500 to-neutral-500 bg-[length:200%_auto] animate-[gradient-animation_5s_ease_infinite]";

// --- 15 MODELOS DE ESTILO ---
const STYLE_MODELS = [
    "1. Fotografia Realista (Estúdio Profissional)",
    "2. Cinematográfico (Luz Dramática)",
    "3. Editorial de Moda (High Fashion)",
    "4. Retrato Corporativo (LinkedIn/Business)",
    "5. Lifestyle Natural (Luz do Dia)",
    "6. Preto e Branco Clássico (Fine Art)",
    "7. Minimalismo Arquitetónico",
    "8. Vintage Editorial (Anos 90)",
    "9. Fotografia de Rua (Documental)",
    "10. Dark Moody (Contraste Alto)",
    "11. Comercial / Publicitário (Clean)",
    "12. Golden Hour (Luz Solar Suave)",
    "13. Fotografia de Produto (Macro/Detalhe)",
    "14. Estilo Nórdico (Tons Terrosos e Neutros)",
    "15. Lookbook de Moda (Urbano)"
];

// --- CENÁRIOS INTERNOS (LIFESTYLE) ---
const LIFESTYLE_SCENARIOS = [
    "sentado(a) confortavelmente num café charmoso, a rir espontaneamente enquanto segura uma chávena quente",
    "a caminhar despreocupado(a) por uma rua bonita, com o cabelo ao vento e movimento natural nas roupas",
    "a ler um livro interessante num cantinho aconchegante com luz suave a bater no rosto",
    "a ajustar os óculos ou a mexer no cabelo de forma charmosa e espontânea (candid shot)",
    "num retrato próximo (close-up) a olhar diretamente para a câmara com uma expressão serena e confiante, luz natural a valorizar os traços do rosto",
    "a trabalhar de forma relaxada num portátil num ambiente moderno e inspirador",
    "a apreciar a vista de uma varanda ou janela, com uma expressão serena e sonhadora",
    "a rir muito num momento descontraído, como se estivesse a conversar com um amigo",
    "a tomar um sumo ou bebida colorida num dia ensolarado, a transmitir frescura",
    "a interagir com a natureza (a tocar numa planta ou flor) num parque ou jardim",
    "a olhar para a câmara por cima do ombro com um sorriso misterioso e elegante",
    "a arranjar a roupa ou a conferir o visual no reflexo de uma montra, momento urbano real"
];

// --- VARIEDADE DE ROUPAS ---
const CLOTHING_OPTIONS = [
    "uma blusa de seda leve e elegante",
    "uma camisa de linho fresca e despojada",
    "um vestido fluido de verão com estampa suave",
    "uma t-shirt de algodão premium e calças de ganga estilosas",
    "um conjunto de alfaiataria leve (blazer fino e calças)",
    "uma malha de tricô fina e delicada (não casaco pesado)",
    "uma jaqueta de ganga ou de couro leve sobre uma t-shirt básica",
    "um macacão moderno e confortável",
    "uma camisa social com as mangas dobradas e saia midi",
    "um top elegante com detalhes subtis e calças pantalonas",
    "um colete de tecido leve sobre uma blusa de manga comprida",
    "uma peça de roupa com tecido texturizado mas respirável"
];

const GradientWrapper = ({ children, className = '' }: { children: React.ReactElement, className?: string }) => {
    return React.cloneElement(children, {
        className: `${children.props.className || ''} ${ANIMATED_GRADIENT_TEXT_CLASSES} ${className}`,
    });
};

// --- Funções Auxiliares ---

const extractColorsFromImage = (imageSrc: string): Promise<string[]> => {
    return new Promise((resolve) => {
        const img = new Image();
        img.src = imageSrc;
        img.crossOrigin = "Anonymous";
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            if (!ctx) { resolve([]); return; }
            
            canvas.width = 50;
            canvas.height = 50;
            ctx.drawImage(img, 0, 0, 50, 50);
            
            const imageData = ctx.getImageData(0, 0, 50, 50).data;
            const colorCounts: { [key: string]: number } = {};
            
            for (let i = 0; i < imageData.length; i += 4 * 5) { 
                const r = imageData[i];
                const g = imageData[i + 1];
                const b = imageData[i + 2];
                if ((r > 240 && g > 240 && b > 240) || (r < 15 && g < 15 && b < 15)) continue;
                
                const rgb = `rgb(${r},${g},${b})`;
                colorCounts[rgb] = (colorCounts[rgb] || 0) + 1;
            }
            
            const sortedColors = Object.entries(colorCounts)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 8)
                .map(([rgb]) => {
                    const [r, g, b] = rgb.match(/\d+/g)!.map(Number);
                    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
                });
                
            resolve(sortedColors);
        };
        img.onerror = () => resolve([]);
    });
};

const toBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
});

const fetchWithRetry = (url: string, options: any, retries = 5, backoff = 1000): Promise<any> => {
    return new Promise((resolve, reject) => {
        const attempt = async (retryCount: number, delay: number) => {
            try {
                const response = await fetch(url, options);
                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    if (response.status === 429 && retryCount > 0) {
                        setTimeout(() => attempt(retryCount - 1, delay * 2), delay);
                    } else {
                        reject(new Error(`Erro API: ${errorData.error?.message || 'Desconhecido'}`));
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

const generateImageWithRetry = async (payload: any, totalAttempts = 3) => {
    const clientKey = (typeof process !== 'undefined' && process.env?.VITE_GEMINI_API_KEY) || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY) || "";
    const textPart = payload?.contents?.[0]?.parts?.find((p: any) => p.text)?.text || '';
    const imageParts = payload?.contents?.[0]?.parts?.filter((p: any) => p.inlineData) || [];

    for (let attempt = 1; attempt <= totalAttempts; attempt++) {
        try {
            // Tentativa 1: Via backend do servidor AI Studio (proxy seguro e sem expor chave)
            try {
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
                    const base64Data = srvData?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
                    if (base64Data) return `data:image/png;base64,${base64Data}`;
                }
            } catch (srvErr) {
                console.warn('[Magic Flow Studio] Proxy backend indisponível, tentando fallback:', srvErr);
            }

            // Tentativa 2: Fallback direto se houver clientKey configurada
            if (clientKey) {
                const model = 'gemini-2.5-flash-image-preview';
                const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${clientKey}`;
                const options = {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                };
                const result = await fetchWithRetry(apiUrl, options);
                const base64Data = result?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
                if (base64Data) return `data:image/png;base64,${base64Data}`;
            }
        } catch (error) {
            console.error(`Tentativa ${attempt} falhou`, error);
        }
        if (attempt < totalAttempts) await new Promise(res => setTimeout(res, 2000));
    }
    throw new Error("Falha na geração da imagem. Verifique sua conexão e tente novamente.");
};

// --- PROMPT "NANO BANANA" (ULTRA REALISTA & FIEL) ---
const getModelInstruction = (
    index: number, 
    total: number, 
    gender: string, 
    style: string, 
    colors: string[], 
    userContext: string
) => {
    const activeColors = colors.filter(c => c && c.trim() !== '');
    const colorString = activeColors.length > 0 ? activeColors.join(', ') : "Cores naturais e harmoniosas";

    let subject = "uma pessoa";
    if (gender === 'female') subject = "uma mulher";
    if (gender === 'male') subject = "um homem";
    if (gender === 'girl') subject = "uma menina";
    if (gender === 'boy') subject = "um menino";

    const clothing = CLOTHING_OPTIONS[index % CLOTHING_OPTIONS.length];

    let scenario = "";
    if (userContext.trim()) {
        scenario = `CENÁRIO: "${userContext}"`;
    } else {
        const lifestyleAction = LIFESTYLE_SCENARIOS[index % LIFESTYLE_SCENARIOS.length];
        scenario = `AÇÃO: A pessoa está ${lifestyleAction}.`;
    }

    // PROMPT REFORÇADO COM A LÓGICA "NANO BANANA" E RESTRIÇÃO GLOBAL DE SACOS
    return `
        INSTRUÇÃO MESTRA: ULTRA REALISMO (NANO BANANA PROTOCOL).
        
        1. REFERENCE-FIRST: Use a imagem de referência fornecida EXATAMENTE como a representação canónica da pessoa.
        2. IDENTITY PRESERVE: Preserve 100% da identidade da pessoa — NÃO mude o formato do rosto, nariz, olhos, boca, sobrancelhas, queixo ou tom de pele.
        3. HAIR & BODY: Não altere drasticamente o cabelo ou o tipo físico, a menos que necessário para o estilo. Não envelheça nem rejuvenesça a pessoa.
        4. IMAGE QUALITY: Aumente o fotorrealismo, a nitidez e o alcance dinâmico. Use "skin texture", "pores", "hyper-realistic lighting".

        RESTRIÇÃO GLOBAL (IMPORTANTE): NUNCA inclua sacos de compras, sacos de plástico, malas grandes ou pacotes nas mãos da pessoa em NENHUMA das imagens geradas. O foco deve estar no rosto, na expressão e na interação natural com o ambiente, sem carregar objetos comerciais.
        
        CONTEXTO DA FOTO:
        - Sujeito: ${subject}
        - Vestuário: ${clothing} (Tecidos leves e reais. NENHUM saco.)
        - Estilo Visual: ${style} (Aplicado com fidelidade fotográfica)
        - ${scenario}
        - Paleta de Cores: ${colorString} (Color grading subtil e profissional)
        
        Esta é a foto ${index + 1} de ${total}. Crie uma OBRA-PRIMA FOTOGRÁFICA focada na pessoa.
    `;
};

// --- Ícones ---
const IconUpload = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" /></svg>;
const IconSparkles = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456ZM16.894 20.567 16.5 21.75l-.394-1.183a2.25 2.25 0 0 0-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 0 0 1.423-1.423l1.183.394-1.183.394a2.25 2.25 0 0 0-1.423 1.423Z" /></svg>;
const IconDownload = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>;
const IconGrid = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25a2.25 2.25 0 0 1 2.25 2.25v2.25a2.25 2.25 0 0 1-2.25-2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM14.25 6a2.25 2.25 0 0 1 2.25-2.25h2.25a2.25 2.25 0 0 1 2.25 2.25v2.25a2.25 2.25 0 0 1-2.25-2.25H16.5a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 16.5a2.25 2.25 0 0 1 2.25-2.25h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25v-1.5ZM14.25 16.5a2.25 2.25 0 0 1 2.25-2.25h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25-2.25v-1.5Z" /></svg>;

// --- Componentes ---

const Button = ({ children, onClick, disabled, primary = false, className = '' }: any) => {
    const themeClass = primary 
        ? `${ANIMATED_GRADIENT_BG_CLASSES} text-white shadow-xl shadow-purple-800/50 hover:opacity-90` 
        : "bg-zinc-800 border border-zinc-700 text-gray-300 hover:bg-zinc-700 hover:text-white";
    return <button onClick={onClick} disabled={disabled} className={`px-6 py-3 rounded-md font-semibold tracking-wider uppercase transition-all disabled:opacity-50 ${themeClass} ${className}`}>{children}</button>;
};

const ImageUploader = ({ image, onImageUpload, title, isUploading }: any) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const handleFile = (e: any) => {
        const file = e.target.files?.[0] || e.dataTransfer?.files?.[0];
        if (file && file.type.startsWith('image/')) onImageUpload(file);
    };
    return (
        <div className="w-full mb-6 text-center lg:text-left">
            <h2 className="text-xl font-semibold mb-3 text-white">{title}</h2>
            <div
                className={`w-full aspect-square border-4 border-dashed rounded-xl flex items-center justify-center cursor-pointer transition-all duration-300 bg-zinc-900/80 overflow-hidden shadow-inner shadow-black/50 ${!image ? 'border-zinc-700 hover:border-pink-500' : 'border-pink-500'}`}
                onClick={() => !image && fileInputRef.current?.click()}
                onDrop={(e) => { e.preventDefault(); handleFile(e); }}
                onDragOver={e => e.preventDefault()}
            >
                {isUploading ? (
                    <div className="flex flex-col items-center">
                        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-white"></div>
                        <p className="text-gray-400 mt-4">A processar...</p>
                    </div>
                ) : image ? (
                    <img src={image} alt="Upload" className="w-full h-full object-cover" />
                ) : (
                    <div className="text-center p-6 text-gray-500">
                        <div className="mx-auto w-min mb-4"><GradientWrapper><IconUpload /></GradientWrapper></div>
                        <p className="text-sm text-gray-300">Clique para enviar</p>
                    </div>
                )}
            </div>
            {image && !isUploading && (
                <Button onClick={() => fileInputRef.current?.click()} className="w-full mt-4" primary={false}>
                    Trocar Foto
                </Button>
            )}
            <input type="file" ref={fileInputRef} onChange={handleFile} accept="image/*" className="hidden" />
        </div>
    );
};

const PhotoResult = ({ url, index, onDownload }: any) => (
    <div className="relative group bg-zinc-900 rounded-xl shadow-lg shadow-black/50 overflow-hidden hover:scale-[1.02] transition-all duration-300 transform">
        <img src={url} alt={`Resultado ${index}`} className="w-full h-auto object-cover aspect-[3/4]" />
        <div className="absolute top-3 right-3">
            <button onClick={onDownload} className="p-2 rounded-full bg-black/70 text-white hover:bg-black/90 backdrop-blur-sm shadow-lg">
                <IconDownload />
            </button>
        </div>
    </div>
);

const MosaicDisplay = ({ generatedImages, onDownload }: any) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [mosaicUrl, setMosaicUrl] = useState<string | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);

    const drawMosaic = useCallback(() => {
        setIsGenerating(true);
        const imagesToDraw = generatedImages.filter((img: any) => img.status === 'success');
        if (imagesToDraw.length === 0) { setIsGenerating(false); return; }

        const cols = 3;
        const rows = Math.ceil(imagesToDraw.length / cols);
        const imgWidth = 300; 
        const imgHeight = 400;
        const canvas = canvasRef.current;
        if (!canvas) return;

        canvas.width = cols * imgWidth;
        canvas.height = rows * imgHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = '#09090b'; // Fundo Cinzento Quase Preto (Zinc-950)
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        let loadedCount = 0;
        imagesToDraw.forEach((imgData: any, i: number) => {
            const img = new Image();
            img.crossOrigin = "Anonymous";
            img.onload = () => {
                const col = i % cols;
                const row = Math.floor(i / cols);
                ctx.drawImage(img, col * imgWidth, row * imgHeight, imgWidth, imgHeight);
                loadedCount++;
                if (loadedCount === imagesToDraw.length) {
                    setMosaicUrl(canvas.toDataURL('image/png'));
                    setIsGenerating(false);
                }
            };
            img.src = imgData.url;
        });
    }, [generatedImages]);

    useEffect(() => {
        if (generatedImages.some((img: any) => img.status === 'success') && !isGenerating && !mosaicUrl) {
             drawMosaic();
        }
    }, [generatedImages, drawMosaic, isGenerating, mosaicUrl]);

    if (!mosaicUrl) return null;

    return (
        <div className="mt-12 p-6 bg-zinc-900/50 rounded-xl shadow-lg border border-zinc-800">
            <h3 className="text-xl font-semibold text-white mb-4 flex items-center justify-center lg:justify-start gap-2">
                <GradientWrapper><IconGrid /></GradientWrapper> Prévia do Feed (Mosaico)
            </h3>
            <div className="flex justify-center mb-6">
                <img src={mosaicUrl} alt="Mosaico" className="max-w-md w-full rounded-lg shadow-2xl" />
            </div>
            <Button onClick={() => onDownload(mosaicUrl, 'Feed-Mosaico')} primary className="w-full flex justify-center gap-2">
                <IconDownload /> Descarregar Mosaico
            </Button>
            <canvas ref={canvasRef} className="hidden" />
        </div>
    );
};

// --- APP PRINCIPAL ---

export interface MagicFlowStudioProps {
    onClose?: () => void;
}

export const MagicFlowStudioApp: React.FC<MagicFlowStudioProps> = ({ onClose }) => {
    // Estados Principais
    const [personImage, setPersonImage] = useState<string | null>(null);
    const [paletteImage, setPaletteImage] = useState<string | null>(null);
    
    // Configurações
    const [gender, setGender] = useState('female');
    const [selectedStyle, setSelectedStyle] = useState(STYLE_MODELS[0]);
    const [numPhotos, setNumPhotos] = useState(6);
    const [customContext, setCustomContext] = useState("");
    
    // Paleta (8 slots iniciam vazios)
    const [paletteColors, setPaletteColors] = useState<string[]>(Array(8).fill(''));

    // Estados de Geração
    const [generatedImages, setGeneratedImages] = useState<any[]>([]);
    const [isGenerating, setIsGenerating] = useState(false);
    const [progress, setProgress] = useState(0);
    const resultsRef = useRef<HTMLDivElement>(null);

    // Efeito para extrair cores quando a imagem da paleta muda
    useEffect(() => {
        if (paletteImage) {
            extractColorsFromImage(paletteImage).then(extractedColors => {
                const newPalette = [...extractedColors];
                while(newPalette.length < 8) newPalette.push('');
                setPaletteColors(newPalette.slice(0, 8));
            });
        }
    }, [paletteImage]);

    const handleGenerate = async () => {
        if (!personImage) return alert("Por favor, envie a foto da pessoa.");
        
        setIsGenerating(true);
        setGeneratedImages([]);
        setProgress(0);
        
        setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
        
        const personBase64 = personImage.split(',')[1];
        const newImages: any[] = [];

        try {
            for (let i = 0; i < numPhotos; i++) {
                setProgress(Math.round(((i) / numPhotos) * 100));
                
                const prompt = getModelInstruction(i, numPhotos, gender, selectedStyle, paletteColors, customContext);
                
                const payload = {
                    contents: [{
                        parts: [
                            { text: prompt },
                            { inlineData: { mimeType: "image/png", data: personBase64 } }
                        ]
                    }]
                };

                try {
                    const url = await generateImageWithRetry(payload);
                    newImages.push({ status: 'success', url });
                    setGeneratedImages([...newImages]);
                } catch (error) {
                    console.error(error);
                    newImages.push({ status: 'failed' });
                    setGeneratedImages([...newImages]);
                }
            }
        } catch (e) {
            console.error(e);
        } finally {
            setIsGenerating(false);
            setProgress(100);
        }
    };

    const handleDownload = (url: string, name: string | number) => {
        const link = document.createElement('a');
        link.href = url;
        link.download = typeof name === 'number' ? `MagicFlow_Cena_${name + 1}.png` : `${name}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="bg-zinc-950 text-gray-200 min-h-screen flex flex-col items-center pb-20 w-full font-sans">
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Inter:wght@400;500;600;700;800&display=swap');
                .font-caveat { font-family: 'Caveat', cursive; }
                @keyframes gradient-animation { 
                    0% { background-position: 0% 50%; } 
                    50% { background-position: 100% 50%; } 
                    100% { background-position: 0% 50%; } 
                }
            `}</style>

            <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                
                <header className="my-10 relative flex flex-col items-center justify-center">
                    {onClose && (
                        <div className="w-full flex justify-start mb-6">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-purple-500/50 hover:bg-zinc-800 transition-all text-xs font-bold uppercase tracking-widest flex items-center gap-2 cursor-pointer shadow-md"
                            >
                                <span>←</span>
                                <span>Voltar à WiseMagic</span>
                            </button>
                        </div>
                    )}
                    <h1 className={`text-5xl md:text-6xl font-bold tracking-tight ${ANIMATED_GRADIENT_TEXT_CLASSES} whitespace-nowrap text-center`}>
                        Magic Flow Studio
                    </h1>
                    <p className="mt-2 text-3xl md:text-4xl text-white font-bold tracking-wider text-center">
                        Estúdio de Criação Fotográfica
                    </p>
                    <p className="mt-4 text-lg text-white max-w-3xl mx-auto text-center">
                        Criado por <span className={`font-semibold ${ANIMATED_GRADIENT_TEXT_CLASSES}`}>Diane arts</span>
                    </p>
                </header>

                <main>
                    <div className="bg-zinc-900 p-4 sm:p-8 rounded-2xl shadow-2xl shadow-black/70 border border-zinc-800 mb-16">
                        
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
                            
                            <div className="lg:col-span-1 flex flex-col items-center lg:items-stretch">
                                <ImageUploader 
                                    title="1. FOTO DA PESSOA (ROSTO)" 
                                    image={personImage} 
                                    onImageUpload={(f: File) => toBase64(f).then(setPersonImage)} 
                                    isUploading={false}
                                />
                                
                                <div className="mt-8 border-t border-zinc-800 pt-8 w-full flex flex-col items-center lg:items-stretch">
                                    <ImageUploader 
                                        title="2. FOTO DA PALETA (EXTRAIR CORES)" 
                                        image={paletteImage} 
                                        onImageUpload={(f: File) => toBase64(f).then(setPaletteImage)} 
                                        isUploading={false}
                                    />
                                    <div className="mt-4 flex flex-wrap justify-center lg:justify-start gap-2">
                                        {paletteColors.map((color, idx) => (
                                            <div 
                                                key={idx}
                                                className="w-6 h-6 rounded-sm border border-zinc-600 transition-all"
                                                style={{ backgroundColor: color || 'transparent' }}
                                                title={color || "Cor vazia"}
                                            />
                                        ))}
                                    </div>
                                    <p className="text-xs text-gray-500 mt-2 text-center lg:text-left">Cores extraídas automaticamente.</p>
                                </div>
                            </div>
                            
                            <div className="lg:col-span-1 space-y-6 pt-2 text-center lg:text-left">
                                <h2 className="text-2xl font-semibold mb-6 text-white border-b border-zinc-800 pb-3">
                                    Configurações do Ensaio
                                </h2>
                                
                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-2">GÉNERO / MODELO</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {[
                                            { id: 'female', label: 'Mulher' },
                                            { id: 'male', label: 'Homem' },
                                            { id: 'girl', label: 'Menina' },
                                            { id: 'boy', label: 'Menino' }
                                        ].map((g) => (
                                            <button
                                                key={g.id}
                                                onClick={() => setGender(g.id)}
                                                className={`py-3 px-2 rounded-lg font-semibold transition-all ${gender === g.id ? `${ANIMATED_GRADIENT_BG_CLASSES} text-white` : 'bg-zinc-800 text-gray-400 hover:bg-zinc-700'}`}
                                            >
                                                {g.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-2">QUANTIDADE DE FOTOS</label>
                                    <div className="flex bg-zinc-800 rounded-lg p-1">
                                        {[3, 6, 9, 12].map(num => (
                                            <button
                                                key={num}
                                                onClick={() => setNumPhotos(num)}
                                                className={`flex-1 py-2 rounded text-sm font-bold transition-all ${numPhotos === num ? 'bg-zinc-600 text-white shadow' : 'text-gray-500'}`}
                                            >
                                                {num}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-2">ESTILO FOTOGRÁFICO PROFISSIONAL</label>
                                    <select 
                                        value={selectedStyle} 
                                        onChange={(e) => setSelectedStyle(e.target.value)}
                                        className="w-full bg-zinc-800 text-white rounded-lg p-3 border border-zinc-700 focus:ring-2 focus:ring-pink-500 outline-none"
                                    >
                                        {STYLE_MODELS.map((s, i) => <option key={i} value={s}>{s}</option>)}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-2">ESPAÇO PARA OUTRO ESCREVER (OPCIONAL)</label>
                                    <textarea
                                        value={customContext}
                                        onChange={(e) => setCustomContext(e.target.value)}
                                        placeholder="Deixe em branco para a app criar cenas criativas do dia a dia (café, leitura, caminhada...) ou descreva o que deseja."
                                        className="w-full h-32 bg-zinc-800 text-white text-sm rounded-lg p-3 border border-zinc-700 focus:ring-2 focus:ring-pink-500 outline-none resize-none placeholder-gray-600"
                                    />
                                </div>

                            </div>
                        </div>

                        <div className="mt-12 text-center px-4 md:px-0">
                            <Button onClick={handleGenerate} disabled={isGenerating || !personImage} primary className="text-lg px-12 py-4 w-full md:w-auto min-w-[300px]">
                                {isGenerating ? (
                                    <span className="flex items-center justify-center gap-3">
                                        <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-white"></div>
                                        A gerar... {progress}%
                                    </span>
                                ) : (
                                    <span className="flex items-center justify-center gap-2">
                                        <IconSparkles /> Iniciar Ensaio Criativo
                                    </span>
                                )}
                            </Button>
                        </div>
                    </div>

                    <div ref={resultsRef} className="px-4 md:px-0">
                        {generatedImages.length > 0 && (
                            <div className="mt-16">
                                <h2 className="text-3xl font-bold text-white mb-8 text-center">Resultados do Ensaio</h2>
                                
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
                                    {generatedImages.map((img, index) => (
                                        img.status === 'success' ? (
                                            <PhotoResult 
                                                key={index} 
                                                index={index} 
                                                url={img.url} 
                                                onDownload={() => handleDownload(img.url, index)} 
                                            />
                                        ) : (
                                            <div key={index} className="aspect-[3/4] bg-zinc-900 rounded-xl flex items-center justify-center border border-red-900/50 text-red-400">
                                                Falha na Geração
                                            </div>
                                        )
                                    ))}
                                </div>

                                {!isGenerating && generatedImages.some(i => i.status === 'success') && (
                                    <MosaicDisplay generatedImages={generatedImages} onDownload={handleDownload} />
                                )}
                            </div>
                        )}
                    </div>
                </main>

                <footer className="w-full text-center py-8 border-t border-zinc-800 mt-16">
                    <p className="text-white text-sm">
                        Desenvolvido por <span className={`font-bold ${ANIMATED_GRADIENT_TEXT_CLASSES}`}>Diane arts</span> | Magic Flow Studio © {new Date().getFullYear()}
                    </p>
                </footer>
            </div>
        </div>
    );
};

export default MagicFlowStudioApp;
