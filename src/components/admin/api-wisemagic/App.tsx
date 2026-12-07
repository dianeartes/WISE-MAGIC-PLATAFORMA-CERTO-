import "./theme.css";
import { useState, type FormEvent } from "react";
import { QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
SafeAreaTopScrim,
queryClient,
setFailureNoticeText,
} from "../../../lib/space-client";
import { actionFields } from "../../../lib/space-fields";
import {
CheckCircle2,
Eye,
EyeOff,
KeyRound,
PlugZap,
Save,
ShieldCheck,
Sparkles,
Trash2,
XCircle,
} from "lucide-react";
import { api } from "./api";
import type { Actions } from "../../../../server/apps/api-wisemagic/actions";

const FIELDS = actionFields<typeof Actions>();

setFailureNoticeText(
  () => "Algo deu errado ao falar com o servidor. Tente de novo em instantes.",
);

type AppTile = { name: string; grad: string };

const GROUPS: { title: string; apps: AppTile[] }[] = [
  {
    title: "Ensaios com Pessoas",
    apps: [
      { name: "Magic Studio", grad: "linear-gradient(120deg,#ec4899,#f43f5e)" },
      { name: "Amor em foco", grad: "linear-gradient(120deg,#fb7185,#ef4444)" },
      { name: "MagicArt Maker", grad: "linear-gradient(120deg,#38bdf8,#2563eb)" },
      { name: "Magic Flow Studio", grad: "linear-gradient(120deg,#a78bfa,#6d28d9)" },
    ],
  },
  {
    title: "Imagens com Pessoas e Produtos",
    apps: [
      { name: "Arte Mágica", grad: "linear-gradient(120deg,#22d3ee,#0284c7)" },
      { name: "Lumina Studio", grad: "linear-gradient(120deg,#f472b6,#c026d3)" },
      { name: "MagicIA Gerador Mágico", grad: "linear-gradient(120deg,#fbbf24,#ea580c)" },
      { name: "influencer_pro", grad: "linear-gradient(120deg,#34d399,#047857)" },
    ],
  },
  {
    title: "Mockups com suas estampas",
    apps: [
      { name: "MockupAI Studio", grad: "linear-gradient(120deg,#f472b6,#be185d)" },
      { name: "Mockup Necessaire", grad: "linear-gradient(120deg,#a78bfa,#7c3aed)" },
      { name: "Mockup de Caneca", grad: "linear-gradient(120deg,#f59e0b,#b45309)" },
    ],
  },
  {
    title: "Anúncios e criativos",
    apps: [
      { name: "Gerador Thumbnail", grad: "linear-gradient(120deg,#38bdf8,#0369a1)" },
      { name: "ADS Studio Pro", grad: "linear-gradient(120deg,#fb923c,#c2410c)" },
      { name: "Impulso Criativo", grad: "linear-gradient(120deg,#f472b6,#be185d)" },
      { name: "Fábrica de Criativo", grad: "linear-gradient(120deg,#c084fc,#7e22ce)" },
      { name: "Viral Motion IA", grad: "linear-gradient(120deg,#a78bfa,#5b21b6)" },
    ],
  },
];

const SEM_API = ["Galeria Story", "Separador de Figurinhas (Magic Split)", "Magic Prompts"];

const TOTAL_COM_API = GROUPS.reduce((n, g) => n + g.apps.length, 0);

function formatarData(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function AppInner() {
  const queryClient = useQueryClient();
  const status = useQuery({
    queryKey: ["api-status"],
    queryFn: () => api.getStatus({}),
  });

  const [keyInput, setKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["api-status"] });

  const saveMutation = useMutation({
    mutationFn: async (apiKey: string) => await api.saveKey({ apiKey }),
    onSuccess: () => {
      setKeyInput("");
      setShowKey(false);
      setFormError(null);
      setSavedNote("Chave salva! Agora teste a conexão para confirmar que ela funciona.");
      void invalidate();
    },
    onError: (error) => {
      setSavedNote(null);
      setFormError(error.message);
    },
  });

  const testMutation = useMutation({
    mutationFn: async () => await api.testConnection({}),
    onSettled: () => void invalidate(),
  });

  const removeMutation = useMutation({
    mutationFn: async () => await api.removeKey({}),
    onSuccess: () => {
      setConfirmRemove(false);
      setSavedNote(null);
      void invalidate();
    },
    onError: (error) => setFormError(error.message),
  });

  function handleSave(event: FormEvent) {
    event.preventDefault();
    const value = keyInput.trim();
    if (!value) {
      setFormError("Cole a chave do Gemini no campo antes de salvar.");
      return;
    }
    setFormError(null);
    saveMutation.mutate(value);
  }

  const data = status.data;
  const configured = data?.configured ?? false;
  const lastTest = data?.history[0] ?? null;

  return (
    <div className="min-h-screen text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />

      <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-10 md:max-w-5xl lg:max-w-6xl">
        {/* ---------- Cartão da chave ---------- */}
        <section
          aria-label="Chave da API do Gemini"
          className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[0_0_60px_rgba(168,85,247,0.12)] sm:p-7"
        >
          <div className="flex items-start gap-3">
            <span className="wm-gradient mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white">
              <KeyRound size={22} aria-hidden />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-2xl leading-tight font-bold">
                Chave da API do <span className="wm-gradient-text">Gemini</span>
              </h1>
              <p className="mt-1 text-sm text-[var(--dim)]">
                Uma chave só, cadastrada uma vez aqui, vale para todos os
                aplicativos de IA da WiseMagic.
              </p>
            </div>
          </div>

          {status.isPending ? (
            <p className="mt-6 text-sm text-[var(--dim)]">Carregando o status da chave…</p>
          ) : status.isError ? (
            <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
              <p className="text-sm">
                Não foi possível carregar o status da chave agora.
              </p>
              <button
                type="button"
                onClick={() => void status.refetch()}
                className="wm-gradient mt-3 rounded-xl px-4 py-2 text-sm font-semibold text-white"
              >
                Tentar de novo
              </button>
            </div>
          ) : (
            <>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                {configured ? (
                  <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3.5 py-1.5 text-sm font-semibold text-emerald-300">
                    <CheckCircle2 size={16} aria-hidden /> Chave cadastrada
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 rounded-full bg-rose-400/15 px-3.5 py-1.5 text-sm font-semibold text-rose-300">
                    <XCircle size={16} aria-hidden /> Nenhuma chave cadastrada
                  </span>
                )}
                {lastTest ? (
                  <span
                    className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold ${
                      lastTest.ok
                        ? "bg-emerald-400/15 text-emerald-300"
                        : "bg-rose-400/15 text-rose-300"
                    }`}
                  >
                    {lastTest.ok ? (
                      <CheckCircle2 size={16} aria-hidden />
                    ) : (
                      <XCircle size={16} aria-hidden />
                    )}
                    Último teste: {lastTest.ok ? "conexão OK" : "falhou"} ·{" "}
                    {formatarData(lastTest.testedAt)}
                  </span>
                ) : null}
              </div>

              {configured && data?.maskedKey ? (
                <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3.5">
                  <p className="text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">
                    Chave salva (mascarada)
                  </p>
                  <p className="mt-1 font-mono text-lg tracking-wider break-all">
                    {data.maskedKey}
                  </p>
                  {data.updatedAt ? (
                    <p className="mt-1 text-xs text-[var(--dim)]">
                      Salva em {formatarData(data.updatedAt)} · guardada no
                      servidor, nunca aparece inteira
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="mt-4 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] px-4 py-3.5 text-sm text-[var(--dim)]">
                  Os aplicativos de IA ficam parados enquanto não houver uma
                  chave salva aqui. Cole a sua chave do Gemini abaixo e salve —
                  é uma vez só.
                </p>
              )}

              <form onSubmit={handleSave} className="mt-5">
                <label
                  htmlFor="api-key"
                  className="text-sm font-semibold"
                >
                  {configured ? "Trocar a chave" : "Colar a chave do Gemini"}
                </label>
                <div className="mt-2 flex gap-2">
                  <div className="relative flex-1">
                    <input
                      {...FIELDS.saveKey.apiKey}
                      id="api-key"
                      type={showKey ? "text" : "password"}
                      value={keyInput}
                      onChange={(e) => setKeyInput(e.target.value)}
                      placeholder="Cole aqui a chave (começa com AIza…)"
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      className="w-full rounded-xl border border-[var(--border)] bg-[#0d0716] px-3.5 py-2.5 pr-11 font-mono text-sm text-[var(--text)] placeholder:text-[#6f5f8a] focus:border-[var(--lilac)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      aria-label={showKey ? "Esconder a chave digitada" : "Mostrar a chave digitada"}
                      className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--dim)]"
                    >
                      {showKey ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
                    </button>
                  </div>
                </div>

                {formError ? (
                  <p role="alert" className="mt-2.5 text-sm font-medium text-rose-300">
                    {formError}
                  </p>
                ) : null}
                {savedNote ? (
                  <p className="mt-2.5 text-sm font-medium text-emerald-300">
                    {savedNote}
                  </p>
                ) : null}

                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="submit"
                    disabled={saveMutation.isPending}
                    className="wm-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 font-display text-base font-bold text-white disabled:opacity-60"
                  >
                    <Save size={18} aria-hidden />
                    {saveMutation.isPending
                      ? "Salvando…"
                      : configured
                        ? "Salvar nova chave"
                        : "Salvar chave"}
                  </button>

                  <button
                    type="button"
                    disabled={!configured || testMutation.isPending}
                    onClick={() => testMutation.mutate()}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-5 py-2.5 font-display text-base font-bold text-[var(--text)] disabled:opacity-40"
                  >
                    <PlugZap size={18} aria-hidden />
                    {testMutation.isPending ? "Testando…" : "Testar conexão"}
                  </button>

                  {configured ? (
                    confirmRemove ? (
                      <>
                        <button
                          type="button"
                          disabled={removeMutation.isPending}
                          onClick={() => removeMutation.mutate()}
                          className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
                        >
                          <Trash2 size={16} aria-hidden />
                          {removeMutation.isPending ? "Removendo…" : "Confirmar remoção"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemove(false)}
                          className="rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--dim)]"
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRemove(true)}
                        className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-300"
                      >
                        <Trash2 size={16} aria-hidden /> Remover chave
                      </button>
                    )
                  ) : null}
                </div>

                {confirmRemove ? (
                  <p className="mt-2 text-sm text-rose-200">
                    Removendo a chave, todos os aplicativos de IA param de
                    funcionar até você salvar uma chave nova.
                  </p>
                ) : null}

                {testMutation.data ? (
                  <p
                    role="status"
                    className={`mt-4 rounded-xl px-4 py-3 text-sm font-medium ${
                      testMutation.data.ok
                        ? "bg-emerald-400/10 text-emerald-200"
                        : "bg-rose-400/10 text-rose-200"
                    }`}
                  >
                    {testMutation.data.message}
                  </p>
                ) : null}
              </form>

              <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-[var(--dim)]">
                <ShieldCheck size={15} className="mt-0.5 shrink-0" aria-hidden />
                A chave fica guardada no servidor deste admin e só aparece
                mascarada. Não envie a chave pelo chat nem para ninguém.
              </p>
            </>
          )}
        </section>

        {/* ---------- Apps que usam a chave ---------- */}
        <section aria-label="Aplicativos que usam esta chave" className="mt-10">
          <h2 className="font-display text-xl font-bold">
            Aplicativos que usam esta chave{" "}
            <span className="wm-gradient-text">({TOTAL_COM_API})</span>
          </h2>
          <p className="mt-1 text-sm text-[var(--dim)]">
            {configured
              ? "Chave cadastrada: todos estes aplicativos estão prontos para usar a IA."
              : "Sem a chave salva, estes aplicativos não conseguem usar a IA."}
          </p>

          {GROUPS.map((group) => (
            <div key={group.title} className="mt-6">
              <h3 className="text-sm font-bold tracking-wide text-[var(--dim)] uppercase">
                {group.title}
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2">
                {group.apps.map((app) => (
                  <div
                    key={app.name}
                    className="rounded-2xl p-4 text-white shadow-lg"
                    style={{ backgroundImage: app.grad }}
                  >
                    <p className="font-display text-lg leading-snug font-bold drop-shadow">
                      {app.name}
                    </p>
                    <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/25 px-2.5 py-1 text-xs font-semibold">
                      {configured ? (
                        <>
                          <CheckCircle2 size={13} aria-hidden /> Pronto — usa esta chave
                        </>
                      ) : (
                        <>
                          <XCircle size={13} aria-hidden /> Aguardando a chave
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* ---------- Apps que não usam API ---------- */}
        <section aria-label="Aplicativos que não precisam de API" className="mt-10">
          <h2 className="font-display text-xl font-bold">Não precisam de API</h2>
          <p className="mt-1 text-sm text-[var(--dim)]">
            Estes funcionam sem chave nenhuma — o Magic Prompts, por exemplo, é
            só copiar e colar o prompt.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
            {SEM_API.map((name) => (
              <div
                key={name}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <p className="font-display text-base leading-snug font-bold text-[var(--dim)]">
                  {name}
                </p>
                <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-xs font-semibold text-[var(--dim)]">
                  <Sparkles size={13} aria-hidden /> Não usa API
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Histórico de testes ---------- */}
        {data && data.history.length > 0 ? (
          <section aria-label="Histórico de testes de conexão" className="mt-10">
            <h2 className="font-display text-xl font-bold">Testes de conexão</h2>
            <ul className="mt-3 space-y-2.5">
              {data.history.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
                >
                  {entry.ok ? (
                    <CheckCircle2 size={19} className="mt-0.5 shrink-0 text-emerald-300" aria-hidden />
                  ) : (
                    <XCircle size={19} className="mt-0.5 shrink-0 text-rose-300" aria-hidden />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {entry.ok ? "Conexão OK" : "Teste falhou"}
                      <span className="ml-2 text-xs font-medium text-[var(--dim)]">
                        {formatarData(entry.testedAt)}
                      </span>
                    </p>
                    <p className="mt-0.5 text-sm text-[var(--dim)]">{entry.message}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* ---------- Como conseguir a chave ---------- */}
        <section
          aria-label="Como conseguir a chave do Gemini"
          className="mt-10 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
        >
          <h2 className="font-display text-xl font-bold">Como conseguir a chave</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--dim)]">
            <li>
              Entre no <strong className="text-[var(--text)]">Google AI Studio</strong> com
              a sua conta do Google.
            </li>
            <li>
              Clique em <strong className="text-[var(--text)]">“Criar chave de API”</strong>{" "}
              (Get API key / Create API key).
            </li>
            <li>Copie a chave gerada — ela começa com “AIza”.</li>
            <li>Cole a chave aqui em cima e clique em “Salvar chave”.</li>
            <li>Depois clique em “Testar conexão” para confirmar que está funcionando.</li>
          </ol>
        </section>
      </main>
    </div>
  );
}


export function App({ onClose }: { onClose?: () => void }) {
  // Quando o aplicativo abre a partir de um botão da WiseMagic, o App passa
  // onClose e esta barra aparece no topo para voltar à plataforma. No uso
  // isolado (sem onClose) o aplicativo abre exatamente como no espaço.
  return (
    <QueryClientProvider client={queryClient}>
      {onClose ? (
        <div className="sticky top-0 z-50 flex items-center gap-3 border-b border-white/10 bg-black/95 px-3 py-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-white hover:bg-white/10"
          >
            ← Voltar
          </button>
          <span className="text-xs font-bold uppercase tracking-wider text-white/60">
            WiseMagic
          </span>
        </div>
      ) : null}
      <AppInner />
    </QueryClientProvider>
  );
}
