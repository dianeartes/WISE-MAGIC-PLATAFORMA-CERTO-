import { useState } from "react";
import { Link2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function UrlDialog({
  open,
  onOpenChange,
  title,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  onSubmit: (url: string) => Promise<void>;
}) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const u = url.trim();
    if (!/^https?:\/\//i.test(u)) {
      setError("Digite um endereço que comece com http:// ou https://");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit(u);
      setUrl("");
      onOpenChange(false);
    } catch {
      setError(
        "Não foi possível carregar a imagem deste endereço. O site pode não permitir o uso da imagem fora dele — baixe o arquivo e envie pelo computador.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setError(null);
        onOpenChange(o);
      }}
    >
      <DialogContent className="border border-purple-900/60 bg-[#140a25] sm:max-w-md text-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-white">
            <Link2 className="h-4 w-4 text-pink-400" /> {title}
          </DialogTitle>
          <DialogDescription className="text-zinc-400">Cole o endereço de uma imagem PNG, JPG ou WEBP.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="space-y-3"
        >
          <input
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-xl border border-purple-900/60 bg-[#160d26] px-3 py-2.5 text-sm text-white outline-none focus:border-pink-500/60"
          />
          {error && <p className="text-xs leading-relaxed text-destructive">{error}</p>}
          <Button type="submit" variant="brand" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Link2 />} Carregar imagem
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
