// @ts-nocheck
import React, { useState, useRef, useEffect } from 'react';
import { sessionTokenHeaders } from '../../lib/space-client';
import { 
  Upload, 
  Download, 
  Sparkles, 
  Trash2, 
  RefreshCw, 
  ImageIcon, 
  Smartphone, 
  Square,
  LayoutGrid,
  Check,
  Type, 
  Palette,
  Zap,
  Layers,
  Image as ImageIconLucide,
  SlidersHorizontal,
  ShoppingBag,
  Info,
  ChevronDown,
  Heart,
  Camera,
  ArrowUpDown,
  Lock,
  MessageCircle,
  Eye,
  EyeOff,
  FileDown,
  Layout,
  Archive,
  Monitor,
  Wand2,
  Edit3,
  X,
  Type as TypeIcon,
  CheckCircle2,
  FileText,
  Copy,
  BookOpen, 
  Briefcase, 
  Target,    
  Pipette,   
  Smile,      
  ArrowLeft
} from 'lucide-react';

// A chave do Gemini fica SÓ no servidor e nunca vem para o navegador:
// as chamadas vão para /api/gemini/*, que usa a chave salva no Admin API.
// Antes o app chamava o Google direto com a chave vazia ("") e não
// funcionava; agora usa a chave da dona, protegida no servidor.
const GEMINI_CONTENT_URL = '/api/gemini/generate-content';
const GEMINI_IMAGE_URL = '/api/gemini/generate-image';

const fetchWithRetry = async (url, options, maxRetries = 5) => {
  let delay = 1000;
  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = await fetch(url, options);
      if (response.ok) return response;
    } catch (e) {
      if (i === maxRetries - 1) throw e;
    }
    await new Promise(resolve => setTimeout(resolve, delay));
    delay *= 2;
  }
  throw new Error("Erro de ligação.");
};

const rgbToHex = (r, g, b) => '#' + [r, g, b].map(x => {
  const hex = parseInt(x).toString(16);
  return hex.length === 1 ? '0' + hex : hex;
}).join('');

interface FabricaDeCriativosAppProps {
  onClose?: () => void;
}

export function FabricaDeCriativosApp({ onClose }: FabricaDeCriativosAppProps) {
  useEffect(() => {
    if (!window.JSZip) {
      const script = document.createElement('script');
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
      document.head.appendChild(script);
    }
  }, []);

  const [isLoggedIn, setIsLoggedIn] = useState(true);

  const [mode, setMode] = useState('criativo'); 
  const [previewRatio, setPreviewRatio] = useState('9:16'); 
  const [originalImage, setOriginalImage] = useState(null);
  const [originalBase64, setOriginalBase64] = useState(null);
  const [mainHeadline, setMainHeadline] = useState('');
  const [productDescription, setProductDescription] = useState(''); 
  const [currentStyle, setCurrentStyle] = useState('magico'); 
  const [customStyleText, setCustomStyleText] = useState('');
  const [creativeScenario, setCreativeScenario] = useState('surpreenda'); 
  const [customScenarioText, setCustomScenarioText] = useState('');
  
  const [targetNiche, setTargetNiche] = useState('Fotografia com IA');
  const [customNiche, setCustomNiche] = useState('');
  const [campaignObjective, setCampaignObjective] = useState('Vender Ferramenta');
  const [customObjective, setCustomObjective] = useState('');

  const [floatingElements, setFloatingElements] = useState('nenhum');
  const [customFloatingElements, setCustomFloatingElements] = useState('');

  const [paletteColors, setPaletteColors] = useState([]);
  const [paletteImageName, setPaletteImageName] = useState('');

  const initialSettings = { hSize: 65, sSize: 28, spacing: 30, yPos: 0.15 };
  
  const [variations, setVariations] = useState([
    { headline: '', subheadline: '', image: null, id: 1, font: 'Inter', highlightColor: null, baseColor: null, caption: '', story: { ...initialSettings }, feed: { ...initialSettings, yPos: 0.22 } },
    { headline: '', subheadline: '', image: null, id: 2, font: 'Inter', highlightColor: null, baseColor: null, caption: '', story: { ...initialSettings }, feed: { ...initialSettings, yPos: 0.22 } },
    { headline: '', subheadline: '', image: null, id: 3, font: 'Inter', highlightColor: null, baseColor: null, caption: '', story: { ...initialSettings }, feed: { ...initialSettings, yPos: 0.22 } },
    { headline: '', subheadline: '', image: null, id: 4, font: 'Inter', highlightColor: null, baseColor: null, caption: '', story: { ...initialSettings }, feed: { ...initialSettings, yPos: 0.22 } }
  ]);
  
  const [isLoading, setIsLoading] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [aiMessage, setAiMessage] = useState('');
  const [showCaptionModal, setShowCaptionModal] = useState(null);
  const [editingIndex, setEditingIndex] = useState(null);
  const [editPrompt, setEditPrompt] = useState('');
  const [editHeadline, setEditHeadline] = useState('');
  const [editSubheadline, setEditSubheadline] = useState('');

  const canvasRefs = [useRef(null), useRef(null), useRef(null), useRef(null), useRef(null)];
  const exportCanvasRef = useRef(null); 
  const fileInputRef = useRef(null);
  const paletteInputRef = useRef(null);

  const stylesConfig = {
    magico: { gradColor: 'rgba(147, 51, 234, 0.12)', particleColor: 'rgba(255, 215, 0, 0.3)', label: '✨ Arte Mágica (Brilhos)', titleColor: '#e879f9' }, 
    nenhum: { gradColor: 'rgba(0,0,0,0)', particleColor: 'rgba(0,0,0,0)', label: '🚫 Sem Filtro (Realista)', titleColor: '#3b82f6' }, 
    artesanal: { gradColor: 'rgba(139, 69, 19, 0.2)', particleColor: 'rgba(210, 180, 140, 0.2)', label: '🎨 Boutique (Tons Quentes)', titleColor: '#fdba74' }, 
    luxo: { gradColor: 'rgba(184, 134, 11, 0.2)', particleColor: 'rgba(218, 165, 32, 0.2)', label: '👑 Luxo (Dourado/Preto)', titleColor: '#fcd34d' }, 
    neon: { gradColor: 'rgba(0, 255, 255, 0.1)', particleColor: 'rgba(255, 0, 255, 0.2)', label: '⚡ Cyberpunk (Neon)', titleColor: '#22d3ee' }, 
    custom: { gradColor: 'rgba(255,255,255,0.05)', particleColor: 'rgba(255,255,255,0.1)', label: '✍️ Outro / Descrever', titleColor: '#ffffff' }
  };

  const fontOptions = [
    { name: 'Inter', family: '"Inter", sans-serif' },
    { name: 'Playfair (Luxo)', family: '"Playfair Display", serif' },
    { name: 'Montserrat (Forte)', family: '"Montserrat", sans-serif' },
    { name: 'Poppins (Boutique)', family: '"Poppins", sans-serif' },
    { name: 'Oswald (Vendas)', family: '"Oswald", sans-serif' }
  ];

  useEffect(() => {
    if (isLoggedIn) {
      variations.forEach((v, i) => {
        if (canvasRefs[i]?.current && (v.headline || v.image || mainHeadline)) {
          drawCanvas(canvasRefs[i].current, v, previewRatio, true);
        }
      });
    }
  }, [variations, currentStyle, isLoggedIn, previewRatio, mainHeadline, mode]);

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target.result.split(',')[1];
        setOriginalBase64(base64);
        const img = new Image();
        img.onload = () => {
          setOriginalImage(img);
          setVariations(prev => prev.map(v => ({ ...v, image: img })));
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePaletteUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setPaletteImageName(file.name);
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          extractColors(img);
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    }
  };

  const extractColors = (img) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 100;
    canvas.height = 100;
    ctx.drawImage(img, 0, 0, 100, 100);
    const imageData = ctx.getImageData(0, 0, 100, 100).data;
    const colorCount = {};
    
    for (let i = 0; i < imageData.length; i += 4) {
      const r = imageData[i];
      const g = imageData[i+1];
      const b = imageData[i+2];
      const a = imageData[i+3];
      
      if (a < 128) continue;

      const round = (v) => Math.round(v / 40) * 40;
      const key = `${round(r)},${round(g)},${round(b)}`;
      
      if (!colorCount[key]) colorCount[key] = { count: 0, r, g, b };
      colorCount[key].count++;
    }

    const sortedColors = Object.values(colorCount)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
      .map(c => rgbToHex(c.r, c.g, c.b));

    setPaletteColors(sortedColors);
    
    if (sortedColors.length > 0) {
      const bestHighlight = sortedColors[0];
      setVariations(prev => prev.map(v => ({ ...v, highlightColor: bestHighlight })));
      setAiMessage('Paleta Extraída e Aplicada!');
    }
  };

  const copyToClipboard = (text) => {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand('copy');
      setAiMessage("Legenda copiada!");
      setTimeout(() => setAiMessage(""), 2000);
    } catch (err) {
      console.error("Erro ao copiar");
    }
    document.body.removeChild(textArea);
  };

  const drawRichText = (ctx, text, x, y, maxWidth, lineHeight, defaultColor, highlightColor) => {
    if (!text) return 0;
    
    const originalTextAlign = ctx.textAlign;
    ctx.textAlign = 'left';

    const segments = text.split(/(\*[^*]+\*)/g);
    const words = [];

    segments.forEach(seg => {
      const isHighlight = seg.startsWith('*') && seg.endsWith('*');
      const cleanText = isHighlight ? seg.slice(1, -1) : seg;
      const splitWords = cleanText.split(' ');
      splitWords.forEach((w, i) => {
        if (w.length > 0) {
           words.push({ text: w, highlight: isHighlight });
        }
      });
    });

    let lines = [];
    let currentLine = [];
    let currentLineWidth = 0;

    words.forEach((wordObj) => {
       const spaceWidth = ctx.measureText(' ').width;
       const wordWidth = ctx.measureText(wordObj.text).width;
       const totalWordWidth = wordWidth + (currentLine.length > 0 ? spaceWidth : 0);

       if (currentLineWidth + totalWordWidth > maxWidth && currentLine.length > 0) {
         lines.push(currentLine);
         currentLine = [wordObj];
         currentLineWidth = wordWidth;
       } else {
         currentLine.push(wordObj);
         currentLineWidth += totalWordWidth;
       }
    });
    lines.push(currentLine);

    let currentY = y;
    
    lines.forEach((line) => {
      let lineWidth = 0;
      line.forEach((w, i) => {
        lineWidth += ctx.measureText(w.text).width;
        if (i < line.length - 1) lineWidth += ctx.measureText(' ').width;
      });

      let currentX = x - (lineWidth / 2);

      line.forEach((w, i) => {
        ctx.fillStyle = w.highlight ? highlightColor : defaultColor;
        ctx.fillText(w.text, currentX, currentY);
        
        currentX += ctx.measureText(w.text).width;
        if (i < line.length - 1) {
           currentX += ctx.measureText(' ').width;
        }
      });
      currentY += lineHeight;
    });

    ctx.textAlign = originalTextAlign;

    return lines.length;
  };

  const drawCanvas = (canvas, data, ratio, showText = true) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = 1080;
    const height = ratio === '9:16' ? 1920 : 1080;
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);

    if (data.image) {
      const scale = Math.max(width / data.image.width, height / data.image.height);
      const w = data.image.width * scale;
      const h = data.image.height * scale;
      const x = (width - w) / 2;
      const y = (height - h) / 2;
      ctx.drawImage(data.image, x, y, w, h);
      
      const gradTop = ctx.createLinearGradient(0, 0, 0, height * 0.5);
      gradTop.addColorStop(0, showText ? 'rgba(0,0,0,0.96)' : 'rgba(0,0,0,0.5)');
      gradTop.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradTop;
      ctx.fillRect(0, 0, width, height);

      const gradBottom = ctx.createLinearGradient(0, height, 0, height * 0.5);
      gradBottom.addColorStop(0, 'rgba(0,0,0,0.85)');
      gradBottom.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradBottom;
      ctx.fillRect(0, 0, width, height);

      if (currentStyle !== 'nenhum') {
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = stylesConfig[currentStyle].gradColor;
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = stylesConfig[currentStyle].particleColor;
        for(let p = 0; p < 50; p++) {
          const px = Math.random() * width;
          const py = Math.random() * height;
          ctx.beginPath();
          ctx.arc(px, py, Math.random() * 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    if (showText) {
      const settings = ratio === '9:16' ? data.story : data.feed;
      ctx.textAlign = 'center'; 
      ctx.textBaseline = 'alphabetic';
      ctx.shadowColor = 'rgba(0,0,0,1)';
      ctx.shadowBlur = 45; 
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 3;
      
      const selectedFont = fontOptions.find(f => f.name === data.font)?.family || '"Inter", sans-serif';
      const highlightColor = data.highlightColor || stylesConfig[currentStyle].titleColor || '#ffffff';
      const baseColor = data.baseColor || '#ffffff';

      ctx.font = `900 ${settings.hSize}px ${selectedFont}`;
      const headline = (data.headline || mainHeadline || "A SUA ARTE PRONTA EM SEGUNDOS").toUpperCase();
      
      const headlineLines = drawRichText(
        ctx, 
        headline, 
        width / 2, 
        height * settings.yPos, 
        width * 0.9, 
        settings.hSize * 1.1, 
        baseColor, 
        highlightColor
      );
      
      ctx.font = `500 ${settings.sSize}px ${selectedFont}`;
      const subY = (height * settings.yPos) + (headlineLines * settings.hSize * 1.1) + settings.spacing;
      const subText = data.subheadline || "Conheça a nossa coleção exclusiva.";
      
      drawRichText(
        ctx, 
        subText, 
        width / 2, 
        subY, 
        width * 0.85, 
        settings.sSize * 1.4, 
        baseColor, 
        highlightColor
      );
    }
  };

  const generateCampaign = async () => {
    if (!originalBase64) return;
    setIsLoading(true);
    setAiMessage(`Diretor IA: A criar narrativa...`);
    try {
      const styleInstruction = currentStyle === 'custom' ? customStyleText : (currentStyle === 'nenhum' ? 'Realistic' : currentStyle);
      const scenarioPrompt = creativeScenario === 'custom' ? customScenarioText : creativeScenario;
      
      const nichePrompt = targetNiche === 'Outro (Personalizar)' ? customNiche : targetNiche;
      const objectivePrompt = campaignObjective === 'Personalizado' ? customObjective : campaignObjective;
      const floatPromptRaw = floatingElements === 'custom' ? customFloatingElements : (floatingElements === 'nenhum' ? '' : floatingElements);
      const floatPrompt = floatPromptRaw ? ` INSTRUÇÃO ESPECIAL: Adicione elementos flutuantes 3D de (${floatPromptRaw}) voando ao redor ou interagindo com o sujeito de forma mágica e dinâmica.` : '';
      
      const palettePrompt = paletteColors.length > 0 ? ` IMPORTANTE: Use as cores da marca (${paletteColors.join(', ')}) nas roupas, elementos, luzes ou cenário.` : '';

      let systemPrompt = '';
      let slideCount = 4;

      if (mode === 'storytelling') {
        slideCount = 5;
        systemPrompt = `Você é um Especialista em Storytelling para Instagram no NICHO: ${nichePrompt}. OBJETIVO: ${objectivePrompt}.
        MISSÃO: Crie uma sequência de 5 STORIES (Gancho -> Problema -> Virada -> Prova -> CTA) para: "${mainHeadline}".
        
        REGRAS ABSOLUTAS:
        1. NÃO use rótulos como "Gancho:", "Problema:", "Slide 1:", "Título:". Escreva APENAS o texto criativo final.
        2. Destaque AUTOMATICAMENTE as palavras mais impactantes com *asteriscos*. Ex: "Pare de perder *dinheiro* hoje".
        
        ESTRUTURA DE 5 SLIDES (Sem escrever o nome da etapa):
        1. (Gancho): Frase curta de dor/curiosidade focada em ${nichePrompt}.
        2. (Problema): Descreva o sentimento ruim relacionado ao nicho.
        3. (Virada): A solução mágica.
        4. (Prova): O benefício claro.
        5. (CTA): Chamada para ação focada em ${objectivePrompt}.

        RETORNE JSON: { "variations": [{ "h": "Manchete Impactante (Curta)", "s": "Texto narrativo com *destaques*", "visual": "descrição visual da emoção", "caption": "Roteiro" }, ...] }`;
      } else {
        systemPrompt = `Você é um Diretor de Arte de Elite no NICHO: ${nichePrompt} com OBJETIVO: ${objectivePrompt}.
        MISSÃO:
        1. Resuma "${mainHeadline}" em 4 Headlines Curtas e Persuasivas. 
        2. Use *asteriscos* para destacar a palavra-chave principal da Headline (ex: "*Oferta* Imperdível").
        3. NÃO use rótulos como "Opção 1" ou "Título".
        RETORNE JSON: { "variations": [{ "h": "Manchete com *Destaque*", "s": "Subtexto curto", "visual": "descrição", "caption": "Legenda" }, ...] }`;
      }
      
      const textRes = await fetchWithRetry(GEMINI_CONTENT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Gere o conteúdo criativo para: ${mainHeadline}.` }] }],
          systemInstruction: { parts: [{ text: systemPrompt }] },
          generationConfig: { responseMimeType: "application/json" }
        })
      });
      const textData = await textRes.json();
      const aiResponse = JSON.parse(textData.candidates[0].content.parts[0].text);
      const variationsToProcess = aiResponse.variations.slice(0, slideCount);

      const imagePromises = variationsToProcess.map((v) => 
        fetchWithRetry(GEMINI_IMAGE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: `Fotógrafo Pro: USE O SUJEITO DA IMAGEM ORIGINAL. Mantenha rosto e cores IDÊNTICOS. MUDE A POSE E EXPRESSÃO para combinar com: ${v.visual}. Cenário: ${scenarioPrompt}. Estilo: ${styleInstruction}. Contexto: ${nichePrompt}.${palettePrompt}${floatPrompt}` },
                { inlineData: { mimeType: "image/png", data: originalBase64 } }
              ]
            }],
            generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
          })
        }).then(res => res.json())
      );
      const imageResults = await Promise.all(imagePromises);
      const newVariations = variationsToProcess.map((v, i) => {
        const base64Data = imageResults[i]?.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
        const img = new Image();
        if (base64Data) img.src = `data:image/png;base64,${base64Data}`;
        return {
          id: Date.now() + i,
          headline: v.h,
          subheadline: v.s,
          caption: v.caption,
          image: base64Data ? img : originalImage,
          font: 'Inter',
          highlightColor: paletteColors[0] || null,
          baseColor: null,
          story: { hSize: 70, sSize: 32, spacing: 35, yPos: 0.12 },
          feed: { hSize: 65, sSize: 28, spacing: 30, yPos: 0.22 }
        };
      });
      setVariations(newVariations);
      setAiMessage('História Criada com Sucesso!');
    } catch (e) { setAiMessage('Erro ao gerar.'); } finally { setIsLoading(false); }
  };

  const regenerateSpecific = async (idx) => {
    setIsLoading(true);
    try {
      const styleInstruction = currentStyle === 'custom' ? customStyleText : (currentStyle === 'nenhum' ? 'Realistic' : currentStyle);
      const floatPromptRaw = floatingElements === 'custom' ? customFloatingElements : (floatingElements === 'nenhum' ? '' : floatingElements);
      const floatPrompt = floatPromptRaw ? ` Adicione elementos flutuantes: ${floatPromptRaw}.` : '';
      
      const res = await fetchWithRetry(GEMINI_IMAGE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: `Designer: Identidade FIEL. Nova pose/contexto: ${editPrompt || "Melhorar composição"}. Estilo: ${styleInstruction}.${floatPrompt}` },
              { inlineData: { mimeType: "image/png", data: originalBase64 } }
            ]
          }],
          generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
        })
      });
      const data = await res.json();
      const base64Data = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
      setVariations(prev => {
        const copy = [...prev];
        if (base64Data) {
          const img = new Image();
          img.src = `data:image/png;base64,${base64Data}`;
          copy[idx].image = img;
        }
        if (editHeadline) copy[idx].headline = editHeadline;
        if (editSubheadline) copy[idx].subheadline = editSubheadline;
        return copy;
      });
    } catch (e) {} finally {
      setIsLoading(false);
      setEditingIndex(null);
      setEditPrompt('');
      setEditHeadline('');
      setEditSubheadline('');
    }
  };

  const updateIndividualControl = (idx, field, value) => {
    setVariations(prev => {
      const copy = [...prev];
      const targetSettings = previewRatio === '9:16' ? 'story' : 'feed';
      if (field === 'font' || field === 'highlightColor' || field === 'baseColor') {
        copy[idx] = { ...copy[idx], [field]: value };
      } else {
        copy[idx] = { 
          ...copy[idx], 
          [targetSettings]: { ...copy[idx][targetSettings], [field]: value }
        };
      }
      return copy;
    });
  };

  const handleIndividualDownload = (idx, action) => {
    const data = variations[idx];
    const canvas = exportCanvasRef.current;
    let ratio = action.includes('feed') ? '1:1' : '9:16';
    let showText = !action.includes('clean');
    drawCanvas(canvas, data, ratio, showText);
    const link = document.createElement('a');
    link.download = `v${idx + 1}_${action}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const downloadZip = async () => {
    if (!window.JSZip) return;
    setIsZipping(true);
    const zip = new window.JSZip();
    const canvas = exportCanvasRef.current;
    const folders = {
      story: zip.folder("Stories"), feed: zip.folder("Feeds"),
      story_limpo: zip.folder("Stories_Limpos"), feed_limpo: zip.folder("Feeds_Limpos")
    };
    for (let i = 0; i < variations.length; i++) {
      const data = variations[i];
      if (!data.image) continue;
      const configs = [
        { folder: folders.story, r: '9:16', t: true, n: 'story' },
        { folder: folders.feed, r: '1:1', t: true, n: 'feed' },
        { folder: folders.story_limpo, r: '9:16', t: false, n: 'story_clean' },
        { folder: folders.feed_limpo, r: '1:1', t: false, n: 'feed_clean' }
      ];
      for (const c of configs) {
        drawCanvas(canvas, data, c.r, c.t);
        const base64 = canvas.toDataURL('image/png').split(',')[1];
        c.folder.file(`v${i+1}_${c.n}.png`, base64, {base64: true});
      }
    }
    const content = await zip.generateAsync({type: "blob"});
    const link = document.createElement('a');
    link.href = URL.createObjectURL(content);
    link.download = "fabrica_criativos_completo.zip";
    link.click();
    setIsZipping(false);
  };

  return (
    <div className="min-h-screen bg-black text-slate-200 flex flex-col lg:flex-row font-sans selection:bg-purple-500 overflow-hidden relative">
      {/* SIDEBAR - Larger fonts throughout */}
      <aside className="w-full lg:w-[480px] bg-[#090909] border-r border-slate-800 p-6 sm:p-8 flex flex-col gap-6 overflow-y-auto h-screen custom-scrollbar shrink-0">
        <header className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3.5">
            <div className="bg-gradient-to-br from-purple-500 via-pink-500 to-orange-600 p-3 rounded-2xl shadow-xl"><Zap className="w-7 h-7 text-white" /></div>
            <h1 className="text-xl sm:text-2xl font-black bg-gradient-to-r from-orange-400 via-pink-400 to-purple-400 bg-clip-text text-transparent uppercase tracking-tighter leading-none text-left">FÁBRICA DE CRIATIVOS</h1>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm transition flex items-center gap-2 cursor-pointer shadow-md"
            >
              <ArrowLeft className="w-4.5 h-4.5" /> Voltar
            </button>
          )}
        </header>

        <section className="space-y-5">
          <div className="space-y-2.5">
            <label className="text-xs uppercase tracking-widest font-bold text-slate-400 px-1 flex items-center justify-center lg:justify-start gap-2.5"><Layout className="w-4 h-4 text-blue-500" /> Modo de Geração</label>
            <div className="grid grid-cols-3 gap-2.5">
              <button onClick={() => setMode('criativo')} className={`py-3.5 rounded-xl text-xs font-black uppercase border transition-all ${mode === 'criativo' ? 'bg-purple-600/25 border-purple-500 text-purple-300' : 'bg-[#111] border-slate-800 text-slate-400 hover:border-slate-600'}`}>Único</button>
              <button onClick={() => setMode('carrossel')} className={`py-3.5 rounded-xl text-xs font-black uppercase border transition-all ${mode === 'carrossel' ? 'bg-pink-600/25 border-pink-500 text-pink-300' : 'bg-[#111] border-slate-800 text-slate-400 hover:border-slate-600'}`}>Carrossel</button>
              <button onClick={() => setMode('storytelling')} className={`py-3.5 rounded-xl text-xs font-black uppercase border transition-all flex items-center justify-center gap-1.5 ${mode === 'storytelling' ? 'bg-orange-600/25 border-orange-500 text-orange-300' : 'bg-[#111] border-slate-800 text-slate-400 hover:border-slate-600'}`}><BookOpen size={14} /> StoryTelling</button>
            </div>
            {mode === 'storytelling' && <p className="text-xs text-orange-400 px-1 pt-1 font-bold">✨ Cria narrativa automática de 5 slides (Gancho → Problema → Solução → Prova → CTA)</p>}
          </div>

          <div className="grid grid-cols-1 gap-5 pt-2">
            <div className="space-y-2.5 text-left">
              <label className="text-xs uppercase tracking-widest font-bold text-slate-400 flex items-center gap-2.5 px-1">
                <Briefcase className="w-4 h-4 text-blue-400" /> Nicho
              </label>
              <select value={targetNiche} onChange={(e) => setTargetNiche(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3.5 text-sm outline-none text-slate-100 cursor-pointer">
                <option value="Fotografia com IA">Fotografia com IA</option>
                <option value="Moda & Roupas">Moda & Roupas</option>
                <option value="Dropshipping">Dropshipping</option>
                <option value="Infoproduto/SaaS">Infoproduto/SaaS</option>
                <option value="Costura Criativa">Costura Criativa</option>
                <option value="Outro (Personalizar)">Outro (Personalizar)</option>
              </select>
              {targetNiche === 'Outro (Personalizar)' && (
                <input value={customNiche} onChange={(e) => setCustomNiche(e.target.value)} placeholder="Digite seu nicho..." className="w-full bg-black border border-blue-500/30 rounded-xl p-3.5 text-sm outline-none text-slate-200 mt-2" />
              )}
            </div>

            <div className="space-y-2.5 text-left">
              <label className="text-xs uppercase tracking-widest font-bold text-slate-400 flex items-center gap-2.5 px-1">
                <Target className="w-4 h-4 text-red-400" /> Objetivo
              </label>
              <select value={campaignObjective} onChange={(e) => setCampaignObjective(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3.5 text-sm outline-none text-slate-100 cursor-pointer">
                <option value="Vender Ferramenta">Vender Ferramenta</option>
                <option value="Viralizar">Viralizar</option>
                <option value="Autoridade">Autoridade</option>
                <option value="Engajar">Engajar</option>
                <option value="Personalizado">Personalizado</option>
              </select>
              {campaignObjective === 'Personalizado' && (
                <input value={customObjective} onChange={(e) => setCustomObjective(e.target.value)} placeholder="Digite seu objetivo..." className="w-full bg-black border border-red-500/30 rounded-xl p-3.5 text-sm outline-none text-slate-200 mt-2" />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 pt-2">
            <div className="space-y-2.5 text-left">
              <label className="text-xs uppercase tracking-widest font-bold text-slate-400 px-1">Filtro de Magia</label>
              <select value={currentStyle} onChange={(e) => setCurrentStyle(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3.5 text-sm outline-none text-slate-100 cursor-pointer">
                {Object.entries(stylesConfig).map(([key, config]) => <option key={key} value={key}>{config.label}</option>)}
              </select>
              {currentStyle === 'custom' && (
                <textarea value={customStyleText} onChange={(e) => setCustomStyleText(e.target.value)} placeholder="Descreva o estilo/filtro personalizado aqui..." className="w-full bg-black border border-purple-500/30 rounded-xl p-3.5 text-sm outline-none min-h-[70px] text-slate-200 mt-2" />
              )}
            </div>
            
            <div className="space-y-2.5 text-left">
              <label className="text-xs uppercase tracking-widest font-bold text-slate-400 px-1">Cenário Criativo</label>
              <select value={creativeScenario} onChange={(e) => setCreativeScenario(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3.5 text-sm outline-none text-slate-100 cursor-pointer">
                <option value="surpreenda">✨ Surpreenda-me</option>
                <option value="custom">✍️ Descrever Cenário</option>
                <optgroup label="🏠 Aconchegantes">
                  <option value="casa">Casa aconchegante</option>
                  <option value="mesa_madeira">Mesa de madeira natural</option>
                  <option value="cama_tecidos">Cama clara com tecidos</option>
                  <option value="luz_janela">Luz natural de janela</option>
                </optgroup>
                <optgroup label="🧵 Ateliê">
                  <option value="atelie_geral">Ateliê artesanal</option>
                  <option value="mesa_costura">Mesa de costura</option>
                  <option value="maquina_costura">Máquina de costura</option>
                  <option value="tecidos_linhas">Tecidos e linhas</option>
                  <option value="bancada">Bancada criativa</option>
                </optgroup>
                <optgroup label="🛍️ Uso Real">
                  <option value="segurando">A segurar a peça</option>
                  <option value="colo">Produto no colo</option>
                  <option value="dia_a_dia">No dia a dia</option>
                  <option value="close_mao">Grande plano na mão</option>
                  <option value="usando_bolsa">Pessoa a usar o produto</option>
                </optgroup>
                <optgroup label="✨ Premium">
                  <option value="neutro_elegante">Fundo neutro elegante</option>
                  <option value="estilo_luxo">Estilo luxo</option>
                  <option value="marmore">Superfície de mármore</option>
                  <option value="escuro_luz">Fundo escuro dramático</option>
                  <option value="sofisticado">Visual sofisticado</option>
                </optgroup>
              </select>
            </div>
            {creativeScenario === 'custom' && (
              <textarea value={customScenarioText} onChange={(e) => setCustomScenarioText(e.target.value)} placeholder="Descreva o cenário personalizado aqui..." className="w-full bg-black border border-orange-500/30 rounded-xl p-3.5 text-sm outline-none min-h-[70px] text-slate-200" />
            )}
          </div>

          <div className="space-y-2.5 text-left">
            <label className="text-xs uppercase tracking-widest font-bold text-slate-400 flex items-center gap-2.5 px-1">
              <Smile className="w-4 h-4 text-yellow-400" /> Elementos Flutuantes 🎈
            </label>
            <select value={floatingElements} onChange={(e) => setFloatingElements(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3.5 text-sm outline-none text-slate-100 cursor-pointer">
              <option value="nenhum">Nenhum</option>
              <option value="Dinheiro / Moedas de Ouro voando">Dinheiro / Moedas 💸</option>
              <option value="Ícones de Likes, Corações e Redes Sociais 3D">Redes Sociais 👍</option>
              <option value="Corações Vermelhos e Rosa flutuando">Corações e Amor ❤️</option>
              <option value="Brilhos Mágicos e Estrelas Douradas">Brilhos e Estrelas ✨</option>
              <option value="Pétalas de Flores e Folhas Naturais">Flores e Natureza 🌸</option>
              <option value="Bolhas de Sabão Iridescentes">Bolhas de Sabão 🫧</option>
              <option value="custom">Outro (Descrever) ✍️</option>
            </select>
            {floatingElements === 'custom' && (
              <input value={customFloatingElements} onChange={(e) => setCustomFloatingElements(e.target.value)} placeholder="Ex: Notas musicais, Borboletas azuis..." className="w-full bg-black border border-yellow-500/30 rounded-xl p-3.5 text-sm outline-none text-slate-200 mt-2" />
            )}
          </div>

          <div className="space-y-2.5 text-left">
            <label className="text-xs uppercase tracking-widest font-bold text-slate-400 flex items-center gap-2.5 px-1"><Heart className="w-4 h-4 text-red-500" /> Produto / Personagem</label>
            <textarea value={productDescription} onChange={(e) => setProductDescription(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3.5 text-sm outline-none min-h-[70px] text-slate-200 transition-colors focus:border-purple-500 placeholder:text-slate-500" placeholder="Ex: Bruxinha com robe roxo..." />
          </div>

          <div className="space-y-2.5 text-left pt-2">
            <label className="text-xs uppercase tracking-widest font-bold text-pink-400 px-1 flex items-center gap-2.5">
              <Palette className="w-4 h-4" /> PALETA DE CORES (OPCIONAL)
            </label>
            <div 
              onClick={() => paletteInputRef.current.click()} 
              className="w-full bg-[#111] border border-dashed border-pink-500/40 hover:border-pink-500/80 rounded-xl p-5 cursor-pointer transition-all flex flex-col items-center justify-center gap-2.5"
            >
              <Palette className="w-6 h-6 text-pink-500" />
              <span className="text-xs font-bold text-slate-300 uppercase">Envie logo para extrair cores</span>
            </div>
            <input type="file" ref={paletteInputRef} onChange={handlePaletteUpload} className="hidden" accept="image/*" />
            
            {paletteColors.length > 0 && (
              <div className="flex gap-2.5 mt-3 justify-center">
                {paletteColors.map((color, idx) => (
                  <button 
                    key={idx} 
                    onClick={() => {
                      setVariations(prev => prev.map(v => ({ ...v, highlightColor: color })));
                    }}
                    className="w-9 h-9 rounded-full border-2 border-white/30 shadow-lg hover:scale-110 transition-transform"
                    style={{ backgroundColor: color }}
                    title={`Usar cor ${color} como destaque`}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2.5 text-left">
            <label className="text-xs uppercase tracking-widest font-bold text-slate-400 flex items-center gap-2.5 px-1"><Type className="w-4 h-4 text-white" /> Frase Principal</label>
            <textarea value={mainHeadline} onChange={(e) => setMainHeadline(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3.5 text-sm outline-none min-h-[70px] text-slate-200 focus:border-white placeholder:text-slate-500" placeholder="A IA vai resumir esta ideia..." />
          </div>
          
          <button onClick={() => fileInputRef.current.click()} className={`w-full flex items-center justify-center gap-2.5 p-4.5 border border-dashed rounded-2xl text-xs font-black uppercase transition-all ${originalBase64 ? 'border-green-500 text-green-400 bg-green-500/10' : 'border-slate-800 text-slate-300 hover:border-purple-500'}`}>
            {originalBase64 ? <CheckCircle2 size={18} /> : <Upload size={18} />} {originalBase64 ? 'FOTO CARREGADA' : 'CARREGAR A SUA FOTO'}
          </button>
          <input type="file" ref={fileInputRef} onChange={handleImageUpload} className="hidden" accept="image/*" />

          {(mode === 'carrossel' || mode === 'storytelling') && variations[0].caption && (
             <button onClick={() => setShowCaptionModal(variations[0].caption)} className="w-full py-4.5 rounded-2xl font-black text-xs uppercase tracking-widest text-white bg-blue-600/25 border border-blue-500/40 hover:bg-blue-600/35 transition-all flex items-center justify-center gap-2.5 shadow-xl">
                <FileText size={18} /> {mode === 'storytelling' ? 'VER ROTEIRO / LEGENDA' : 'VER LEGENDA DO CARROSSEL'}
             </button>
          )}

          <button onClick={generateCampaign} disabled={isLoading || !originalBase64} className={`w-full py-5 rounded-2xl font-black text-sm uppercase tracking-widest text-white shadow-2xl transition-all ${isLoading || !originalBase64 ? 'bg-slate-900 opacity-50 cursor-not-allowed' : 'bg-gradient-to-r from-orange-600 via-pink-600 to-purple-600 hover:scale-[1.02]'}`}>
            {isLoading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />} {isLoading ? 'A CRIAR MAGIA...' : `GERAR ${mode === 'storytelling' ? 'STORYTELLING' : 'ENSAIO'}`}
          </button>
        </section>

        <div className="mt-auto border-t border-slate-800 pt-6 space-y-3.5 text-center">
          <button onClick={downloadZip} disabled={!originalImage || isZipping} className={`w-full py-5 rounded-2xl font-black text-xs sm:text-sm uppercase transition-all flex items-center justify-center gap-3 ${originalImage && !isZipping ? 'bg-[#25D366] text-black hover:brightness-110 shadow-lg shadow-[#25D366]/20' : 'bg-slate-900 text-slate-700 opacity-50'}`}>
            {isZipping ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Archive className="w-5 h-5" />} Baixar Kit ZIP (Tudo)
          </button>
          {aiMessage && <div className="p-3.5 bg-purple-500/15 border border-purple-500/30 text-xs font-bold text-purple-300 uppercase rounded-xl animate-pulse text-center">{aiMessage}</div>}
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 bg-black p-6 overflow-y-auto flex flex-col items-center custom-scrollbar">
        <canvas ref={exportCanvasRef} style={{ display: 'none' }} />

        <div className="w-full max-w-7xl flex items-center justify-between mb-8 bg-[#0d0d0d] p-5 rounded-3xl border border-slate-800 shadow-2xl">
          <div className="flex items-center gap-3.5">
            <Monitor className="w-5 h-5 text-slate-400" />
            <span className="text-xs font-black text-slate-300 uppercase tracking-widest">Formato Visual:</span>
          </div>
          <div className="flex gap-2.5 bg-black p-1.5 rounded-2xl border border-slate-800">
            <button onClick={() => setPreviewRatio('9:16')} className={`flex items-center gap-2.5 px-7 py-3 rounded-xl text-xs font-black transition-all ${previewRatio === '9:16' ? 'bg-purple-600/25 text-purple-300' : 'text-slate-400 hover:text-slate-200'}`}><Smartphone size={16} /> STORY</button>
            <button onClick={() => setPreviewRatio('1:1')} className={`flex items-center gap-2.5 px-7 py-3 rounded-xl text-xs font-black transition-all ${previewRatio === '1:1' ? 'bg-orange-600/25 text-orange-300' : 'text-slate-400 hover:text-slate-200'}`}><Square size={16} /> FEED</button>
          </div>
        </div>

        <div className="w-full max-w-7xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-10 text-center">
          {variations.map((v, i) => (
            <div key={v.id} className="flex flex-col gap-6 text-center">
              <div className="flex flex-wrap items-center justify-between px-2 gap-2">
                <span className={`border border-slate-800 text-xs font-black px-4 py-2 rounded-full uppercase tracking-widest ${mode === 'storytelling' ? 'bg-orange-600/15 text-orange-300' : 'bg-[#0f0f0f] text-slate-300'}`}>
                  {mode === 'storytelling' ? 
                    ['1. Gancho', '2. Problema', '3. Virada', '4. Prova', '5. CTA'][i] || `Slide ${i+1}`
                  : (mode === 'carrossel' ? `Slide ${i + 1}` : `Opção V${i + 1}`)}
                </span>
                <div className="flex gap-2">
                  <button onClick={() => { setEditingIndex(i); setEditPrompt(''); setEditHeadline(''); setEditSubheadline(''); }} className="flex items-center gap-2 bg-purple-600/25 hover:bg-purple-600/35 text-purple-300 px-3.5 py-2 rounded-xl text-xs font-black border border-purple-500/40 transition-all">
                    <Edit3 size={14} /> REFAZER
                  </button>
                </div>
              </div>
              
              <div className={`relative w-full shadow-2xl border-[8px] border-[#0a0a0a] rounded-[2rem] overflow-hidden bg-[#050505] transition-all duration-500 ${previewRatio === '9:16' ? 'aspect-[9/16]' : 'aspect-square'}`}>
                <canvas ref={canvasRefs[i]} className="w-full h-full object-contain" />
                
                {mode === 'criativo' && v.caption && (
                  <button onClick={() => setShowCaptionModal(v.caption)} className="absolute top-4 right-4 bg-blue-600/85 backdrop-blur-md p-3.5 rounded-full shadow-2xl hover:scale-110 active:scale-95 transition-all text-white z-20">
                    <FileText size={20} />
                  </button>
                )}

                {editingIndex === i && (
                  <div className="absolute inset-0 bg-black/95 backdrop-blur-md p-6 flex flex-col justify-center gap-4 z-50 text-center">
                    <div className="flex items-center justify-between mb-2">
                       <span className="text-xs font-black uppercase text-purple-400 tracking-widest">Personalizar V{i+1}</span>
                       <button onClick={() => setEditingIndex(null)} className="text-slate-400 hover:text-white"><X size={22} /></button>
                    </div>
                    <div className="space-y-3.5 text-left">
                      <div className="relative"><TypeIcon className="absolute left-4 top-3.5 text-slate-500" size={16} /><input value={editHeadline} onChange={(e) => setEditHeadline(e.target.value)} placeholder="Novo Título..." className="w-full bg-[#111] border border-slate-800 rounded-xl p-3.5 pl-11 text-sm text-white outline-none focus:border-purple-500 placeholder:text-slate-500" /></div>
                      <div className="relative"><Edit3 className="absolute left-4 top-3.5 text-slate-500" size={16} /><input value={editSubheadline} onChange={(e) => setEditSubheadline(e.target.value)} placeholder="Novo Subtítulo (Use *destaque*)..." className="w-full bg-[#111] border border-slate-800 rounded-xl p-3.5 pl-11 text-sm text-white outline-none focus:border-purple-500 placeholder:text-slate-500" /></div>
                      <div className="relative"><Camera className="absolute left-4 top-3.5 text-slate-500" size={16} /><textarea value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)} placeholder="Nova pose ou cenário..." className="w-full bg-[#111] border border-slate-800 rounded-xl p-3.5 pl-11 text-sm text-white outline-none h-24 focus:border-purple-500 placeholder:text-slate-500 resize-none" /></div>
                    </div>
                    <button onClick={() => regenerateSpecific(i)} className="w-full bg-purple-600 py-4 rounded-xl text-xs font-black uppercase tracking-widest shadow-xl active:scale-95 transition-all mt-2">Aplicar Mudanças</button>
                  </div>
                )}
              </div>

              <div className="w-full">
                 {previewRatio === '9:16' ? (
                   <div className="w-full bg-[#0d0d0d] p-5 rounded-[2rem] border border-purple-500/25 shadow-xl space-y-3.5">
                      <div className="flex items-center justify-center gap-2 mb-1">
                         <Smartphone size={16} className="text-purple-400" />
                         <span className="text-xs font-black text-slate-200 uppercase tracking-[0.2em]">BAIXAR STORY</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                         <button onClick={() => handleIndividualDownload(i, 'story')} className="flex flex-col items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-[10px] font-black text-slate-100 py-3.5 rounded-xl border border-slate-800 transition-all active:scale-95">
                            <FileText size={14} className="text-purple-400" /> COM TEXTO
                         </button>
                         <button onClick={() => handleIndividualDownload(i, 'story_clean')} className="flex flex-col items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-[10px] font-black text-slate-100 py-3.5 rounded-xl border border-slate-800 transition-all active:scale-95 text-center">
                            <ImageIcon size={14} className="text-purple-400" /> SEM TEXTO
                         </button>
                      </div>
                   </div>
                 ) : (
                   <div className="w-full bg-[#0d0d0d] p-5 rounded-[2rem] border border-orange-500/25 shadow-xl space-y-3.5">
                      <div className="flex items-center justify-center gap-2 mb-1">
                         <Square size={16} className="text-orange-400" />
                         <span className="text-xs font-black text-slate-200 uppercase tracking-[0.2em]">BAIXAR FEED</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                         <button onClick={() => handleIndividualDownload(i, 'feed')} className="flex flex-col items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-[10px] font-black text-slate-100 py-3.5 rounded-xl border border-slate-800 transition-all active:scale-95">
                            <FileText size={14} className="text-orange-400" /> COM TEXTO
                         </button>
                         <button onClick={() => handleIndividualDownload(i, 'feed_clean')} className="flex flex-col items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-[10px] font-black text-slate-100 py-3.5 rounded-xl border border-slate-800 transition-all active:scale-95 text-center">
                            <ImageIcon size={14} className="text-orange-400" /> SEM TEXTO
                         </button>
                      </div>
                   </div>
                 )}
              </div>

              <div className="bg-[#0d0d0d] p-6 rounded-[2rem] border border-slate-800 shadow-xl space-y-5 text-center overflow-hidden">
                 <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <SlidersHorizontal className="w-4 h-4 text-purple-400" />
                      <span className="text-xs font-black text-slate-300 uppercase tracking-widest text-center">Ajustar</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <div className="flex items-center gap-2 bg-black border border-slate-800 rounded-xl px-2.5 py-1">
                         <span className="text-[10px] font-black text-slate-400 uppercase">BASE</span>
                         <input type="color" value={v.baseColor || '#ffffff'} onChange={(e) => updateIndividualControl(i, 'baseColor', e.target.value)} className="w-6 h-6 rounded-full overflow-hidden border-none p-0 cursor-pointer bg-transparent" />
                      </div>
                      <div className="flex items-center gap-2 bg-black border border-slate-800 rounded-xl px-2.5 py-1">
                         <span className="text-[10px] font-black text-slate-400 uppercase">DESTAQUE</span>
                         <input type="color" value={v.highlightColor || stylesConfig[currentStyle].titleColor} onChange={(e) => updateIndividualControl(i, 'highlightColor', e.target.value)} className="w-6 h-6 rounded-full overflow-hidden border-none p-0 cursor-pointer bg-transparent" />
                      </div>
                      <select value={v.font} onChange={(e) => updateIndividualControl(i, 'font', e.target.value)} className="bg-black border border-slate-800 rounded-xl text-xs px-3 py-1.5 text-slate-200 outline-none focus:border-pink-500 cursor-pointer max-w-full">{fontOptions.map(f => <option key={f.name} value={f.name}>{f.name}</option>)}</select>
                    </div>
                 </div>
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
                    <div className="space-y-2 text-left">
                       <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase"><span>Headline</span></div>
                       <input type="range" min="30" max="110" value={previewRatio === '9:16' ? v.story.hSize : v.feed.hSize} onChange={(e) => updateIndividualControl(i, 'hSize', parseInt(e.target.value))} className="w-full accent-purple-500 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer" />
                    </div>
                    <div className="space-y-2 text-left">
                       <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase"><span>Subtítulo</span></div>
                       <input type="range" min="15" max="80" value={previewRatio === '9:16' ? v.story.sSize : v.feed.sSize} onChange={(e) => updateIndividualControl(i, 'sSize', parseInt(e.target.value))} className="w-full accent-pink-500 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer" />
                    </div>
                    <div className="space-y-2 text-left">
                       <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase flex items-center justify-start gap-1"><ArrowUpDown className="w-3 h-3" /> <span>Posição</span></div>
                       <input type="range" min="5" max="85" step="1" value={(previewRatio === '9:16' ? v.story.yPos : v.feed.yPos) * 100} onChange={(e) => updateIndividualControl(i, 'yPos', parseInt(e.target.value)/100)} className="w-full accent-orange-500 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer" />
                    </div>
                    <div className="space-y-2 text-left">
                       <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase"><span>Espaço</span></div>
                       <input type="range" min="10" max="250" value={previewRatio === '9:16' ? v.story.spacing : v.feed.spacing} onChange={(e) => updateIndividualControl(i, 'spacing', parseInt(e.target.value))} className="w-full accent-blue-500 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer" />
                    </div>
                 </div>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* MODAL DE LEGENDA */}
      {showCaptionModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-lg z-[100] flex items-center justify-center p-6" onClick={() => setShowCaptionModal(null)}>
           <div className="bg-[#0d0d0d] border border-slate-800 w-full max-w-lg rounded-[2.5rem] p-8 shadow-2xl relative text-center" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-6">
                 <div className="flex items-center gap-2.5 text-blue-400 font-black uppercase text-xs tracking-widest text-center"><FileText size={20} /> Legenda Estratégica</div>
                 <button onClick={() => setShowCaptionModal(null)} className="text-slate-400 hover:text-white transition-colors"><X size={26} /></button>
              </div>
              <div className="bg-black border border-slate-800 rounded-2xl p-6 mb-6 max-h-[400px] overflow-y-auto custom-scrollbar text-base text-slate-200 leading-relaxed whitespace-pre-wrap text-left italic">
                 {showCaptionModal}
              </div>
              <button onClick={() => copyToClipboard(showCaptionModal)} className="w-full bg-white text-black font-black py-4 rounded-xl flex items-center justify-center gap-2.5 uppercase text-sm tracking-widest hover:bg-slate-200 transition-all active:scale-95 shadow-xl shadow-white/5">
                 <Copy size={18} /> COPIAR LEGENDA
              </button>
           </div>
        </div>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700;900&family=Montserrat:wght@400;700;900&family=Oswald:wght@400;700&family=Playfair+Display:wght@400;700;900&family=Poppins:wght@400;500;700;900&display=swap');
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: #050505; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #222; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #333; }
      `}</style>
    </div>
  );
}
