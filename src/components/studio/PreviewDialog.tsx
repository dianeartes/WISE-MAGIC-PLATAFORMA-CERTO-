import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { buildPages, prepareProject } from "@/lib/studio/exporter";
import { fmtCm } from "@/lib/studio/id";
import { ensurePrintItems } from "@/lib/studio/print-actions";
import { useEditor } from "@/lib/studio/store";

export function PreviewDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [pages, setPages] = useState<{ url: string; label: string; w: number; h: number }[] | null>(
    null,
  );

  useEffect(() => {
    if (!open) return;
    setPages(null);
    let alive = true;
    (async () => {
      const st = useEditor.getState();
      if (!st.project!.print.items.length)
        st.update("Montagem automática", (d) => void ensurePrintItems(d));
      const p = useEditor.getState().project!;
      await prepareProject(p);
      const list = buildPages(p, {
        cutLines: p.print.cutLines,
        mirror: p.print.mirror,
        tiled: p.print.items.filter((i) => i.sheetIndex < 0),
      });
      const out = [];
      for (const pg of list) {
        const k = 900 / Math.max(pg.w, pg.h);
        const c = document.createElement("canvas");
        c.width = Math.round(pg.w * k);
        c.height = Math.round(pg.h * k);
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.setTransform(k, 0, 0, k, 0, 0);
        pg.draw(ctx);
        out.push({ url: c.toDataURL("image/jpeg", 0.85), label: pg.label, w: pg.w, h: pg.h });
      }
      if (alive) setPages(out);
    })();
    return () => {
      alive = false;
    };
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="studio-moldes-portal max-h-[92vh] overflow-y-auto border-border bg-[#120e1e] text-white shadow-2xl sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-display">Visualização antes da impressão</DialogTitle>
          <DialogDescription>
            É assim que cada folha vai sair. Confira medidas, cópias e linhas de corte.
          </DialogDescription>
        </DialogHeader>
        {!pages ? (
          <div className="flex h-60 items-center justify-center text-muted-foreground">
            <Loader2 className="animate-spin" />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {pages.map((p, i) => (
              <figure key={i} className="rounded-xl border border-border bg-stage p-3">
                <img src={p.url} alt={p.label} className="mx-auto max-h-[60vh] shadow-card" />
                <figcaption className="mt-2 text-center font-mono text-xs text-muted-foreground">
                  {p.label} · {fmtCm(p.w)} × {fmtCm(p.h)}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
