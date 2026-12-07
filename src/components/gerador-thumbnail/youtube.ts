import { sessionTokenHeaders } from "../../lib/space-client";
export interface EncodedImage {
  dataUrl: string;
  mimeType: string;
  base64: string;
  name?: string;
}

export function extractYoutubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Accept direct 11-char video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com'
    ) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
        return vParam;
      }
      const segments = url.pathname.split('/').filter(Boolean);
      const markerIdx = segments.findIndex((s) =>
        ['shorts', 'embed', 'live', 'v'].includes(s),
      );
      if (markerIdx !== -1 && segments[markerIdx + 1]) {
        const candidate = segments[markerIdx + 1];
        if (/^[a-zA-Z0-9_-]{11}$/.test(candidate)) return candidate;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function splitDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], base64: match[2] };
  }
  return { mimeType: 'image/png', base64: dataUrl };
}

export async function fetchYoutubeThumbnail(videoId: string): Promise<EncodedImage> {
  const candidates = [
    `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
    `https://img.youtube.com/vi/${videoId}/sddefault.jpg`,
    `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  ];

  for (const targetUrl of candidates) {
    try {
      const res = await fetch(`/api/proxy-image?url=${encodeURIComponent(targetUrl)}`, { headers: sessionTokenHeaders() });
      if (!res.ok) continue;
      const payload = (await res.json()) as { ok?: boolean; dataUrl?: string; contentType?: string };
      if (payload.ok && payload.dataUrl) {
        const { mimeType, base64 } = splitDataUrl(payload.dataUrl);
        return {
          dataUrl: payload.dataUrl,
          mimeType: payload.contentType || mimeType,
          base64,
          name: `youtube-${videoId}.jpg`,
        };
      }
    } catch {
      // Try next resolution candidate
    }
  }

  throw new Error('Não foi possível carregar a capa deste vídeo do YouTube.');
}

export function fileToEncodedImage(file: File, maxDim = 1536): Promise<EncodedImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo de imagem.'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        if (scale >= 1 && rawDataUrl.length < 3_500_000) {
          const { mimeType, base64 } = splitDataUrl(rawDataUrl);
          resolve({ dataUrl: rawDataUrl, mimeType, base64, name: file.name });
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const { mimeType, base64 } = splitDataUrl(rawDataUrl);
          resolve({ dataUrl: rawDataUrl, mimeType, base64, name: file.name });
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const targetMime = file.type === 'image/png' || file.type === 'image/webp' ? 'image/png' : 'image/jpeg';
        const compressed = canvas.toDataURL(targetMime, 0.9);
        const { mimeType, base64 } = splitDataUrl(compressed);
        resolve({ dataUrl: compressed, mimeType, base64, name: file.name });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
