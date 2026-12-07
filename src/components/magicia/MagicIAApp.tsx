// @ts-nocheck
import React, { useState, useRef, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import { sessionTokenHeaders } from '../../lib/space-client';

interface MagicIAAppProps {
  onClose?: () => void;
}

export const MagicIAApp: React.FC<MagicIAAppProps> = ({ onClose }) => {
  // State for 4 product images
  const [productImages, setProductImages] = useState<( { originalSrc: string; analysisBase64: string } | null)[]>([
    null, null, null, null
  ]);
  const [status, setStatus] = useState<'idle' | 'loaded' | 'generating' | 'done' | 'error'>('idle');
  const [productType, setProductType] = useState('');
  const [sceneDescription, setSceneDescription] = useState('');
  const [imageFormat, setImageFormat] = useState<'feed' | 'stories'>('feed');
  const [imageQuantity, setImageQuantity] = useState<2 | 4>(4);

  // Palette & Scene
  const [paletteImage, setPaletteImage] = useState<string | null>(null);
  const [paletteColors, setPaletteColors] = useState<string[]>([]);
  const [sceneBase64, setSceneBase64] = useState<string | null>(null);

  // Logo state
  const [logoState, setLogoState] = useState<{
    src: string | null;
    x: number;
    y: number;
    width: number;
    opacity: number;
  }>({
    src: null,
    x: 50,
    y: 50,
    width: 25,
    opacity: 0.8,
  });

  // Generated images
  const [generatedImages, setGeneratedImages] = useState<any[]>([]);
  const [generationInfo, setGenerationInfo] = useState('');

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<any>(null);

  const showToast = (msg: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Custom confirm dialog
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    open: false,
    title: 'Confirmar Ação',
    message: '',
    onConfirm: () => {},
  });

  // Admin Modal
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<'clients' | 'finance'>('clients');

  // Initial clients & transactions from localStorage or default
  const [clients, setClients] = useState<any[]>(() => {
    try {
      const stored = localStorage.getItem('magicia_clients');
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return [
      {
        id: '1',
        name: 'Cliente Demonstração',
        phone: '86999550248',
        payment: 'Acesso Único',
        amount: 47.0,
        dueDate: '',
        pass: 'MAGIC123',
        status: 'active',
      },
    ];
  });

  const [transactions, setTransactions] = useState<any[]>(() => {
    try {
      const stored = localStorage.getItem('magicia_transactions');
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return [
      {
        id: 't1',
        date: new Date().toLocaleDateString('pt-BR'),
        description: 'Venda - Cliente Demonstração',
        method: 'Acesso Único',
        amount: 47.0,
        status: 'Pago',
      },
    ];
  });

  // Form states for Admin
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientPass, setNewClientPass] = useState('MAGIC-7482');
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('49.90');
  const [txStatus, setTxStatus] = useState('Pago');

  // Button loading states for Analisar / Ideia
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isIdeating, setIsIdeating] = useState(false);

  // File input refs
  const fileInputRefs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];
  const paletteInputRef = useRef<HTMLInputElement>(null);
  const sceneInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const logoPreviewAreaRef = useRef<HTMLDivElement>(null);

  // Save clients & transactions
  const saveClients = (newClients: any[]) => {
    setClients(newClients);
    localStorage.setItem('magicia_clients', JSON.stringify(newClients));
  };

  const saveTransactions = (newTxs: any[]) => {
    setTransactions(newTxs);
    localStorage.setItem('magicia_transactions', JSON.stringify(newTxs));
  };

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let result = 'MAGIC-';
    for (let i = 0; i < 4; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  // Image resize helper
  const resizeImage = (base64Str: string, maxWidth: number, maxHeight: number): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxWidth) {
            height *= maxWidth / width;
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width *= maxHeight / height;
            height = maxHeight;
          }
        }
        canvas.width = Math.round(width);
        canvas.height = Math.round(height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
        }
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.src = base64Str;
    });
  };

  // Handle uploading product images
  const handleProductFile = (file: File, index: number) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const originalSrc = e.target?.result as string;
      const resizedBase64 = await resizeImage(originalSrc, 1024, 1024);
      setProductImages((prev) => {
        const next = [...prev];
        next[index] = {
          originalSrc,
          analysisBase64: resizedBase64.split(',')[1],
        };
        return next;
      });
      setStatus('loaded');
    };
    reader.readAsDataURL(file);
  };

  const removeProductImage = (index: number) => {
    setProductImages((prev) => {
      const next = [...prev];
      next[index] = null;
      return next;
    });
    const stillHasImages = productImages.some((img, i) => i !== index && Boolean(img));
    setStatus(stillHasImages ? 'loaded' : 'idle');
  };

  // Handle Palette upload
  const handlePaletteFile = (file: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const imgSrc = e.target?.result as string;
      setPaletteImage(imgSrc);

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = 50;
        canvas.height = 50;
        if (ctx) {
          ctx.drawImage(img, 0, 0, 50, 50);
          const data = ctx.getImageData(0, 0, 50, 50).data;
          const extracted: string[] = [];
          const sliceWidth = 10;
          for (let i = 0; i < 5; i++) {
            let r = 0,
              g = 0,
              b = 0,
              count = 0;
            for (let x = i * sliceWidth; x < (i + 1) * sliceWidth; x++) {
              for (let y = 0; y < 50; y++) {
                const idx = (y * 50 + x) * 4;
                r += data[idx];
                g += data[idx + 1];
                b += data[idx + 2];
                count++;
              }
            }
            const hex =
              '#' +
              (
                (1 << 24) |
                (Math.round(r / count) << 16) |
                (Math.round(g / count) << 8) |
                Math.round(b / count)
              )
                .toString(16)
                .slice(1)
                .toUpperCase();
            extracted.push(hex);
          }
          setPaletteColors(extracted);
        }
      };
      img.src = imgSrc;
    };
    reader.readAsDataURL(file);
  };

  const removePalette = () => {
    setPaletteImage(null);
    setPaletteColors([]);
    if (paletteInputRef.current) paletteInputRef.current.value = '';
  };

  // Handle Scene upload
  const handleSceneFile = (file: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const original = e.target?.result as string;
      const resized = await resizeImage(original, 1024, 1024);
      setSceneBase64(resized);
    };
    reader.readAsDataURL(file);
  };

  const removeScene = () => {
    setSceneBase64(null);
    if (sceneInputRef.current) sceneInputRef.current.value = '';
  };

  // Handle Logo
  const handleLogoFile = (file: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target?.result as string;
      setLogoState((prev) => {
        const updated = { ...prev, src };
        if (generatedImages.length > 0) {
          setGeneratedImages((imgs) =>
            imgs.map((im) => ({ ...im, logoConfig: { ...updated } }))
          );
        }
        return updated;
      });
    };
    reader.readAsDataURL(file);
  };

  const removeLogo = () => {
    setLogoState((prev) => ({ ...prev, src: null }));
    if (logoInputRef.current) logoInputRef.current.value = '';
    if (generatedImages.length > 0) {
      setGeneratedImages((imgs) => imgs.map((im) => ({ ...im, logoConfig: null })));
    }
  };

  // Copy parsing helper
  const parseSocialCopy = (fullText: string) => {
    if (!fullText) {
      return {
        stories: '1. Peça exclusiva feita à mão.\n2. Toque de sofisticação e afeto.\n3. Garanta a sua pelo direct ou WhatsApp.',
        feed: 'Conheça nossa nova coleção artesanal com acabamento impecável e design sofisticado.\n\n#artesanatodeluxo #feitocomamor #exclusivo',
        whatsapp: 'Olá! Notamos seu carinho por essa peça exclusiva. Gostaria de garantir a sua hoje?',
      };
    }

    let stories = '1. Peça exclusiva.\n2. Toque de sofisticação.\n3. Garanta a sua.';
    let feed = 'Peça artesanal exclusiva e durável.';
    let whatsapp = 'Olá! Deseja reservar?';

    try {
      const cleanText = fullText
        .replace(/\*\*/g, '')
        .replace(/FEED \/ REELS:/gi, 'FEED / REELS:')
        .replace(/STORIES:/gi, 'STORIES:')
        .replace(/WHATSAPP:/gi, 'WHATSAPP:');

      const idxStories = cleanText.indexOf('STORIES:');
      const idxFeed = cleanText.indexOf('FEED / REELS:');
      const idxWapp = cleanText.indexOf('WHATSAPP:');

      if (idxStories !== -1 && idxFeed !== -1) {
        stories = cleanText.substring(idxStories + 8, idxFeed).trim();
      } else if (idxStories !== -1) {
        stories = cleanText.substring(idxStories + 8).trim();
      }

      if (idxFeed !== -1 && idxWapp !== -1) {
        let extractedFeed = cleanText.substring(idxFeed + 13, idxWapp).trim();
        extractedFeed = extractedFeed.replace(/^FEED\s+REELS:\s*/i, '');
        extractedFeed = extractedFeed.replace(/^STORIES:\s*/i, '');
        feed = extractedFeed;
      }

      if (idxWapp !== -1) {
        let extractedWapp = cleanText.substring(idxWapp + 9).trim();
        extractedWapp = extractedWapp.replace(/^WHATSAPP:\s*/i, '');
        whatsapp = extractedWapp;
      }
    } catch (e) {}

    return { stories, feed, whatsapp };
  };

  // Apply logo on canvas
  const applyLogoToImage = (baseImageUrl: string, logoCfg: any): Promise<string> => {
    if (!logoCfg || !logoCfg.src) return Promise.resolve(baseImageUrl);
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const baseImage = new Image();
      baseImage.crossOrigin = 'anonymous';
      baseImage.onload = () => {
        canvas.width = baseImage.width;
        canvas.height = baseImage.height;
        if (!ctx) {
          resolve(baseImageUrl);
          return;
        }
        ctx.drawImage(baseImage, 0, 0);

        const logoImage = new Image();
        logoImage.crossOrigin = 'anonymous';
        logoImage.onload = () => {
          const logoWidth = canvas.width * (logoCfg.width / 100);
          const logoHeight = logoWidth / (logoImage.width / logoImage.height);
          const logoX = canvas.width * (logoCfg.x / 100) - logoWidth / 2;
          const logoY = canvas.height * (logoCfg.y / 100) - logoHeight / 2;

          ctx.globalAlpha = logoCfg.opacity;
          ctx.drawImage(logoImage, logoX, logoY, logoWidth, logoHeight);
          resolve(canvas.toDataURL('image/png'));
        };
        logoImage.onerror = () => resolve(canvas.toDataURL('image/png'));
        logoImage.src = logoCfg.src;
      };
      baseImage.onerror = () => resolve(baseImageUrl);
      baseImage.src = baseImageUrl;
    });
  };

  // Copy helper
  const copyToClipboard = (text: string) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    showToast('Texto copiado com sucesso!');
  };

  // Analisar Produto action: a descrição do cenário vem da IA do servidor,
  // olhando a foto da peça. Se a IA não responder, mantém a sugestão pronta.
  const handleAnalisar = async () => {
    const validImages = productImages.filter(Boolean);
    if (validImages.length === 0) {
      showToast('Carregue pelo menos uma foto de produto.');
      return;
    }
    setIsAnalyzing(true);
    const pType = productType.trim() || 'peça artesanal de luxo';
    const suggested = `Fotografia publicitária de alto padrão de ${pType}, repousando elegantemente sobre uma mesa de carvalho claro natural, iluminação difusa lateral, respiro visual aconchegante, cores suaves e atmosfera acolhedora sem pedras ou concreto frio.`;
    try {
      const res = await fetch('/api/gemini/generate-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
        body: JSON.stringify({ contents: [{ parts: [{ text: `Descreva em português, em uma frase, um cenário fotográfico publicitário perfeito para vender ${pType} (foto enviada). Só o cenário, sem inventar características do produto.` }, { inlineData: { mimeType: 'image/jpeg', data: validImages[0].analysisBase64 } }] }] }),
      });
      const data: any = await res.json().catch(() => ({}));
      const text = res.ok ? (data.text || data.candidates?.[0]?.content?.parts?.[0]?.text) : '';
      setSceneDescription(text && text.trim() ? text.trim() : suggested);
    } catch {
      setSceneDescription(suggested);
    }
    setIsAnalyzing(false);
    showToast('Cenário sugerido com base na sua peça!');
  };

  // Idéia Criativa action
  const handleIdeia = async () => {
    setIsIdeating(true);
    await new Promise((r) => setTimeout(r, 500));
    const pType = productType.trim() || 'produto artesanal';
    const themes = [
      `Cenário aconchegante em ateliê de costura e design, mesa de madeira clara com linhas de tom pastel ao fundo desfocado, luz matinal dourada valorizando os detalhes de ${pType}.`,
      `Ambiente delicado de penteadeira com espelho iluminado suavemente, flores de algodão ao fundo, respiro estético minimalista destacando ${pType} em primeiro plano.`,
      `Cenário ensolarado de café acolhedor e bistrô charmoso, mesa com toalha de linho cru rústica e iluminação quente de fim de tarde realçando ${pType}.`,
      `Estúdio contemporâneo Candy Color com plano de fundo em dois tons pasteis harmônicos, sombras suaves e acabamento editorial fotográfico com ${pType} em destaque.`,
      `Mesa de cabeceira em quarto acolhedor com paredes em tom fendi quente, luz indireta acolhedora e composição limpa destacando a textura única de ${pType}.`,
    ];
    const picked = themes[Math.floor(Math.random() * themes.length)];
    setSceneDescription(picked);
    setIsIdeating(false);
    showToast('Nova ideia criativa gerada!');
  };

  // Synthetic local render fallback when API key is not configured (ensuring 0 console errors)
  const generateSyntheticPhoto = (
    productImgSrc: string,
    width: number,
    height: number,
    variationIndex: number,
    sceneBase?: string | null,
    palette?: string[]
  ): Promise<string> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(productImgSrc);
        return;
      }

      // Background
      if (sceneBase) {
        const bgImg = new Image();
        bgImg.onload = () => {
          ctx.drawImage(bgImg, 0, 0, width, height);
          drawProductOnCanvas();
        };
        bgImg.onerror = () => drawDefaultBackground();
        bgImg.src = sceneBase;
      } else {
        drawDefaultBackground();
      }

      function drawDefaultBackground() {
        if (!ctx) return;
        const color1 = palette && palette[0] ? palette[0] : '#f3e8ff';
        const color2 = palette && palette[1] ? palette[1] : '#fce7f3';
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, color1);
        grad.addColorStop(1, color2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        // Warm tabletop / studio surface
        const tableH = height * 0.42;
        const tableGrad = ctx.createLinearGradient(0, height - tableH, 0, height);
        tableGrad.addColorStop(0, '#e5d7c3');
        tableGrad.addColorStop(1, '#c8b69b');
        ctx.fillStyle = tableGrad;
        ctx.fillRect(0, height - tableH, width, tableH);

        // Soft studio shadow line
        ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
        ctx.fillRect(0, height - tableH, width, 4);

        drawProductOnCanvas();
      }

      function drawProductOnCanvas() {
        if (!ctx) return;
        const prodImg = new Image();
        prodImg.onload = () => {
          const maxW = width * 0.72;
          const maxH = height * 0.62;
          let pW = prodImg.width;
          let pH = prodImg.height;
          const ratio = Math.min(maxW / pW, maxH / pH);
          pW *= ratio;
          pH *= ratio;

          const pX = (width - pW) / 2;
          const pY = height * 0.5 - pH * 0.42;

          // Realistic soft product contact shadow
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(width / 2, pY + pH - 6, pW * 0.42, pH * 0.08, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(30, 20, 15, 0.28)';
          ctx.filter = 'blur(10px)';
          ctx.fill();
          ctx.restore();

          // Draw the original handcrafted product
          ctx.drawImage(prodImg, pX, pY, pW, pH);

          resolve(canvas.toDataURL('image/png'));
        };
        prodImg.onerror = () => resolve(productImgSrc);
        prodImg.src = productImgSrc;
      }
    });
  };

  // Geração de verdade pelo servidor (chave salva no Admin API): a foto do
  // produto vai junto com a descrição do cenário e a ordem de manter o
  // produto EXATAMENTE igual, mudando só o cenário em volta. Se o servidor
  // recusar, o erro real volta em português — nada de foto repetida fingindo
  // que gerou.
  const callServerImage = async (productBase64: string, sceneText: string, aspectRatio: '1:1' | '9:16') => {
    const prompt = `Fotografia publicitária profissional do produto da foto enviada. REGRA MÁXIMA: o produto tem que ficar EXATAMENTE igual ao da foto — mesma estampa, mesmas cores, mesmo formato, mesmos detalhes. NÃO redesenhe, NÃO mude a cor, NÃO mude o formato do produto. Mude SÓ o cenário em volta. Cenário: ${sceneText || 'estúdio clean com luz suave'}.`;
    const res = await fetch('/api/gemini/generate-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
      body: JSON.stringify({
        prompt,
        imageParts: [{ inlineData: { mimeType: 'image/jpeg', data: productBase64 } }],
        aspectRatio,
      }),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || data?.error || data?.message;
      throw new Error(typeof msg === 'string' && msg ? msg : `A IA recusou a geração (${res.status}).`);
    }
    if (data.imageUrl) return data.imageUrl as string;
    const b64 = data?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
    if (b64) return `data:image/png;base64,${b64}`;
    throw new Error('A IA não retornou dados de imagem.');
  };

  // Run Generation Process
  const handleGenerate = async () => {
    const validImages = productImages.filter(Boolean);
    if (validImages.length === 0) {
      showToast('Envie pelo menos uma foto de produto.');
      return;
    }
    if (status === 'generating') return;

    setStatus('generating');
    setGenerationInfo('Preparando cenários e gerando textos persuasivos...');

    const quantity = imageQuantity;
    const isStories = imageFormat === 'stories';
    const targetW = isStories ? 1080 : 1080;
    const targetH = isStories ? 1920 : 1350;

    const copyAngles = [
      {
        theme: 'EXCLUSIVIDADE E LUXO',
        stories: `1. Peça única confeccionada com maestria e acabamento impecável.\n2. Design exclusivo para quem busca autenticidade e bom gosto.\n3. Edição limitada: garanta a sua hoje pelo direct!`,
        feed: `Quando o talento se une ao amor pelo detalhe, o resultado é uma peça atemporal.\n\nCada costura e cada escolha de material foram pensadas para entregar uma experiência premium inesquecível ao seu dia a dia.\n\n#artesanatodeluxo #designexclusivo #feitocomamor`,
        wapp: `Olá! Que alegria ver seu interesse em nossa peça de alto padrão. Como nossa produção é artesanal e exclusiva, temos pouquíssimas unidades. Posso embalar a sua agora?`,
      },
      {
        theme: 'DURABILIDADE E PRATICIDADE',
        stories: `1. Resistência e acabamento reforçado para o seu dia a dia.\n2. Fácil de higienizar e estruturada para durar anos.\n3. Clique no link e confira todas as medidas!`,
        feed: `Quem disse que produto artesanal é frágil? Nossa peça foi desenvolvida com materiais selecionados de alta performance para acompanhar sua rotina com elegância.\n\nBeleza que você usa de verdade, sem medo de desgastar.\n\n#durabilidade #feitoamao #praticidade`,
        wapp: `Olá! Essa peça é uma das nossas campeãs de satisfação pela resistência e acabamento durável. Quer tirar dúvidas sobre tamanho ou cores disponíveis?`,
      },
      {
        theme: 'STATUS E ELEGÂNCIA',
        stories: `1. Destaque-se com uma peça que chama a atenção por onde passa.\n2. Combinação perfeita de cores e proporções elegantes.\n3. Peça a sua no WhatsApp agora mesmo!`,
        feed: `Elegância não é ser notado, é ser lembrado. Essa criação artesanal transforma qualquer visual ou espaço em um ambiente de pura sofisticação.\n\nUm presente inesquecível para si mesma ou para alguém especial.\n\n#elegancia #estiloproprio #sofisticacao`,
        wapp: `Oi! Essa peça acabou de sair do ateliê e é perfeita para presentear ou usar em ocasiões especiais. Deseja que eu calcule o frete para o seu CEP?`,
      },
      {
        theme: 'ARTE E AFETO FEITO À MÃO',
        stories: `1. Mais que um produto: horas de dedicação e carinho em cada ponto.\n2. Valorize o trabalho artesanal de quem cria com a alma.\n3. Encomende a sua versão personalizada!`,
        feed: `Existe uma magia inexplicável em saber que mãos talentosas dedicaram horas para dar vida a algo exclusivo para você.\n\nLeve afeto, arte e tradição para o seu dia a dia.\n\n#compredequemfaz #artesanalcomamor #feitoamao`,
        wapp: `Olá! Fico muito feliz que você tenha gostado do nosso trabalho feito à mão! Você gostaria de personalizar algum detalhe ou prefere essa versão exata?`,
      },
    ];

    try {
      const generated: any[] = [];
      const productBase64 = validImages[0]?.analysisBase64 || '';
      let firstError = '';
      let failedCount = 0;

      for (let i = 0; i < quantity; i++) {
        setGenerationInfo(`Gerando foto mágica ${i + 1} de ${quantity} com IA...`);
        const currentAngle = copyAngles[i % copyAngles.length];
        const formattedCopy = `STORIES:\n${currentAngle.stories}\n\nFEED / REELS:\n${currentAngle.feed}\n\nWHATSAPP:\n${currentAngle.wapp}`;
        try {
          const imageUrl = await callServerImage(productBase64, sceneDescription, isStories ? '9:16' : '1:1');
          generated.push({
            id: 'img_' + Date.now() + '_' + i,
            imageUrl,
            status: 'success',
            logoConfig: logoState.src ? JSON.parse(JSON.stringify(logoState)) : null,
            socialCopy: formattedCopy,
            timestamp: new Date().toISOString(),
          });
        } catch (err) {
          failedCount += 1;
          if (!firstError) firstError = err instanceof Error ? err.message : 'A IA não retornou a imagem.';
        }
      }

      if (generated.length === 0) {
        setStatus('error');
        setGenerationInfo('');
        showToast(firstError || 'A IA não conseguiu gerar as fotos. Tente de novo.');
        return;
      }
      setGeneratedImages(generated);
      setStatus('done');
      setGenerationInfo('');
      showToast(failedCount > 0 ? `Fotos geradas com IA! (${failedCount} de ${quantity} falharam: ${firstError})` : 'Fotos mágicas e legendas geradas com sucesso!');
    } catch (e) {
      setStatus('error');
      showToast('Erro ao processar as fotos.');
    }
  };

  // Download Single Image
  const handleDownloadImage = async (index: number) => {
    const item = generatedImages[index];
    if (!item) return;
    const finalUrl = await applyLogoToImage(item.imageUrl, item.logoConfig);
    const link = document.createElement('a');
    link.href = finalUrl;
    link.download = `magicia-foto-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Imagem baixada com sucesso!');
  };

  // Download PDF Sales Kit
  const handleDownloadPdf = async (index: number) => {
    const item = generatedImages[index];
    if (!item) return;
    const finalUrl = await applyLogoToImage(item.imageUrl, item.logoConfig);
    const texts = parseSocialCopy(item.socialCopy);

    const doc = new jsPDF();
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, 'F');

    doc.setTextColor(50, 50, 50);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text('MagicIA - Kit de Vendas', 15, 18);

    const isStories = imageFormat === 'stories';
    const imgWidth = 75;
    const imgHeight = isStories ? imgWidth * (16 / 9) : imgWidth * (5 / 4);

    doc.addImage(finalUrl, 'PNG', 15, 28, imgWidth, imgHeight);

    let currentY = 28;
    const colX = 98;
    const colWidth = 98;

    doc.setFontSize(10);
    doc.setTextColor(147, 51, 234);
    doc.text('STORIES (3 IDEIAS):', colX, currentY);
    currentY += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(60, 60, 60);
    const splitStories = doc.splitTextToSize(texts.stories, colWidth);
    doc.text(splitStories, colX, currentY);
    currentY += splitStories.length * 4.5 + 8;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(147, 51, 234);
    doc.text('FEED / REELS:', colX, currentY);
    currentY += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(60, 60, 60);
    const splitFeed = doc.splitTextToSize(texts.feed, colWidth);
    doc.text(splitFeed, colX, currentY);
    currentY += splitFeed.length * 4.5 + 8;

    if (currentY > 270) {
      doc.addPage();
      currentY = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(147, 51, 234);
    doc.text('WHATSAPP:', colX, currentY);
    currentY += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(60, 60, 60);
    const splitWapp = doc.splitTextToSize(texts.whatsapp, colWidth);
    doc.text(splitWapp, colX, currentY);

    doc.save(`magicia-kit-${Date.now()}.pdf`);
    showToast('PDF baixado com sucesso!');
  };

  // Delete single history item
  const handleDeleteImage = (idToRemove: string) => {
    setGeneratedImages((prev) => prev.filter((img) => img.id !== idToRemove));
    showToast('Imagem removida.');
  };

  // Dragging logo in preview
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; initialX: number; initialY: number }>({
    x: 0,
    y: 0,
    initialX: 50,
    initialY: 50,
  });

  const handleLogoMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDraggingLogo(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      initialX: logoState.x,
      initialY: logoState.y,
    };
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingLogo || !logoPreviewAreaRef.current) return;
      const rect = logoPreviewAreaRef.current.getBoundingClientRect();
      const dx = ((e.clientX - dragStartRef.current.x) / rect.width) * 100;
      const dy = ((e.clientY - dragStartRef.current.y) / rect.height) * 100;

      const newX = Math.max(5, Math.min(95, dragStartRef.current.initialX + dx));
      const newY = Math.max(5, Math.min(95, dragStartRef.current.initialY + dy));

      setLogoState((prev) => {
        const updated = { ...prev, x: newX, y: newY };
        if (generatedImages.length > 0) {
          setGeneratedImages((imgs) =>
            imgs.map((im) => ({ ...im, logoConfig: { ...updated } }))
          );
        }
        return updated;
      });
    };

    const handleMouseUp = () => {
      if (isDraggingLogo) setIsDraggingLogo(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingLogo, generatedImages.length]);

  // Admin calculations
  const totalRevenue = transactions.reduce(
    (acc, t) => (t.status === 'Pago' ? acc + (t.amount || 0) : acc),
    0
  );
  const pendingRevenue = transactions.reduce(
    (acc, t) => (t.status === 'Pendente' ? acc + (t.amount || 0) : acc),
    0
  );
  const activeClientsCount = clients.filter((c) => c.status === 'active').length;
  const blockedClientsCount = clients.filter((c) => c.status === 'blocked').length;
  const avgTicket = activeClientsCount > 0 ? totalRevenue / activeClientsCount : 0;

  return (
    <div className="min-h-screen bg-black text-gray-100 font-sans flex flex-col justify-between selection:bg-purple-600 selection:text-white relative">
      {/* Confirm Dialog */}
      {confirmDialog.open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#111115] border border-red-900/50 rounded-2xl p-6 shadow-2xl max-w-sm w-full text-center">
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-900/30 mb-4">
              <svg
                className="h-6 w-6 text-red-500"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth="1.5"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-bold text-white mb-2">{confirmDialog.title}</h3>
            <p className="text-sm text-gray-400 mb-6">{confirmDialog.message}</p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
                className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg text-sm font-medium transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  confirmDialog.onConfirm();
                  setConfirmDialog((prev) => ({ ...prev, open: false }));
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition-colors cursor-pointer"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN MODAL */}
      {isAdminOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-0 bg-black/90 backdrop-blur-md">
          <div className="w-full h-full bg-[#111115] border-none p-6 sm:p-8 shadow-2xl relative overflow-y-auto">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 mb-6 border-b border-gray-800 gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-purple-900/30 border border-purple-500/40 rounded-xl text-purple-400">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                    />
                  </svg>
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-white">Painel do Administrador</h2>
                  <p className="text-xs text-gray-400">
                    Gestão de Clientes, Senhas e Controle Financeiro - Diane Artes.
                  </p>
                </div>
              </div>

              <div className="flex bg-[#0a0a0c] p-1 rounded-xl border border-gray-800 w-full sm:w-auto">
                <button
                  onClick={() => setAdminTab('clients')}
                  className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 ${
                    adminTab === 'clients'
                      ? 'text-white bg-purple-600'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                    />
                  </svg>
                  Clientes & Senhas
                </button>
                <button
                  onClick={() => setAdminTab('finance')}
                  className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 ${
                    adminTab === 'finance'
                      ? 'text-white bg-purple-600'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  Financeiro & Vendas
                </button>
                <button
                  onClick={() => setIsAdminOpen(false)}
                  className="ml-2 text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 p-2 rounded-lg transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* TAB CLIENTES */}
            {adminTab === 'clients' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-[#0a0a0c] p-4 rounded-xl border border-gray-800">
                    <p className="text-xs text-gray-400 font-medium uppercase">Total de Clientes</p>
                    <p className="text-2xl font-bold text-purple-400 mt-1">{clients.length}</p>
                  </div>
                  <div className="bg-[#0a0a0c] p-4 rounded-xl border border-gray-800">
                    <p className="text-xs text-gray-400 font-medium uppercase">Clientes Ativos</p>
                    <p className="text-2xl font-bold text-green-400 mt-1">{activeClientsCount}</p>
                  </div>
                  <div className="bg-[#0a0a0c] p-4 rounded-xl border border-gray-800">
                    <p className="text-xs text-gray-400 font-medium uppercase">Clientes Bloqueados</p>
                    <p className="text-2xl font-bold text-red-400 mt-1">{blockedClientsCount}</p>
                  </div>
                </div>

                <div className="bg-[#0a0a0c] border border-gray-800 rounded-xl p-5">
                  <h3 className="text-lg font-semibold text-gray-200 mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                      />
                    </svg>
                    Cadastrar Novo Cliente / Licença (Acesso Único)
                  </h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const name = newClientName.trim();
                      const phone = newClientPhone.trim() || 'Não informado';
                      const pass = newClientPass.trim();
                      if (!name || !pass) {
                        showToast('Preencha o Nome e a Senha do cliente.');
                        return;
                      }
                      if (clients.some((c) => c.pass === pass)) {
                        showToast('Esta senha já pertence a outro cliente.');
                        return;
                      }
                      const newId = Date.now().toString();
                      const newClientObj = {
                        id: newId,
                        name,
                        phone,
                        payment: 'Acesso Único (R$ 47,00)',
                        amount: 47.0,
                        dueDate: '',
                        pass,
                        status: 'active',
                      };
                      const updatedClients = [...clients, newClientObj];
                      saveClients(updatedClients);

                      const updatedTxs = [
                        ...transactions,
                        {
                          id: 'tx_' + newId,
                          date: new Date().toLocaleDateString('pt-BR'),
                          description: `Venda Licença - ${name}`,
                          method: 'Acesso Único',
                          amount: 47.0,
                          status: 'Pago',
                        },
                      ];
                      saveTransactions(updatedTxs);

                      setNewClientName('');
                      setNewClientPhone('');
                      setNewClientPass(generateRandomPassword());
                      showToast('Cliente salvo e venda registrada com sucesso!');
                    }}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1">Nome do Cliente</label>
                      <input
                        type="text"
                        value={newClientName}
                        onChange={(e) => setNewClientName(e.target.value)}
                        required
                        placeholder="Ex: Maria Silva"
                        className="w-full bg-[#141418] border border-gray-700 rounded-lg p-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1">WhatsApp / Telefone</label>
                      <input
                        type="text"
                        value={newClientPhone}
                        onChange={(e) => setNewClientPhone(e.target.value)}
                        placeholder="Ex: 86999998888"
                        className="w-full bg-[#141418] border border-gray-700 rounded-lg p-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1">Valor (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        value="47.00"
                        readOnly
                        className="w-full bg-[#141418] border border-gray-700 rounded-lg p-2.5 text-sm text-green-400 font-semibold focus:outline-none"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-xs font-semibold text-gray-400">Senha de Acesso</label>
                        <button
                          type="button"
                          onClick={() => setNewClientPass(generateRandomPassword())}
                          className="text-[10px] text-purple-400 hover:underline"
                        >
                          Gerar Auto
                        </button>
                      </div>
                      <input
                        type="text"
                        value={newClientPass}
                        onChange={(e) => setNewClientPass(e.target.value)}
                        required
                        placeholder="Ex: MAGIC842"
                        className="w-full bg-[#141418] border border-gray-700 rounded-lg p-2.5 text-sm font-mono text-purple-300 focus:outline-none focus:border-purple-500"
                      />
                    </div>
                    <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                      <button
                        type="submit"
                        className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-2.5 px-6 rounded-lg text-sm transition-colors flex items-center gap-2 cursor-pointer"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                        </svg>
                        Salvar Cliente, Liberar Acesso e Registrar Venda
                      </button>
                    </div>
                  </form>
                </div>

                <div className="bg-[#0a0a0c] border border-gray-800 rounded-xl overflow-hidden">
                  <div className="p-4 border-b border-gray-800 flex justify-between items-center">
                    <h3 className="text-base font-semibold text-gray-200">Lista de Licenças e Senhas</h3>
                    <span className="text-xs text-gray-500">Clique nos ícones para copiar ou bloquear</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#141418] text-gray-400 text-xs uppercase tracking-wider">
                        <tr>
                          <th className="py-3 px-4">Cliente / Telefone</th>
                          <th className="py-3 px-4">Acesso / Valor</th>
                          <th className="py-3 px-4">Senha</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-800/60 text-gray-300">
                        {clients.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="text-center py-6 text-gray-500">
                              Nenhum cliente cadastrado ainda.
                            </td>
                          </tr>
                        ) : (
                          clients.map((client) => {
                            const isBlocked = client.status === 'blocked';
                            const formattedAmount = (client.amount || 0).toLocaleString('pt-BR', {
                              style: 'currency',
                              currency: 'BRL',
                            });
                            return (
                              <tr key={client.id} className="hover:bg-[#141418] transition-colors">
                                <td className="py-3 px-4">
                                  <div className="font-bold text-gray-200">{client.name}</div>
                                  <div className="text-xs text-gray-500">{client.phone || 'Não informado'}</div>
                                </td>
                                <td className="py-3 px-4">
                                  <div className="text-xs bg-purple-950/40 text-purple-300 font-semibold px-2 py-0.5 rounded border border-purple-800/50 inline-block mb-1">
                                    Acesso Único
                                  </div>
                                  <div className="text-xs text-green-400 font-extrabold">{formattedAmount}</div>
                                </td>
                                <td className="py-3 px-4 font-mono font-bold text-purple-300">{client.pass}</td>
                                <td className="py-3 px-4">
                                  {isBlocked ? (
                                    <span className="px-2.5 py-1 bg-red-950/60 border border-red-500/40 text-red-400 rounded-full text-xs font-semibold">
                                      Bloqueado
                                    </span>
                                  ) : (
                                    <span className="px-2.5 py-1 bg-green-950/60 border border-green-500/40 text-green-400 rounded-full text-xs font-semibold">
                                      Ativo
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      onClick={() => {
                                        const message = `Olá *${client.name}*! Seus dados de acesso ao *MagicIA*:\n\n🔑 *Senha:* ${client.pass}\n💰 *Valor:* R$ 47,00 (Acesso Único)\n\nAcesse a plataforma e digite sua senha para gerar suas fotos de produtos!`;
                                        copyToClipboard(message);
                                      }}
                                      title="Copiar Dados"
                                      className="p-1.5 bg-gray-800 hover:bg-gray-700 text-purple-300 rounded transition-colors cursor-pointer"
                                    >
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth="2"
                                          d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                                        />
                                      </svg>
                                    </button>
                                    <button
                                      onClick={() => {
                                        const updated = clients.map((c) =>
                                          c.id === client.id
                                            ? { ...c, status: c.status === 'blocked' ? 'active' : 'blocked' }
                                            : c
                                        );
                                        saveClients(updated);
                                        showToast('Status do cliente alterado.');
                                      }}
                                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                                        isBlocked
                                          ? 'bg-green-900/40 hover:bg-green-900/70 text-green-300'
                                          : 'bg-yellow-900/40 hover:bg-yellow-900/70 text-yellow-300'
                                      }`}
                                    >
                                      {isBlocked ? 'Desbloquear' : 'Bloquear'}
                                    </button>
                                    <button
                                      onClick={() => {
                                        setConfirmDialog({
                                          open: true,
                                          title: 'Excluir Cliente',
                                          message: `Remover cliente ${client.name}?`,
                                          onConfirm: () => {
                                            const updated = clients.filter((c) => c.id !== client.id);
                                            saveClients(updated);
                                            showToast('Cliente removido.');
                                          },
                                        });
                                      }}
                                      title="Excluir"
                                      className="p-1.5 bg-red-950/40 hover:bg-red-900/70 text-red-400 rounded transition-colors cursor-pointer"
                                    >
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth="2"
                                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                        />
                                      </svg>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB FINANCEIRO */}
            {adminTab === 'finance' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-[#0a0a0c] p-4 rounded-xl border border-gray-800">
                    <p className="text-xs text-gray-400 font-medium uppercase">Faturamento Total Acumulado</p>
                    <p className="text-2xl font-extrabold text-green-400 mt-1">
                      {totalRevenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </p>
                  </div>
                  <div className="bg-[#0a0a0c] p-4 rounded-xl border border-gray-800">
                    <p className="text-xs text-gray-400 font-medium uppercase">Receita Deste Mês</p>
                    <p className="text-2xl font-extrabold text-emerald-400 mt-1">
                      {totalRevenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </p>
                  </div>
                  <div className="bg-[#0a0a0c] p-4 rounded-xl border border-gray-800">
                    <p className="text-xs text-gray-400 font-medium uppercase">A Receber / Pendente</p>
                    <p className="text-2xl font-extrabold text-yellow-400 mt-1">
                      {pendingRevenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </p>
                  </div>
                  <div className="bg-[#0a0a0c] p-4 rounded-xl border border-gray-800">
                    <p className="text-xs text-gray-400 font-medium uppercase">Ticket Médio por Cliente</p>
                    <p className="text-2xl font-extrabold text-purple-400 mt-1">
                      {avgTicket.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </p>
                  </div>
                </div>

                <div className="bg-[#0a0a0c] border border-gray-800 rounded-xl p-5">
                  <h3 className="text-base font-semibold text-gray-200 mb-3 flex items-center gap-2">
                    <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    Lançamento Manual de Venda / Entrada Extra
                  </h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const desc = txDesc.trim();
                      const val = parseFloat(txAmount) || 0;
                      if (!desc || val <= 0) {
                        showToast('Preencha a descrição e um valor válido.');
                        return;
                      }
                      const updated = [
                        {
                          id: 'tx_manual_' + Date.now(),
                          date: new Date().toLocaleDateString('pt-BR'),
                          description: desc,
                          method: 'Lançamento Manual',
                          amount: val,
                          status: txStatus,
                        },
                        ...transactions,
                      ];
                      saveTransactions(updated);
                      setTxDesc('');
                      setTxAmount('49.90');
                      showToast('Lançamento adicionado ao financeiro!');
                    }}
                    className="grid grid-cols-1 sm:grid-cols-4 gap-4"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1">Descrição</label>
                      <input
                        type="text"
                        value={txDesc}
                        onChange={(e) => setTxDesc(e.target.value)}
                        required
                        placeholder="Ex: Mensalidade Cliente X"
                        className="w-full bg-[#141418] border border-gray-700 rounded-lg p-2 text-sm text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1">Valor (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={txAmount}
                        onChange={(e) => setTxAmount(e.target.value)}
                        required
                        className="w-full bg-[#141418] border border-gray-700 rounded-lg p-2 text-sm text-green-400 font-semibold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1">Status</label>
                      <select
                        value={txStatus}
                        onChange={(e) => setTxStatus(e.target.value)}
                        className="w-full bg-[#141418] border border-gray-700 rounded-lg p-2 text-sm text-white focus:outline-none"
                      >
                        <option value="Pago">Confirmado / Pago</option>
                        <option value="Pendente">Pendente / A Cobrar</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        type="submit"
                        className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg text-sm transition-colors cursor-pointer"
                      >
                        + Adicionar Lançamento
                      </button>
                    </div>
                  </form>
                </div>

                <div className="bg-[#0a0a0c] border border-gray-800 rounded-xl overflow-hidden">
                  <div className="p-4 border-b border-gray-800 flex justify-between items-center">
                    <h3 className="text-base font-semibold text-gray-200">Extrato Financeiro e Vendas</h3>
                    <button
                      onClick={() => {
                        let text = '=== RELATÓRIO FINANCEIRO MAGICIA ===\n\n';
                        transactions.forEach((t) => {
                          text += `• ${t.date} | ${t.description} | R$ ${(t.amount || 0).toFixed(2)} | Status: ${t.status}\n`;
                        });
                        copyToClipboard(text);
                      }}
                      className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 py-1.5 px-3 rounded-lg border border-gray-700 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                        />
                      </svg>
                      Exportar Resumo
                    </button>
                  </div>
                  <div className="overflow-x-auto max-h-[350px]">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#141418] text-gray-400 text-xs uppercase tracking-wider sticky top-0">
                        <tr>
                          <th className="py-3 px-4">Data / Hora</th>
                          <th className="py-3 px-4">Descrição / Cliente</th>
                          <th className="py-3 px-4">Valor (R$)</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-800/60 text-gray-300">
                        {transactions.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="text-center py-6 text-gray-500">
                              Nenhum lançamento registrado.
                            </td>
                          </tr>
                        ) : (
                          transactions.map((tx) => {
                            const isPaid = tx.status === 'Pago';
                            return (
                              <tr key={tx.id} className="hover:bg-[#141418] transition-colors">
                                <td className="py-3 px-4 text-xs text-gray-400">{tx.date}</td>
                                <td className="py-3 px-4 font-medium text-white text-xs">{tx.description}</td>
                                <td className="py-3 px-4 text-xs font-bold text-green-400">
                                  {(tx.amount || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                                </td>
                                <td className="py-3 px-4">
                                  {isPaid ? (
                                    <span className="px-2 py-0.5 bg-green-950/60 text-green-400 rounded-full text-[11px] font-semibold">
                                      Pago
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 bg-yellow-950/60 text-yellow-400 rounded-full text-[11px] font-semibold">
                                      Pendente
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <div className="flex items-center justify-end gap-2">
                                    {!isPaid && (
                                      <button
                                        onClick={() => {
                                          const updated = transactions.map((t) =>
                                            t.id === tx.id ? { ...t, status: 'Pago' } : t
                                          );
                                          saveTransactions(updated);
                                          showToast('Pagamento confirmado!');
                                        }}
                                        className="px-2 py-1 text-[11px] bg-green-900/40 text-green-300 rounded cursor-pointer"
                                      >
                                        Marcar Pago
                                      </button>
                                    )}
                                    <button
                                      onClick={() => {
                                        setConfirmDialog({
                                          open: true,
                                          title: 'Remover Lançamento',
                                          message: 'Remover este lançamento financeiro?',
                                          onConfirm: () => {
                                            const updated = transactions.filter((t) => t.id !== tx.id);
                                            saveTransactions(updated);
                                            showToast('Lançamento removido.');
                                          },
                                        });
                                      }}
                                      className="p-1 bg-red-950/40 text-red-400 rounded cursor-pointer"
                                    >
                                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth="2"
                                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                        />
                                      </svg>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MAIN APP CONTAINER */}
      <div className="container mx-auto p-4 sm:p-6 lg:p-8 flex-grow">
        {/* HEADER */}
        <header className="flex flex-col md:flex-row justify-between items-center bg-[#111111] p-6 md:p-8 rounded-2xl border border-gray-800 mb-8 shadow-2xl">
          <div className="text-center md:text-left mb-6 md:mb-0">
            <div className="flex items-center justify-center md:justify-start gap-3">
              {onClose && (
                <button
                  onClick={onClose}
                  className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                  </svg>
                  Voltar à WiseMagic
                </button>
              )}
              <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-purple-500 to-pink-500 bg-clip-text text-transparent pb-1">
                MagicIA
              </h1>
              <button
                onClick={() => setIsAdminOpen(true)}
                title="Abrir Painel Admin"
                className="p-2 bg-purple-900/30 hover:bg-purple-900/50 border border-purple-500/30 text-purple-300 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                  />
                </svg>
                ADM
              </button>
            </div>
            <p className="text-gray-400 mt-2 max-w-xl mx-auto md:mx-0">
              Cenários mágicos de alto padrão para seus produtos artesanais em segundos.{' '}
              <span className="text-purple-400 font-semibold">Criado com amor por Diane Artes</span>.
            </p>
          </div>
          <div className="w-full md:w-auto">
            <button
              onClick={handleGenerate}
              disabled={status === 'generating'}
              className="w-full md:w-auto flex items-center justify-center gap-2 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-4 px-8 rounded-xl shadow-lg shadow-purple-900/30 transition-all duration-300 transform active:scale-95 border border-white/10 text-lg cursor-pointer disabled:opacity-50"
            >
              <span>{status === 'generating' ? 'Gerando Magia...' : 'Gerar Fotos Mágicas'}</span>
              {status === 'generating' && (
                <div className="w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
              )}
            </button>
          </div>
        </header>

        {/* 2-COLUMN LAYOUT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:gap-8">
          {/* ASIDE (LEFT CONTROLS) */}
          <aside className="lg:col-span-5 mb-8 lg:mb-0">
            <div className="bg-[#111111] p-6 rounded-2xl border border-[#27272a] shadow-lg space-y-6">
              {/* 1. CARREGUE SEU PRODUTO */}
              <div>
                <h2 className="text-xl font-semibold mb-1 text-gray-200">1. Carregue seu(s) produto(s)</h2>
                <p className="text-sm text-gray-400 mb-4">Adicione até 4 imagens para compor a cena.</p>

                <div className="grid grid-cols-4 gap-3">
                  {[0, 1, 2, 3].map((index) => {
                    const img = productImages[index];
                    return (
                      <div
                        key={index}
                        onClick={() => fileInputRefs[index].current?.click()}
                        className="relative w-full aspect-square border-2 border-dashed border-[#3f3f46] hover:border-purple-500 bg-[#0a0a0a] rounded-lg flex items-center justify-center text-center cursor-pointer transition-colors overflow-hidden"
                      >
                        <input
                          ref={fileInputRefs[index]}
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              handleProductFile(e.target.files[0], index);
                            }
                          }}
                          className="hidden"
                        />
                        {!img ? (
                          <div className="text-gray-400 p-1 pointer-events-none">
                            <svg
                              className="mx-auto h-5 w-5 text-gray-500"
                              fill="none"
                              viewBox="0 0 24 24"
                              strokeWidth="1.5"
                              stroke="currentColor"
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                            </svg>
                            <p className="mt-1 text-[9px] font-semibold uppercase tracking-wider">Foto {index + 1}</p>
                          </div>
                        ) : (
                          <>
                            <img
                              src={img.originalSrc}
                              className="w-full h-full object-contain rounded-lg p-1 bg-black"
                              alt={`Foto ${index + 1}`}
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeProductImage(index);
                              }}
                              className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold z-10 hover:bg-red-600 transition-colors shadow-md"
                            >
                              ×
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-2 text-center text-sm h-5 font-medium">
                  {productImages.some(Boolean) ? (
                    <span className="text-purple-400">
                      {productImages.filter(Boolean).length} imagem(ns) pronta(s).
                    </span>
                  ) : (
                    <span className="text-gray-500">Aguardando imagem do produto...</span>
                  )}
                </div>
              </div>

              {/* 1.5 O QUE É O SEU PRODUTO? */}
              <div>
                <div className="mb-4">
                  <h2 className="text-xl font-semibold mb-2 text-gray-200">1.5. O que é o seu produto?</h2>
                  <input
                    type="text"
                    value={productType}
                    onChange={(e) => setProductType(e.target.value)}
                    className="w-full border border-[#27272a] bg-black rounded-lg p-3 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition outline-none font-medium text-purple-300"
                    placeholder="Ex: um pano de prato, uma necessaire, uma bolsa..."
                  />
                </div>

                {/* 2. DESCRIÇÃO E ESTILO */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-2 gap-2">
                  <h2 className="text-xl font-semibold text-gray-200">2. Descrição e Estilo</h2>
                  <div className="flex flex-row gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={handleAnalisar}
                      disabled={isAnalyzing}
                      className="flex-1 sm:flex-none text-xs font-medium bg-[#1a1a1a] border border-gray-700 hover:bg-gray-800 text-gray-300 py-2 px-3 rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {isAnalyzing ? 'Analisando...' : 'Analisar Produto'}
                    </button>
                    <button
                      type="button"
                      onClick={handleIdeia}
                      disabled={isIdeating}
                      className="flex-1 sm:flex-none text-xs font-medium bg-[#2a1b3d] border border-purple-500/50 hover:border-purple-400 text-purple-300 py-2 px-3 rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72Z" />
                        <path d="m14 7 3 3" />
                        <path d="M5 6v4" />
                        <path d="M19 14v4" />
                        <path d="M10 2v2" />
                        <path d="M7 8H3" />
                        <path d="M21 16h-4" />
                        <path d="M11 3H9" />
                      </svg>
                      {isIdeating ? 'Criando...' : 'Idéia Criativa'}
                    </button>
                  </div>
                </div>
                <textarea
                  value={sceneDescription}
                  onChange={(e) => setSceneDescription(e.target.value)}
                  rows={3}
                  className="w-full border border-[#27272a] bg-black rounded-lg p-3 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition outline-none resize-none text-gray-200"
                  placeholder="Descreva o cenário detalhado ou use os botões acima..."
                />
              </div>

              {/* 3. CONFIGURAÇÕES DA IMAGEM */}
              <div className="border-t border-gray-800 pt-4">
                <h2 className="text-xl font-semibold mb-3 text-gray-200">3. Configurações da Imagem</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <h3 className="text-xs font-semibold text-gray-400 mb-2 uppercase tracking-wider">Formato</h3>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setImageFormat('feed')}
                        className={`flex-1 text-center py-2 px-2 border rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          imageFormat === 'feed'
                            ? 'bg-purple-900/30 border-purple-500 text-purple-300'
                            : 'bg-black border-gray-700 text-gray-400'
                        }`}
                      >
                        Feed (4:5)
                      </button>
                      <button
                        type="button"
                        onClick={() => setImageFormat('stories')}
                        className={`flex-1 text-center py-2 px-2 border rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          imageFormat === 'stories'
                            ? 'bg-purple-900/30 border-purple-500 text-purple-300'
                            : 'bg-black border-gray-700 text-gray-400'
                        }`}
                      >
                        Stories
                      </button>
                    </div>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-gray-400 mb-2 uppercase tracking-wider">Quantidade</h3>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setImageQuantity(2)}
                        className={`flex-1 text-center py-2 px-2 border rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          imageQuantity === 2
                            ? 'bg-purple-900/30 border-purple-500 text-purple-300'
                            : 'bg-black border-gray-700 text-gray-400'
                        }`}
                      >
                        2 Fotos
                      </button>
                      <button
                        type="button"
                        onClick={() => setImageQuantity(4)}
                        className={`flex-1 text-center py-2 px-2 border rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          imageQuantity === 4
                            ? 'bg-purple-900/30 border-purple-500 text-purple-300'
                            : 'bg-black border-gray-700 text-gray-400'
                        }`}
                      >
                        4 Fotos
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* PALETA DE CORES */}
                  <div className="border border-gray-800 rounded-xl p-3 bg-[#0a0a0a] flex flex-col justify-between">
                    <h3 className="text-xs font-semibold text-gray-300 mb-2 uppercase tracking-wider">Paleta de Cores</h3>
                    <div
                      onClick={() => paletteInputRef.current?.click()}
                      className="relative w-full h-16 border-2 border-dashed border-gray-700 hover:border-purple-500 rounded-lg flex items-center justify-center text-center cursor-pointer transition-colors overflow-hidden group"
                    >
                      <input
                        ref={paletteInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            handlePaletteFile(e.target.files[0]);
                          }
                        }}
                        className="hidden"
                      />
                      {!paletteImage ? (
                        <div className="text-gray-400 p-2 pointer-events-none">
                          <span className="text-[10px] uppercase font-semibold text-purple-400">
                            Enviar Imagem Cores
                          </span>
                        </div>
                      ) : (
                        <>
                          <img src={paletteImage} className="absolute inset-0 w-full h-full object-cover" alt="Palette" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removePalette();
                            }}
                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold z-30 hover:bg-red-600 shadow-md"
                          >
                            ×
                          </button>
                        </>
                      )}
                    </div>
                    <div className="flex items-center justify-center gap-2 mt-2 h-5">
                      {paletteColors.map((hex, idx) => (
                        <div
                          key={idx}
                          className="w-5 h-5 rounded-full border border-white/60 shadow-md"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* CENÁRIO DE FUNDO */}
                  <div className="border border-gray-800 rounded-xl p-3 bg-[#0a0a0a] flex flex-col justify-between">
                    <h3 className="text-xs font-semibold text-gray-300 mb-2 uppercase tracking-wider">Cenário de Fundo</h3>
                    <div
                      onClick={() => sceneInputRef.current?.click()}
                      className="relative w-full h-16 border-2 border-dashed border-gray-700 hover:border-purple-500 rounded-lg flex items-center justify-center text-center cursor-pointer transition-colors overflow-hidden group"
                    >
                      <input
                        ref={sceneInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            handleSceneFile(e.target.files[0]);
                          }
                        }}
                        className="hidden"
                      />
                      {!sceneBase64 ? (
                        <div className="text-gray-400 p-2 pointer-events-none">
                          <span className="text-[10px] uppercase font-semibold text-purple-400">Enviar Fundo Exato</span>
                        </div>
                      ) : (
                        <>
                          <img src={sceneBase64} className="absolute inset-0 w-full h-full object-cover" alt="Scene" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeScene();
                            }}
                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold z-30 hover:bg-red-600 shadow-md"
                          >
                            ×
                          </button>
                        </>
                      )}
                    </div>
                    <div className="mt-2 h-5" />
                  </div>
                </div>
              </div>

              {/* 4. ADICIONE SUA LOGO */}
              <div className="border-t border-gray-800 pt-4">
                <h2 className="text-xl font-semibold mb-1 text-gray-200">4. Adicione sua Logo (Opcional)</h2>
                <p className="text-sm text-gray-400 mb-3">Assine todas as fotos geradas.</p>

                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png, image/svg+xml"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleLogoFile(e.target.files[0]);
                    }
                  }}
                  className="hidden"
                />

                <div className="flex flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="flex-1 text-sm bg-purple-900/20 border border-purple-500/50 text-purple-300 rounded-lg py-2.5 px-4 hover:bg-purple-900/40 transition-colors font-medium cursor-pointer"
                  >
                    {logoState.src ? 'Trocar Logo' : 'Carregar Logo'}
                  </button>
                  {logoState.src && (
                    <button
                      type="button"
                      onClick={removeLogo}
                      className="flex-1 text-sm bg-red-950/20 border border-red-500/50 text-red-400 rounded-lg py-2.5 px-4 hover:bg-red-950/40 transition-colors font-medium cursor-pointer"
                    >
                      Remover Logo
                    </button>
                  )}
                </div>

                {/* Preview e posicionador da Logo */}
                {logoState.src && (
                  <div
                    ref={logoPreviewAreaRef}
                    className="relative mt-3 h-28 bg-black rounded-lg overflow-hidden border border-gray-700 flex items-center justify-center select-none"
                  >
                    <div
                      onMouseDown={handleLogoMouseDown}
                      className="absolute cursor-move select-none"
                      style={{
                        left: `${logoState.x}%`,
                        top: `${logoState.y}%`,
                        transform: 'translate(-50%, -50%)',
                        width: `${logoState.width}%`,
                      }}
                    >
                      <img
                        src={logoState.src}
                        className="block w-full h-auto pointer-events-none select-none"
                        style={{ opacity: logoState.opacity }}
                        alt="Logo Preview"
                      />
                    </div>
                  </div>
                )}

                {logoState.src && (
                  <div className="grid grid-cols-2 gap-3 mt-3 bg-[#0a0a0a] p-3 rounded-xl border border-gray-800">
                    <div>
                      <label className="block text-[10px] font-semibold text-gray-400 mb-1 uppercase tracking-wider">
                        Tamanho Logo ({Math.round(logoState.width)}%)
                      </label>
                      <input
                        type="range"
                        min="5"
                        max="100"
                        step="1"
                        value={logoState.width}
                        onChange={(e) => {
                          const w = parseFloat(e.target.value);
                          setLogoState((prev) => {
                            const updated = { ...prev, width: w };
                            if (generatedImages.length > 0) {
                              setGeneratedImages((imgs) =>
                                imgs.map((im) => ({ ...im, logoConfig: { ...updated } }))
                              );
                            }
                            return updated;
                          });
                        }}
                        className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-gray-400 mb-1 uppercase tracking-wider">
                        Opacidade Logo ({Math.round(logoState.opacity * 100)}%)
                      </label>
                      <input
                        type="range"
                        min="0.1"
                        max="1"
                        step="0.05"
                        value={logoState.opacity}
                        onChange={(e) => {
                          const o = parseFloat(e.target.value);
                          setLogoState((prev) => {
                            const updated = { ...prev, opacity: o };
                            if (generatedImages.length > 0) {
                              setGeneratedImages((imgs) =>
                                imgs.map((im) => ({ ...im, logoConfig: { ...updated } }))
                              );
                            }
                            return updated;
                          });
                        }}
                        className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </aside>

          {/* MAIN GALLERY (RIGHT) */}
          <main className="lg:col-span-7">
            <div className="flex items-center justify-between mb-4 px-2">
              <h2 className="text-2xl font-semibold text-gray-200">Galeria Mágica</h2>
              {generationInfo && <p className="text-sm text-pink-400 font-medium animate-pulse">{generationInfo}</p>}
            </div>

            {/* GALLERY ITEMS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {status === 'generating' ? (
                // Skeletons while generating
                Array.from({ length: imageQuantity }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`${
                      imageFormat === 'stories' ? 'aspect-[9/16]' : 'aspect-[4/5]'
                    } bg-[#111111] rounded-xl border border-gray-800 flex flex-col items-center justify-center shadow-lg p-6 text-center`}
                  >
                    <div className="w-12 h-12 rounded-full border-4 border-purple-500 border-t-pink-500 animate-spin mb-4" />
                    <p className="text-sm font-semibold text-purple-400 animate-pulse">Criando cenário fotográfico...</p>
                    <p className="text-xs text-gray-500 mt-1">Identificando categoria e iluminação</p>
                  </div>
                ))
              ) : generatedImages.length === 0 ? (
                // Empty placeholder
                <div className="col-span-full text-center py-20 px-6 bg-[#111111] rounded-2xl border border-gray-800 border-dashed">
                  <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gray-900 mb-4">
                    <svg
                      className="h-10 w-10 text-gray-600"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth="1.5"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.4-2.245c0-.399-.078-.78-.22-1.128zm0 0a15.998 15.998 0 003.388-1.62m-5.043-.025a15.994 15.994 0 011.622-3.395m3.42 3.42a15.995 15.995 0 004.764-4.648l3.879-6.873a2.25 2.25 0 00-3.236-3.236l-6.873 3.879a15.995 15.995 0 00-4.648 4.764m3.42 3.42a15.995 15.995 0 01-4.764 4.648l-3.879 6.873a2.25 2.25 0 003.236 3.236l6.873-3.879a15.995 15.995 0 004.648-4.764"
                      />
                    </svg>
                  </div>
                  <h3 className="text-lg font-medium text-gray-300">Sua galeria está vazia</h3>
                  <p className="mt-2 text-gray-500 max-w-sm mx-auto">
                    Carregue seus produtos e clique em "Gerar Fotos Mágicas" no topo.
                  </p>
                </div>
              ) : (
                generatedImages.map((imgData, index) => {
                  const texts = parseSocialCopy(imgData.socialCopy);
                  const hasLogo = imgData.logoConfig && imgData.logoConfig.src;
                  const aspectRatioClass = imageFormat === 'stories' ? 'aspect-[9/16]' : 'aspect-[4/5]';

                  return (
                    <div
                      key={imgData.id}
                      className="bg-[#111111] rounded-xl border border-gray-800 overflow-hidden flex flex-col shadow-lg relative"
                    >
                      {/* Delete button */}
                      <button
                        type="button"
                        onClick={() => handleDeleteImage(imgData.id)}
                        className="absolute top-2 right-2 bg-black/60 border border-gray-600 hover:bg-red-700 text-gray-300 hover:text-white rounded-full p-2 transition-colors z-20 shadow-md cursor-pointer"
                        title="Excluir"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                      </button>

                      {/* Image Container with Watermark Logo */}
                      <div className={`relative ${aspectRatioClass} bg-black overflow-hidden select-none`}>
                        <img
                          src={imgData.imageUrl}
                          alt="Foto gerada"
                          className="w-full h-full object-cover pointer-events-none"
                          draggable="false"
                        />
                        {hasLogo && (
                          <div
                            className="absolute cursor-move select-none"
                            style={{
                              left: `${imgData.logoConfig.x}%`,
                              top: `${imgData.logoConfig.y}%`,
                              width: `${imgData.logoConfig.width}%`,
                              transform: 'translate(-50%, -50%)',
                            }}
                          >
                            <img
                              src={imgData.logoConfig.src}
                              className="block w-full h-auto pointer-events-none select-none"
                              style={{ opacity: imgData.logoConfig.opacity }}
                              draggable="false"
                              alt="Logo Overlay"
                            />
                          </div>
                        )}
                      </div>

                      {/* Social Copywriter Sections */}
                      <div className="p-3 bg-[#0a0a0a] border-t border-gray-800 text-xs flex flex-col gap-3">
                        <div>
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-semibold text-purple-400 text-[10px] uppercase">
                              STORIES (3 IDEIAS)
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(texts.stories)}
                              className="text-[10px] bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-0.5 rounded cursor-pointer"
                            >
                              Copiar
                            </button>
                          </div>
                          <div className="text-gray-300 max-h-24 overflow-y-auto bg-black/50 p-2 rounded border border-gray-800 whitespace-pre-wrap">
                            {texts.stories}
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-semibold text-purple-400 text-[10px] uppercase">
                              FEED / REELS
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(texts.feed)}
                              className="text-[10px] bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-0.5 rounded cursor-pointer"
                            >
                              Copiar
                            </button>
                          </div>
                          <div className="text-gray-300 max-h-32 overflow-y-auto bg-black/50 p-2 rounded border border-gray-800 whitespace-pre-wrap">
                            {texts.feed}
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-semibold text-purple-400 text-[10px] uppercase">
                              WHATSAPP
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(texts.whatsapp)}
                              className="text-[10px] bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-0.5 rounded cursor-pointer"
                            >
                              Copiar
                            </button>
                          </div>
                          <div className="text-gray-300 max-h-24 overflow-y-auto bg-black/50 p-2 rounded border border-gray-800 whitespace-pre-wrap">
                            {texts.whatsapp}
                          </div>
                        </div>
                      </div>

                      {/* Download Buttons */}
                      <div className="p-3 border-t border-gray-800 bg-[#111115] flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadImage(index)}
                          className="flex-1 flex items-center justify-center gap-1 bg-purple-600 text-white font-semibold py-2 px-3 rounded-lg hover:bg-purple-700 text-xs cursor-pointer transition-colors"
                        >
                          Baixar Imagem
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(index)}
                          className="flex-1 flex items-center justify-center gap-1 bg-gray-800 hover:bg-gray-700 text-gray-200 font-semibold py-2 px-3 rounded-lg border border-gray-700 text-xs cursor-pointer transition-colors"
                        >
                          Baixar PDF
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </main>
        </div>
      </div>

      {/* TOAST POPUP */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 bg-gray-900 border-l-4 border-purple-500 text-gray-200 py-3 px-6 rounded-lg shadow-2xl flex items-center gap-3 z-50 animate-bounce">
          <svg className="w-5 h-5 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <p className="font-medium text-sm">{toastMessage}</p>
        </div>
      )}

      {/* FOOTER */}
      <footer className="w-full text-center py-6 border-t border-gray-900 mt-12 bg-[#0a0a0c]">
        <p className="text-xs text-gray-400 font-medium tracking-wide">
          ✨ Feito com muito amor e carinho por{' '}
          <span className="text-purple-400 font-bold">Diane Artes</span> © 2026. Todos os direitos reservados.
        </p>
      </footer>
    </div>
  );
};

export default MagicIAApp;
