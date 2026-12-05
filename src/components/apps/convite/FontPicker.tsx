import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { registerCustomFont, useCustomFonts } from "./fonts";
import { FONT_GROUPS } from "./types";
import { btnDanger, btnGhost, readFileBase64 } from "./ui";

// Font picker for the editor: the most-used invitation fonts grouped by
// style (script/caligráfica, elegante, moderna, infantil, clássica), each
// shown as a live preview written in the font itself, plus the user's own
// uploaded fonts (TTF/OTF/WOFF/WOFF2) with upload and delete.
export function FontPicker({
  value,
  sampleText,
  onChange,
}: {
  value: string;
  sampleText: string;
  onChange: (family: string) => void;
}) {
  const queryClient = useQueryClient();
  const { fonts } = useCustomFonts();
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const preview = (sampleText.trim().split("\n")[0] || "Maria Clara · 15 anos").slice(0, 42);

  const builtinLabel = FONT_GROUPS.flatMap((g) => g.fonts).find((f) => f.id === value)?.label;
  const customCurrent = fonts.find((f) => f.family === value);
  const currentLabel = builtinLabel ?? customCurrent?.name ?? value;

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const parsed = await readFileBase64(file);
      return await api.uploadFont({
        name: parsed.name.replace(/\.[^.]+$/, "") || "Minha fonte",
        data_base64: parsed.dataBase64,
      });
    },
    onSuccess: async (font) => {
      setUploading(false);
      await registerCustomFont(font);
      void queryClient.invalidateQueries({ queryKey: ["customFonts"] });
      onChange(font.family);
      setOpen(true);
    },
    onError: (err) => {
      setUploading(false);
      setError(err instanceof Error ? err.message : "Não foi possível enviar a fonte.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => await api.deleteFont({ id }),
    onSuccess: (_data, id) => {
      const gone = fonts.find((f) => f.id === id);
      if (gone && gone.family === value) onChange("Outfit");
      void queryClient.invalidateQueries({ queryKey: ["customFonts"] });
    },
  });

  return (
    <div>
      <button
        type="button"
        aria-label="Escolher a fonte do texto"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left"
      >
        <span className="block truncate text-lg leading-snug" style={{ fontFamily: value }}>
          {preview}
        </span>
        <span className="mt-0.5 block text-xs text-[var(--dim)]">
          Fonte atual: {currentLabel} {open ? "▲" : "▼"}
        </span>
      </button>

      {open ? (
        <div className="mt-2 max-h-80 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2">
          {FONT_GROUPS.map((group) => (
            <div key={group.id} className="mb-2 last:mb-0">
              <p className="px-2 pt-1 pb-1 text-xs font-bold tracking-widest text-[var(--dim)] uppercase">
                {group.label}
              </p>
              {group.fonts.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-label={`Usar a fonte ${f.label}`}
                  onClick={() => {
                    onChange(f.id);
                    setOpen(false);
                  }}
                  className={`block w-full rounded-lg px-2 py-1.5 text-left ${
                    value === f.id ? "bg-[var(--surface-2)]" : ""
                  }`}
                >
                  <span className="block truncate text-xl leading-tight" style={{ fontFamily: f.id }}>
                    {preview}
                  </span>
                  <span className="block text-xs text-[var(--dim)]">
                    {f.label}
                    {value === f.id ? " · em uso ✓" : ""}
                  </span>
                </button>
              ))}
            </div>
          ))}

          <div className="mt-2 border-t border-[var(--border)] pt-2">
            <p className="px-2 pt-1 pb-1 text-xs font-bold tracking-widest text-[var(--dim)] uppercase">
              Minhas fontes enviadas
            </p>
            {fonts.length === 0 ? (
              <p className="px-2 pb-1 text-xs text-[var(--dim)]">
                Nenhuma fonte sua ainda. Envie um arquivo TTF, OTF, WOFF ou WOFF2 para usar a sua
                fonte nos convites.
              </p>
            ) : (
              fonts.map((f) => (
                <div key={f.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Usar a fonte ${f.name}`}
                    onClick={() => {
                      onChange(f.family);
                      setOpen(false);
                    }}
                    className={`min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left ${
                      value === f.family ? "bg-[var(--surface-2)]" : ""
                    }`}
                  >
                    <span className="block truncate text-xl leading-tight" style={{ fontFamily: f.family }}>
                      {preview}
                    </span>
                    <span className="block text-xs text-[var(--dim)]">
                      {f.name} · {(f.size / 1024).toFixed(0)} KB
                      {value === f.family ? " · em uso ✓" : ""}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={btnDanger}
                    aria-label={`Excluir a fonte ${f.name}`}
                    onClick={() => deleteMutation.mutate(f.id)}
                  >
                    🗑
                  </button>
                </div>
              ))
            )}
            <label className={`${btnGhost} mt-2 w-full cursor-pointer`}>
              {uploading ? "Enviando a fonte…" : "⬆ Enviar minha fonte (TTF/OTF)"}
              <input
                type="file"
                accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf"
                className="hidden"
                aria-label="Enviar arquivo de fonte própria"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setUploading(true);
                    setError("");
                    uploadMutation.mutate(file);
                  }
                  e.target.value = "";
                }}
              />
            </label>
            {error ? <p className="mt-2 px-1 text-sm text-red-300">{error}</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
