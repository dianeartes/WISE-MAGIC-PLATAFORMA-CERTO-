export const toBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Falha ao ler o arquivo"));
  });

export const createThumbnail = (base64Image: string, maxWidth = 320): Promise<string> =>
  new Promise((resolve) => {
    const img = new Image();
    img.src = base64Image;
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, maxWidth / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(base64Image);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.7));
    };
    img.onerror = () => resolve(base64Image);
  });

/** Downloads an image, optionally cropping (cover, centered) to an aspect ratio like "9:16". */
export async function downloadImage(imageUrl: string, aspectRatio?: string | null) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = imageUrl;
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
  });

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível");

  const w = img.width;
  const h = img.height;

  if (aspectRatio) {
    const [rw, rh] = aspectRatio.split(":").map(Number);
    const targetRatio = rw / rh;
    const imgRatio = w / h;
    const sWidth = imgRatio > targetRatio ? h * targetRatio : w;
    const sHeight = imgRatio > targetRatio ? h : w / targetRatio;
    canvas.width = sWidth;
    canvas.height = sHeight;
    ctx.drawImage(img, (w - sWidth) / 2, (h - sHeight) / 2, sWidth, sHeight, 0, 0, sWidth, sHeight);
  } else {
    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(img, 0, 0);
  }

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) throw new Error("Falha ao exportar");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `Editorial-Elite-${Date.now()}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

/** Center-crops (cover) a data URL to an aspect ratio like "9:16" so Veo never adds black bars. */
export function cropToRatio(dataUrl: string, ratio = "9:16"): Promise<string> {
  const [rw, rh] = ratio.split(":").map(Number);
  const target = (rw || 9) / (rh || 16);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = dataUrl;
    img.onload = () => {
      const source = img.width / img.height;
      let sw = img.width;
      let sh = img.height;
      if (source > target) sw = img.height * target;
      else sh = img.width / target;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(sw);
      canvas.height = Math.round(sh);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.95));
    };
    img.onerror = () => resolve(dataUrl);
  });
}
