import React, { useState, useRef } from 'react';
import { User, Sparkles, RefreshCcw, Check } from 'lucide-react';
import type { Product, PovOption, AspectRatioOption } from '../types.ts';
import { POV_OPTIONS } from '../constants.ts';
import { generateImageViaServer, productReferenceParts, downloadBase64, splitDataUrl } from '../services/generate.ts';
interface PovModuleProps {
  product: Product | null;
  onGenerateSuccess: (newImages: any[]) => void;
}
export const PovModule: React.FC<PovModuleProps> = ({ product, onGenerateSuccess }) => {
  const [selectedOption, setSelectedOption] = useState<PovOption>('hands_holding');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('9:16');
  const [modelGender, setModelGender] = useState<'woman' | 'man' | 'girl' | 'boy' | 'any'>('girl');
  const [personReference, setPersonReference] = useState<{ mediaId: string; base64?: string; mimeType?: string } | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progressMsg, setProgressMsg] = useState<string>('');
  const [lastGenerated, setLastGenerated] = useState<any>(null);
  const personFileInputRef = useRef<HTMLInputElement>(null);
  const currentOptionObj = POV_OPTIONS.find((p) => p.id === selectedOption) || POV_OPTIONS[0];
  // Lê uma foto de pessoa (arquivo local ou arrastada para a área) como base64.
  const handlePersonFile = (file: File | undefined | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const { base64, mimeType } = splitDataUrl(String(reader.result || ''));
      setPersonReference({ mediaId: 'person_' + Date.now(), base64, mimeType });
    };
    reader.readAsDataURL(file);
  };
  const handleSelectPerson = () => {
    personFileInputRef.current?.click();
  };
  const handleGenerate = async () => {
    if (!product) {
      alert('Selecione ou envie um produto no módulo de imagem.');
      return;
    }
    setIsGenerating(true);
    setProgressMsg('Criando experiência POV realista mantendo produto 100% fiel...');
    try {
      const imageParts = productReferenceParts(product);
      if (personReference?.base64) {
        imageParts.push({ inlineData: { mimeType: personReference.mimeType || 'image/png', data: personReference.base64 } });
      }
      const genderMap: Record<string, string> = {
        girl: 'cute young girl child student wearing or holding the backpack/product',
        boy: 'cute young boy child student wearing or holding the backpack/product',
        woman: 'female adult model (woman)',
        man: 'male adult model (man)',
        any: 'diverse UGC creator model',
      };
      const genderText = genderMap[modelGender] || 'UGC model';
      const prompt = `Realistic commercial photograph featuring a ${genderText} with the exact reference product: ${product.name}. 
Scene concept: ${currentOptionObj.prompt}. 
REQUIREMENTS: Highly realistic child or adult anatomy, authentic school, park or lifestyle setting, natural daylight. Preserve all original features, colors, proportions, zippers, prints, textures, and physical details of the product reference accurately. High resolution commercial photo.`;
      const { base64, mimeType } = await generateImageViaServer(prompt, imageParts, aspectRatio);
      const imgId = 'img_' + Date.now();
      const newItem = {
        id: imgId,
        productId: product.id,
        productName: product.name,
        base64,
        mimeType,
        mediaId: imgId,
        prompt,
        section: 'pov-photos',
        style: ['hyperrealistic'],
        aspectRatio,
        createdAt: Date.now(),
      };
      setLastGenerated(newItem);
      onGenerateSuccess([newItem]);
    } catch (err: any) {
      console.error('Erro no POV:', err);
      alert('Falha na geração POV: ' + (err?.message || 'Erro inesperado'));
    } finally {
      setIsGenerating(false);
    }
  };
  return (
    <div className="space-y-6 text-white text-left">
      <div className="bg-gradient-to-r from-[#7541A0]/40 via-[#24212B] to-[#17151B] p-6 rounded-2xl border border-[#7541A0]/30 shadow-lg">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <User className="text-[#E78BCB]" /> POV PRODUCT EXPERIENCE
        </h1>
        <p className="text-xs text-gray-300 mt-1">
          Gere fotografias que simulam pessoas interagindo de forma realista, natural e espontânea com o seu produto.
        </p>
      </div>
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-4">
        <h2 className="text-sm font-semibold text-gray-200">1. Selecione a Interação POV</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {POV_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              onClick={() => setSelectedOption(opt.id)}
              className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                selectedOption === opt.id
                  ? 'bg-[#7541A0]/40 border-[#B56BE8] text-white shadow-md'
                  : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
              }`}
            >
              <div>
                <div className="text-xs font-bold text-gray-100">{opt.label}</div>
                <div className="text-[10px] text-gray-400 mt-1">{opt.desc}</div>
              </div>
              {selectedOption === opt.id && (
                <div className="mt-2 text-[#E78BCB] text-xs flex items-center gap-1 font-semibold">
                  <Check size={14} /> Selecionado
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
      {/* Seleção do Tipo de Modelo / Gênero UGC */}
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-3">
        <h2 className="text-sm font-semibold text-gray-200">2. Escolha o Perfil do Modelo (Adulto ou Infantil)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {[
            { id: 'girl', label: '👧 Menina (Infantil)' },
            { id: 'boy', label: '👦 Menino (Infantil)' },
            { id: 'woman', label: '👩 Mulher (Adulto)' },
            { id: 'man', label: '👨 Homem (Adulto)' },
            { id: 'any', label: '✨ Modelo Neutro' },
          ].map((gen) => (
            <button
              key={gen.id}
              onClick={() => setModelGender(gen.id as any)}
              className={`py-2.5 px-3 text-xs rounded-xl border font-bold transition-all ${
                modelGender === gen.id
                  ? 'bg-[#7541A0] border-[#B56BE8] text-white shadow-md'
                  : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
              }`}
            >
              {gen.label}
            </button>
          ))}
        </div>
      </div>
      {/* Referência de Pessoa Opcional */}
      <div
        className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-3"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handlePersonFile(e.dataTransfer.files?.[0]);
        }}
      >
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-sm font-semibold text-gray-200">Modelo Específico em Foto (Opcional)</h2>
            <p className="text-xs text-gray-400">Envie uma foto de um modelo específico para a IA replicar a fisionomia.</p>
          </div>
          <button
            onClick={handleSelectPerson}
            className="px-3 py-1.5 bg-[#303038] hover:bg-[#3d3d47] text-xs rounded-lg text-gray-200 font-medium transition-colors"
          >
            {personReference ? 'Substituir Pessoa' : '+ Enviar Foto da Pessoa'}
          </button>
        </div>
        <input
          ref={personFileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            handlePersonFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {personReference && (
          <div className="flex items-center gap-3 bg-[#17151B] p-3 rounded-xl border border-[#7541A0]/40">
            <img
              src={personReference.base64 ? `data:${personReference.mimeType || 'image/png'};base64,${personReference.base64}` : undefined}
              alt="Pessoa Ref"
              className="w-12 h-12 object-cover rounded-lg border border-[#B56BE8]"
            />
            <div className="text-xs">
              <span className="font-semibold text-gray-200 block">Modelo Selecionado</span>
              <span className="text-gray-400 text-[10px]">A IA respeitará a fisionomia e aparência enviada.</span>
            </div>
            <button
              onClick={() => setPersonReference(null)}
              className="ml-auto text-xs text-rose-400 hover:underline"
            >
              Remover
            </button>
          </div>
        )}
      </div>
      <div className="pt-2">
        <button
          onClick={handleGenerate}
          disabled={isGenerating || !product}
          className={`w-full py-4 rounded-xl font-bold text-sm tracking-wide shadow-xl flex items-center justify-center gap-2 transition-all ${
            isGenerating || !product
              ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
              : 'bg-gradient-to-r from-[#B56BE8] via-[#D477D7] to-[#E78BCB] text-white hover:opacity-95'
          }`}
        >
          {isGenerating ? (
            <>
              <RefreshCcw className="animate-spin" size={18} /> {progressMsg}
            </>
          ) : (
            <>
              <Sparkles size={18} /> GERAR FOTO POV UGC
            </>
          )}
        </button>
      </div>
      {/* Resultado da Imagem POV no próprio módulo */}
      {lastGenerated && (
        <div className="bg-[#24212B] p-5 rounded-2xl border border-[#7541A0]/40 space-y-4">
          <div className="flex items-center justify-between border-b border-[#303038] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#D477D7] flex items-center gap-1.5">
                <Sparkles size={16} /> Fotografia POV UGC Gerada!
              </h3>
              <p className="text-xs text-gray-400">Salva em 'Minha Galeria'</p>
            </div>
            <button
              onClick={() => {
                downloadBase64(lastGenerated.base64, lastGenerated.mimeType || 'image/png', `pov_${product?.name || 'produto'}.png`);
              }}
              className="px-3 py-1.5 bg-gradient-to-r from-[#B56BE8] to-[#E78BCB] text-white text-xs font-semibold rounded-lg flex items-center gap-1 transition-all"
            >
              Baixar Foto
            </button>
          </div>
          <div className="flex justify-center bg-[#17151B] p-4 rounded-xl border border-[#303038]">
            <div className="relative max-w-[320px] w-full rounded-xl overflow-hidden border border-[#7541A0]/40 bg-black">
              <img
                src={`data:${lastGenerated.mimeType};base64,${lastGenerated.base64}`}
                alt="POV Gerado"
                className="w-full h-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
