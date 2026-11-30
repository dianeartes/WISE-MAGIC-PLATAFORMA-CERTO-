import React, { useState, useRef, useEffect } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { Copy, Upload, ChevronDown, Check, LogOut, User, BarChart3, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/useAuth";
import { getMySubscription, createCheckout } from "@/lib/subscription.functions";
import { generateVideosAI } from "@/lib/generate.functions";

// Redimensiona e comprime a imagem no navegador antes de enviar para a IA.
// Fotos de celular podem ter vários MB; sem isso a requisição estoura o limite
// do servidor e o usuário cai na página de erro ao gerar.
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



export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Viral Motion IA" },
      {
        name: "description",
        content:
          "Gere roteiros completos, cenas cinematográficas, vozes, personagens e movimentos de câmera para criar vídeos de alta conversão.",
      },
      { property: "og:title", content: "Viral Motion IA" },
      {
        property: "og:description",
        content: "Crie vídeos de vendas em segundos com IA.",
      },
    ],
  }),
  component: App,
});

function MainApp({
  isAdmin,
  isSubscriber,
  freeRemaining,
  onGenerated,
  onSubscribe,
}: {
  isAdmin?: boolean;
  isSubscriber?: boolean;
  freeRemaining?: number;
  onGenerated?: () => void;
  onSubscribe?: () => void;
}) {
  const unlimited = !!isAdmin || !!isSubscriber;
  const { signOut } = useAuth();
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
  const generateFn = useServerFn(generateVideosAI);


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
      const { videos } = await generateFn({
        data: {
          produto: formData.produto,
          publico: formData.publico,
          objetivo: formData.objetivo,
          quantidade: formData.quantidade,
          ferramenta: formData.ferramenta,
          imageNames,
          imageData,
          instrucaoImagens,
        },
      });
      setResults(videos);
      onGenerated?.();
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
    <div className="min-h-screen bg-[#000000] text-white font-sans p-4 md:p-8">
      <div className="max-w-5xl mx-auto flex justify-end gap-3 mb-4">
        <Link
          to="/conta"
          className="flex items-center gap-2 px-4 py-2 text-sm text-gray-400 hover:text-white border border-[#333] rounded-lg hover:border-[#D4AF37] transition-all"
        >
          <User size={16} /> Minha Conta
        </Link>
        {isAdmin && (
          <Link
            to="/admin"
            className="flex items-center gap-2 px-4 py-2 text-sm text-gray-400 hover:text-white border border-[#333] rounded-lg hover:border-[#D4AF37] transition-all"
          >
            <BarChart3 size={16} /> Painel
          </Link>
        )}
        <button
          onClick={() => signOut()}
          className="flex items-center gap-2 px-4 py-2 text-sm text-gray-400 hover:text-white border border-[#333] rounded-lg hover:border-[#D4AF37] transition-all"
        >
          <LogOut size={16} /> Sair
        </button>
      </div>
      <header className="max-w-5xl mx-auto mb-12 text-center">
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="w-16 h-16 bg-gradient-to-br from-[#D4AF37] to-[#FFD700] rounded flex items-center justify-center text-black font-black text-4xl">
            ⚡
          </div>
          <h1 className="text-4xl font-bold tracking-tight">Viral Motion IA</h1>
        </div>
        <h2 className="text-5xl md:text-7xl font-black leading-tight mb-4 text-white">
          Crie Vídeos de Vendas em{" "}
          <span className="text-gold-gradient">Segundos com IA</span>
        </h2>
        <p className="text-gray-400 text-xl max-w-2xl mx-auto">
          Gere roteiros completos, cenas cinematográficas, vozes, personagens e
          movimentos de câmera para criar vídeos de alta conversão.
        </p>
      </header>

      {!unlimited && (
        <div className="max-w-5xl mx-auto mb-6">
          <div className="bg-[#1a1a1a] border border-[#D4AF37]/40 rounded-2xl px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-3">
            <p className="text-sm text-gray-300">
              🎁 Modo teste grátis —{" "}
              <span className="font-black text-[#D4AF37]">
                {freeRemaining ?? 0} de 5
              </span>{" "}
              gerações restantes.
            </p>
            <button
              onClick={() => onSubscribe?.()}
              className="px-5 py-2 btn-gold text-black font-bold text-sm rounded-lg hover:opacity-95 transition-all"
            >
              Assinar e liberar tudo
            </button>
          </div>
        </div>
      )}

      <main className="max-w-5xl mx-auto bg-[#111111] p-10 rounded-2xl border border-[#222] shadow-xl space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">
              Produto ou Oferta
            </label>
            <input
              type="text"
              placeholder="Ex: Curso de Costura Criativa..."
              value={formData.produto}
              onChange={(e) =>
                setFormData({ ...formData, produto: e.target.value })
              }
              className="w-full bg-[#0a0a0a] border border-[#333] rounded-xl px-5 py-4 focus:border-[#D4AF37] outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">
              Público-Alvo
            </label>
            <input
              type="text"
              placeholder="Ex: Artesãs, Empreendedores..."
              value={formData.publico}
              onChange={(e) =>
                setFormData({ ...formData, publico: e.target.value })
              }
              className="w-full bg-[#0a0a0a] border border-[#333] rounded-xl px-5 py-4 focus:border-[#D4AF37] outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">
              Objetivo da Campanha
            </label>
            <div className="relative">
              <select
                value={formData.objetivo}
                onChange={(e) =>
                  setFormData({ ...formData, objetivo: e.target.value })
                }
                className="w-full appearance-none bg-[#0a0a0a] border border-[#333] rounded-xl px-5 py-4 outline-none focus:border-[#D4AF37]"
              >
                <option>💰 Vender Direto</option>
                <option>🧲 Captar Leads</option>
                <option>📲 Chamar no WhatsApp</option>
                <option>💎 Entrar no Grupo VIP</option>
                <option>📢 Divulgação da Marca</option>
                <option>🚀 Antecipação de Lançamento</option>
              </select>
              <ChevronDown
                className="absolute right-4 top-5 text-gray-500"
                size={20}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">
              Quantidade de Vídeos
            </label>
            <div className="flex gap-4">
              {[5, 8, 10].map((n) => (
                <button
                  key={n}
                  onClick={() => setFormData({ ...formData, quantidade: n })}
                  className={`flex-1 py-4 rounded-xl border font-bold text-lg ${formData.quantidade === n ? "border-[#D4AF37] text-[#D4AF37] bg-[#1a1a1a]" : "border-[#333] bg-[#0a0a0a]"}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-2">
            Onde você vai criar o vídeo?
          </label>
          <div className="relative">
            <select
              value={formData.ferramenta}
              onChange={(e) =>
                setFormData({ ...formData, ferramenta: e.target.value })
              }
              className="w-full appearance-none bg-[#0a0a0a] border border-[#333] rounded-xl px-5 py-4 outline-none focus:border-[#D4AF37]"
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
              className="absolute right-4 top-5 text-gray-500"
              size={20}
            />
          </div>
          <p className="mt-2 text-xs text-gray-500">
            O tamanho e o estilo do roteiro/prompt se ajustam à ferramenta escolhida.
          </p>
        </div>

        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-2 px-6 py-4 bg-[#0a0a0a] border border-[#333] rounded-xl text-md hover:border-[#D4AF37] transition-all w-full"
        >
          <Upload size={20} className="text-[#D4AF37]" />{" "}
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
                className="relative w-20 h-20 rounded-xl overflow-hidden border border-[#D4AF37]/40 group"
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
                  className="absolute top-1 right-1 w-6 h-6 flex items-center justify-center rounded-full bg-black/80 border border-red-500/60 text-red-400 hover:bg-red-600 hover:text-white transition-all"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        {imageData.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">
              🧩 O que a IA deve fazer com as imagens?
            </label>
            <textarea
              value={instrucaoImagens}
              onChange={(e) => setInstrucaoImagens(e.target.value)}
              rows={3}
              placeholder="Ex: Coloque a mulher sentada na cadeira gamer. / A pessoa deve segurar o produto nas mãos."
              className="w-full bg-[#0a0a0a] border border-[#333] rounded-xl px-5 py-4 focus:border-[#D4AF37] outline-none resize-none"
            />
            <p className="mt-2 text-xs text-gray-500">
              Enviou várias imagens? Descreva como combiná-las numa única cena (pessoa + cadeira, pessoa + produto, etc.). A IA junta tudo em cada vídeo.
            </p>
          </div>
        )}



        <button
          onClick={generateVideos}
          disabled={generating}
          className="w-full py-6 btn-gold glow-gold hover:opacity-95 text-black font-black text-2xl rounded-xl transition-all disabled:opacity-90 disabled:cursor-not-allowed flex items-center justify-center gap-3"
        >
          {generating ? (
            <>
              <span className="w-7 h-7 border-4 border-black/30 border-t-black rounded-full animate-spin" />
              GERANDO ROTEIROS...
            </>
          ) : (
            "⚡ GERAR PROMPTS VIRAIS"
          )}
        </button>

        {generating && (
          <div className="flex flex-col items-center justify-center gap-4 py-8">
            <div className="relative w-16 h-16">
              <div className="absolute inset-0 rounded-full border-4 border-[#D4AF37]/20" />
              <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#D4AF37] border-r-[#FFD700] animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center text-2xl animate-pulse">
                ⚡
              </div>
            </div>
            <p className="text-[#D4AF37] font-bold animate-pulse">
              A IA está criando seus roteiros virais...
            </p>
          </div>
        )}

        {genError && (
          <p className="text-red-400 text-center text-sm">{genError}</p>
        )}

      </main>

      {results.length > 0 && (
        <section className="max-w-5xl mx-auto mt-16 space-y-10">
          {results.map((v) => (
            <div
              key={v.numero}
              className="bg-[#111111] border border-[#222] rounded-3xl p-10 shadow-2xl"
            >
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-3xl font-black text-[#D4AF37]">
                  VÍDEO {v.numero}
                </h3>
                <button
                  onClick={() => copyToClipboard(v)}
                  className={`px-6 py-3 border rounded-xl text-sm font-bold flex items-center gap-2 transition-all ${copiedId === v.numero ? "bg-green-600 border-green-500 text-white" : "bg-[#1a1a1a] border-[#333] hover:border-[#D4AF37]"}`}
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
                        className="w-16 h-16 rounded-lg object-cover border border-[#D4AF37]/40"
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
                  <p className="text-sm italic text-[#FFD700]">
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
                <div className="bg-[#1a1a1a] p-6 rounded-2xl border border-[#D4AF37] mb-6">
                  <label className="text-[10px] font-bold text-[#D4AF37] uppercase block mb-2">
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
                    className="w-full bg-transparent text-xl font-black outline-none border-b border-[#D4AF37]/30 focus:border-[#D4AF37]"
                  />
                </div>
              )}

              <div className="bg-[#0a0a0a] p-8 rounded-2xl border border-[#333] border-l-4 border-l-[#D4AF37]">
                <h4 className="text-[10px] font-bold uppercase mb-6 text-gray-400">
                  🏗️ DIREÇÃO DE ARTE & VISUAIS
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm mb-6">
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
                <div className="bg-black p-5 rounded-xl border border-[#222] text-[#D4AF37] text-sm font-mono">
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

function App() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const createCheckoutFn = useServerFn(createCheckout);
  const getSubFn = useServerFn(getMySubscription);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/auth" });
    }
  }, [loading, user, navigate]);

  const { data: sub, isLoading: subLoading, refetch: refetchSub } = useQuery({
    queryKey: ["subscription", user?.id],
    queryFn: () => getSubFn(),
    enabled: !!user,
    refetchInterval: 15000,
  });

  const handleSubscribe = async () => {
    setCheckoutError("");
    setCheckoutLoading(true);
    try {
      const { url } = await createCheckoutFn({
        data: { origin: window.location.origin },
      });
      window.location.href = url;
    } catch (err: any) {
      setCheckoutError(
        err?.message ?? "Não foi possível iniciar o pagamento. Tente novamente.",
      );
      setCheckoutLoading(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[#000000] text-white flex items-center justify-center">
        <p className="text-gray-400">Carregando...</p>
      </div>
    );
  }

  if (subLoading) {
    return (
      <div className="min-h-screen bg-[#000000] text-white flex items-center justify-center">
        <p className="text-gray-400">Verificando sua assinatura...</p>
      </div>
    );
  }

  const canUse = sub?.canUse ?? false;

  if (!canUse) {
    return (
      <div className="min-h-screen bg-[#000000] text-white font-sans flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#111111] border border-[#222] rounded-2xl p-8 shadow-xl text-center">
          <div className="flex justify-end mb-2">
            <button
              onClick={() => signOut()}
              className="flex items-center gap-2 px-3 py-1.5 text-xs text-gray-400 hover:text-white border border-[#333] rounded-lg hover:border-[#D4AF37] transition-all"
            >
              <LogOut size={14} /> Sair
            </button>
          </div>
          <div className="w-14 h-14 mx-auto bg-gradient-to-br from-[#D4AF37] to-[#FFD700] rounded flex items-center justify-center text-black font-black text-3xl mb-6">
            ⚡
          </div>
          <h2 className="text-3xl font-black mb-2">
            {sub?.freeUsed && sub.freeUsed > 0
              ? "Seus testes grátis acabaram"
              : "Assine o Viral Motion IA"}
          </h2>
          <p className="text-gray-400 mb-6">
            {sub?.freeUsed && sub.freeUsed > 0
              ? "Você usou seus 5 testes gratuitos. Assine para gerar roteiros ilimitados."
              : "Libere o gerador completo de vídeos virais com IA."}
          </p>

          <div className="bg-[#0a0a0a] border border-[#D4AF37] rounded-2xl p-6 mb-6">
            <div className="text-5xl font-black text-gold-gradient">
              R$ 49<span className="text-2xl">,00</span>
            </div>
            <p className="text-gray-500 text-sm mt-1">por mês</p>
            <ul className="text-left text-sm text-gray-300 mt-5 space-y-2">
              <li className="flex items-center gap-2">
                <Check size={16} className="text-[#D4AF37]" /> Roteiros e prompts
                ilimitados
              </li>
              <li className="flex items-center gap-2">
                <Check size={16} className="text-[#D4AF37]" /> Prompts
                cinematográficos para vídeo IA
              </li>
              <li className="flex items-center gap-2">
                <Check size={16} className="text-[#D4AF37]" /> Pague com PIX,
                Boleto ou Cartão
              </li>
            </ul>
          </div>

          {checkoutError && (
            <p className="text-red-400 text-sm mb-4">{checkoutError}</p>
          )}

          <button
            onClick={handleSubscribe}
            disabled={checkoutLoading}
            className="w-full py-4 btn-gold glow-gold hover:opacity-95 text-black font-black text-lg rounded-xl transition-all disabled:opacity-60"
          >
            {checkoutLoading ? "Aguarde..." : "Assinar com Mercado Pago"}
          </button>
          <p className="text-gray-600 text-xs mt-4">
            Pagamento seguro via Mercado Pago • PIX, Boleto e Cartão
          </p>
        </div>
      </div>
    );
  }

  return (
    <MainApp
      isAdmin={sub?.isAdmin || sub?.status === "admin"}
      isSubscriber={!!sub?.active}
      freeRemaining={sub?.freeRemaining ?? 0}
      onGenerated={() => refetchSub()}
      onSubscribe={handleSubscribe}
    />
  );
}

