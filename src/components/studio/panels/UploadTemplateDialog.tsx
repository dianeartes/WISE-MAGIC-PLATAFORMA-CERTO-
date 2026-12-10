// Diálogo "Enviar molde": a artesã envia as partes do molde dela (PDF ou
// SVG, uma peça por arquivo) com o tamanho real em cm. Cada parte vira uma
// TemplatePart EDITÁVEL — o contorno vetorial do arquivo, igual aos moldes
// prontos — e cada parte vira UM gabarito próprio na biblioteca, todos na
// categoria com o nome do molde (ex.: "Capa de Vacina"), para abrir, arrastar,
// colocar arte por cima e girar cada parte sozinha. Com uma parte só, o
// gabarito fica na categoria "Personalizados". Arquivo sem contorno vetorial
// (PDF em branco, foto escaneada) não vira molde: mostra o aviso e não cria nada.

import { useRef, useState } from "react";
import { toast } from "sonner";
import { FileUp, Loader2, Plus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api as studioApi, toServerTemplate } from "@/lib/studio/api";
import { useLibrary } from "@/lib/studio/library-store";
import {
  buildTemplatesFromVectorParts,
  deriveMoldName,
  isGenericPecaName,
  parseVectorMoldFile,
  partNameFromFile,
  type VectorOutline,
} from "@/lib/studio/vector-import";
import type { Template } from "@/lib/studio/types";
import { fmtNum } from "@/lib/studio/id";
import { FieldLabel, NumberField, ToggleRow } from "../ui";

interface DraftPart {
  id: string;
  name: string;
  fileName: string;
  outline: VectorOutline;
  wMm: number;
  hMm: number;
}

interface PendingFile {
  fileName: string;
  outline: VectorOutline;
}

export function UploadTemplateDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Chamado com a categoria onde os gabaritos ficaram (nome do molde, ou "Personalizados"). */
  onCreated?: (category: string) => void;
}) {
  const refreshTemplates = useLibrary((s) => s.refreshTemplates);
  const fileInput = useRef<HTMLInputElement>(null);
  const [moldName, setMoldName] = useState("");
  const [parts, setParts] = useState<DraftPart[]>([]);
  const [partName, setPartName] = useState("");
  const [pending, setPending] = useState<PendingFile | null>(null);
  const [widthCm, setWidthCm] = useState(20);
  const [heightCm, setHeightCm] = useState(15);
  const [keepRatio, setKeepRatio] = useState(true);
  // A artesã digitou as medidas à mão? Quando as duas medidas foram
  // digitadas, elas valem: o cadeado desliga sozinho e nada é recalculado,
  // mesmo que a proporção do contorno seja diferente da do molde real.
  const [widthTyped, setWidthTyped] = useState(false);
  const [heightTyped, setHeightTyped] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setMoldName("");
    setParts([]);
    setPartName("");
    setPending(null);
    setWidthCm(20);
    setHeightCm(15);
    setKeepRatio(true);
    setWidthTyped(false);
    setHeightTyped(false);
    setParsing(false);
    setSaving(false);
    setError(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const close = (o: boolean) => {
    if (!o) reset();
    onOpenChange(o);
  };

  const onPickFile = async (f: File | undefined) => {
    if (!f) return;
    setError(null);
    setParsing(true);
    try {
      const outline = await parseVectorMoldFile(f);
      setPending({ fileName: f.name, outline });
      // Peça nova, medidas novas: o que foi digitado na peça anterior não vale aqui.
      setWidthTyped(false);
      setHeightTyped(false);
      // O tamanho real vem do arquivo: o contorno já está em tamanho real
      // (PDF em pontos, SVG em px) — nada de chutar 20 cm. A artesã confere
      // e corrige digitando, se precisar.
      setWidthCm(Math.round(outline.realWcm * 10) / 10);
      setHeightCm(Math.round(outline.realHcm * 10) / 10);
      if (!partName.trim()) setPartName(partNameFromFile(f.name) ?? `Peça ${parts.length + 1}`);
    } catch (err) {
      setPending(null);
      setError(err instanceof Error ? err.message : "Não foi possível ler este arquivo.");
    } finally {
      setParsing(false);
    }
  };

  const changeWidth = (v: number) => {
    setWidthCm(v);
    setWidthTyped(true);
    if (!pending || !keepRatio) return;
    // A altura já foi digitada à mão: as duas medidas valem, o cadeado desliga.
    if (heightTyped) setKeepRatio(false);
    else setHeightCm(+((v / pending.outline.aspect) * 10) / 10);
  };

  const changeHeight = (v: number) => {
    setHeightCm(v);
    setHeightTyped(true);
    if (!pending || !keepRatio) return;
    // A largura já foi digitada à mão: as duas medidas valem, o cadeado desliga.
    if (widthTyped) setKeepRatio(false);
    else setWidthCm(+((v * pending.outline.aspect) * 10) / 10);
  };

  /** Ligar o cadeado de novo rearma o ajuste automático da outra medida. */
  const changeKeepRatio = (v: boolean) => {
    setKeepRatio(v);
    if (v) {
      setWidthTyped(false);
      setHeightTyped(false);
    }
  };

  const addPart = () => {
    if (!pending) return;
    // O nome da parte vem do arquivo (ex.: "CORPO CAPA DE VACINA 35X25.pdf"
    // → "CORPO CAPA DE VACINA") — nunca "Peça N" quando o arquivo já diz o
    // nome. A artesã pode corrigir digitando antes de adicionar.
    const name = partName.trim() || (partNameFromFile(pending.fileName) ?? `Peça ${parts.length + 1}`);
    const next = [
      ...parts,
      {
        id: `${Date.now()}-${parts.length}`,
        name,
        fileName: pending.fileName,
        outline: pending.outline,
        wMm: Math.round(widthCm * 10),
        hMm: Math.round(heightCm * 10),
      },
    ];
    setParts(next);
    // Sugere o nome do molde pelas palavras em comum nas partes (ex.: "Capa
    // de Vacina") para a pasta já nascer certa — a artesã pode corrigir
    // digitando no campo do nome do molde. O genérico "Peça" nunca é
    // sugerido: ele é o que o envio antigo deixava para trás.
    if (!moldName.trim()) {
      const derived = deriveMoldName(next.map((pp) => pp.name));
      if (derived && !isGenericPecaName(derived)) setMoldName(derived);
    }
    setPending(null);
    setPartName("");
    setError(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const createTemplate = async () => {
    const name = moldName.trim();
    if (!name || parts.length === 0 || saving) return;
    setSaving(true);
    try {
      // Um gabarito por parte, todos na categoria com o nome do molde —
      // nunca todas as partes juntas numa prancheta só. Com uma parte só,
      // fica um gabarito na categoria "Personalizados". O servidor guarda
      // e carimba o dono: molde da dona vai para o compartilhado (aparece
      // para todas as contas, em qualquer aparelho); molde da cliente fica
      // só no arquivo dela.
      const templates: Template[] = buildTemplatesFromVectorParts(
        name,
        parts.map((p) => ({ name: p.name, outline: p.outline, wMm: p.wMm, hMm: p.hMm })),
      );
      for (const t of templates) {
        await studioApi.saveTemplate({ template: toServerTemplate(t) });
      }
      await refreshTemplates();
      const category = templates.length > 1 ? name : "Personalizados";
      toast.success(
        templates.length > 1
          ? `Molde “${name}” criado com ${templates.length} cartões separados na categoria “${name}”.`
          : `Gabarito “${name}” criado.`,
      );
      onCreated?.(category);
      close(false);
    } catch (err) {
      console.error("Erro ao criar gabarito:", err);
      toast.error("Não foi possível salvar o gabarito. Tente de novo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="studio-moldes-portal max-h-[92vh] overflow-y-auto border border-pink-500/30 bg-[#10081d] text-white sm:max-w-2xl shadow-2xl rounded-3xl p-6 sm:p-8">
        <DialogHeader className="mb-4 text-left">
          <DialogTitle className="flex items-center gap-2 text-2xl font-bold text-white tracking-tight">
            <Upload className="size-6 text-pink-400" /> Enviar molde
          </DialogTitle>
          <DialogDescription className="text-base text-zinc-400 mt-1">
            Envie as partes do seu molde, uma por vez, em PDF ou SVG. O contorno da peça vira um
            molde editável, igual aos moldes prontos: dá para colocar papel e arte em cima, mudar
            o tamanho e imprimir.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div>
            <FieldLabel className="text-sm">Nome do molde</FieldLabel>
            <input
              value={moldName}
              onChange={(e) => setMoldName(e.target.value)}
              placeholder="Ex.: Capa de Vacina"
              className="h-10 w-full rounded-xl border border-purple-500/50 bg-[#100622] px-3.5 text-base text-white placeholder:text-zinc-500 outline-none transition focus:border-pink-500 focus:ring-1 focus:ring-pink-500"
            />
            <p className="mt-1.5 text-sm text-zinc-400">
              É com este nome que o gabarito aparece na biblioteca, com as partes dentro.
            </p>
          </div>

          <div className="rounded-2xl border border-purple-900/50 bg-[#120726] p-4">
            <FieldLabel className="text-sm">Adicionar uma parte</FieldLabel>
            <input
              ref={fileInput}
              type="file"
              accept=".pdf,.svg,application/pdf,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                void onPickFile(f);
              }}
            />
            <Button
              variant="soft"
              className="w-full text-sm"
              disabled={parsing}
              onClick={() => fileInput.current?.click()}
            >
              {parsing ? (
                <Loader2 className="animate-spin" />
              ) : (
                <FileUp />
              )}
              {parsing ? "Lendo o contorno…" : "Escolher o arquivo da peça (PDF ou SVG)"}
            </Button>
            {pending && (
              <div className="mt-3">
                <div className="mb-2 flex items-center gap-3 rounded-xl border border-purple-800/50 bg-[#0a0314] p-2.5">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-[#06020c] p-1.5">
                    <svg
                      viewBox={pending.outline.vb.join(" ")}
                      className="max-h-full max-w-full"
                      aria-hidden
                    >
                      <path d={pending.outline.d} fill="#fff" />
                      {pending.outline.guideD && (
                        <path
                          d={pending.outline.guideD}
                          fill="none"
                          stroke="#f472b6"
                          strokeWidth={Math.max(pending.outline.vb[2], pending.outline.vb[3]) / 200}
                        />
                      )}
                    </svg>
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-base font-bold text-white">{pending.fileName}</div>
                    <div className="text-sm text-zinc-400">Contorno encontrado — confira o tamanho</div>
                  </div>
                </div>
                <FieldLabel className="text-sm">Nome desta parte</FieldLabel>
                <input
                  value={partName}
                  onChange={(e) => setPartName(e.target.value)}
                  placeholder="Ex.: Frente"
                  className="mb-3 h-10 w-full rounded-xl border border-purple-500/50 bg-[#100622] px-3.5 text-base text-white placeholder:text-zinc-500 outline-none transition focus:border-pink-500 focus:ring-1 focus:ring-pink-500"
                />
                <div className="grid grid-cols-2 gap-2">
                  <NumberField
                    label="Largura"
                    labelClassName="text-sm"
                    inputClassName="text-base"
                    unitClassName="text-sm"
                    unit="cm"
                    value={widthCm}
                    min={1}
                    onCommit={changeWidth}
                  />
                  <NumberField
                    label="Altura"
                    labelClassName="text-sm"
                    inputClassName="text-base"
                    unitClassName="text-sm"
                    unit="cm"
                    value={heightCm}
                    min={1}
                    onCommit={changeHeight}
                  />
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                  O tamanho veio do arquivo — confira se está certo. Se não estiver, digite o
                  tamanho real da peça em centímetros: o gabarito vai ter exatamente esse
                  tamanho. Com o cadeado ligado, mudar uma medida ajusta a outra; quando
                  você digitar as duas medidas, o cadeado desliga sozinho.
                </p>
                <ToggleRow label="Manter proporção do contorno" checked={keepRatio} onChange={changeKeepRatio} />
                <Button
                  className="mt-3 w-full text-base"
                  onClick={addPart}
                  disabled={widthCm <= 0 || heightCm <= 0}
                >
                  <Plus /> Adicionar esta parte
                </Button>
              </div>
            )}
            {error && (
              <p className="mt-3 rounded-xl border border-red-500/50 bg-red-950/40 p-3 text-sm leading-relaxed text-red-200">
                {error}
              </p>
            )}
            {!pending && !error && (
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Uma peça por arquivo. Se o molde tem várias partes, adicione todas aqui, uma por
                vez, antes de clicar em Criar gabarito — depois de criado não dá para acrescentar
                partes neste molde. Foto escaneada ou PDF em branco não vira molde, porque não
                tem o desenho da peça.
              </p>
            )}
          </div>

          {parts.length > 0 && (
            <div>
              <FieldLabel className="text-sm">
                Partes deste molde ({parts.length})
              </FieldLabel>
              <div className="space-y-2">
                {parts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-2.5 rounded-xl border border-border bg-background/40 p-2"
                  >
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-[#06020c] p-1.5">
                      <svg viewBox={p.outline.vb.join(" ")} className="max-h-full max-w-full" aria-hidden>
                        <path d={p.outline.d} fill="#fff" />
                      </svg>
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-base font-semibold text-white">{p.name}</div>
                      <div className="font-mono text-sm text-zinc-400">
                        {fmtNum(p.wMm / 10)} × {fmtNum(p.hMm / 10)} cm · {p.fileName}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remover ${p.name}`}
                      className="text-destructive"
                      onClick={() => setParts((prev) => prev.filter((x) => x.id !== p.id))}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {parts.length > 0 && (
            <p className="rounded-xl border border-purple-900/50 bg-[#120726] p-3 text-sm leading-relaxed text-zinc-300">
              {parts.length === 1
                ? `Será criado 1 gabarito com a parte “${parts[0]!.name}” na categoria “Personalizados”.`
                : `Serão criados ${parts.length} cartões separados — ${parts.map((p) => p.name).join(", ")} — todos dentro da pasta “${moldName.trim() || "…" }”, cada um abrindo sozinho no editor, com a sua folha (A3 ou A4, conforme o tamanho da parte). Se o molde tem mais partes, adicione todas antes de criar.`}
            </p>
          )}

          <Button
            className="w-full text-base"
            disabled={!moldName.trim() || parts.length === 0 || saving}
            onClick={() => void createTemplate()}
          >
            {saving ? <Loader2 className="animate-spin" /> : <Upload />}
            {saving
              ? "Criando gabarito…"
              : parts.length > 1
                ? `Criar ${parts.length} cartões separados`
                : "Criar gabarito"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
