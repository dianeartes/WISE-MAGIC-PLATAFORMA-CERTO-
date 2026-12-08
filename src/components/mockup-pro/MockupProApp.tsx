import React, { useState, useEffect, useRef } from 'react';
import {
  Upload, Image as ImageIcon, Shirt, Coffee, Book,
  ShoppingBag, Baby, ChevronDown, Wand2, Download,
  CheckCircle2, Loader2, Sparkles, User, Users, Palette, Droplet, Layers,
  LayoutGrid, Smartphone, Type, Box, Square,
  Maximize, Minimize
} from 'lucide-react';
import { sessionTokenHeaders } from '../../lib/space-client';

// --- MOCKUP PRO: GERAÇÃO VIA SERVIDOR (PR #14) ---
// A chave do Gemini fica só no servidor (Admin API / .env) e nunca vai para
// o navegador. O app chama POST /api/gemini/generate-image com o token da
// sessão (login + Premium), como o Arte Mágica faz. O servidor usa o modelo
// gemini-nano-banana-2.1 e a arte é enviada em JPEG (o Google só aceita JPEG
// nesse campo). Erro real da IA aparece em pt-BR na tela, sem foto falsa.

// --- TRADUTOR DA IA PARA BUSCA DE CENÁRIOS PERFEITOS ---
const PRODUCT_KEYWORDS: Record<string, string> = {
  caneca: 'white ceramic mug', caneca_2: 'two white ceramic mugs', caneca_magica: 'black magic mug', caneca_coracao: 'white heart-shaped mug',
  caneca_esmalte: 'white enamel mug', garrafa_termica: 'white thermos bottle', copo_termico: 'white tumbler',
  squeeze: 'white aluminum water bottle', porta_copo: 'white coaster', camiseta: 'plain white t-shirt', moletom: 'plain white hoodie',
  regata: 'plain white tank top', body: 'plain white baby onesie', avental: 'plain white apron', chinelo: 'white flip flops',
  almofada: 'white square throw pillow', azulejo: 'white ceramic tile', toalha: 'white towel', quebra_cabeca: 'white jigsaw puzzle',
  relogio: 'white wall clock', ecobag: 'white canvas tote bag with shoulder straps', sacochila: 'white drawstring bag',
  necessaire: 'white makeup bag', mousepad: 'white mousepad', capa_celular: 'white phone case',
  chaveiro: 'white keychain', caderno: 'white spiral notebook with metal wire binding'
};

const MODEL_KEYWORDS: Record<string, string> = {
  mulher: 'beautiful female model', homem: 'handsome male model', menino: 'cute young boy', bebe: 'adorable baby', sozinha: 'standalone product'
};

interface Scenario { id: string; name: string; keywords: string; }

const SCENARIOS: Scenario[] = [
  { id: 'auto', name: 'IA: Harmonizar Automaticamente', keywords: 'in a modern aesthetic studio setup with soft lighting' },
  { id: 'vista_superior', name: 'Vista Superior (Flat Lay)', keywords: 'flat lay photography on a minimalist clean table' },
  { id: 'mesa_trabalho', name: 'Mesa de Trabalho (Notebook e Café)', keywords: 'placed on a modern bright workspace desk with coffee and laptop nearby' },
  { id: 'sala_moderna', name: 'Sala Moderna', keywords: 'in a modern cozy living room with natural light' },
  { id: 'escritorio', name: 'Escritório Moderno', keywords: 'in a bright modern office environment' },
  { id: 'varanda', name: 'Varanda Aconchegante', keywords: 'on a cozy balcony with plants, city view and beautiful sunlight' },
  { id: 'natal', name: 'Cenário Natalino', keywords: 'in a festive cozy christmas setting with warm bokeh lights' },
  { id: 'praca', name: 'Praça Arborizada', keywords: 'outdoors in a sunny beautiful park with green trees' },
  { id: 'urbana', name: 'Rua Urbana Descolada', keywords: 'in a cool aesthetic urban street setting during golden hour' },
  { id: 'floresta', name: 'Floresta Encantada', keywords: 'in a magical lush enchanted forest with god rays' },
  { id: 'mesa_festa', name: 'Mesa de Festa', keywords: 'on a beautifully decorated party table' },
  { id: 'cafeteria', name: 'Cafeteria Aconchegante', keywords: 'in a warm cozy aesthetic coffee shop' },
  { id: 'praia', name: 'Praia Tropical', keywords: 'on a beautiful tropical white sand beach with ocean background' },
  { id: 'quarto_infantil', name: 'Quarto Infantil', keywords: 'in a bright cute kids bedroom with wooden toys' },
  { id: 'jardim', name: 'Jardim Botânico', keywords: 'in a lush green botanical garden with flowers' },
  { id: 'madeira', name: 'Madeira Rústica', keywords: 'on a premium rustic wooden background texture' },
  { id: 'luxo', name: 'Luxo (Mármore e Ouro)', keywords: 'in a luxurious elegant setting with white marble and gold accents' },
  { id: 'cozinha', name: 'Cozinha Moderna', keywords: 'in a bright clean modern minimalist kitchen' },
  { id: 'revista', name: 'Capa de Revista', keywords: 'high fashion magazine editorial style photography, dramatic lighting' },
  { id: 'fundo_natureza', name: 'Fundo de Natureza', keywords: 'with a breathtaking beautiful nature landscape background' },
  { id: 'estudio_neutro', name: 'Estúdio (Fundo Neutro)', keywords: 'in a professional photography studio with a clean neutral grey backdrop' },
  { id: 'personalizado', name: '✨ Outro (Descrever)', keywords: '' },
];

interface Option { id: string; name: string; icon?: React.ReactNode; }

const PRODUCTS: Option[] = [
  { id: 'camiseta', name: 'Camiseta', icon: <Shirt size={16} /> },
  { id: 'moletom', name: 'Moletom', icon: <Box size={16} /> },
  { id: 'regata', name: 'Regata', icon: <Shirt size={16} /> },
  { id: 'caneca', name: 'Caneca', icon: <Coffee size={16} /> },
  { id: 'garrafa_termica', name: 'Garrafa Térmica', icon: <Droplet size={16} /> },
  { id: 'ecobag', name: 'Ecobag', icon: <ShoppingBag size={16} /> },
  { id: 'almofada', name: 'Almofada', icon: <Square size={16} /> },
  { id: 'caderno', name: 'Caderno', icon: <Book size={16} /> },
  { id: 'capa_celular', name: 'Capa de Celular', icon: <Smartphone size={16} /> },
  { id: 'body', name: 'Body de Bebê', icon: <Baby size={16} /> },
];

const MODELS: Option[] = [
  { id: 'mulher', name: 'Modelo Mulher', icon: <User size={16} /> },
  { id: 'homem', name: 'Modelo Homem', icon: <User size={16} /> },
  { id: 'menino', name: 'Menino/Criança', icon: <Users size={16} /> },
  { id: 'bebe', name: 'Bebê', icon: <Baby size={16} /> },
  { id: 'sozinha', name: 'Peça Sozinha (Sem Modelo)', icon: <ImageIcon size={16} /> },
];

interface FormatOption extends Option { aspect: string; ratio: string; }

const FORMATS: FormatOption[] = [
  { id: 'feed-square', name: 'Feed (1:1)', icon: <LayoutGrid size={16} />, aspect: 'aspect-square', ratio: '1:1' },
  { id: 'feed-portrait', name: 'Feed Retrato (4:5)', icon: <LayoutGrid size={16} />, aspect: 'aspect-[4/5]', ratio: '4:5' },
  { id: 'story', name: 'Story/Reels (9:16)', icon: <Smartphone size={16} />, aspect: 'aspect-[9/16]', ratio: '9:16' },
];

// Reduz a arte para no máximo 1024 px e converte para JPEG, que é o formato
// que o Google aceita nesse campo (PNG dá erro de mime_type).
const artToJpegBase64 = (dataUrl: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const max = 1024;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('Não foi possível preparar a arte.')); return; }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const jpeg = canvas.toDataURL('image/jpeg', 0.9);
      resolve(jpeg.split(',')[1]);
    };
    img.onerror = () => reject(new Error('Não foi possível ler a arte enviada.'));
    img.src = dataUrl;
  });
};

// Extrai a mensagem de erro do servidor em pt-BR (o erro vem como string).
const readServerError = async (response: Response): Promise<string> => {
  let message = response.statusText || `Erro ${response.status}`;
  try {
    const data = await response.json();
    if (typeof data.error === 'string' && data.error) message = data.error;
    else if (data.error && data.error.message) message = data.error.message;
    else if (data.message) message = data.message;
  } catch { /* mantém a mensagem padrão */ }
  return message;
};

// Geração de 1 imagem via servidor (login + Premium, chave só no servidor).
const generateImageViaServer = async (prompt: string, artJpegB64: string, aspectRatio: string, retries = 1): Promise<string> => {
  const payload = {
    prompt,
    imageParts: [{ inlineData: { mimeType: 'image/jpeg', data: artJpegB64 } }],
    aspectRatio,
  };
  let lastError = '';
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch('/api/gemini/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const message = await readServerError(response);
        if (response.status === 429 || response.status >= 500) {
          lastError = message;
          await new Promise((r) => setTimeout(r, 2000));
          continue;
        }
        throw new Error(message);
      }
      const result = await response.json();
      if (result.imageUrl) return result.imageUrl;
      if (result.predictions && result.predictions[0]?.bytesBase64Encoded) {
        return `data:image/jpeg;base64,${result.predictions[0].bytesBase64Encoded}`;
      }
      const imagePart = result?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
      if (imagePart) return `data:${imagePart.inlineData.mimeType || 'image/jpeg'};base64,${imagePart.inlineData.data}`;
      throw new Error('A IA não retornou a imagem. Tente gerar novamente.');
    } catch (err: any) {
      lastError = err?.message || 'Falha na geração.';
      if (attempt === retries) throw new Error(lastError);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error(lastError || 'Falha na geração.');
};

// Dropdown Customizado
interface DropdownProps {
  label: string;
  options: Option[];
  selectedId: string;
  onSelect: (id: string) => void;
  className?: string;
}

const Dropdown = ({ label, options, selectedId, onSelect, className = '' }: DropdownProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedOption = options.find(o => o.id === selectedId);

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <label className="block text-xs lg:text-sm font-semibold text-gray-400 mb-1 uppercase tracking-wider">{label}</label>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-xl hover:border-pink-500/50 transition-all text-sm lg:text-base font-medium focus:ring-2 focus:ring-pink-500/20 min-h-[48px]"
      >
        <div className="flex items-center space-x-2 text-left">
          {selectedOption?.icon && <span className="text-pink-400 flex-shrink-0">{selectedOption.icon}</span>}
          <span className="whitespace-normal leading-snug">{selectedOption?.name}</span>
        </div>
        <ChevronDown size={16} className={`text-gray-400 flex-shrink-0 ml-2 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 w-full min-w-[260px] sm:min-w-max bg-[#1a1a1a] border border-gray-700 rounded-xl shadow-2xl z-50 max-h-[50vh] overflow-y-auto custom-scrollbar">
          {options.map(option => (
            <button
              key={option.id}
              onClick={() => { onSelect(option.id); setIsOpen(false); }}
              className={`w-full text-left px-4 py-3 flex items-center space-x-3 hover:bg-gray-800 transition-colors text-sm lg:text-base ${selectedId === option.id ? 'bg-pink-500/10 text-pink-400' : 'text-gray-300'}`}
            >
              {option.icon && <span className={`flex-shrink-0 ${selectedId === option.id ? 'text-pink-400' : 'text-gray-400'}`}>{option.icon}</span>}
              <span className="whitespace-normal leading-snug">{option.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

interface GeneratedResult { id: string; name: string; bgUrl: string | null; }

export default function MockupProApp({ onClose }: { onClose?: () => void } = {}) {
  const [artImage, setArtImage] = useState<string | null>(null);

  // Estados de Configuração
  const [selectedProduct, setSelectedProduct] = useState('camiseta');
  const [selectedModel, setSelectedModel] = useState('mulher');
  const [selectedFormat, setSelectedFormat] = useState('feed-square');
  const [selectedScenario, setSelectedScenario] = useState('varanda');
  const [customScenario, setCustomScenario] = useState('');

  const [printType, setPrintType] = useState('localizada');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedResults, setGeneratedResults] = useState<GeneratedResult[] | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isClothing = ['camiseta', 'moletom', 'regata', 'body', 'avental'].includes(selectedProduct);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setArtImage(event.target?.result as string);
        setGeneratedResults(null);
        setErrorMessage(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const downloadImage = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleGenerate = async () => {
    if (!artImage) return;
    setIsGenerating(true);
    setGeneratedResults(null);
    setErrorMessage(null);

    const currentScenarioObj = SCENARIOS.find(s => s.id === selectedScenario);
    const scenarioNameText = selectedScenario === 'personalizado' && customScenario.trim() !== ''
      ? customScenario
      : currentScenarioObj?.name;

    const scenarioKey = selectedScenario === 'personalizado' ? customScenario : currentScenarioObj?.keywords;
    const pKey = PRODUCT_KEYWORDS[selectedProduct] || 'product';
    const mKey = MODEL_KEYWORDS[selectedModel] || 'standalone';
    const aspectRatio = FORMATS.find(f => f.id === selectedFormat)?.ratio || '1:1';

    // --- CORREÇÕES ESPECÍFICAS (Ecobag e Caderno) ---
    let specificFixes = '';
    if (selectedProduct === 'ecobag' && selectedModel !== 'sozinha') {
      specificFixes = 'The model is holding the tote bag naturally over one shoulder or by the handles in their hand. The straps must NOT be around the neck. ';
    }
    if (selectedProduct === 'caderno') {
      specificFixes = 'Ensure the notebook has a visible metal spiral wire binding. ';
    }

    // --- CORREÇÃO DE PROPORÇÃO (STORY / FEED) ---
    const formatModifiers: Record<string, string> = {
      'feed-square': 'Square 1:1 composition.',
      'feed-portrait': 'Vertical 4:5 portrait photography.',
      'story': 'Tall vertical 9:16 photography, full body or wide vertical framing to fit Instagram story.'
    };
    const formatPrompt = formatModifiers[selectedFormat] || '';

    // O PROMPT MÁGICO PARA A IA Fazer Tudo Sozinha
    const placementInstruction = isClothing && printType === 'total'
      ? 'The design must cover the ENTIRE product (all-over full print).'
      : 'The design must be printed centrally on the front of the product.';

    const basePrompt = mKey === 'standalone product'
      ? `A highly photorealistic commercial mockup of a ${pKey}, ${scenarioKey}. ${specificFixes}IMPORTANT: The provided reference image MUST be seamlessly and naturally printed onto the ${pKey}. ${placementInstruction} Make sure the printed design correctly follows the shadows, lighting, and textures of the object. ${formatPrompt} 8k resolution, highly detailed.`
      : `A highly photorealistic portrait photography of a ${mKey} wearing/holding a ${pKey}, ${scenarioKey}. ${specificFixes}IMPORTANT: The provided reference image MUST be seamlessly and naturally printed onto the ${pKey}. ${placementInstruction} Make sure the printed design correctly follows the wrinkles, shadows, lighting, and textures of the fabric/object. ${formatPrompt} 8k resolution, highly detailed.`;

    // 4 Variações de câmera/pose para não ficar tudo igual
    const variations = [
      { name: `Variação 1 - ${scenarioNameText}`, modifier: "Medium shot, looking directly at the camera." },
      { name: `Variação 2 - ${scenarioNameText}`, modifier: "Candid lifestyle shot, looking slightly away." },
      { name: `Variação 3 - ${scenarioNameText}`, modifier: "Different angle, highly detailed cinematic lighting." },
      { name: `Variação 4 - ${scenarioNameText}`, modifier: "Creative aesthetic pose, focus on the product print." }
    ];

    try {
      // Converte a arte para JPEG (máx. 1024 px) antes de enviar ao servidor.
      const artJpegB64 = await artToJpegBase64(artImage);

      // Dispara a geração das 4 imagens em paralelo com a IA fundindo a arte automaticamente.
      // Cada variação é independente: se uma falhar, as outras ainda aparecem.
      const settled = await Promise.allSettled(
        variations.map(v => generateImageViaServer(`${basePrompt} ${v.modifier}`, artJpegB64, aspectRatio))
      );

      const results: GeneratedResult[] = settled.map((r, index) => ({
        id: `mockup_${index}`,
        name: variations[index].name.replace('✨ Outro (Descrever)', 'Personalizado'),
        bgUrl: r.status === 'fulfilled' ? r.value : null,
      }));

      const failures = settled.filter(r => r.status === 'rejected') as PromiseRejectedResult[];
      if (failures.length === settled.length) {
        setErrorMessage(failures[0]?.reason?.message || 'A IA não conseguiu gerar os mockups. Tente novamente.');
      } else if (failures.length > 0) {
        setErrorMessage(`Algumas variações não geraram (${failures.length} de 4). Tente gerar novamente para completar.`);
      }

      setGeneratedResults(results);
    } catch (error: any) {
      console.error("Falha na geração:", error);
      setErrorMessage(error?.message || 'A IA não conseguiu gerar os mockups. Tente novamente.');
    }

    setIsGenerating(false);
  };

  const currentFormatStyle = FORMATS.find(f => f.id === selectedFormat)?.aspect || 'aspect-square';

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-gray-200 font-sans selection:bg-pink-500 selection:text-white pb-20">

      {/* HEADER */}
      <header className="bg-[#111] border-b border-gray-800 shadow-xl shadow-purple-900/5 sticky top-0 z-50">
        <div className="max-w-7xl lg:max-w-[1600px] mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {onClose && (
              <button
                onClick={onClose}
                type="button"
                className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-lg border border-zinc-700 text-xs lg:text-sm font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
              >
                ← Voltar
              </button>
            )}
            <div className="bg-gradient-to-tr from-purple-600 to-pink-500 p-2 rounded-xl shadow-lg shadow-pink-500/20">
              <Sparkles className="text-white" size={20} />
            </div>
            <h1 className="text-xl lg:text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-500 tracking-tight">
              Mockup Pro <span className="text-gray-400 font-medium text-sm lg:text-base ml-1">Auto AI Studio</span>
            </h1>
          </div>
          <div className="hidden md:flex items-center text-xs lg:text-sm text-green-400 font-medium">
            <CheckCircle2 size={14} className="mr-1" /> Fusão IA Automática Ativa
          </div>
        </div>
      </header>

      <main className="max-w-7xl lg:max-w-[1600px] mx-auto px-4 py-8">

        {/* PAINEL DE CONTROLE DE GERAÇÃO */}
        <div className="bg-[#111] border border-gray-800 rounded-3xl p-6 md:p-8 shadow-2xl mb-12 relative">
          <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none">
            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-purple-600/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3" />
          </div>

          <div className="grid lg:grid-cols-12 gap-8 relative z-10">

            {/* COLUNA ESQUERDA: UPLOAD */}
            <div className="lg:col-span-4 flex flex-col">
              <h2 className="text-lg lg:text-xl font-bold text-white mb-4 flex items-center">
                <Upload className="mr-2 text-pink-400" size={20} />
                A sua Arte Base
              </h2>

              <label className={`flex-1 w-full min-h-[250px] rounded-2xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center overflow-hidden
                ${artImage ? 'border-pink-500 bg-[#1a1a1a]' : 'border-gray-700 hover:border-purple-400 bg-[#151515] hover:bg-[#1a1a1a]'}`}>

                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />

                {artImage ? (
                  <div className="relative w-full h-full flex items-center justify-center p-4">
                    <img src={artImage} alt="Arte enviada" className="max-w-full max-h-full object-contain drop-shadow-xl" />
                    <div className="absolute top-4 right-4 bg-green-500 text-white rounded-full p-1 shadow-lg shadow-green-900/50">
                      <CheckCircle2 size={20} />
                    </div>
                    <div className="absolute bottom-4 left-0 right-0 text-center">
                      <span className="bg-black/70 backdrop-blur-md text-white text-xs lg:text-sm px-4 py-1.5 rounded-full border border-gray-700">
                        Clique para alterar arte
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="text-center p-8">
                    <div className="w-16 h-16 rounded-2xl bg-gray-800 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform shadow-lg shadow-black">
                      <ImageIcon className="text-gray-400" size={32} />
                    </div>
                    <p className="text-gray-200 font-semibold mb-2 text-base lg:text-lg">Selecione a sua Arte</p>
                    <p className="text-xs lg:text-sm text-gray-500 leading-relaxed">Formatos suportados: PNG transparente.</p>
                  </div>
                )}
              </label>
            </div>

            {/* COLUNA DIREITA: CONFIGURAÇÕES DA IA */}
            <div className="lg:col-span-8 flex flex-col">
              <h2 className="text-lg lg:text-xl font-bold text-white mb-4 flex items-center">
                <Wand2 className="mr-2 text-purple-400" size={20} />
                Configurações da Fotografia AI
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                <Dropdown
                  label="Produto (Exato)"
                  options={PRODUCTS}
                  selectedId={selectedProduct}
                  onSelect={setSelectedProduct}
                />
                <Dropdown
                  label="Modelo / Pose"
                  options={MODELS}
                  selectedId={selectedModel}
                  onSelect={setSelectedModel}
                />
                <Dropdown
                  label="Formato da Imagem"
                  options={FORMATS}
                  selectedId={selectedFormat}
                  onSelect={setSelectedFormat}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <Dropdown
                  label="Cenário Fotográfico"
                  options={SCENARIOS}
                  selectedId={selectedScenario}
                  onSelect={setSelectedScenario}
                />

                {selectedScenario === 'personalizado' && (
                  <div className="animate-in fade-in slide-in-from-top-2">
                    <label className="block text-xs lg:text-sm font-semibold text-pink-400 mb-1 uppercase tracking-wider">
                      Descreva o Cenário ao Detalhe
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Type size={16} className="text-gray-500" />
                      </div>
                      <input
                        type="text"
                        value={customScenario}
                        onChange={(e) => setCustomScenario(e.target.value)}
                        placeholder="Ex: Numa praia ao pôr do sol..."
                        className="w-full pl-10 pr-4 py-3 bg-[#1a1a1a] border border-pink-500/50 rounded-xl text-sm lg:text-base text-white focus:outline-none focus:ring-2 focus:ring-pink-500"
                      />
                    </div>
                  </div>
                )}
              </div>

              {isClothing && (
                <div className="mb-8 animate-in fade-in slide-in-from-bottom-2 mt-4">
                  <label className="block text-xs lg:text-sm font-semibold text-purple-400 mb-2 uppercase tracking-wider">
                    Área de Aplicação da Arte
                  </label>
                  <div className="flex bg-[#1a1a1a] p-1.5 rounded-xl border border-gray-700 w-full md:w-2/3">
                    <button
                      onClick={() => setPrintType('localizada')}
                      className={`flex-1 flex items-center justify-center space-x-2 py-2.5 text-sm lg:text-base font-semibold rounded-lg transition-all ${printType === 'localizada' ? 'bg-gradient-to-r from-purple-600/30 to-pink-600/30 text-pink-400 shadow-sm border border-pink-500/30' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
                    >
                      <Minimize size={16} />
                      <span>Só na Frente (Peito)</span>
                    </button>
                    <button
                      onClick={() => setPrintType('total')}
                      className={`flex-1 flex items-center justify-center space-x-2 py-2.5 text-sm lg:text-base font-semibold rounded-lg transition-all ${printType === 'total' ? 'bg-gradient-to-r from-purple-600/30 to-pink-600/30 text-pink-400 shadow-sm border border-pink-500/30' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
                    >
                      <Maximize size={16} />
                      <span>Toda a Peça (All-over)</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-auto pt-4 border-t border-gray-800">
                <button
                  onClick={handleGenerate}
                  disabled={!artImage || isGenerating}
                  className={`w-full py-4 rounded-xl font-bold text-lg lg:text-xl transition-all transform hover:scale-[1.01] active:scale-95 shadow-xl flex items-center justify-center space-x-3
                    ${!artImage
                      ? 'bg-gray-800 text-gray-500 cursor-not-allowed border border-gray-700'
                      : 'bg-gradient-to-r from-purple-600 to-pink-600 text-white hover:from-purple-500 hover:to-pink-500 border border-pink-500/30 shadow-pink-900/20'
                    }`}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="animate-spin" size={24} />
                      <span>A IA está a fundir a sua arte (Aguarda...)</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={24} />
                      <span>Gerar 4 Mockups Automáticos (1 Clique)</span>
                    </>
                  )}
                </button>
                {errorMessage && (
                  <p className="text-red-400 text-sm lg:text-base text-center mt-3">{errorMessage}</p>
                )}
              </div>
            </div>

          </div>
        </div>

        {isGenerating && (
          <div className="py-20 flex flex-col items-center justify-center text-center animate-in fade-in duration-300">
            <div className="relative w-28 h-28 mb-6">
              <div className="absolute inset-0 border-4 border-gray-800 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-t-pink-500 border-r-purple-500 border-b-transparent border-l-transparent rounded-full animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <Sparkles className="text-pink-400 animate-pulse" size={36} />
              </div>
            </div>
            <h3 className="text-2xl lg:text-3xl font-bold text-white mb-2">A fundir a sua arte com o modelo...</h3>
            <p className="text-gray-400 max-w-md text-sm lg:text-base">O Motor de Imagem está a entender a luz, texturas e dobras para integrar a estampa perfeitamente na fotografia.</p>
          </div>
        )}

        {generatedResults && !isGenerating && (
          <div className="animate-in fade-in slide-in-from-bottom-12 duration-700">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4 border-l-4 border-pink-500 pl-4">
              <div>
                <h2 className="text-3xl lg:text-4xl font-bold text-white">Pronto! Imagens Integradas.</h2>
                <p className="text-gray-400 mt-1 text-sm lg:text-base">
                  A IA já aplicou a sua arte diretamente na textura. Agora basta baixar.
                </p>
              </div>
            </div>

            {/* GRID PARA 4 IMAGENS IDÊNTICO ÀS SUAS PRINTS */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {generatedResults.map((scenario, index) => (
                <div key={scenario.id} className="group relative bg-[#111] border border-gray-800 rounded-2xl overflow-hidden shadow-2xl transition-all hover:border-pink-500/50">

                  <div className={`relative w-full bg-[#1a1a1a] overflow-hidden ${currentFormatStyle} flex items-center justify-center`}>
                    {scenario.bgUrl ? (
                      <img
                        src={scenario.bgUrl}
                        alt="Mockup Finalizado"
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-1000 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="text-center p-6 flex flex-col items-center">
                        <Wand2 size={32} className="text-gray-600 mb-2"/>
                        <p className="text-gray-500 text-sm lg:text-base">A IA está sobrecarregada.<br/>Tente gerar novamente.</p>
                      </div>
                    )}

                    {/* Overlay escuro no rodapé tal como na sua print (Estúdio Minimalista / Qualidade Fotorealista) */}
                    {scenario.bgUrl && (
                      <div className="absolute bottom-0 w-full p-4 pt-12 flex flex-col justify-end bg-gradient-to-t from-black/95 via-black/60 to-transparent">
                        <span className="font-bold text-white text-md mb-1">{scenario.name}</span>
                        <span className="text-xs lg:text-sm text-pink-400 flex items-center font-medium">
                          <Sparkles size={12} className="mr-1" /> Qualidade Fotorealista
                        </span>
                      </div>
                    )}

                    {/* BOTÃO DE DOWNLOAD CORRIGIDO E FUNCIONAL */}
                    {scenario.bgUrl && (
                      <button
                        onClick={() => downloadImage(scenario.bgUrl as string, `mockup-${index+1}.jpg`)}
                        className="absolute bottom-4 right-4 bg-white/10 hover:bg-pink-600 p-2.5 rounded-full backdrop-blur-md transition-all text-white border border-white/20 shadow-lg z-20"
                        title="Baixar Imagem"
                      >
                        <Download size={16} />
                      </button>
                    )}
                  </div>

                </div>
              ))}
            </div>

          </div>
        )}

      </main>
    </div>
  );
}
