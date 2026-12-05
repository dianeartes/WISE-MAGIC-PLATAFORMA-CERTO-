// ---------------------------------------------------------------------------
// Visão do cliente dos Tutoriais — só os vídeos publicados, agrupados por
// categoria, no player do YouTube. É o que a tela "Tutoriais" da plataforma
// mostra; o cadastro/edição dos vídeos vive no admin do dono (AdminShell >
// Tutoriais). Começa vazia até o dono publicar os vídeos de passo a passo.
// ---------------------------------------------------------------------------
import { useEffect, useMemo, useState } from "react";
import { PlayCircle, Sparkles } from "lucide-react";
import { createActionClient } from "../../../lib/space-client";
import type { Actions } from "../../../../server/apps/tutoriais/actions";

const api = createActionClient<typeof Actions>("/api/tutoriais");

type Tutorial = {
  id: number;
  title: string;
  description: string;
  youtubeUrl: string;
  videoId: string;
  categoryId: number | null;
  published: boolean;
};

type Overview = {
  categories: Array<{ id: number; name: string; publishedCount: number }>;
  tutorials: Tutorial[];
};

export function TutoriaisClientView() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);
  const [category, setCategory] = useState<number | "all">("all");
  const [playing, setPlaying] = useState<Tutorial | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .getOverview({})
      .then((data) => {
        if (alive) setOverview(data);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const published = useMemo(
    () => (overview?.tutorials ?? []).filter((t) => t.published),
    [overview],
  );
  const categories = useMemo(
    () =>
      (overview?.categories ?? []).filter((c) => c.publishedCount > 0),
    [overview],
  );
  const visible = useMemo(
    () =>
      category === "all"
        ? published
        : published.filter((t) => t.categoryId === category),
    [published, category],
  );
  const categoryName = (t: Tutorial) =>
    overview?.categories.find((c) => c.id === t.categoryId)?.name ??
    "Sem categoria";

  if (playing) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setPlaying(null)}
          className="mb-4 rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-white/90 hover:bg-white/10"
        >
          ← Voltar aos tutoriais
        </button>
        <div className="overflow-hidden rounded-2xl border border-purple-500/40 bg-black">
          <iframe
            className="aspect-video w-full"
            src={`https://www.youtube-nocookie.com/embed/${playing.videoId}?autoplay=1&rel=0`}
            title={playing.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
        <h3 className="mt-4 text-xl font-extrabold text-white sm:text-2xl">
          {playing.title}
        </h3>
        {playing.description ? (
          <p className="mt-1 text-sm text-purple-200/90 sm:text-base">
            {playing.description}
          </p>
        ) : null}
      </div>
    );
  }

  if (failed) {
    return (
      <div className="py-10 text-center">
        <p className="text-lg font-bold text-white">
          Não foi possível carregar os tutoriais agora.
        </p>
        <p className="mt-1 text-sm text-purple-200/90">
          Tente de novo em instantes.
        </p>
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="size-10 animate-spin rounded-full border-4 border-purple-500 border-t-transparent" />
        <p className="mt-4 text-sm font-bold text-purple-200">
          Carregando tutoriais...
        </p>
      </div>
    );
  }

  if (published.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 text-center sm:py-16">
        <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full border-2 border-purple-500/40 bg-purple-950/70 shadow-[0_0_25px_rgba(168,85,247,0.3)]">
          <Sparkles className="h-10 w-10 text-purple-300" />
        </div>
        <h3 className="mb-2 text-2xl font-extrabold text-white sm:text-3xl">
          Vídeos e tutoriais em preparação
        </h3>
        <p className="max-w-md text-base font-medium leading-relaxed text-purple-200/90 sm:text-lg">
          Os módulos e aulas práticas serão adicionados aqui em breve.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory("all")}
          className={`rounded-full px-4 py-2 text-sm font-bold ${
            category === "all"
              ? "bg-gradient-to-r from-pink-500 to-purple-600 text-white"
              : "border border-white/20 text-white/85 hover:bg-white/10"
          }`}
        >
          Todos ({published.length})
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`rounded-full px-4 py-2 text-sm font-bold ${
              category === c.id
                ? "bg-gradient-to-r from-pink-500 to-purple-600 text-white"
                : "border border-white/20 text-white/85 hover:bg-white/10"
            }`}
          >
            {c.name} ({c.publishedCount})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setPlaying(t)}
            className="group overflow-hidden rounded-2xl border border-purple-500/30 bg-purple-950/50 text-left transition-all hover:scale-[1.02] hover:border-purple-400/60"
          >
            <div className="relative aspect-video w-full overflow-hidden bg-black">
              <img
                src={`https://img.youtube.com/vi/${t.videoId}/hqdefault.jpg`}
                alt={t.title}
                className="h-full w-full object-cover"
                loading="lazy"
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/25 transition group-hover:bg-black/10">
                <PlayCircle className="h-12 w-12 text-white drop-shadow-lg" />
              </span>
            </div>
            <div className="p-4">
              <span className="mb-2 inline-block rounded-full border border-purple-500/40 bg-purple-900/50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-purple-200">
                {categoryName(t)}
              </span>
              <h3 className="text-base font-extrabold leading-snug text-white">
                {t.title}
              </h3>
              {t.description ? (
                <p className="mt-1 line-clamp-2 text-sm text-purple-200/85">
                  {t.description}
                </p>
              ) : null}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
