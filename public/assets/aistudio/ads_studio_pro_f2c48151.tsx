import React, { useState, useRef, useEffect } from 'react';
import { Upload, Download, Camera, Wand2, Layout, Smartphone, AlertCircle, Loader2, FileText, Sparkles, Type, Move, HelpCircle, Target, Zap, CheckCircle, MessageSquare, Baby, Users, User, Eye, EyeOff } from 'lucide-react';

const API_KEY = ""; // A chave é injetada pelo ambiente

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
  },
  'Manuscrito / Delicado': {
    linha1: { font: '400 48px "Great Vibes", cursive', color: '#FFFFFF', shadow: 8, uppercase: false },
    linha2: { font: '400 120px "Great Vibes", cursive', color: '#E2B753', stroke: 'transparent', shadow: 12, uppercase: false },
    linha3: { font: '300 24px "Montserrat", sans-serif', color: '#FFFFFF', shadow: 8, uppercase: true, letterSpacing: 2 },
    align: 'center'
  },
  'Urbano / Impacto': {
    linha1: { font: '400 40px "Bebas Neue", sans-serif', color: '#FFFFFF', shadow: 10, uppercase: true, letterSpacing: 2 },
    linha2: { font: '400 150px "Bebas Neue", sans-serif', color: '#FF3366', stroke: 'transparent', shadow: 15, uppercase: true },
    linha3: { font: '600 28px "Montserrat", sans-serif', color: '#FFFFFF', shadow: 10, uppercase: true },
    align: 'center'
  },
  'Minimalista / Clean': {
    linha1: { font: '300 32px "Poppins", sans-serif', color: '#FFFFFF', shadow: 5, uppercase: false },
    linha2: { font: '800 110px "Poppins", sans-serif', color: '#FFFFFF', stroke: 'transparent', shadow: 10, uppercase: true },
    linha3: { font: '300 24px "Poppins", sans-serif', color: '#A0A0A0', shadow: 5, uppercase: false, letterSpacing: 4 },
    align: 'center'
  }
};

const CTA_SUGGESTIONS = [
  "LINK NA BIO",
  "COMENTA BOLSA",
  "SAIBA MAIS",
  "QUERO O MEU",
  "COMENTA EU QUERO",
  "ÚLTIMAS PEÇAS"
];

export default function App() {
  const [image, setImage] = useState(null); 
  const [imageBase64, setImageBase64] = useState(null);
  const [mimeType, setMimeType] = useState(null);
  
  const [productDescription, setProductDescription] = useState('');
  const [postObjective, setPostObjective] = useState('Vendas / Conversão');
  const [customObjective, setCustomObjective] = useState('');
  const [postNiche, setPostNiche] = useState('Costura Criativa');
  const [customNiche, setCustomNiche] = useState('');
  const [postStyle, setPostStyle] = useState('Luxo / Elegante');
  const [customStyle, setCustomStyle] = useState('');
  const [format, setFormat] = useState('story');
  
  const [status, setStatus] = useState('idle'); 
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  
  const [editorCards, setEditorCards] = useState([]);
  const [imagesLoaded, setImagesLoaded] = useState(false);
  
  const canvasRefs = useRef([]);
  const loadedImagesRef = useRef([]); 
  const hitBoxesRef = useRef([{}, {}, {}, {}]);

  const [draggingIndex, setDraggingIndex] = useState(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0, target: null, initialOffsetX: 0, initialOffsetY: 0 });

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const link = document.createElement('link');
    link.href = 'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Dancing+Script:wght@700&family=Great+Vibes&family=Montserrat:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,400&family=Playfair+Display:ital,wght@0,600;0,700;0,900;1,600;1,700;1,900&family=Poppins:wght@300;400;600;800;900&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }, []);

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const fullDataUrl = reader.result;
        setImage(fullDataUrl); 
        const mime = fullDataUrl.match(/data:(.*?);base64/)[1];
        setMimeType(mime);
        const base64String = fullDataUrl.split(',')[1];
        setImageBase64(base64String);
      };
      reader.readAsDataURL(file);
      setStatus('idle');
      setEditorCards([]);
      setImagesLoaded(false);
      setErrorMsg('');
    }
  };

  const generateSingleScene = async (promptText, base64, mime) => {
    const payload = {
      contents: [{
        parts: [
          { text: `CRITICAL PRODUCT PROTECTION: DO NOT open zippers. DO NOT distort the shape of the bag/product. Keep it identical to the reference. ONLY change the background and the human character. High-end commercial style. Scenario: ${promptText}` },
          { inlineData: { mimeType: mime, data: base64 } }
        ]
      }],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
    };

    let attempt = 0;
    while(attempt < 5) {
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${API_KEY}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await response.json();
        const b64 = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
        if(b64) return `data:image/jpeg;base64,${b64}`;
        throw new Error("Falha na geração");
      } catch(e) {
        attempt++;
        await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt)));
      }
    }
    return image; 
  };

  const generateWithAI = async () => {
    if (!imageBase64) return;
    setStatus('analyzing');
    setImagesLoaded(false);
    setProgressText('Criando Storytelling estratégico para sua marca...');
    setErrorMsg('');

    const finalObjective = postObjective === 'Outro (Descrever)...' ? customObjective : postObjective;
    const finalNiche = postNiche === 'Outro (Descrever)...' ? customNiche : postNiche;
    const finalStyle = postStyle === 'Outro (Descrever)...' ? customStyle : postStyle;

    const promptText = `
      Você é um Estrategista de Vendas e Designer para Costura Criativa. Produto: ${productDescription ? productDescription : "Identifique pela foto."}
      Contexto: Objetivo ${finalObjective}, Nicho ${finalNiche}, Estilo ${finalStyle}.

      REGRAS DE PERSONAGEM OBRIGATÓRIAS NOS PROMPTS:
      - Se a descrição for BOLSA ou NECESSAIRE feminina: Use MULHER ELEGANTE.
      - Se for MASCULINO: Use HOMEM ESTILOSO.
      - Se for INFANTIL: Use CRIANÇA FELIZ.
      - Se for BEBÊ/MATERNIDADE: Use MÃE E BEBÊ (Mom and Baby).
      
      REGRAS DE PRODUTO:
      - O produto deve estar sempre FECHADO (Closed zippers).
      - Mantenha o formato original sem distorções.

      Gere 4 Stories (SPIN):
      1. SITUAÇÃO: Gancho de identificação.
      2. PROBLEMA: Agitação da dor.
      3. IMPLICAÇÃO: Urgência e agitação.
      4. NECESSIDADE: Solução e CTA forte.

      Para CADA story, crie 3 VARIAÇÕES diferentes de texto.
      Retorne JSON com 4 objetos: [{ "textos": [{"linha1": "", "linha2": "", "linha3": ""}, {"linha1": "", "linha2": "", "linha3": ""}, {"linha1": "", "linha2": "", "linha3": ""}], "imagePrompt": "" }]
    `;

    try {
      const textResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }, { inlineData: { mimeType: mimeType, data: imageBase64 } }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      });

      if (!textResponse.ok) throw new Error("Erro de conexão.");
      const textData = await textResponse.json();
      const rawText = textData.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const jsonMatch = rawText.match(/\[[\s\S]*\]/);
      if (!jsonMatch) throw new Error("Erro no processamento.");
      
      const parsedData = JSON.parse(jsonMatch[0]);
      const initialEditors = parsedData.map((d, index) => {
        const styleKey = index === 3 ? 'Impacto Cursivo' : (index % 2 === 0 ? 'Revista/Dourado' : 'Moderno/Elegante');
        let textOptions = d.textos || [];
        
        return {
          textos: textOptions,
          currentTextIndex: 0,
          currentImageIndex: 0,
          imageOptions: [], 
          linha1: textOptions[0]?.linha1 || "",
          linha2: textOptions[0]?.linha2 || "",
          linha3: textOptions[0]?.linha3 || "",
          style: styleKey,
          fontScales: { linha1: 100, linha2: 100, linha3: 100 },
          offsets: { linha1: { x: 0, y: 0 }, linha2: { x: 0, y: 0 }, linha3: { x: 0, y: 0 } },
          shadowOpacity: 70,
          shadowColor: '#000000',
          imagePrompt: d.imagePrompt
        };
      });

      setStatus('generating_images');
      for (let i = 0; i < 4; i++) {
        setProgressText(`Gerando visual estratégico do Story ${i+1}/4...`);
        if (i === 0) {
          const [opt2, opt3] = await Promise.all([
            generateSingleScene(initialEditors[i].imagePrompt + ", closed zipper, sharp focus", imageBase64, mimeType),
            generateSingleScene(initialEditors[i].imagePrompt + ", lifestyle photography, minimalist", imageBase64, mimeType)
          ]);
          initialEditors[i].imageOptions = [image, opt2, opt3];
        } else {
          const imgOpts = await Promise.all([
            generateSingleScene(initialEditors[i].imagePrompt + ", option A, high quality", imageBase64, mimeType),
            generateSingleScene(initialEditors[i].imagePrompt + ", option B, detailed shot", imageBase64, mimeType),
            generateSingleScene(initialEditors[i].imagePrompt + ", option C, social vibe", imageBase64, mimeType)
          ]);
          initialEditors[i].imageOptions = imgOpts;
        }
      }
      
      setEditorCards(initialEditors);
      setStatus('rendering'); 
    } catch (err) {
      console.error(err);
      setErrorMsg("Ocorreu um erro ao gerar. Tente novamente.");
      setStatus('error');
    }
  };

  useEffect(() => {
    if (status === 'rendering' && editorCards.length > 0 && !imagesLoaded) {
      setProgressText('Finalizando Estúdio de Edição...');
      Promise.all(editorCards.map(card => 
        Promise.all(card.imageOptions.map(src => new Promise(resolve => {
            const img = new window.Image();
            img.onload = () => resolve(img);
            img.src = src;
        })))
      )).then(imgs2d => {
        loadedImagesRef.current = imgs2d; 
        setImagesLoaded(true);
        setStatus('done');
      });
    }
  }, [status, editorCards, imagesLoaded]);

  const updateCard = (index, field, value) => {
    setEditorCards(prev => {
      const newCards = [...prev];
      newCards[index] = { ...newCards[index], [field]: value };
      return newCards;
    });
  };

  const cycleText = (index, direction) => {
    setEditorCards(prev => {
      const newCards = [...prev];
      const card = { ...newCards[index] };
      const max = card.textos.length;
      if (max <= 1) return prev;
      let nextIdx = (card.currentTextIndex + direction + max) % max;
      card.currentTextIndex = nextIdx;
      card.linha1 = card.textos[nextIdx].linha1;
      card.linha2 = card.textos[nextIdx].linha2;
      card.linha3 = card.textos[nextIdx].linha3;
      newCards[index] = card;
      return newCards;
    });
  };

  const cycleImage = (index, direction) => {
    setEditorCards(prev => {
      const newCards = [...prev];
      const card = { ...newCards[index] };
      const max = card.imageOptions.length;
      if (max <= 1) return prev;
      card.currentImageIndex = (card.currentImageIndex + direction + max) % max;
      newCards[index] = card;
      return newCards;
    });
  };

  const handleMouseDown = (e, index) => {
    const canvas = canvasRefs.current[index];
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mouseX = (e.clientX - rect.left) * scaleX;
    const mouseY = (e.clientY - rect.top) * scaleY;
    const hitBoxes = hitBoxesRef.current[index];
    let target = null;
    const pad = 40; 
    if (mouseY >= hitBoxes.linha1?.top - pad && mouseY <= hitBoxes.linha1?.bottom + pad) target = 'linha1';
    else if (mouseY >= hitBoxes.linha2?.top - pad && mouseY <= hitBoxes.linha2?.bottom + pad) target = 'linha2';
    else if (mouseY >= hitBoxes.linha3?.top - pad && mouseY <= hitBoxes.linha3?.bottom + pad) target = 'linha3';
    if (target) {
      setDraggingIndex(index);
      setDragStart({ 
        x: mouseX, y: mouseY, target: target,
        initialOffsetX: editorCards[index].offsets[target].x, 
        initialOffsetY: editorCards[index].offsets[target].y 
      });
    }
  };

  const handleMouseMove = (e, index) => {
    if (draggingIndex !== index || !dragStart.target) return;
    const canvas = canvasRefs.current[index];
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mouseX = (e.clientX - rect.left) * scaleX;
    const mouseY = (e.clientY - rect.top) * scaleY;
    const dx = mouseX - dragStart.x;
    const dy = mouseY - dragStart.y;
    setEditorCards(prev => {
      const newCards = [...prev];
      newCards[index] = {
        ...newCards[index],
        offsets: {
          ...newCards[index].offsets,
          [dragStart.target]: { x: dragStart.initialOffsetX + dx, y: dragStart.initialOffsetY + dy }
        }
      };
      return newCards;
    });
  };

  const handleMouseUp = () => setDraggingIndex(null);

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
        lines++; line = words[n] + ' ';
      } else { line = testLine; }
    }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; 
    return lines * lineHeight;
  };

  const drawTextLine = (ctx, text, y, offsetX, maxWidth, width, config, typography, scalePercent) => {
    if (!text) return y;
    const scaledFont = scaleFontString(config.font, scalePercent);
    ctx.font = scaledFont;
    ctx.textAlign = typography.align;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${config.letterSpacing || 0}px`;
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = config.shadow;
    ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 3;
    const words = text.split(' ');
    let line = ''; let currentY = y;
    const lineHeight = getFontSize(scaledFont) * 1.2;
    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      if (ctx.measureText(testLine).width > maxWidth && n > 0) {
        renderActualText(ctx, line.trim(), currentY, offsetX, maxWidth, width, config, typography);
        line = words[n] + ' '; currentY += lineHeight;
      } else { line = testLine; }
    }
    renderActualText(ctx, line.trim(), currentY, offsetX, maxWidth, width, config, typography);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; 
    return currentY + lineHeight;
  };

  const renderActualText = (ctx, line, y, offsetX, maxWidth, width, config, typography) => {
    const padding = (width - maxWidth) / 2;
    let drawX = typography.align === 'center' ? (width / 2) + offsetX : padding + offsetX;
    ctx.fillStyle = config.color;
    if (config.stroke && config.stroke !== 'transparent') {
      ctx.strokeStyle = config.stroke;
      ctx.lineWidth = 4;
      ctx.strokeText(line, drawX, y);
    }
    ctx.fillText(line, drawX, y);
  };

  useEffect(() => {
    if (status !== 'done' || !imagesLoaded || editorCards.length !== 4) return;

    // Timeout adicionado para otimização de performance. Isso impede que o input trave ao digitar rápido.
    const renderTimer = setTimeout(() => {
      document.fonts.ready.then(() => {
        const width = 1080;
        const height = format === 'feed' ? 1080 : 1920;
        
        for (let i = 0; i < 4; i++) {
          const canvas = canvasRefs.current[i];
          const cardData = editorCards[i];
          const imgObj = loadedImagesRef.current[i][cardData.currentImageIndex];
          if (!canvas || !imgObj) continue;
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d');
          
          ctx.fillStyle = '#08080C';
          ctx.fillRect(0, 0, width, height);

          // EFEITO: Imagem Preenchendo a Tela Inteira (Sem bordas / Sem blur)
          const fgScale = Math.max(width / imgObj.width, height / imgObj.height);
          const fgW = imgObj.width * fgScale;
          const fgH = imgObj.height * fgScale;
          ctx.drawImage(imgObj, (width - fgW) / 2, (height - fgH) / 2, fgW, fgH);

          const typography = TYPOGRAPHY_STYLES[cardData.style];
          const padding = 80; const maxWidth = width - (padding * 2);
          const font1 = scaleFontString(typography.linha1.font, cardData.fontScales.linha1);
          const font2 = scaleFontString(typography.linha2.font, cardData.fontScales.linha2);
          const font3 = scaleFontString(typography.linha3.font, cardData.fontScales.linha3);
          const t1 = typography.linha1.uppercase ? cardData.linha1.toUpperCase() : cardData.linha1;
          const t2 = typography.linha2.uppercase ? cardData.linha2.toUpperCase() : cardData.linha2;
          const t3 = typography.linha3.uppercase ? cardData.linha3.toUpperCase() : cardData.linha3;
          const h1 = measureTextHeight(ctx, t1, maxWidth, getFontSize(font1) * 1.2, font1, typography.linha1.letterSpacing);
          const h2 = measureTextHeight(ctx, t2, maxWidth, getFontSize(font2) * 1.2, font2, typography.linha2.letterSpacing);
          const h3 = measureTextHeight(ctx, t3, maxWidth, getFontSize(font3) * 1.2, font3, typography.linha3.letterSpacing);
          const gap = 30; const totalHeight = h1 + h2 + h3 + (gap * 2);
          const baseStartY = height - totalHeight - padding - 150; 
          const y1_base = baseStartY + getFontSize(font1);
          const y2_base = y1_base + h1 - getFontSize(font1) + gap + getFontSize(font2);
          const y3_base = y2_base + h2 - getFontSize(font2) + gap + getFontSize(font3);
          const y1 = y1_base + cardData.offsets.linha1.y;
          const y2 = y2_base + cardData.offsets.linha2.y;
          const y3 = y3_base + cardData.offsets.linha3.y;
          
          hitBoxesRef.current[i] = {
            linha1: { top: y1 - getFontSize(font1), bottom: y1 + h1 - getFontSize(font1) },
            linha2: { top: y2 - getFontSize(font2), bottom: y2 + h2 - getFontSize(font2) },
            linha3: { top: y3 - getFontSize(font3), bottom: y3 + h3 - getFontSize(font3) }
          };

          [ {y: y1, h: h1, text: t1}, {y: y2, h: h2, text: t2}, {y: y3, h: h3, text: t3} ].forEach(item => {
            if (item.text.trim() === '') return;
            const alpha = (cardData.shadowOpacity ?? 70) / 100;
            if (alpha <= 0) return;
            const hex = cardData.shadowColor || '#000000';
            const r = parseInt(hex.slice(1, 3), 16) || 0;
            const g = parseInt(hex.slice(3, 5), 16) || 0;
            const b = parseInt(hex.slice(5, 7), 16) || 0;

            const shadowGradient = ctx.createRadialGradient(width/2, item.y + (item.h/2), 0, width/2, item.y + (item.h/2), width * 0.7);
            shadowGradient.addColorStop(0, `rgba(${r},${g},${b},${alpha})`); 
            shadowGradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
            ctx.fillStyle = shadowGradient; 
            
            // RESTAURAÇÃO: Voltei ao código exato da sombra original e suave (desenhando sobre a tela toda)
            ctx.fillRect(0, 0, width, height);
          });

          drawTextLine(ctx, t1, y1, cardData.offsets.linha1.x, maxWidth, width, typography.linha1, typography, cardData.fontScales.linha1);
          drawTextLine(ctx, t2, y2, cardData.offsets.linha2.x, maxWidth, width, typography.linha2, typography, cardData.fontScales.linha2);
          drawTextLine(ctx, t3, y3, cardData.offsets.linha3.x, maxWidth, width, typography.linha3, typography, cardData.fontScales.linha3);
        }
      });
    }, 20); // 20ms de debounce

    return () => clearTimeout(renderTimer);
  }, [status, imagesLoaded, editorCards, format]); 

  const downloadCard = (index) => {
    const canvas = canvasRefs.current[index];
    if (canvas) {
      const url = canvas.toDataURL('image/jpeg', 0.95);
      const a = document.createElement('a');
      a.href = url; a.download = `Story_Ads_${index + 1}.jpg`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    }
  };

  const handleLogin = (e) => {
    e.preventDefault();
    if (passwordInput === 'VIP2026') {
      setIsAuthenticated(true);
      setPasswordError('');
    } else {
      setPasswordError('Senha incorreta! Tente novamente.');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#08080C] flex flex-col items-center justify-center p-4 font-sans text-gray-100">
        <div className="bg-[#12121A] p-10 rounded-[40px] border border-gray-800 shadow-2xl max-w-md w-full text-center space-y-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-orange-400 via-pink-500 to-purple-600"></div>
          
          <div>
            <Sparkles size={48} className="mx-auto text-pink-500 mb-6" />
            <h1 className="text-3xl font-black text-white uppercase tracking-tighter mb-2">Ads Studio PRO</h1>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Sua senha..."
                className="w-full bg-[#08080C] border border-gray-800 rounded-2xl p-4 pr-12 text-center text-white focus:border-pink-500 outline-none tracking-widest transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-pink-500 transition-colors"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
            {passwordError && <p className="text-red-500 text-xs font-bold mt-2">{passwordError}</p>}
            
            <button
              type="submit"
              className="w-full py-4 bg-gradient-to-r from-orange-400 via-pink-500 to-purple-600 text-white rounded-2xl font-black uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-pink-500/20"
            >
              Entrar no Estúdio
            </button>
          </form>

          <div className="pt-6 border-t border-gray-800/50">
            <a
              href="https://wa.me/5586999550248?text=Ol%C3%A1%2C%20gostaria%20de%20adquirir%20uma%20senha%20para%20o%20Ads%20Studio%20PRO!"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#25D366] hover:text-[#1ebe57] text-[11px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-2"
            >
              <MessageSquare size={16} /> NÃO TEM SENHA CLIQUE AQUI
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#08080C] text-gray-100 font-sans p-4 md:p-8">
      <div className="max-w-[1400px] mx-auto">
        <header className="mb-10 text-center">
          <div className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-pink-500/10 border border-pink-500/30 text-pink-400 font-black mb-4 text-[10px] uppercase tracking-[0.2em]">
            <Sparkles size={14} className="fill-pink-500" /> Inteligência Criativa para Anúncios
          </div>
          <h1 className="text-4xl md:text-6xl font-black tracking-tighter text-white mb-2 bg-clip-text text-transparent bg-gradient-to-r from-orange-400 via-pink-500 to-purple-600 uppercase">
            Ads Studio PRO <span className="text-white text-3xl align-top">2.5</span>
          </h1>
          <p className="text-gray-400 text-sm md:text-base max-w-xl mx-auto font-medium opacity-80">
            Transforme seus produtos em sequências de Stories irresistíveis.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-[#12121A] p-6 rounded-[32px] border border-gray-800 shadow-2xl transition-all hover:border-gray-700">
              <h2 className="text-xs font-black mb-4 flex items-center gap-2 text-white uppercase tracking-widest opacity-70">
                <Camera size={16} className="text-pink-500" /> 1. Upload da Peça
              </h2>
              <div className="relative group">
                <input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                <div className={`border-2 border-dashed rounded-3xl p-5 flex flex-col items-center justify-center transition-all ${image ? 'border-pink-500 bg-pink-500/5' : 'border-gray-800 group-hover:border-pink-500'}`}>
                  {image ? (
                    <img src={image} alt="Preview" className="h-32 object-cover w-full rounded-2xl shadow-xl mb-1" />
                  ) : (
                    <div className="h-32 flex flex-col items-center justify-center text-gray-600">
                      <Upload size={32} className="mb-3" />
                      <span className="text-[10px] uppercase font-black tracking-widest">Enviar Foto</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-[#12121A] p-6 rounded-[32px] border border-gray-800 shadow-2xl space-y-5">
              <h2 className="text-xs font-black mb-2 flex items-center gap-2 text-white uppercase tracking-widest opacity-70">
                <FileText size={16} className="text-orange-500" /> 2. Estratégia
              </h2>
              
              <div>
                  <label className="block text-[10px] text-gray-500 mb-1.5 font-black uppercase">O que é o produto?</label>
                  <input type="text" value={productDescription} onChange={(e) => setProductDescription(e.target.value)} placeholder="Ex: Necessaire feminina florida" className="w-full bg-[#08080C] border border-gray-800 rounded-2xl p-4 text-white focus:border-pink-500 outline-none text-sm" />
              </div>

              <div>
                  <label className="block text-[10px] text-gray-500 mb-1.5 font-black uppercase">Qual o objetivo do post?</label>
                  <select value={postObjective} onChange={(e) => setPostObjective(e.target.value)} className="w-full bg-[#08080C] border border-gray-800 rounded-2xl p-4 text-white text-sm appearance-none outline-none focus:border-pink-500">
                    <option value="Neutro">Neutro</option>
                    <option value="Vendas / Conversão">Vendas / Conversão</option>
                    <option value="Engajamento">Engajamento</option>
                    <option value="Captura de Leads">Captura de Leads</option>
                    <option value="Reconhecimento de Marca">Reconhecimento de Marca</option>
                    <option value="Remarketing">Remarketing</option>
                    <option value="Tráfego para Loja">Tráfego para Loja</option>
                    <option value="Inscrição em Evento">Inscrição em Evento</option>
                    <option value="Promoção Exclusiva">Promoção Exclusiva</option>
                    <option value="Autoridade">Autoridade</option>
                    <option value="Outro (Descrever)...">Outro (Descrever)...</option>
                  </select>
              </div>
              {postObjective === 'Outro (Descrever)...' && (
                <input type="text" value={customObjective} onChange={(e) => setCustomObjective(e.target.value)} placeholder="Descreva o objetivo" className="w-full bg-[#08080C] border border-pink-500/30 rounded-2xl p-4 text-sm mt-1 outline-none" />
              )}

              <div>
                  <label className="block text-[10px] text-gray-500 mb-1.5 font-black uppercase">Qual o seu nicho?</label>
                  <select value={postNiche} onChange={(e) => setPostNiche(e.target.value)} className="w-full bg-[#08080C] border border-gray-800 rounded-2xl p-4 text-white text-sm appearance-none outline-none focus:border-pink-500">
                    <option value="Neutro">Neutro</option>
                    <option value="Costura Criativa">Costura Criativa</option>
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
                    <option value="Outro (Descrever)...">Outro (Descrever)...</option>
                  </select>
              </div>
              {postNiche === 'Outro (Descrever)...' && (
                <input type="text" value={customNiche} onChange={(e) => setCustomNiche(e.target.value)} placeholder="Descreva o nicho" className="w-full bg-[#08080C] border border-pink-500/30 rounded-2xl p-4 text-sm mt-1 outline-none" />
              )}

              <div>
                  <label className="block text-[10px] text-gray-500 mb-1.5 font-black uppercase">Estilo da Copy?</label>
                  <select value={postStyle} onChange={(e) => setPostStyle(e.target.value)} className="w-full bg-[#08080C] border border-gray-800 rounded-2xl p-4 text-white text-sm appearance-none outline-none focus:border-pink-500">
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
                    <option value="Outro (Descrever)...">Outro (Descrever)...</option>
                  </select>
              </div>
              {postStyle === 'Outro (Descrever)...' && (
                <input type="text" value={customStyle} onChange={(e) => setCustomStyle(e.target.value)} placeholder="Descreva o estilo" className="w-full bg-[#08080C] border border-pink-500/30 rounded-2xl p-4 text-sm mt-1 outline-none" />
              )}

              <div className="pt-2">
                <label className="block text-[10px] text-gray-500 mb-3 font-black uppercase tracking-tighter">Formato</label>
                <div className="flex gap-2">
                  <button onClick={() => setFormat('story')} className={`flex-1 py-3 rounded-2xl text-[10px] font-black transition-all ${format === 'story' ? 'bg-white text-black' : 'bg-gray-800 text-gray-500'}`}>STORY</button>
                  <button onClick={() => setFormat('feed')} className={`flex-1 py-3 rounded-2xl text-[10px] font-black transition-all ${format === 'feed' ? 'bg-white text-black' : 'bg-gray-800 text-gray-500'}`}>FEED</button>
                </div>
              </div>
            </div>

            <button 
              onClick={generateWithAI}
              disabled={!image || status === 'analyzing' || status === 'generating_images'}
              className="w-full py-5 px-6 bg-gradient-to-br from-orange-400 via-pink-500 to-purple-600 text-white rounded-[24px] font-black text-xs uppercase tracking-[0.2em] shadow-xl shadow-pink-500/20 transform hover:scale-[1.02] transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3"
            >
              {status === 'analyzing' || status === 'generating_images' ? (
                <><Loader2 className="animate-spin" size={20} /> Criando Campanhas...</>
              ) : (
                <><Wand2 size={20} /> Gerar Sequência SPIN</>
              )}
            </button>
          </div>

          <div className="lg:col-span-3">
            <div className="bg-[#12121A] p-6 md:p-10 rounded-[48px] shadow-2xl border border-gray-800 min-h-[600px]">
              
              <div className="flex flex-col md:flex-row justify-between items-center gap-6 mb-12">
                <h2 className="text-2xl font-black text-white flex items-center gap-3 tracking-tighter uppercase italic">
                  Estúdio de Edição <span className="bg-gradient-to-r from-pink-500 to-orange-500 text-transparent bg-clip-text">Dinâmico</span>
                </h2>
                {status === 'done' && (
                   <button onClick={() => editorCards.forEach((_, i) => setTimeout(() => downloadCard(i), i*250))} className="text-[10px] font-black px-8 py-3 bg-white text-black rounded-full hover:bg-gray-200 transition-all flex items-center gap-2 tracking-widest shadow-lg">
                    <Download size={14} /> BAIXAR SEQUÊNCIA COMPLETA
                   </button>
                )}
              </div>

              {status === 'idle' && (
                <div className="h-[500px] flex flex-col items-center justify-center text-gray-700 bg-[#08080C] rounded-[40px] border border-gray-800/30">
                  <Sparkles size={64} className="mb-6 opacity-10" />
                  <p className="font-black text-xl tracking-tighter uppercase">Painel Pronto para Criar</p>
                  <p className="text-sm font-medium opacity-50">Sua marca ganha vida aqui.</p>
                </div>
              )}

              {(status === 'analyzing' || status === 'generating_images') && (
                <div className="h-[500px] flex flex-col items-center justify-center text-white bg-[#08080C] rounded-[40px] border border-gray-800/50">
                  <div className="relative mb-8 text-center">
                    <Loader2 size={80} className="animate-spin text-pink-500 mx-auto" />
                    <Sparkles size={32} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-orange-400" />
                  </div>
                  <p className="font-black text-2xl animate-pulse text-center tracking-tighter px-4 uppercase">{progressText}</p>
                </div>
              )}

              {status === 'done' && imagesLoaded && (
                <div className="space-y-16">
                  {editorCards.map((card, index) => {
                    const spinMeta = [
                      { label: "SITUAÇÃO", icon: <HelpCircle size={14} />, desc: "Gerar identificação imediata", color: "text-blue-400" },
                      { label: "PROBLEMA", icon: <Target size={14} />, desc: "Agitar a dor do cliente", color: "text-red-400" },
                      { label: "IMPLICAÇÃO", icon: <Zap size={14} />, desc: "Criar desejo e urgência", color: "text-orange-400" },
                      { label: "NECESSIDADE", icon: <CheckCircle size={14} />, desc: "Solução e Oferta Irresistível", color: "text-green-400" }
                    ][index];

                    return (
                      <div key={index} className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 bg-[#08080C] p-5 lg:p-6 rounded-[32px] border border-gray-800/50 hover:border-gray-700 transition-all shadow-inner relative overflow-hidden group/card">
                        
                        {/* Preview */}
                        <div className="lg:col-span-5 flex flex-col items-center">
                          <div className="relative w-full max-w-[360px] aspect-[9/16] rounded-[2rem] overflow-hidden shadow-[0_30px_60px_rgba(0,0,0,0.8)] border border-gray-800 group cursor-move">
                            <canvas 
                              ref={el => canvasRefs.current[index] = el} 
                              className="w-full h-full object-cover touch-none"
                              onMouseDown={(e) => handleMouseDown(e, index)}
                              onMouseMove={(e) => handleMouseMove(e, index)}
                              onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                                <div className="bg-white/10 backdrop-blur-md border border-white/20 px-4 py-2 rounded-full flex items-center gap-2">
                                    <Move size={14} className="text-white"/>
                                    <span className="text-[10px] font-black text-white uppercase tracking-widest">Arraste para ajustar</span>
                                </div>
                            </div>
                          </div>
                          <div className="flex gap-3 mt-4 w-full max-w-[360px]">
                            <div className="flex-1 bg-[#12121A] border border-gray-800 rounded-full flex items-center justify-between px-4 py-2">
                              <button onClick={() => cycleImage(index, -1)} className="text-gray-600 hover:text-white">&lt;</button>
                              <span className="text-[9px] font-black text-gray-500 uppercase tracking-tighter">FOTO {card.currentImageIndex+1}</span>
                              <button onClick={() => cycleImage(index, 1)} className="text-gray-600 hover:text-white">&gt;</button>
                            </div>
                            <div className="flex-1 bg-[#12121A] border border-gray-800 rounded-full flex items-center justify-between px-4 py-2">
                              <button onClick={() => cycleText(index, -1)} className="text-gray-600 hover:text-white">&lt;</button>
                              <span className="text-[9px] font-black text-gray-500 uppercase tracking-tighter">TEXTO {card.currentTextIndex+1}</span>
                              <button onClick={() => cycleText(index, 1)} className="text-gray-600 hover:text-white">&gt;</button>
                            </div>
                          </div>
                        </div>

                        {/* Editor Sidebar */}
                        <div className="lg:col-span-7 space-y-5">
                          <div className="pb-4 border-b border-gray-800/50">
                             <div className="flex items-center gap-3 mb-2">
                               <span className={`bg-white/5 border border-white/10 ${spinMeta.color} text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest`}>Story {index+1}</span>
                               <h3 className="text-xl lg:text-2xl font-black text-white tracking-tighter flex items-center gap-2 uppercase italic">{spinMeta.icon} {spinMeta.label}</h3>
                             </div>
                             <p className="text-xs text-gray-500 font-medium">{spinMeta.desc}</p>
                          </div>

                          <div className="space-y-4">
                            <div className="grid grid-cols-1 gap-3">
                              <div className="space-y-1">
                                <label className="text-[10px] font-black text-gray-600 uppercase tracking-widest">Linha 1 (Topo)</label>
                                <input type="text" value={card.linha1} onChange={(e) => updateCard(index, 'linha1', e.target.value)} className="w-full bg-[#12121A] border border-gray-800 rounded-2xl p-3 text-xs font-medium focus:border-pink-500 transition-all outline-none" />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[10px] font-black text-pink-500 uppercase tracking-widest">Linha 2 (Destaque)</label>
                                <input type="text" value={card.linha2} onChange={(e) => updateCard(index, 'linha2', e.target.value)} className="w-full bg-[#12121A] border border-pink-500/30 rounded-2xl p-3 text-xs font-black text-white focus:border-pink-500 transition-all outline-none" />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[10px] font-black text-gray-600 uppercase tracking-widest">Linha 3 (Rodapé)</label>
                                <input type="text" value={card.linha3} onChange={(e) => updateCard(index, 'linha3', e.target.value)} className="w-full bg-[#12121A] border border-gray-800 rounded-2xl p-3 text-xs font-medium focus:border-pink-500 transition-all outline-none" />
                              </div>
                            </div>

                            {index === 3 && (
                                <div className="p-4 bg-pink-500/5 border border-pink-500/20 rounded-3xl">
                                    <label className="flex items-center gap-2 text-[10px] font-black text-pink-500 uppercase tracking-widest mb-3">Ações Rápidas de CTA</label>
                                    <div className="flex flex-wrap gap-2">
                                        {CTA_SUGGESTIONS.map(cta => (
                                            <button key={cta} onClick={() => updateCard(index, 'linha3', cta)} className="px-3 py-2 bg-[#12121A] border border-gray-800 rounded-xl text-[9px] font-black hover:bg-pink-500 hover:text-white transition-all uppercase tracking-tighter">{cta}</button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="pt-4 border-t border-gray-800/50 space-y-3">
                              <div className="space-y-1">
                                <div className="flex justify-between items-center">
                                  <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Tamanho Topo</label>
                                  <span className="text-[9px] font-bold text-gray-700">{card.fontScales.linha1}%</span>
                                </div>
                                <input type="range" min="30" max="250" value={card.fontScales.linha1} onChange={(e) => setEditorCards(prev => {
                                    const n = [...prev]; n[index] = {...n[index], fontScales: {...n[index].fontScales, linha1: parseInt(e.target.value)}}; return n;
                                })} className="w-full h-1 bg-gray-800 rounded-lg appearance-none accent-blue-500 cursor-pointer" />
                              </div>
                              <div className="space-y-1">
                                <div className="flex justify-between items-center">
                                  <label className="text-[9px] font-black text-pink-500 uppercase tracking-widest">Tamanho Destaque</label>
                                  <span className="text-[9px] font-bold text-pink-900">{card.fontScales.linha2}%</span>
                                </div>
                                <input type="range" min="30" max="250" value={card.fontScales.linha2} onChange={(e) => setEditorCards(prev => {
                                    const n = [...prev]; n[index] = {...n[index], fontScales: {...n[index].fontScales, linha2: parseInt(e.target.value)}}; return n;
                                })} className="w-full h-1 bg-gray-800 rounded-lg appearance-none accent-pink-500 cursor-pointer" />
                              </div>
                              <div className="space-y-1">
                                <div className="flex justify-between items-center">
                                  <label className="text-[9px] font-black text-orange-500 uppercase tracking-widest">Tamanho Rodapé</label>
                                  <span className="text-[9px] font-bold text-orange-900">{card.fontScales.linha3}%</span>
                                </div>
                                <input type="range" min="30" max="250" value={card.fontScales.linha3} onChange={(e) => setEditorCards(prev => {
                                    const n = [...prev]; n[index] = {...n[index], fontScales: {...n[index].fontScales, linha3: parseInt(e.target.value)}}; return n;
                                })} className="w-full h-1 bg-gray-800 rounded-lg appearance-none accent-orange-500 cursor-pointer" />
                              </div>

                              <div className="pt-2 flex items-center gap-3">
                                <div className="flex-1 space-y-1">
                                  <div className="flex justify-between items-center">
                                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Intensidade da Sombra</label>
                                    <span className="text-[9px] font-bold text-gray-500">{card.shadowOpacity ?? 70}%</span>
                                  </div>
                                  <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={card.shadowOpacity ?? 70}
                                    onChange={(e) => updateCard(index, 'shadowOpacity', parseInt(e.target.value))}
                                    className="w-full h-1 bg-gray-800 rounded-lg appearance-none accent-purple-500 cursor-pointer"
                                  />
                                </div>
                                <div className="space-y-1 flex flex-col items-center">
                                  <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Cor</label>
                                  <input
                                    type="color"
                                    value={card.shadowColor || '#000000'}
                                    onChange={(e) => updateCard(index, 'shadowColor', e.target.value)}
                                    className="w-8 h-8 rounded-lg bg-transparent border border-gray-700 cursor-pointer p-0.5"
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="pt-2 grid grid-cols-3 gap-2">
                                {Object.keys(TYPOGRAPHY_STYLES).map(style => (
                                    <button key={style} onClick={() => updateCard(index, 'style', style)} className={`py-1.5 text-[8px] font-black rounded-xl border transition-all ${card.style === style ? 'bg-white text-black border-white' : 'bg-[#12121A] border-gray-800 text-gray-500 hover:text-gray-300'}`}>{style.split('/')[0]}</button>
                                ))}
                            </div>
                          </div>
                          
                          <div className="pt-4 flex justify-between items-center">
                             <p className="text-[8px] font-medium text-gray-600 uppercase italic opacity-50">Dica: Reposicione arrastando no preview.</p>
                             <button onClick={() => downloadCard(index)} className="px-5 py-2.5 bg-white text-black text-[10px] font-black rounded-2xl hover:bg-gray-200 transition-all flex items-center gap-2 tracking-widest uppercase">
                               <Download size={12} /> Salvar Story
                             </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}