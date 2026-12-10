import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, FileDown, FileImage, FolderArchive, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  buildHorizontalA4Pages,
  buildPages,
  downloadBlob,
  exportPagePng,
  exportPdf,
  exportPdfPages,
  exportPiecePng,
  exportProjectPackage,
  pixelSize,
  prepareProject,
  safeName,
  zipBlobs,
} from "@/lib/studio/exporter";
import { fmtCm } from "@/lib/studio/id";
import { itemBox, pieceSize, sheetSize } from "@/lib/studio/layout";
import { activeVariant } from "@/lib/studio/project";
import { arrangePrint, ensurePrintItems } from "@/lib/studio/print-actions";
import { useEditor } from "@/lib/studio/store";
import { Seg, ToggleRow } from "./ui";
import { cn } from "@/lib/utils";

export type ExportKind = "pdf" | "png" | "projeto";

export function ExportDialog({
  open,
  kind,
  onOpenChange,
}: {
  open: boolean;
  kind: ExportKind;
  onOpenChange: (o: boolean) => void;
}) {
  const [tab, setTab] = useState<ExportKind>(kind);
  useEffect(() => setTab(kind), [kind, open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="studio-moldes-portal max-h-[90vh] overflow-y-auto border border-[#2e2343] bg-[#120e1e] text-white sm:max-w-md p-6 rounded-2xl shadow-2xl">
        <DialogHeader className="space-y-1 text-left">
          <DialogTitle className="text-xl font-bold text-white tracking-tight">Salvar e exportar</DialogTitle>
          <DialogDescription className="text-xs text-zinc-300/80">
            Nada da composição é alterado na exportação: cada peça sai na medida real.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-2 pt-1 pb-1">
          <button
            type="button"
            onClick={() => setTab("pdf")}
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl py-2.5 px-2 text-xs font-semibold transition-all",
              tab === "pdf"
                ? "border-2 border-[#e11d74] bg-[#1b1227] text-white shadow-md shadow-pink-500/20"
                : "border border-[#2d2244] bg-[#140e22]/70 text-zinc-300 hover:border-zinc-500 hover:text-white",
            )}
          >
            <FileDown className="size-4 shrink-0 text-white" />
            <span>Salvar PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("png")}
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl py-2.5 px-2 text-xs font-semibold transition-all",
              tab === "png"
                ? "border-2 border-[#e11d74] bg-[#1b1227] text-white shadow-md shadow-pink-500/20"
                : "border border-[#2d2244] bg-[#140e22]/70 text-zinc-300 hover:border-zinc-500 hover:text-white",
            )}
          >
            <FileImage className="size-4 shrink-0 text-zinc-300" />
            <span>Salvar PNG</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("projeto")}
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl py-2.5 px-2 text-xs font-semibold transition-all",
              tab === "projeto"
                ? "border-2 border-[#e11d74] bg-[#1b1227] text-white shadow-md shadow-pink-500/20"
                : "border border-[#2d2244] bg-[#140e22]/70 text-zinc-300 hover:border-zinc-500 hover:text-white",
            )}
          >
            <FolderArchive className="size-4 shrink-0 text-zinc-300" />
            <span>Salvar projeto</span>
          </button>
        </div>

        {tab === "pdf" && <PdfTab />}
        {tab === "png" && <PngTab />}
        {tab === "projeto" && <ProjectTab />}
      </DialogContent>
    </Dialog>
  );
}

function useBusy() {
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao exportar");
    } finally {
      setBusy(null);
    }
  };
  return { busy, run };
}

function PdfTab() {
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const [cut, setCut] = useState(project.print.cutLines ?? true);
  const [mirror, setMirror] = useState(project.print.mirror ?? false);
  const [divideA4, setDivideA4] = useState(false);
  const frasqueira = project.template.id === "builtin:frasqueira-a3" && project.template.parts.length === 2;
  const [frasqueiraJunta, setFrasqueiraJunta] = useState(true);

  const repeatedCopies = !frasqueira && project.print.items.length > 1 &&
    project.print.items.every((it) =>
      it.variantId === project.print.items[0]!.variantId &&
      it.partIndex === project.print.items[0]!.partIndex &&
      it.scale === project.print.items[0]!.scale);
  const [onlyOneSheet, setOnlyOneSheet] = useState(repeatedCopies);
  const { busy, run } = useBusy();

  const printProject = useMemo(() => {
    const p = structuredClone(project);
    if (frasqueira && frasqueiraJunta) {
      p.print.items = [{
        id: "export-frasqueira-completa",
        variantId: p.activeVariantId,
        partIndex: -1,
        sheetIndex: 0,
        x: p.print.marginMm,
        y: p.print.marginMm,
        rotation: 0,
        scale: 1,
      }];
    } else if (!p.print.items.length) {
      const parts = p.template.parts.length > 1 ? p.template.parts.map((_, i) => i) : [-1];
      p.print.items = parts.map((partIndex, idx) => ({
        id: `print-item-${idx}`,
        variantId: p.activeVariantId,
        partIndex,
        sheetIndex: 0,
        x: 0,
        y: 0,
        rotation: 0,
        scale: 1,
      }));
    }

    // Always ensure A4 export is properly oriented and centered without unwanted 2x2 slicing
    if (p.print.sheet === "A4") {
      const base = pieceSize(p, -1);
      const isLandscape = base.w >= base.h;
      p.print.orientation = isLandscape ? "landscape" : "portrait";
      const pageW = isLandscape ? 297 : 210;
      const pageH = isLandscape ? 210 : 297;
      p.print.marginMm = Math.min(p.print.marginMm, 3);
      p.print.spacingMm = Math.min(p.print.spacingMm, 3);

      if (p.print.items.length === 1) {
        const it = p.print.items[0]!;
        const size = pieceSize(p, it.partIndex);
        let rot: 0 | 90 = 0;
        let w = size.w;
        let h = size.h;
        if ((w > pageW || h > pageH) && (h <= pageW && w <= pageH)) {
          rot = 90;
          w = size.h;
          h = size.w;
        }
        const maxW = pageW - 6;
        const maxH = pageH - 6;
        let scale = it.scale || 1;
        if (w * scale > maxW || h * scale > maxH) {
          scale = Math.min(maxW / w, maxH / h);
        }
        it.rotation = rot;
        it.scale = scale;
        it.sheetIndex = 0;
        it.x = (pageW - w * scale) / 2;
        it.y = (pageH - h * scale) / 2;
      } else {
        arrangePrint(p);
        for (const it of p.print.items) {
          if (it.sheetIndex < 0) {
            const size = pieceSize(p, it.partIndex);
            const scale = Math.min((pageW - 6) / size.w, (pageH - 6) / size.h, 1);
            it.scale = scale;
            it.sheetIndex = 0;
            it.x = (pageW - size.w * scale) / 2;
            it.y = (pageH - size.h * scale) / 2;
          }
        }
      }
    } else {
      arrangePrint(p);
    }
    return p;
  }, [project, frasqueira, frasqueiraJunta]);

  const sheet = divideA4 ? { w: 297, h: 210 } : sheetSize(printProject);
  const tiled = printProject.print.items.filter((i) => i.sheetIndex < 0);
  
  const allPages = useMemo(
    () =>
      divideA4
        ? buildHorizontalA4Pages(project, { cutLines: cut, mirror })
        : buildPages(printProject, { cutLines: cut, mirror, tiled }),
    [divideA4, project, printProject, cut, mirror, tiled],
  );

  const canChooseOneSheet = !divideA4 && tiled.length === 0 && allPages.length > 1;
  const pages = canChooseOneSheet && onlyOneSheet ? allPages.slice(0, 1) : allPages;

  return (
    <div className="space-y-3 pt-1">
      {canChooseOneSheet && (
        <div className="space-y-2 rounded-xl border border-pink-500/40 bg-[#1e132c] p-3">
          <div className="text-sm font-semibold text-white">Quantas folhas salvar neste PDF?</div>
          <Seg
            cols={2}
            value={onlyOneSheet ? "uma" : "todas"}
            onChange={(v) => setOnlyOneSheet(v === "uma")}
            options={[
              { value: "uma", label: "Somente 1 folha" },
              { value: "todas", label: `Todas (${allPages.length})` },
            ]}
          />
          <p className="text-xs text-zinc-400">
            {onlyOneSheet
              ? "Baixa somente a primeira folha montada, com as peças que já estão nela. As cópias extras não entram no PDF."
              : "Baixa todas as folhas e cópias montadas neste projeto."}
          </p>
        </div>
      )}

      {/* Status Card Box */}
      <div className="rounded-xl border border-[#2d2244] bg-[#161022] p-3.5 text-sm">
        <div className="font-bold text-white text-base">
          {divideA4 ? "2 página(s) · 29,7 cm × 21,0 cm" : `${pages.length} página(s) · ${fmtCm(sheet.w)} × ${fmtCm(sheet.h)}`}
        </div>
        <div className="text-xs text-zinc-400 mt-1 leading-relaxed">
          {divideA4
            ? "Corte horizontal exatamente no meio do molde: parte de cima e parte de baixo, sem reduzir a arte."
            : canChooseOneSheet && onlyOneSheet
              ? `${printProject.print.items.filter((it) => it.sheetIndex === 0).length} peça(s) nesta folha · 300 DPI · tamanho físico exato. As demais cópias não serão exportadas.`
              : `${printProject.print.items.length} peça(s) na montagem · 300 DPI · tamanho físico exato. Ajuste folha e cópias em “Formato”.`}
        </div>
      </div>

      {frasqueira && (
        <ToggleRow
          label="Salvar Frasqueira completa (corpo + tampa juntos)"
          hint="Mantém as duas artes independentes, mas imprime o gabarito inteiro na mesma posição do PDF original."
          checked={frasqueiraJunta}
          onChange={setFrasqueiraJunta}
        />
      )}

      <ToggleRow label="Linhas de corte" checked={cut} onChange={setCut} />
      <ToggleRow label="Espelhar para sublimação" checked={mirror} onChange={setMirror} />
      <ToggleRow
        label="Dividir em 2 folhas A4 (metade horizontal)"
        hint="A4 deitada: uma página com a parte de cima e outra com a parte de baixo. Sem redimensionar, sem sobreposição e sem dividir em quatro pedaços."
        checked={divideA4}
        onChange={setDivideA4}
      />

      <Button
        className="w-full bg-gradient-to-r from-[#d9166f] to-[#e11d74] hover:brightness-110 active:scale-[0.99] text-white font-bold text-sm tracking-wide rounded-xl py-3 shadow-lg shadow-pink-600/30 flex items-center justify-center gap-2 mt-2 h-11 transition-all"
        disabled={!!busy}
        onClick={() =>
          run("pdf", async () => {
            if (divideA4) {
              await prepareProject(project);
              const twoPages = buildHorizontalA4Pages(project, { cutLines: cut, mirror });
              const blob = await exportPdfPages(twoPages, project.name, 300);
              downloadBlob(blob, `${safeName(project.name)}-2-folhas-a4.pdf`);
              toast.success("PDF em 2 folhas A4 gerado com sucesso! Imprima a 100% em A4 deitada.");
            } else {
              let p = printProject;
              if (!p.print.items.length) {
                update("Montagem automática", (d) => void ensurePrintItems(d));
                p = useEditor.getState().project!;
                toast.message("Coloquei 1 cópia da arte atual na folha.");
              }
              const blob = canChooseOneSheet && onlyOneSheet
                ? (await prepareProject(p), await exportPdfPages(pages, p.name, 300))
                : await exportPdf(p, {
                    cutLines: cut,
                    mirror,
                    dpi: 300,
                    tiled: p.print.items.filter((i) => i.sheetIndex < 0),
                  });
              downloadBlob(blob, `${safeName(p.name)}.pdf`);
              toast.success("PDF pronto! Imprima em tamanho real / 100%.");
            }
          })
        }
      >
        {busy ? <Loader2 className="animate-spin size-4" /> : <Download className="size-4 stroke-[2.5]" />}{" "}
        {busy ? "Gerando PDF…" : "GERAR PDF"}
      </Button>

      <p className="text-xs text-zinc-400 text-center mt-1">
        Na impressora, escolha “Tamanho real” ou “100%” — nunca “Ajustar à página”.
      </p>
    </div>
  );
}

function PngTab() {
  const project = useEditor((s) => s.project)!;
  // Nas caixinhas a impressão é uma A4 centralizada. Abrir diretamente essa
  // opção evita confundir um PNG recortado da peça com a folha completa.
  const caixinha = project.template.id.startsWith("builtin:caixinha-papel-");
  const [scope, setScope] = useState<"piece" | "all" | "sheet">(caixinha ? "sheet" : "piece");
  const [part, setPart] = useState(-1);
  const [dpi, setDpi] = useState<"150" | "300" | "600">("300");
  const [transparent, setTransparent] = useState(!caixinha);
  const [mirror, setMirror] = useState(false);
  const [cut, setCut] = useState(caixinha);
  const { busy, run } = useBusy();
  const variant = activeVariant(project);
  const box = itemBox(project, { partIndex: part, rotation: 0, scale: 1 });
  const sheet = sheetSize(project);
  const dims =
    scope === "sheet"
      ? pixelSize(sheet.w, sheet.h, Number(dpi))
      : pixelSize(box.w, box.h, Number(dpi));

  const go = () =>
    run("png", async () => {
      const d = Number(dpi);
      if (scope === "piece") {
        const blob = await exportPiecePng(project, variant, {
          dpi: d,
          transparent,
          mirror,
          partIndex: part,
          cutLines: cut,
        });
        downloadBlob(blob, `${safeName(project.name)}-${safeName(variant.name)}.png`);
      } else if (scope === "all") {
        const files = [];
        for (const [i, v] of project.variants.entries()) {
          const blob = await exportPiecePng(project, v, {
            dpi: d,
            transparent,
            mirror,
            partIndex: part,
            cutLines: cut,
          });
          files.push({ name: `${String(i + 1).padStart(2, "0")}-${safeName(v.name)}.png`, blob });
        }
        downloadBlob(await zipBlobs(files), `${safeName(project.name)}-artes.zip`);
      } else {
        // A primeira exportação também deve funcionar sem que a artesã
        // precise passar pela aba Formato e montar a impressão manualmente.
        const printable = structuredClone(project);
        ensurePrintItems(printable);
        await prepareProject(printable);
        const pages = buildPages(printable, {
          cutLines: cut,
          mirror,
          tiled: printable.print.items.filter((i) => i.sheetIndex < 0),
        });
        if (!pages.length)
          throw new Error("Monte a folha em “Formato” antes de exportar a folha completa.");
        if (pages.length === 1)
          downloadBlob(
            await exportPagePng(pages[0]!, d, transparent),
            `${safeName(project.name)}-folha.png`,
          );
        else {
          const files = [];
          for (const [i, pg] of pages.entries())
            files.push({
              name: `folha-${i + 1}.png`,
              blob: await exportPagePng(pg, d, transparent),
            });
          downloadBlob(await zipBlobs(files), `${safeName(project.name)}-folhas.zip`);
        }
      }
      toast.success(`PNG em ${dpi} DPI pronto`);
    });

  return (
    <div className="space-y-3">
      <Seg
        cols={3}
        value={scope}
        onChange={setScope}
        options={[
          { value: "piece", label: "Peça atual" },
          { value: "all", label: `Todas as artes (${project.variants.length})` },
          { value: "sheet", label: "Folha completa" },
        ]}
      />
      {scope === "sheet" && (
        <p className="text-xs text-muted-foreground">
          A arte ficará centralizada na folha {project.print.sheet} e será salva
          na medida real, mesmo que o projeto tenha sido montado perto de uma borda.
        </p>
      )}
      {scope !== "sheet" && project.template.parts.length > 1 && (
        <select
          value={part}
          onChange={(e) => setPart(Number(e.target.value))}
          className="h-9 w-full rounded-lg border border-input bg-background/60 px-2 text-sm"
        >
          <option value={-1}>Todas as peças juntas</option>
          {project.template.parts.map((p, i) => (
            <option key={p.id} value={i}>
              {p.name}
            </option>
          ))}
        </select>
      )}
      <Seg
        cols={3}
        value={dpi}
        onChange={setDpi}
        options={[
          { value: "150", label: "150 DPI" },
          { value: "300", label: "300 DPI" },
          { value: "600", label: "600 DPI" },
        ]}
      />
      <div className="rounded-xl border border-[#2d2244] bg-[#161022] p-3 font-mono text-xs text-white">
        {dims.w} × {dims.h} px ·{" "}
        {scope === "sheet"
          ? `${fmtCm(sheet.w)} × ${fmtCm(sheet.h)}`
          : `${fmtCm(box.w)} × ${fmtCm(box.h)}`}
      </div>
      <ToggleRow label="Fundo transparente" checked={transparent} onChange={setTransparent} />
      <ToggleRow label="Espelhar para sublimação" checked={mirror} onChange={setMirror} />
      <ToggleRow label="Incluir linha de corte" checked={cut} onChange={setCut} />
      <Button
        className="w-full bg-gradient-to-r from-[#d9166f] to-[#e11d74] hover:brightness-110 active:scale-[0.99] text-white font-bold text-sm tracking-wide rounded-xl py-3 shadow-lg shadow-pink-600/30 flex items-center justify-center gap-2 mt-2 h-11 transition-all"
        disabled={!!busy}
        onClick={go}
      >
        {busy ? <Loader2 className="animate-spin size-4" /> : <Download className="size-4 stroke-[2.5]" />}{" "}
        {busy ? "Gerando…" : "GERAR PNG"}
      </Button>
    </div>
  );
}

function ProjectTab() {
  const project = useEditor((s) => s.project)!;
  const { busy, run } = useBusy();
  return (
    <div className="space-y-3 pt-1">
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs text-emerald-200">
        Seu projeto já é salvo automaticamente neste aparelho, com moldes, imagens, textos, fontes,
        posições e camadas.
      </div>
      <p className="text-sm text-zinc-300 leading-relaxed">
        Para continuar em outro computador ou celular, baixe o pacote completo e abra em “Meus
        projetos › Importar projeto”.
      </p>
      <Button
        className="w-full bg-gradient-to-r from-[#d9166f] to-[#e11d74] hover:brightness-110 active:scale-[0.99] text-white font-bold text-sm tracking-wide rounded-xl py-3 shadow-lg shadow-pink-600/30 flex items-center justify-center gap-2 mt-2 h-11 transition-all"
        disabled={!!busy}
        onClick={() =>
          run("pkg", async () => {
            downloadBlob(
              await exportProjectPackage(project),
              `${safeName(project.name)}.studiomoldes.zip`,
            );
            toast.success("Pacote do projeto baixado");
          })
        }
      >
        {busy ? <Loader2 className="animate-spin size-4" /> : <FolderArchive className="size-4" />} Baixar pacote editável
        (.zip)
      </Button>
    </div>
  );
}

