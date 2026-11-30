import React, { useState, useRef, useEffect } from 'react';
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
  BookOpen, // Ícone para Storytelling
  Briefcase, // Ícone para Nicho
  Target,    // Ícone para Objetivo
  Pipette,   // Ícone para Extrair Cores
  Smile      // Ícone para Elementos Flutuantes
} from 'lucide-react';

const apiKey = ""; // Chave fornecida pelo ambiente

// Função para retry com exponencial backoff para estabilidade da API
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

// Função auxiliar para converter RGB para Hex
const rgbToHex = (r, g, b) => '#' + [r, g, b].map(x => {
  const hex = parseInt(x).toString(16);
  return hex.length === 1 ? '0' + hex : hex;
}).join('');

export default function App() {
  // --- CARREGAMENTO DE JSZip ---
  useEffect(() => {
    if (!window.JSZip) {
      const script = document.createElement('script');
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
      document.head.appendChild(script);
    }
  }, []);

  // --- SISTEMA DE LOGIN ---
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState(false);
  const correctPassword = "VIP2026";
  const whatsappNumber = "5586995614665";

  const handleLogin = (e) => {
    e.preventDefault();
    if (passwordInput === correctPassword) {
      setIsLoggedIn(true);
      setLoginError(false);
    } else {
      setLoginError(true);
    }
  };

  // --- ESTADOS DA APLICAÇÃO ---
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
  
  // --- NOVOS ESTADOS: NICHO E OBJETIVO ---
  const [targetNiche, setTargetNiche] = useState('Fotografia com IA');
  const [customNiche, setCustomNiche] = useState('');
  const [campaignObjective, setCampaignObjective] = useState('Vender Ferramenta');
  const [customObjective, setCustomObjective] = useState('');

  // --- NOVO ESTADO: ELEMENTOS FLUTUANTES ---
  const [floatingElements, setFloatingElements] = useState('nenhum');
  const [customFloatingElements, setCustomFloatingElements] = useState('');

  // --- NOVO ESTADO: PALETA DE CORES ---
  const [paletteColors, setPaletteColors] = useState([]);
  const [paletteImageName, setPaletteImageName] = useState('');

  const initialSettings = { hSize: 65, sSize: 28, spacing: 30, yPos: 0.15 };
  
  // Inicialização com highlightColor e baseColor para controle manual de cores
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

  // Refs para até 5 canvas (caso use storytelling)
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

  // --- NOVA FUNÇÃO DE EXTRAÇÃO DE PALETA ---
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
    canvas.width = 100; // Resize pequeno para performance
    canvas.height = 100;
    ctx.drawImage(img, 0, 0, 100, 100);
    const imageData = ctx.getImageData(0, 0, 100, 100).data;
    const colorCount = {};
    
    for (let i = 0; i < imageData.length; i += 4) {
      const r = imageData[i];
      const g = imageData[i+1];
      const b = imageData[i+2];
      const a = imageData[i+3];
      
      if (a < 128) continue; // Ignora transparentes

      // Quantização (agrupa cores similares)
      const round = (v) => Math.round(v / 40) * 40;
      const key = `${round(r)},${round(g)},${round(b)}`;
      
      if (!colorCount[key]) colorCount[key] = { count: 0, r, g, b };
      colorCount[key].count++;
    }

    const sortedColors = Object.values(colorCount)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5) // Pega top 5
      .map(c => rgbToHex(c.r, c.g, c.b));

    setPaletteColors(sortedColors);
    
    // Aplica automaticamente a cor mais relevante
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

  // --- FUNÇÃO PARA DESENHAR TEXTO COM DESTAQUE (RICH TEXT) ---
  const drawRichText = (ctx, text, x, y, maxWidth, lineHeight, defaultColor, highlightColor) => {
    if (!text) return 0;
    
    // IMPORTANTE: Forçar alinhamento à esquerda para cálculo manual de posição
    const originalTextAlign = ctx.textAlign;
    ctx.textAlign = 'left';

    // 1. Parse: Separar texto normal de destaques entre *asteriscos*
    const segments = text.split(/(\*[^*]+\*)/g); // Regex para capturar *palavra*
    const words = [];

    segments.forEach(seg => {
      const isHighlight = seg.startsWith('*') && seg.endsWith('*');
      const cleanText = isHighlight ? seg.slice(1, -1) : seg;
      // Divide por espaços mantendo a estrutura
      const splitWords = cleanText.split(' ');
      splitWords.forEach((w, i) => {
        if (w.length > 0) {
           words.push({ text: w, highlight: isHighlight });
        }
      });
    });

    // 2. Quebra de Linha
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

    // 3. Desenhar Linha a Linha (Centralizado)
    let currentY = y;
    
    lines.forEach((line) => {
      // Calcular largura total da linha para centralizar
      let lineWidth = 0;
      line.forEach((w, i) => {
        lineWidth += ctx.measureText(w.text).width;
        if (i < line.length - 1) lineWidth += ctx.measureText(' ').width;
      });

      let currentX = x - (lineWidth / 2); // Ponto de partida X para centralizar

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

    // Restaurar alinhamento original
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
      // Usa a cor escolhida manualmente OU a do estilo padrão
      const highlightColor = data.highlightColor || stylesConfig[currentStyle].titleColor || '#ffffff';
      const baseColor = data.baseColor || '#ffffff';

      // --- FRASE PRINCIPAL ---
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
        highlightColor // Cor destaque personalizada
      );
      
      // --- SUBTÍTULO (A NARRATIVA) ---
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
        highlightColor // Cor destaque personalizada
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
      
      // Captura o nicho, objetivo e elementos flutuantes
      const nichePrompt = targetNiche === 'Outro (Personalizar)' ? customNiche : targetNiche;
      const objectivePrompt = campaignObjective === 'Personalizado' ? customObjective : campaignObjective;
      const floatPromptRaw = floatingElements === 'custom' ? customFloatingElements : (floatingElements === 'nenhum' ? '' : floatingElements);
      const floatPrompt = floatPromptRaw ? ` INSTRUÇÃO ESPECIAL: Adicione elementos flutuantes 3D de (${floatPromptRaw}) voando ao redor ou interagindo com o sujeito de forma mágica e dinâmica.` : '';
      
      // Inclui as cores da paleta no prompt se existirem
      const palettePrompt = paletteColors.length > 0 ? ` IMPORTANTE: Use as cores da marca (${paletteColors.join(', ')}) nas roupas, elementos, luzes ou cenário.` : '';

      let systemPrompt = '';
      let slideCount = 4;

      if (mode === 'storytelling') {
        slideCount = 5;
        // Prompt atualizado para ELIMINAR rótulos e usar destaques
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
      
      const textRes = await fetchWithRetry(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
        fetchWithRetry(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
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
          highlightColor: paletteColors[0] || null, // Usa cor da paleta se existir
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
      
      const res = await fetchWithRetry(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center p-6 font-sans">
        <div className="w-full max-w-md bg-[#0d0d0d] border border-slate-800 rounded-[2.5rem] p-10 shadow-2xl flex flex-col items-center text-center">
          <div className="bg-gradient-to-br from-purple-500 via-pink-500 to-orange-600 p-4 rounded-3xl mb-6 shadow-xl"><Lock className="w-8 h-8 text-white" /></div>
          <h1 className="text-xl font-black bg-gradient-to-r from-orange-400 via-pink-400 to-purple-400 bg-clip-text text-transparent uppercase tracking-tighter mb-8 leading-tight">BEM VINDO A <br/> FÁBRICA DE CRIATIVOS</h1>
          <form onSubmit={handleLogin} className="w-full space-y-4">
            <div className="relative w-full text-center">
              <input type={showPassword ? "text" : "password"} placeholder="Digite a palavra-passe" value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} className={`w-full bg-black border ${loginError ? 'border-red-500' : 'border-slate-800'} rounded-2xl p-4 pr-12 text-center text-white outline-none focus:border-purple-500 transition-all placeholder:text-slate-700`} />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-pink-500 transition-colors">{showPassword ? <EyeOff size={20} /> : <Eye size={20} />}</button>
            </div>
            {loginError && <p className="text-red-500 text-[10px] text-center font-bold uppercase">Senha incorreta.</p>}
            <button type="submit" className="w-full bg-white text-black font-black py-4 rounded-2xl uppercase tracking-widest text-xs hover:bg-slate-200 transition-all active:scale-95 shadow-lg shadow-white/5">Entrar</button>
          </form>
          <div className="mt-10 pt-6 border-t border-slate-800 w-full flex flex-col items-center">
            <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[#25D366] font-black uppercase text-[10px] tracking-widest hover:brightness-110 transition-all"><MessageCircle className="w-4 h-4" /> Clique aqui se não tiver senha</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-slate-200 flex flex-col lg:flex-row font-sans selection:bg-purple-500 overflow-hidden">
      {/* SIDEBAR */}
      <aside className="w-full lg:w-[460px] bg-[#090909] border-r border-slate-800 p-6 flex flex-col gap-5 overflow-y-auto h-screen custom-scrollbar shrink-0">
        <header className="flex items-center gap-3 mb-2 justify-center lg:justify-start text-center">
          <div className="bg-gradient-to-br from-purple-500 via-pink-500 to-orange-600 p-2.5 rounded-2xl shadow-xl"><Zap className="w-6 h-6 text-white" /></div>
          <h1 className="text-xl font-black bg-gradient-to-r from-orange-400 via-pink-400 to-purple-400 bg-clip-text text-transparent uppercase tracking-tighter leading-none text-left">FÁBRICA DE CRIATIVOS</h1>
        </header>

        <section className="space-y-4">
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest font-bold text-slate-500 px-1 flex items-center justify-center lg:justify-start gap-2"><Layout className="w-3 h-3 text-blue-500" /> Modo de Geração</label>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => setMode('criativo')} className={`py-3 rounded-xl text-[10px] font-black uppercase border transition-all ${mode === 'criativo' ? 'bg-purple-600/20 border-purple-500 text-purple-400' : 'bg-[#111] border-slate-800 text-slate-600 hover:border-slate-600'}`}>Único</button>
              <button onClick={() => setMode('carrossel')} className={`py-3 rounded-xl text-[10px] font-black uppercase border transition-all ${mode === 'carrossel' ? 'bg-pink-600/20 border-pink-500 text-pink-400' : 'bg-[#111] border-slate-800 text-slate-600 hover:border-slate-600'}`}>Carrossel</button>
              <button onClick={() => setMode('storytelling')} className={`py-3 rounded-xl text-[9px] font-black uppercase border transition-all flex items-center justify-center gap-1 ${mode === 'storytelling' ? 'bg-orange-600/20 border-orange-500 text-orange-400' : 'bg-[#111] border-slate-800 text-slate-600 hover:border-slate-600'}`}><BookOpen size={12} /> StoryTelling</button>
            </div>
            {mode === 'storytelling' && <p className="text-[9px] text-orange-400/80 px-1 pt-1 font-bold">✨ Cria narrativa automática de 5 slides (Gancho → Problema → Solução → Prova → CTA)</p>}
          </div>

          {/* --- NOVOS SELETORES: NICHO E OBJETIVO --- */}
          <div className="grid grid-cols-1 gap-4 pt-2">
            <div className="space-y-2 text-left">
              <label className="text-[10px] uppercase tracking-widest font-bold text-slate-500 flex items-center gap-2 px-1">
                <Briefcase className="w-3 h-3 text-blue-400" /> Nicho
              </label>
              <select value={targetNiche} onChange={(e) => setTargetNiche(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3 text-xs outline-none text-slate-200 cursor-pointer">
                <option value="Fotografia com IA">Fotografia com IA</option>
                <option value="Moda & Roupas">Moda & Roupas</option>
                <option value="Dropshipping">Dropshipping</option>
                <option value="Infoproduto/SaaS">Infoproduto/SaaS</option>
                <option value="Costura Criativa">Costura Criativa</option>
                <option value="Outro (Personalizar)">Outro (Personalizar)</option>
              </select>
              {targetNiche === 'Outro (Personalizar)' && (
                <input value={customNiche} onChange={(e) => setCustomNiche(e.target.value)} placeholder="Digite seu nicho..." className="w-full bg-black border border-blue-500/30 rounded-xl p-3 text-xs outline-none text-slate-300 mt-2" />
              )}
            </div>

            <div className="space-y-2 text-left">
              <label className="text-[10px] uppercase tracking-widest font-bold text-slate-500 flex items-center gap-2 px-1">
                <Target className="w-3 h-3 text-red-400" /> Objetivo
              </label>
              <select value={campaignObjective} onChange={(e) => setCampaignObjective(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3 text-xs outline-none text-slate-200 cursor-pointer">
                <option value="Vender Ferramenta">Vender Ferramenta</option>
                <option value="Viralizar">Viralizar</option>
                <option value="Autoridade">Autoridade</option>
                <option value="Engajar">Engajar</option>
                <option value="Personalizado">Personalizado</option>
              </select>
              {campaignObjective === 'Personalizado' && (
                <input value={customObjective} onChange={(e) => setCustomObjective(e.target.value)} placeholder="Digite seu objetivo..." className="w-full bg-black border border-red-500/30 rounded-xl p-3 text-xs outline-none text-slate-300 mt-2" />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 pt-2">
            <div className="space-y-2 text-left">
              <label className="text-[10px] uppercase tracking-widest font-bold text-slate-500 inline mr-2 px-1">Filtro de Magia</label>
              <select value={currentStyle} onChange={(e) => setCurrentStyle(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3 text-xs outline-none text-slate-200 cursor-pointer">
                {Object.entries(stylesConfig).map(([key, config]) => <option key={key} value={key}>{config.label}</option>)}
              </select>
              {currentStyle === 'custom' && (
                <textarea value={customStyleText} onChange={(e) => setCustomStyleText(e.target.value)} placeholder="Descreva o estilo/filtro personalizado aqui (ex: Cyberpunk, Aquarela, Desenho 3D)..." className="w-full bg-black border border-purple-500/30 rounded-xl p-3 text-xs outline-none min-h-[60px] text-slate-300 mt-2" />
              )}
            </div>
            
            <div className="space-y-2 text-left">
              <label className="text-[10px] uppercase tracking-widest font-bold text-slate-500 inline mr-2 px-1">Cenário Criativo</label>
              <select value={creativeScenario} onChange={(e) => setCreativeScenario(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3 text-xs outline-none text-slate-200 cursor-pointer text-balance">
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
                <optgroup label="🌸 Femininos">
                  <option value="floral">Floral delicado</option>
                  <option value="pastel">Tons pastel suaves</option>
                  <option value="romantico">Estilo romântico</option>
                  <option value="feminino">Ambiente feminino</option>
                </optgroup>
                <optgroup label="🌈 Criativos">
                  <option value="colorido">Fundo colorido vibrante</option>
                  <option value="instagram">Estilo Instagram</option>
                  <option value="flat_lay">Flat lay de design</option>
                </optgroup>
                <optgroup label="👶 Infantis">
                  <option value="ludico">Infantil lúdico</option>
                  <option value="pastel_infantil">Fundo pastel infantil</option>
                  <option value="magico">Tema mágico</option>
                </optgroup>
                <optgroup label=" Minimalistas">
                  <option value="branco">Fundo branco estúdio</option>
                  <option value="bege">Fundo bege clean</option>
                </optgroup>
              </select>
            </div>
            {creativeScenario === 'custom' && (
              <textarea value={customScenarioText} onChange={(e) => setCustomScenarioText(e.target.value)} placeholder="Descreva o cenário personalizado aqui..." className="w-full bg-black border border-orange-500/30 rounded-xl p-3 text-xs outline-none min-h-[60px] text-slate-300" />
            )}
          </div>

          {/* --- NOVA SEÇÃO: ELEMENTOS FLUTUANTES --- */}
          <div className="space-y-2 text-left">
            <label className="text-[10px] uppercase tracking-widest font-bold text-slate-500 flex items-center gap-2 px-1">
              <Smile className="w-3 h-3 text-yellow-400" /> Elementos Flutuantes 🎈
            </label>
            <select value={floatingElements} onChange={(e) => setFloatingElements(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3 text-xs outline-none text-slate-200 cursor-pointer">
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
              <input value={customFloatingElements} onChange={(e) => setCustomFloatingElements(e.target.value)} placeholder="Ex: Notas musicais, Borboletas azuis..." className="w-full bg-black border border-yellow-500/30 rounded-xl p-3 text-xs outline-none text-slate-300 mt-2" />
            )}
          </div>

          <div className="space-y-2 text-left">
            <label className="text-[10px] uppercase tracking-widest font-bold text-slate-500 flex items-center gap-2 px-1"><Heart className="w-3 h-3 text-red-500" /> Produto / Personagem</label>
            <textarea value={productDescription} onChange={(e) => setProductDescription(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3 text-xs outline-none min-h-[60px] text-slate-300 transition-colors focus:border-purple-500 placeholder:text-slate-600" placeholder="Ex: Bruxinha com robe roxo e chapéu estrelado..." />
          </div>

          {/* --- SEÇÃO: PALETA DE CORES (OPCIONAL) --- */}
          <div className="space-y-2 text-left pt-2">
            <label className="text-[10px] uppercase tracking-widest font-bold text-pink-400 px-1 flex items-center gap-2">
              <Palette className="w-3 h-3" /> PALETA DE CORES (OPCIONAL)
            </label>
            <div 
              onClick={() => paletteInputRef.current.click()} 
              className="w-full bg-[#111] border border-dashed border-pink-500/30 hover:border-pink-500/60 rounded-xl p-4 cursor-pointer transition-all flex flex-col items-center justify-center gap-2"
            >
              <Palette className="w-5 h-5 text-pink-500" />
              <span className="text-[9px] font-bold text-slate-500 uppercase">Envie logo para extrair cores</span>
            </div>
            <input type="file" ref={paletteInputRef} onChange={handlePaletteUpload} className="hidden" accept="image/*" />
            
            {paletteColors.length > 0 && (
              <div className="flex gap-2 mt-2 justify-center">
                {paletteColors.map((color, idx) => (
                  <button 
                    key={idx} 
                    onClick={() => {
                      setVariations(prev => prev.map(v => ({ ...v, highlightColor: color })));
                    }}
                    className="w-8 h-8 rounded-full border border-white/20 shadow-lg hover:scale-110 transition-transform"
                    style={{ backgroundColor: color }}
                    title={`Usar cor ${color} como destaque`}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 text-left">
            <label className="text-[10px] uppercase tracking-widest font-bold text-slate-500 flex items-center gap-2 px-1"><Type className="w-3 h-3 text-white" /> Frase Principal</label>
            <textarea value={mainHeadline} onChange={(e) => setMainHeadline(e.target.value)} className="w-full bg-[#111] border border-slate-800 rounded-xl p-3 text-xs outline-none min-h-[60px] text-slate-300 focus:border-white placeholder:text-slate-600" placeholder="A IA vai resumir esta ideia em frases magnéticas..." />
          </div>
          
          <button onClick={() => fileInputRef.current.click()} className={`w-full flex items-center justify-center gap-2 p-4 border border-dashed rounded-2xl text-[10px] font-black uppercase transition-all ${originalBase64 ? 'border-green-500 text-green-500 bg-green-500/5' : 'border-slate-800 text-slate-400 hover:border-purple-500'}`}>
            {originalBase64 ? <CheckCircle2 size={16} /> : <Upload size={16} />} {originalBase64 ? 'FOTO CARREGADA' : 'CARREGAR A SUA FOTO'}
          </button>
          <input type="file" ref={fileInputRef} onChange={handleImageUpload} className="hidden" accept="image/*" />

          {/* BOTÃO DA LEGENDA/ROTEIRO PARA CARROSSEL E STORYTELLING */}
          {(mode === 'carrossel' || mode === 'storytelling') && variations[0].caption && (
             <button onClick={() => setShowCaptionModal(variations[0].caption)} className="w-full py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest text-white bg-blue-600/20 border border-blue-500/30 hover:bg-blue-600/30 transition-all flex items-center justify-center gap-2 shadow-xl shadow-blue-900/10">
                <FileText size={16} /> {mode === 'storytelling' ? 'VER ROTEIRO / LEGENDA' : 'VER LEGENDA DO CARROSSEL'}
             </button>
          )}

          <button onClick={generateCampaign} disabled={isLoading || !originalBase64} className={`w-full py-5 rounded-2xl font-black text-xs uppercase tracking-widest text-white shadow-2xl transition-all ${isLoading || !originalBase64 ? 'bg-slate-900 opacity-50 cursor-not-allowed' : 'bg-gradient-to-r from-orange-600 via-pink-600 to-purple-600 hover:scale-[1.02]'}`}>
            {isLoading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />} {isLoading ? 'A CRIAR MAGIA...' : `GERAR ${mode === 'storytelling' ? 'STORYTELLING' : 'ENSAIO'}`}
          </button>
        </section>

        <div className="mt-auto border-t border-slate-800 pt-6 space-y-3 text-center">
          <button onClick={downloadZip} disabled={!originalImage || isZipping} className={`w-full py-5 rounded-2xl font-black text-xs uppercase transition-all flex items-center justify-center gap-3 ${originalImage && !isZipping ? 'bg-[#25D366] text-black hover:brightness-110 shadow-lg shadow-[#25D366]/20' : 'bg-slate-900 text-slate-700 opacity-50'}`}>
            {isZipping ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Archive className="w-4 h-4" />} Baixar Kit ZIP (Tudo)
          </button>
          {aiMessage && <div className="p-3 bg-purple-500/10 border border-purple-500/20 text-[9px] font-bold text-purple-400 uppercase rounded-xl animate-pulse text-center">{aiMessage}</div>}
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 bg-black p-6 overflow-y-auto flex flex-col items-center custom-scrollbar">
        <canvas ref={exportCanvasRef} style={{ display: 'none' }} />

        <div className="w-full max-w-7xl flex items-center justify-between mb-8 bg-[#0d0d0d] p-4 rounded-3xl border border-slate-800 shadow-2xl">
          <div className="flex items-center gap-3">
            <Monitor className="w-4 h-4 text-slate-500" />
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Formato Visual:</span>
          </div>
          <div className="flex gap-2 bg-black p-1 rounded-2xl border border-slate-800">
            <button onClick={() => setPreviewRatio('9:16')} className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-[10px] font-black transition-all ${previewRatio === '9:16' ? 'bg-purple-600/20 text-purple-400' : 'text-slate-600 hover:text-slate-400'}`}><Smartphone size={14} /> STORY</button>
            <button onClick={() => setPreviewRatio('1:1')} className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-[10px] font-black transition-all ${previewRatio === '1:1' ? 'bg-orange-600/20 text-orange-400' : 'text-slate-600 hover:text-slate-400'}`}><Square size={14} /> FEED</button>
          </div>
        </div>

        <div className="w-full max-w-7xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-10 text-center">
          {variations.map((v, i) => (
            <div key={v.id} className="flex flex-col gap-6 text-center">
              <div className="flex flex-wrap items-center justify-between px-2 gap-2">
                <span className={`border border-slate-800 text-[9px] font-black px-3 py-1.5 rounded-full uppercase tracking-widest ${mode === 'storytelling' ? 'bg-orange-600/10 text-orange-400' : 'bg-[#0f0f0f] text-slate-500'}`}>
                  {mode === 'storytelling' ? 
                    ['1. Gancho', '2. Problema', '3. Virada', '4. Prova', '5. CTA'][i] || `Slide ${i+1}`
                  : (mode === 'carrossel' ? `Slide ${i + 1}` : `Opção V${i + 1}`)}
                </span>
                <div className="flex gap-2">
                  <button onClick={() => { setEditingIndex(i); setEditPrompt(''); setEditHeadline(''); setEditSubheadline(''); }} className="flex items-center gap-2 bg-purple-600/20 hover:bg-purple-600/30 text-purple-400 px-3 py-1.5 rounded-xl text-[9px] font-black border border-purple-500/30 transition-all">
                    <Edit3 size={12} /> REFAZER
                  </button>
                </div>
              </div>
              
              <div className={`relative w-full shadow-2xl border-[8px] border-[#0a0a0a] rounded-[2rem] overflow-hidden bg-[#050505] transition-all duration-500 ${previewRatio === '9:16' ? 'aspect-[9/16]' : 'aspect-square'}`}>
                <canvas ref={canvasRefs[i]} className="w-full h-full object-contain" />
                
                {/* BOTÃO LEGENDA INDIVIDUAL (SÓ MODO ÚNICO) */}
                {mode === 'criativo' && v.caption && (
                  <button onClick={() => setShowCaptionModal(v.caption)} className="absolute top-4 right-4 bg-blue-600/80 backdrop-blur-md p-3 rounded-full shadow-2xl hover:scale-110 active:scale-95 transition-all text-white z-20">
                    <FileText size={18} />
                  </button>
                )}

                {/* MODAL DE REFAZER */}
                {editingIndex === i && (
                  <div className="absolute inset-0 bg-black/95 backdrop-blur-md p-6 flex flex-col justify-center gap-3 z-50 text-center">
                    <div className="flex items-center justify-between mb-2">
                       <span className="text-[10px] font-black uppercase text-purple-400 tracking-widest">Personalizar V{i+1}</span>
                       <button onClick={() => setEditingIndex(null)} className="text-slate-500 hover:text-white"><X size={20} /></button>
                    </div>
                    <div className="space-y-3 text-left">
                      <div className="relative"><TypeIcon className="absolute left-4 top-3 text-slate-600" size={14} /><input value={editHeadline} onChange={(e) => setEditHeadline(e.target.value)} placeholder="Novo Título..." className="w-full bg-[#111] border border-slate-800 rounded-xl p-3 pl-10 text-xs text-white outline-none focus:border-purple-500 placeholder:text-slate-600" /></div>
                      <div className="relative"><Edit3 className="absolute left-4 top-3 text-slate-600" size={14} /><input value={editSubheadline} onChange={(e) => setEditSubheadline(e.target.value)} placeholder="Novo Subtítulo (Use *destaque*)..." className="w-full bg-[#111] border border-slate-800 rounded-xl p-3 pl-10 text-xs text-white outline-none focus:border-purple-500 placeholder:text-slate-600" /></div>
                      <div className="relative"><Camera className="absolute left-4 top-3 text-slate-600" size={14} /><textarea value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)} placeholder="Nova pose ou cenário..." className="w-full bg-[#111] border border-slate-800 rounded-xl p-3 pl-10 text-xs text-white outline-none h-20 focus:border-purple-500 placeholder:text-slate-600 resize-none" /></div>
                    </div>
                    <button onClick={() => regenerateSpecific(i)} className="w-full bg-purple-600 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl active:scale-95 transition-all mt-2">Aplicar Mudanças</button>
                  </div>
                )}
              </div>

              {/* DOWNLOADS INTELIGENTES (MOSTRA APENAS O FORMATO ATIVO) */}
              <div className="w-full">
                 {previewRatio === '9:16' ? (
                   /* STORY - SÓ APARECE SE O PREVIEW FOR 9:16 */
                   <div className="w-full bg-[#0d0d0d] p-4 rounded-[2rem] border border-purple-500/20 shadow-xl space-y-3">
                      <div className="flex items-center justify-center gap-2 mb-1">
                         <Smartphone size={14} className="text-purple-500" />
                         <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">BAIXAR STORY</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                         <button onClick={() => handleIndividualDownload(i, 'story')} className="flex flex-col items-center justify-center gap-1 bg-slate-900 hover:bg-slate-800 text-[8px] font-black text-slate-200 py-3 rounded-xl border border-slate-800 transition-all active:scale-95">
                            <FileText size={12} className="text-purple-400" /> COM TEXTO
                         </button>
                         <button onClick={() => handleIndividualDownload(i, 'story_clean')} className="flex flex-col items-center justify-center gap-1 bg-slate-900 hover:bg-slate-800 text-[8px] font-black text-slate-200 py-3 rounded-xl border border-slate-800 transition-all active:scale-95 text-center">
                            <ImageIcon size={12} className="text-purple-400" /> SEM TEXTO
                         </button>
                      </div>
                   </div>
                 ) : (
                   /* FEED - SÓ APARECE SE O PREVIEW FOR 1:1 */
                   <div className="w-full bg-[#0d0d0d] p-4 rounded-[2rem] border border-orange-500/20 shadow-xl space-y-3">
                      <div className="flex items-center justify-center gap-2 mb-1">
                         <Square size={14} className="text-orange-500" />
                         <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">BAIXAR FEED</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                         <button onClick={() => handleIndividualDownload(i, 'feed')} className="flex flex-col items-center justify-center gap-1 bg-slate-900 hover:bg-slate-800 text-[8px] font-black text-slate-200 py-3 rounded-xl border border-slate-800 transition-all active:scale-95">
                            <FileText size={12} className="text-orange-400" /> COM TEXTO
                         </button>
                         <button onClick={() => handleIndividualDownload(i, 'feed_clean')} className="flex flex-col items-center justify-center gap-1 bg-slate-900 hover:bg-slate-800 text-[8px] font-black text-slate-200 py-3 rounded-xl border border-slate-800 transition-all active:scale-95 text-center">
                            <ImageIcon size={12} className="text-orange-400" /> SEM TEXTO
                         </button>
                      </div>
                   </div>
                 )}
              </div>

              {/* PAINEL DE AJUSTES */}
              <div className="bg-[#0d0d0d] p-5 rounded-[2rem] border border-slate-800 shadow-xl space-y-5 text-center">
                 <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className="w-3 h-3 text-purple-500" />
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Ajustar</span>
                    </div>
                    <div className="flex gap-2">
                      <div className="flex items-center gap-2 bg-black border border-slate-800 rounded-lg px-2">
                         <span className="text-[8px] font-black text-slate-500 uppercase">BASE</span>
                         <input type="color" value={v.baseColor || '#ffffff'} onChange={(e) => updateIndividualControl(i, 'baseColor', e.target.value)} className="w-5 h-5 rounded-full overflow-hidden border-none p-0 cursor-pointer bg-transparent" />
                      </div>
                      <div className="flex items-center gap-2 bg-black border border-slate-800 rounded-lg px-2">
                         <span className="text-[8px] font-black text-slate-500 uppercase">DESTAQUE</span>
                         <input type="color" value={v.highlightColor || stylesConfig[currentStyle].titleColor} onChange={(e) => updateIndividualControl(i, 'highlightColor', e.target.value)} className="w-5 h-5 rounded-full overflow-hidden border-none p-0 cursor-pointer bg-transparent" />
                      </div>
                      <select value={v.font} onChange={(e) => updateIndividualControl(i, 'font', e.target.value)} className="bg-black border border-slate-800 rounded-lg text-[9px] px-2 py-1 text-slate-300 outline-none focus:border-pink-500 cursor-pointer">{fontOptions.map(f => <option key={f.name} value={f.name}>{f.name}</option>)}</select>
                    </div>
                 </div>
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
                    <div className="space-y-2 text-left">
                       <div className="flex justify-between text-[8px] font-black text-slate-500 uppercase"><span>Headline</span></div>
                       <input type="range" min="30" max="110" value={previewRatio === '9:16' ? v.story.hSize : v.feed.hSize} onChange={(e) => updateIndividualControl(i, 'hSize', parseInt(e.target.value))} className="w-full accent-purple-500 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer" />
                    </div>
                    <div className="space-y-2 text-left">
                       <div className="flex justify-between text-[8px] font-black text-slate-500 uppercase"><span>Subtítulo</span></div>
                       <input type="range" min="15" max="80" value={previewRatio === '9:16' ? v.story.sSize : v.feed.sSize} onChange={(e) => updateIndividualControl(i, 'sSize', parseInt(e.target.value))} className="w-full accent-pink-500 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer" />
                    </div>
                    <div className="space-y-2 text-left">
                       <div className="flex justify-between text-[8px] font-black text-slate-500 uppercase flex items-center justify-start gap-1"><ArrowUpDown className="w-2 h-2" /> <span>Posição</span></div>
                       <input type="range" min="5" max="85" step="1" value={(previewRatio === '9:16' ? v.story.yPos : v.feed.yPos) * 100} onChange={(e) => updateIndividualControl(i, 'yPos', parseInt(e.target.value)/100)} className="w-full accent-orange-500 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer" />
                    </div>
                    <div className="space-y-2 text-left">
                       <div className="flex justify-between text-[8px] font-black text-slate-500 uppercase"><span>Espaço</span></div>
                       <input type="range" min="10" max="250" value={previewRatio === '9:16' ? v.story.spacing : v.feed.spacing} onChange={(e) => updateIndividualControl(i, 'spacing', parseInt(e.target.value))} className="w-full accent-blue-500 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer" />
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
                 <div className="flex items-center gap-2 text-blue-400 font-black uppercase text-[10px] tracking-widest text-center"><FileText size={18} /> Legenda Estratégica</div>
                 <button onClick={() => setShowCaptionModal(null)} className="text-slate-500 hover:text-white transition-colors"><X size={24} /></button>
              </div>
              <div className="bg-black border border-slate-800 rounded-2xl p-6 mb-6 max-h-[400px] overflow-y-auto custom-scrollbar text-sm text-slate-300 leading-relaxed whitespace-pre-wrap text-left italic">
                 {showCaptionModal}
              </div>
              <button onClick={() => copyToClipboard(showCaptionModal)} className="w-full bg-white text-black font-black py-4 rounded-xl flex items-center justify-center gap-2 uppercase text-xs tracking-widest hover:bg-slate-200 transition-all active:scale-95 shadow-xl shadow-white/5">
                 <Copy size={16} /> COPIAR LEGENDA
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