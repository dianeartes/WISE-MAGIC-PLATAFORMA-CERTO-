import React, { useState, useRef } from "react";
import { Copy, Upload, ChevronDown, Check, X, ArrowLeft, Sparkles, Video } from "lucide-react";
import { sessionTokenHeaders } from "../../lib/space-client";

const GEMINI_CONTENT_URL = "/api/gemini/generate-content";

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
    if (v.textoNaTela) texto += `🔤 Texto na tela: ${v.textoNaTela}\n`;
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
      // Roteiros gerados de verdade pela IA, pelo servidor, com a chave
      // salva no Admin API. Nada de texto fixo: cada roteiro é criado
      // para o produto, o público e o objetivo da dona.
      const qty = formData.quantidade || 5;
      const instrucao = instrucaoImagens.trim()
        ? `\nINSTRUÇÃO SOBRE AS FOTOS DE REFERÊNCIA: ${instrucaoImagens.trim()}`
        : "";
      const fotos = imageData.length > 0
        ? `\nA dona enviou ${imageData.length} foto(s) de referência para usar como base da cena (pessoa, produto ou cenário).`
        : "";

      const systemPrompt = `Você é um diretor de criação especialista em vídeos virais de vendas para Instagram, TikTok e Reels, em português brasileiro.
REGRAS:
- Crie roteiros NOVOS e diferentes a cada pedido, sempre sobre o produto informado. Nunca repita textos prontos.
- Cada roteiro precisa ter gancho, fala, CTA e prompt de vídeo coerentes com o produto, o público e o objetivo.
- DURAÇÃO DE 10 SEGUNDOS: o vídeo tem só 10 segundos, então TODA a fala do vídeo (gancho falado + fala + CTA) junta NÃO pode passar de 30 palavras, para o áudio não ficar cortado na ferramenta de vídeo. Conte as palavras antes de responder: gancho falado com no máximo 8 palavras, fala com no máximo 15 palavras e CTA com no máximo 7 palavras. Fala longa demais estraga o vídeo — prefira frase curta e direta.
- TEXTO DO GANCHO NA TELA: o gancho falado aparece também escrito na frente do vídeo, em letras grandes, em negrito e animado (on-screen text). O campo "prompt" tem que dizer isso e trazer as palavras exatas do gancho para aparecerem escritas na tela. O campo "textoNaTela" traz o texto exato do gancho que aparece escrito no vídeo.
- ANIMAÇÃO DE VERDADE: o vídeo tem que ter movimento, nunca uma pose parada. O campo "prompt" tem que pedir a personagem se movendo de verdade — gesticulando, sorrindo, mostrando o produto com as mãos, pegando o produto, batendo palmas — e a câmera se movendo junto (aproximação rápida, leve giro ou travelling). O campo "movimento" tem que descrever esse movimento de câmera.
- O prompt de vídeo (campo "prompt") deve ser em inglês, cinematográfico, vertical 9:16, para criar o vídeo na ferramenta informada.
- Não invente preço, desconto, prazo ou promessa que a dona não informou.
- Responda SOMENTE com JSON válido, sem nenhum texto fora do JSON, neste formato exato:
{ "roteiros": [ { "legenda": "gancho falado curto e de impacto, no máximo 8 palavras", "textoNaTela": "texto exato do gancho que aparece escrito na frente do vídeo, em letras grandes", "ganchoVisual": "descrição do gancho visual", "fala": "fala principal em português BR, no máximo 15 palavras", "vozIA": "descrição da voz ideal em português BR", "cta": "chamada para ação, no máximo 7 palavras", "efeitos": "edição e efeitos", "personagem": "quem aparece no vídeo", "look": "roupa/visual do personagem", "cenario": "cenário da gravação", "iluminacao": "iluminação", "movimento": "movimento de câmera com animação", "prompt": "prompt cinematográfico em inglês para a ferramenta de vídeo, com o gancho escrito na tela em letras grandes e animação de verdade" } ] }`;

      const userPrompt = `Crie exatamente ${qty} roteiros de vídeo viral para:
Produto ou oferta: ${formData.produto}
Público-alvo: ${formData.publico || "não informado"}
Objetivo da campanha: ${formData.objetivo}
Duração do vídeo: 10 segundos (fala curta, para o áudio não ficar cortado)
Ferramenta onde o vídeo será criado: ${formData.ferramenta}${fotos}${instrucao}`;

      const res = await fetch(GEMINI_CONTENT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...sessionTokenHeaders() },
        body: JSON.stringify({
          contents: [{ parts: [{ text: userPrompt }] }],
          systemInstruction: { parts: [{ text: systemPrompt }] },
          generationConfig: { responseMimeType: "application/json" },
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        const msg =
          (typeof data?.error === "string" && data.error) ||
          (typeof data?.message === "string" && data.message) ||
          "Não foi possível gerar os roteiros. Tente novamente.";
        throw new Error(msg);
      }

      const rawText =
        (typeof data?.text === "string" && data.text) ||
        data?.candidates?.[0]?.content?.parts?.[0]?.text ||
        "";
      const cleaned = rawText
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      let parsed: any = null;
      try {
        parsed = JSON.parse(cleaned);
      } catch {
        throw new Error("A IA devolveu uma resposta inválida. Tente gerar de novo.");
      }
      const lista = Array.isArray(parsed?.roteiros) ? parsed.roteiros : [];
      if (lista.length === 0) {
        throw new Error("A IA não devolveu nenhum roteiro. Tente gerar de novo.");
      }

      const generatedList = lista.slice(0, qty).map((r: any, idx: number) => ({
        numero: idx + 1,
        legenda: String(r?.legenda ?? ""),
        textoNaTela: String(r?.textoNaTela ?? ""),
        ganchoVisual: String(r?.ganchoVisual ?? ""),
        fala: String(r?.fala ?? ""),
        vozIA: String(r?.vozIA ?? ""),
        cta: String(r?.cta ?? ""),
        efeitos: String(r?.efeitos ?? ""),
        personagem: String(r?.personagem ?? ""),
        look: String(r?.look ?? ""),
        cenario: String(r?.cenario ?? ""),
        iluminacao: String(r?.iluminacao ?? ""),
        movimento: String(r?.movimento ?? ""),
        prompt: String(r?.prompt ?? ""),
      }));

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
