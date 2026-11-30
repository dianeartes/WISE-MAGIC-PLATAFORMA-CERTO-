import React from 'react';
import { Video as VideoIcon, Download } from 'lucide-react';
import { toast } from 'sonner';
import type { VideoItem } from './types';
import { downloadMediaUrl } from './storage';

interface VideosViewProps {
  videos: VideoItem[];
}

export const VideosView: React.FC<VideosViewProps> = ({ videos }) => {
  const baixar = async (v: VideoItem) => {
    try {
      const ext = v.file_ext || 'mp4';
      const safeName = `${(v.titulo || 'video').replace(/[^\w-]+/g, '_')}.${ext}`;
      await downloadMediaUrl(v.video_url, safeName);
      toast.success('Vídeo baixado!');
    } catch {
      toast.error('Erro ao baixar vídeo');
    }
  };

  return (
    <div className="w-full px-4 pt-6 sm:px-6 lg:px-10">
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl sc-bg-gradient-brand-soft text-[#ff4fd8]">
          <VideoIcon className="h-5 w-5" />
        </div>
        <h1 className="sc-font-display text-3xl font-bold text-white">Vídeos</h1>
      </div>
      <p className="mt-1 text-sm sc-text-muted">
        Vídeos curtos prontos para você usar nos seus stories.
      </p>

      {videos.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed sc-border-subtle sc-bg-card/50 p-10 text-center text-sm sc-text-muted">
          Nenhum vídeo publicado ainda. Em breve novos vídeos estarão disponíveis por aqui!
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {videos.map((v) => (
            <div
              key={v.id}
              className="group relative overflow-hidden rounded-2xl border sc-border-subtle sc-bg-card sc-shadow-card"
            >
              <div className="relative aspect-[9/14] bg-black">
                <video
                  src={v.video_url}
                  className="h-full w-full object-cover"
                  controls
                  preload="metadata"
                  playsInline
                />
              </div>
              <div className="p-3">
                <div className="sc-font-display text-sm font-semibold leading-tight text-white">
                  {v.titulo}
                </div>
                {v.descricao && (
                  <div className="mt-0.5 text-[11px] sc-text-muted">{v.descricao}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => baixar(v)}
                className="w-full min-h-[44px] sc-bg-gradient-brand py-2.5 text-xs font-semibold text-white transition hover:opacity-90 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Download className="h-3.5 w-3.5" /> Baixar vídeo
                </span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
