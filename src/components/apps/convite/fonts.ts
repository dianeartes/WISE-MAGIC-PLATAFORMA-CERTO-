import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";

export type CustomFont = ApiResponse<typeof api, "listFonts">["fonts"][number];

const registered = new Set<string>();

// Registers an uploaded font with the browser (FontFace API) so it can be
// used by the editor canvas, the guest page and the PNG export alike.
export async function registerCustomFont(font: { family: string; url: string }): Promise<void> {
  if (registered.has(font.family)) return;
  registered.add(font.family);
  try {
    const face = new FontFace(font.family, `url("${font.url}")`);
    await face.load();
    (document.fonts as unknown as { add: (f: FontFace) => void }).add(face);
  } catch {
    registered.delete(font.family);
  }
}

// Loads the user's uploaded fonts and registers every one of them. Used at
// the app root (so the guest page renders custom fonts too) and by the
// editor's font picker.
export function useCustomFonts() {
  const query = useQuery({ queryKey: ["customFonts"], queryFn: () => api.listFonts({}) });
  const fonts = query.data?.fonts ?? [];
  useEffect(() => {
    for (const f of fonts) void registerCustomFont(f);
  }, [fonts]);
  return { fonts, isPending: query.isPending };
}
