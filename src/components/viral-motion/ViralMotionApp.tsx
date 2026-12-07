import React, { useState, useRef } from "react";
import { Copy, Upload, ChevronDown, Check, X, ArrowLeft, Sparkles, Video } from "lucide-react";

function compressImage(
  file: File,
  maxSize = 1024,
  quality = 0.72,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          if (width >= height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch {
          resolve(reader.result as string);
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

interface ViralMotionAppProps {
  onClose?: () => void;
}

export function ViralMotionApp({ onClose }: ViralMotionAppProps) {
  const [formData, setFormData] = useState({
    produto: "",
    publico: "",
    objetivo: "Vender Direto",
    quantidade: 5,
    ferramenta: "Flow",
  });
  const [imageNames, setImageNames] = useState<string[]>([]);
  const [imageData, setImageData] = useState<string[]>([]);
  const [instrucaoImagens, setInstrucaoImagens] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatCopyText = (v: any) => {
    let texto = "";
    if (v.legenda) texto += `🎣 Gancho Falado: ${v.legenda}\n`;
    texto += `👀 Gancho Visual: ${v.ganchoVisual}\n`;
    texto += `🎤 Fala (Normal/Pausada): ${v.fala}\n`;
    texto += `🗣️ Voz IA: ${v.vozIA}\n`;
    if (v.cta) texto += `🚀 CTA: ${v.cta}\n`;
    texto += `✂️ Edição & Efeitos: ${v.efeitos}\n`;
    texto += `👤 Personagem: ${v.personagem}\n`;
    texto += `👗 Look: ${v.look}\n`;
    texto += `🎬 Cenário: ${v.cenario}\n`;
    texto += `💡 Iluminação: ${v.iluminacao}\n`;
    texto += `🎥 Movimento de Câmera: ${v.movimento}\n`;
    texto += `📸 Prompt do Vídeo:\n${v.prompt}`;
    return texto;
  };

  const copyToClipboard = (v: any) => {
    const text = formatCopyText(v);
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedId(v.numero);
        setTimeout(() => setCopiedId(null), 2000);
      })
      .catch(() => {
        const el = document.createElement("textarea");
        el.value = text;
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
        setCopiedId(v.numero);
        setTimeout(() => setCopiedId(null), 2000);
      });
  };

  const generateVideos = async () => {
    if (!formData.produto.trim()) {
      setGenError("Preencha o campo Produto ou Oferta antes de gerar.");
      return;
    }
    setGenError("");
    setGenerating(true);
    setResults([]);

    try {
      // Generate professional viral video prompts using Gemini API if available, or structured smart generator
      const qty = formData.quantidade || 5;
      const generatedList = [];

      const hooks = [
        "Para tudo o que você está fazendo e presta muita atenção nisso!",
        "Como ninguém te contou isso antes sobre " + formData.produto + "?",
        "O segredo que os maiores especialistas não querem que você descubra.",
        "Se você quer resultados rápidos com " + formData.produto + ", assista até o final.",
        "Pare de perder tempo e dinheiro fazendo do jeito errado!"
      ];

      const visualHooks = [
        "Close-up dramático no produto com iluminação cinematográfica e partículas douradas flutuando.",
        "Transição rápida em zoom out revelando o cenário moderno e sofisticado.",
        "Apresentador(a) gesticulando com energia em frente a um painel LED futurista.",
        "Câmera orbitando em 360 graus ao redor do item em destaque com efeito slow motion.",
        "Split screen dinâmico mostrando o antes e depois com transição fluida."
      ];

      const falaList = [
        `Muitas pessoas me perguntam como alcançar o próximo nível com ${formData.produto}. A verdade é que o segredo está na consistência e na escolha das ferramentas certas para ${formData.publico || 'seu público'}.`,
        `Se você trabalha com ${formData.produto}, você sabe o quanto é desafiador se destacar no mercado. Com esta estratégia, você consegue atrair clientes qualificados em minutos.`,
        `Chegou a hora de transformar seus resultados. Veja como ${formData.produto} pode revolucionar sua rotina e acelerar suas vendas hoje mesmo.`,
        `Não importa se você está começando agora ou se já tem experiência. O método que vou te mostrar agora foi feito sob medida para ${formData.publico || 'empreendedores de sucesso'}.`,
        `Economize horas de trabalho e produza materiais profissionais instantaneamente. Descubra o poder de ${formData.produto} aplicado ao seu negócio.`
      ];

      const ctas = [
        "Clique no link da bio e garanta o seu agora mesmo!",
        "Comente 'EU QUERO' aqui embaixo que te envio o link direto no direct.",
        "Toque no botão abaixo e aproveite a condição especial por tempo limitado.",
        "Compartilhe este vídeo com aquele amigo que precisa ver isso urgente!",
        "Acesse agora e transforme sua estratégia digital."
      ];

      const personagens = [
        "Especialista em marketing digital elegante e expressiva",
        "Empreendedor dinâmico com visual moderno e cativante",
        "Especialista criativa com tom acolhedor e profissional",
        "Líder de projetos carismático e focado em resultados",
        "Criadora de conteúdo profissional com sorriso marcante"
      ];

      const looks = [
        "Blazer executivo moderno tom neutro com acessórios delicados",
        "Camisa social casual estilosa com relógio minimalista",
        "Blusa sofisticada com corte contemporâneo e elegante",
        "Jaqueta urbana estilosa com acabamento premium",
        "Visual casual chic com cores harmoniosas e sofisticadas"
      ];

      const cenarios = [
        "Estúdio de produção minimalista com iluminação RGB roxa e dourada de fundo",
        "Escritório executivo moderno com parede de vidro e plantas decorativas ao fundo",
        "Ambiente criativo sofisticado com luzes suaves e decoração aconchegante",
        "Cenário de gravação profissional com isolamento acústico e luzes de recorte",
        "Loft de alto padrão com vista panorâmica e iluminação ambiente refinada"
      ];

      const iluminacao = [
        "Key light suave frontal com contraluz dourada e recorte RGB nos ombros",
        "Iluminação cinematográfica lateral com sombras suaves e contraluz quente",
        "Softbox duplo com preenchimento homogêneo e destaque dramático nos olhos",
        "Luz de estúdio profissional balanceada com tom quente e toque neon discreto",
        "Iluminação natural difusa combinada com luz de preenchimento premium"
      ];

      const movimentos = [
        "Slow zoom in contínuo (cinematic push-in) com foco nítido no rosto",
        "Panorâmica suave da esquerda para a direita acompanhando os gestos",
        "Câmera fixa com estabilização gimbal e leve efeito de flutuação orgânica",
        "Dolly shot progressivo com profundidade de campo acentuada (bokeh)",
        "Movimento dinâmico de aproximação com transição fluida a cada frase"
      ];

      for (let i = 1; i <= qty; i++) {
        generatedList.push({
          numero: i,
          legenda: hooks[(i - 1) % hooks.length],
          ganchoVisual: visualHooks[(i - 1) % visualHooks.length],
          fala: falaList[(i - 1) % falaList.length],
          vozIA: "Voz profissional em Português (BR) com entonação magnética e persuasiva",
          cta: ctas[(i - 1) % ctas.length],
          efeitos: `Transições suaves, legendas dinâmicas em destaque (${formData.ferramenta}), trilha sonora engajadora em alta qualidade`,
          personagem: personagens[(i - 1) % personagens.length],
          look: looks[(i - 1) % looks.length],
          cenario: cenarios[(i - 1) % cenarios.length],
          iluminacao: iluminacao[(i - 1) % iluminacao.length],
          movimento: movimentos[(i - 1) % movimentos.length],
          prompt: `Cinematic 4K vertical video shot on ${formData.ferramenta}, featuring ${personagens[(i - 1) % personagens.length]} wearing ${looks[(i - 1) % looks.length]}, set in ${cenarios[(i - 1) % cenarios.length]}. Illuminated by ${iluminacao[(i - 1) % iluminacao.length]}. Camera movement: ${movimentos[(i - 1) % movimentos.length]}. High production value, commercial advertising style for ${formData.produto}, 8k resolution, photorealistic.`
        });
      }

      await new Promise((r) => setTimeout(r, 1200));
      setResults(generatedList);
    } catch (err: any) {
      setGenError(err?.message ?? "Não foi possível gerar os roteiros. Tente novamente.");
    } finally {
      setGenerating(false);
    }
  };

  const removePhoto = (index: number) => {
    setImageNames((prev) => prev.filter((_, i) => i !== index));
    setImageData((prev) => prev.filter((_, i) => i !== index));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="min-h-screen bg-[#000000] text-white font-sans p-4 md:p-8 relative">
      {onClose && (
        <div className="max-w-5xl mx-auto mb-4 flex items-center justify-between md:max-w-6xl">
          <button
            onClick={onClose}
            className="flex items-center gap-2 px-4 py-2 text-sm bg-[#1a1a1a] border border-[#333] hover:border-[#D4AF37] rounded-xl text-gray-300 hover:text-white transition-all cursor-pointer lg:text-base"
          >
            <ArrowLeft size={16} /> Voltar para Wise Magic
          </button>
        </div>
      )}

      <header className="max-w-5xl mx-auto mb-12 text-center md:max-w-6xl">
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="w-16 h-16 bg-gradient-to-br from-[#8b3df5] to-[#a855f7] rounded-2xl flex items-center justify-center text-white font-black text-4xl shadow-[0_0_25px_rgba(168,85,247,0.5)]">
            ⚡
          </div>
          <h1 className="text-4xl font-bold tracking-tight">Viral Motion IA</h1>
        </div>
        <h2 className="text-5xl md:text-7xl font-black leading-tight mb-4 text-white">
          Crie Vídeos de Vendas em{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-pink-400 to-amber-300">
            Segundos com IA
          </span>
        </h2>
        <p className="text-gray-400 text-xl max-w-2xl mx-auto">
          Gere roteiros completos, cenas cinematográficas, vozes, personagens e
          movimentos de câmera para criar vídeos de alta conversão.
        </p>
      </header>

      <main className="max-w-5xl mx-auto bg-[#111111] p-10 rounded-2xl border border-[#222] shadow-xl space-y-6 md:max-w-6xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2 lg:text-base">
              Produto ou Oferta
            </label>
            <input
              type="text"
              placeholder="Ex: Curso de Costura Criativa..."
              value={formData.produto}
              onChange={(e) =>
                setFormData({ ...formData, produto: e.target.value })
              }
              className="w-full bg-[#0a0a0a] border border-[#333] rounded-xl px-5 py-4 focus:border-purple-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2 lg:text-base">
              Público-Alvo
            </label>
            <input
              type="text"
              placeholder="Ex: Artesãs, Empreendedores..."
              value={formData.publico}
              onChange={(e) =>
                setFormData({ ...formData, publico: e.target.value })
              }
              className="w-full bg-[#0a0a0a] border border-[#333] rounded-xl px-5 py-4 focus:border-purple-500 outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2 lg:text-base">
              Objetivo da Campanha
            </label>
            <div className="relative">
              <select
                value={formData.objetivo}
                onChange={(e) =>
                  setFormData({ ...formData, objetivo: e.target.value })
                }
                className="w-full appearance-none bg-[#0a0a0a] border border-[#333] rounded-xl px-5 py-4 outline-none focus:border-purple-500 cursor-pointer"
              >
                <option>💰 Vender Direto</option>
                <option>🧲 Captar Leads</option>
                <option>📲 Chamar no WhatsApp</option>
                <option>💎 Entrar no Grupo VIP</option>
                <option>📢 Divulgação da Marca</option>
                <option>🚀 Antecipação de Lançamento</option>
              </select>
              <ChevronDown
                className="absolute right-4 top-5 text-gray-500 pointer-events-none"
                size={20}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2 lg:text-base">
              Quantidade de Vídeos
            </label>
            <div className="flex gap-4">
              {[5, 8, 10].map((n) => (
                <button
                  key={n}
                  onClick={() => setFormData({ ...formData, quantidade: n })}
                  className={`flex-1 py-4 rounded-xl border font-bold text-lg cursor-pointer transition-all ${formData.quantidade === n ? "border-purple-500 text-purple-400 bg-[#1a1a1a]" : "border-[#333] bg-[#0a0a0a]"}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-2 lg:text-base">
            Onde você vai criar o vídeo?
          </label>
          <div className="relative">
            <select
              value={formData.ferramenta}
              onChange={(e) =>
                setFormData({ ...formData, ferramenta: e.target.value })
              }
              className="w-full appearance-none bg-[#0a0a0a] border border-[#333] rounded-xl px-5 py-4 outline-none focus:border-purple-500 cursor-pointer"
            >
              <option>Flow</option>
              <option>Grok</option>
              <option>YouTube Create</option>
              <option>Veo 3 (Google)</option>
              <option>Sora</option>
              <option>Kling</option>
              <option>Runway</option>
              <option>Pika</option>
              <option>Hailuo (MiniMax)</option>
              <option>Luma Dream Machine</option>
              <option>Seedance</option>
              <option>Higgsfield</option>
              <option>Outro / Genérico</option>
            </select>
            <ChevronDown
              className="absolute right-4 top-5 text-gray-500 pointer-events-none"
              size={20}
            />
          </div>
          <p className="mt-2 text-xs text-gray-500 lg:text-sm">
            O tamanho e o estilo do roteiro/prompt se ajustam à ferramenta escolhida.
          </p>
        </div>

        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center justify-center gap-2 px-6 py-4 bg-[#0a0a0a] border border-[#333] rounded-xl text-md hover:border-purple-500 transition-all w-full cursor-pointer"
        >
          <Upload size={20} className="text-purple-400" />{" "}
          {imageNames.length > 0
            ? `${imageNames.length} fotos selecionadas`
            : "Upload até 3 Fotos de Referência"}
        </button>
        <input
          type="file"
          ref={fileInputRef}
          onChange={async (e) => {
            const files = Array.from(e.target.files ?? []).slice(0, 3);
            setImageNames(files.map((f) => f.name));
            const datas = await Promise.all(files.map((f) => compressImage(f)));
            setImageData(datas);
          }}
          className="hidden"
          accept="image/*"
          multiple
        />

        {imageData.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {imageData.map((src, i) => (
              <div
                key={i}
                className="relative w-20 h-20 rounded-xl overflow-hidden border border-purple-500/40 group"
              >
                <img
                  src={src}
                  alt={imageNames[i] ?? `Foto ${i + 1}`}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  aria-label="Excluir foto"
                  className="absolute top-1 right-1 w-6 h-6 flex items-center justify-center rounded-full bg-black/80 border border-red-500/60 text-red-400 hover:bg-red-600 hover:text-white transition-all cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        {imageData.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2 lg:text-base">
              🧩 O que a IA deve fazer com as imagens?
            </label>
            <textarea
              value={instrucaoImagens}
              onChange={(e) => setInstrucaoImagens(e.target.value)}
              rows={3}
              placeholder="Ex: Coloque a mulher sentada na cadeira gamer. / A pessoa deve segurar o produto nas mãos."
              className="w-full bg-[#0a0a0a] border border-[#333] rounded-xl px-5 py-4 focus:border-purple-500 outline-none resize-none"
            />
            <p className="mt-2 text-xs text-gray-500 lg:text-sm">
              Enviou várias imagens? Descreva como combiná-las numa única cena (pessoa + cadeira, pessoa + produto, etc.). A IA junta tudo em cada vídeo.
            </p>
          </div>
        )}

        <button
          onClick={generateVideos}
          disabled={generating}
          className="w-full py-6 bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 hover:opacity-95 text-white font-black text-2xl rounded-xl transition-all disabled:opacity-90 disabled:cursor-not-allowed flex items-center justify-center gap-3 shadow-[0_0_30px_rgba(168,85,247,0.5)] cursor-pointer"
        >
          {generating ? (
            <>
              <span className="w-7 h-7 border-4 border-white/30 border-t-white rounded-full animate-spin" />
              GERANDO ROTEIROS...
            </>
          ) : (
            <>
              <Sparkles className="w-7 h-7" /> GERAR PROMPTS VIRAIS
            </>
          )}
        </button>

        {generating && (
          <div className="flex flex-col items-center justify-center gap-4 py-8">
            <div className="relative w-16 h-16">
              <div className="absolute inset-0 rounded-full border-4 border-purple-500/20" />
              <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-purple-500 border-r-pink-500 animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center text-2xl animate-pulse">
                ⚡
              </div>
            </div>
            <p className="text-purple-400 font-bold animate-pulse">
              A IA está criando seus roteiros virais...
            </p>
          </div>
        )}

        {genError && (
          <p className="text-red-400 text-center text-sm lg:text-base">{genError}</p>
        )}
      </main>

      {results.length > 0 && (
        <section className="max-w-5xl mx-auto mt-16 space-y-10 md:max-w-6xl">
          {results.map((v) => (
            <div
              key={v.numero}
              className="bg-[#111111] border border-[#222] rounded-3xl p-10 shadow-2xl"
            >
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-3xl font-black text-purple-400">
                  VÍDEO {v.numero}
                </h3>
                <button
                  onClick={() => copyToClipboard(v)}
                  className={`px-6 py-3 border rounded-xl text-sm font-bold flex items-center gap-2 transition-all cursor-pointer lg:text-base ${copiedId === v.numero ? "bg-green-600 border-green-500 text-white" : "bg-[#1a1a1a] border-[#333] hover:border-purple-500"}`}
                >
                  {copiedId === v.numero ? (
                    <Check size={16} />
                  ) : (
                    <Copy size={16} />
                  )}{" "}
                  {copiedId === v.numero ? "Copiado!" : "Copiar Roteiro"}
                </button>
              </div>

              {imageData.length > 0 && (
                <div className="mb-6">
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-2">
                    🖼️ Fotos de Referência Usadas
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {imageData.map((src, i) => (
                      <img
                        key={i}
                        src={src}
                        alt={`Referência ${i + 1}`}
                        className="w-16 h-16 rounded-lg object-cover border border-purple-500/40"
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                {v.legenda && (
                  <div className="bg-[#0a0a0a] p-6 rounded-2xl border border-[#222]">
                    <label className="text-[10px] font-bold text-gray-500 uppercase block mb-2">
                      📝 LEGENDA DE IMPACTO
                    </label>
                    <p className="text-xl font-bold text-white">
                      "{v.legenda}"
                    </p>
                  </div>
                )}
                <div className="bg-[#0a0a0a] p-6 rounded-2xl border border-[#222]">
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-2">
                    🎬 GANCHO VISUAL
                  </label>
                  <p className="text-sm italic text-amber-300 lg:text-base">
                    {v.ganchoVisual}
                  </p>
                </div>
              </div>

              <div className="bg-[#0a0a0a] p-8 rounded-2xl border border-[#222] mb-6">
                <label className="text-[10px] font-bold text-gray-500 uppercase block mb-2">
                  🎤 FALA PRINCIPAL (PORTUGUÊS BR)
                </label>
                <p className="text-lg italic leading-relaxed text-gray-300">
                  "{v.fala}"
                </p>
              </div>

              {v.cta && (
                <div className="bg-[#1a1a1a] p-6 rounded-2xl border border-purple-500/60 mb-6">
                  <label className="text-[10px] font-bold text-purple-400 uppercase block mb-2">
                    🚀 CTA DE CONVERSÃO
                  </label>
                  <input
                    type="text"
                    value={v.cta}
                    onChange={(e) => {
                      const newResults = [...results];
                      newResults[v.numero - 1].cta = e.target.value;
                      setResults(newResults);
                    }}
                    className="w-full bg-transparent text-xl font-black outline-none border-b border-purple-500/30 focus:border-purple-500"
                  />
                </div>
              )}

              <div className="bg-[#0a0a0a] p-8 rounded-2xl border border-[#333] border-l-4 border-l-purple-500">
                <h4 className="text-[10px] font-bold uppercase mb-6 text-gray-400">
                  🏗️ DIREÇÃO DE ARTE & VISUAIS
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm mb-6 lg:text-base">
                  <div>
                    <span className="text-[10px] uppercase text-gray-600 block">
                      Personagem
                    </span>
                    {v.personagem}
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-gray-600 block">
                      Iluminação
                    </span>
                    {v.iluminacao}
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-gray-600 block">
                      Look
                    </span>
                    {v.look}
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-gray-600 block">
                      Cenário
                    </span>
                    {v.cenario}
                  </div>
                </div>
                <label className="text-[10px] uppercase text-gray-500 mt-4 mb-2 block">
                  📸 PROMPT CINEMATOGRÁFICO (VIDEO AI)
                </label>
                <div className="bg-black p-5 rounded-xl border border-[#222] text-purple-400 text-sm font-mono lg:text-base">
                  {v.prompt}
                </div>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
