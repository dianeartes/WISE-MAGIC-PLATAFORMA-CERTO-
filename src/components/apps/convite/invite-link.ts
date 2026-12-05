// Página online do convite.
//
// A página do convidado vive dentro do próprio Magic Convite, no final de
// endereço `#/convite/<slug>` — o slug é permanente: nunca muda quando o
// convite é atualizado. Quem abre o Magic Convite já com esse final cai
// direto na página daquele convite.
//
// O aplicativo NÃO monta um endereço absoluto a partir do próprio endereço
// da página: dentro do Muse a página roda embutida e o endereço interno
// dela é um endereço de sessão do Muse, que fora do aplicativo responde
// que não é possível abrir o link (foi o que aconteceu com o endereço
// gerado antes). Endereço público de aplicativo quem fornece é o próprio
// Muse, pelo botão Compartilhar dele — e o final `#/convite/<slug>` se
// junta a esse endereço. Para o convidado que não tem o aplicativo, o
// caminho que chega em qualquer celular é o PDF clicável (arquivo).

// O final de endereço permanente da página de um convite.
export function inviteRouteFor(slug: string): string {
  return `#/convite/${slug}`;
}

// Lê a rota `#/convite/<slug>` (ou `#convite/<slug>`) do endereço atual.
// Retorna null quando o endereço não aponta para um convite.
export function slugFromLocation(): string | null {
  const match = window.location.hash.match(/^#\/?convite\/([A-Za-z0-9-]{1,80})$/);
  return match?.[1] ?? null;
}

// Copia texto para a área de transferência. A API moderna de clipboard pode
// ser negada dentro da página embutida; nesse caso usa a seleção de um campo
// oculto, que funciona nos navegadores de celular. Retorna true quando
// copiou.
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // segue para a alternativa abaixo
  }
  try {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    field.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(field);
    return ok;
  } catch {
    return false;
  }
}
