import {
  PDFDocument,
  PDFName,
  PDFString,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import { api } from "./api";
import { renderDesignCanvas } from "./fx";
import { buildPixPayload } from "./pix";
import {
  formatDateBR,
  mapsLink,
  parseDesign,
  parseDetails,
  slugify,
  type Design,
  type Details,
} from "./types";

// PDF clicável do convite: um arquivo PDF de verdade (gerado no aparelho
// com pdf-lib), com a arte do convite na primeira página e, na segunda,
// botões com anotações de link reais — localização e confirmar presença no
// WhatsApp — além da chave Pix como texto selecionável. É o arquivo que a
// pessoa anexa na conversa do WhatsApp: ele funciona em qualquer celular,
// sem precisar abrir a página online do convite.

const PAGE_W = 595.28; // A4 retrato, em pontos
const PAGE_H = 841.89;
const MARGIN = 42;
const CONTENT_W = PAGE_W - MARGIN * 2;

const INK = rgb(0.16, 0.1, 0.24);
const DIM = rgb(0.38, 0.32, 0.48);
const BAND = rgb(0.165, 0.106, 0.24);
const LILAC_LIGHT = rgb(0.77, 0.71, 0.99);
const WHITE = rgb(1, 1, 1);

// As fontes padrão do PDF (Helvetica/Courier) usam WinAnsi: acentos do
// português funcionam, mas emojis e símbolos fora dessa tabela quebram a
// geração. Removemos o que não dá para desenhar, mantendo o texto legível.
function pdfText(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (
      code <= 0xff ||
      code === 0x2013 ||
      code === 0x2014 ||
      code === 0x2018 ||
      code === 0x2019 ||
      code === 0x201c ||
      code === 0x201d ||
      code === 0x2022 ||
      code === 0x2026 ||
      code === 0x20ac
    ) {
      out += ch;
    }
  }
  return out.replace(/\s+/g, " ").trim();
}

function fitFontSize(font: PDFFont, text: string, maxWidth: number, start: number): number {
  let size = start;
  while (size > 9 && font.widthOfTextAtSize(text, size) > maxWidth) size -= 1;
  return size;
}

function drawCentered(
  page: PDFPage,
  font: PDFFont,
  text: string,
  y: number,
  size: number,
  color = INK,
) {
  const clean = pdfText(text);
  if (!clean) return;
  const w = font.widthOfTextAtSize(clean, size);
  page.drawText(clean, { x: (PAGE_W - w) / 2, y, size, font, color });
}

// Retângulo arredondado via caminho SVG (retângulo arredondado é simétrico,
// então a conversão de coordenadas do pdf-lib não distorce a forma).
function roundedRectPath(w: number, h: number, r: number): string {
  return [
    `M ${r} 0`,
    `L ${w - r} 0`,
    `A ${r} ${r} 0 0 1 ${w} ${r}`,
    `L ${w} ${h - r}`,
    `A ${r} ${r} 0 0 1 ${w - r} ${h}`,
    `L ${r} ${h}`,
    `A ${r} ${r} 0 0 1 0 ${h - r}`,
    `L 0 ${r}`,
    `A ${r} ${r} 0 0 1 ${r} 0`,
    "Z",
  ].join(" ");
}

interface LinkRect {
  x: number;
  y: number; // base (coordenada PDF, origem embaixo)
  w: number;
  h: number;
}

// Anotação de link clicável de verdade sobre o retângulo desenhado.
function addLinkAnnotation(page: PDFPage, rect: LinkRect, url: string) {
  const trimmed = url.trim();
  if (!trimmed) return;
  const context = page.doc.context;
  const action = context.obj({
    Type: PDFName.of("Action"),
    S: PDFName.of("URI"),
    URI: PDFString.of(trimmed),
  });
  const annot = context.obj({
    Type: PDFName.of("Annot"),
    Subtype: PDFName.of("Link"),
    Rect: context.obj([rect.x, rect.y, rect.x + rect.w, rect.y + rect.h]),
    Border: context.obj([0, 0, 0]),
    A: action,
  });
  page.node.addAnnot(context.register(annot));
}

export function whatsappConfirmLink(details: Details, invitationName: string): string {
  const digits = details.whatsappNumber.replace(/\D/g, "");
  if (!digits) return "";
  const text = encodeURIComponent(`Olá! Confirmo minha presença: ${invitationName}. 🎉`);
  return `https://wa.me/${digits}?text=${text}`;
}

export interface PdfLinkButton {
  label: string;
  url: string;
  color: ReturnType<typeof rgb>;
}

export function pdfLinkButtons(details: Details, name: string): PdfLinkButton[] {
  const buttons: PdfLinkButton[] = [];
  const loc = mapsLink(details);
  if (loc) {
    buttons.push({ label: "Localização — abrir no mapa", url: loc, color: rgb(0.486, 0.227, 0.929) });
  }
  const whats = whatsappConfirmLink(details, name);
  if (whats) {
    buttons.push({
      label: "Confirmar presença no WhatsApp",
      url: whats,
      color: rgb(0.07, 0.55, 0.42),
    });
  }
  return buttons;
}

function drawHeaderBand(
  page: PDFPage,
  bold: PDFFont,
  regular: PDFFont,
  title: string,
  subtitle: string,
) {
  page.drawRectangle({ x: 0, y: PAGE_H - 92, width: PAGE_W, height: 92, color: BAND });
  const cleanTitle = pdfText(title) || "Convite";
  const size = fitFontSize(bold, cleanTitle, CONTENT_W, 21);
  drawCentered(page, bold, cleanTitle, PAGE_H - 52, size, WHITE);
  drawCentered(page, regular, subtitle, PAGE_H - 74, 10.5, LILAC_LIGHT);
}

function drawFooter(page: PDFPage, regular: PDFFont) {
  drawCentered(
    page,
    regular,
    "Feito com Magic Convite — Seu convite, sua história, sua magia.",
    34,
    9,
    DIM,
  );
}

export async function exportClickablePdf(args: {
  design: Design;
  details: Details;
  urls: Record<string, string>;
  name: string;
  filename: string;
}): Promise<void> {
  const { design, details, urls, name, filename } = args;
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(pdfText(name) || "Convite");
  pdfDoc.setCreator("Magic Convite");
  pdfDoc.setSubject("Convite clicável — localização, confirmação de presença e Pix");
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const courier = await pdfDoc.embedFont(StandardFonts.Courier);
  const courierBold = await pdfDoc.embedFont(StandardFonts.CourierBold);

  const buttons = pdfLinkButtons(details, name);
  const pixPayload = details.pixEnabled
    ? buildPixPayload({
        key: details.pixKey,
        name: details.pixName,
        city: details.pixCity,
        amount: details.pixAmount,
      })
    : "";
  const hasPix = details.pixEnabled && !!details.pixKey.trim();
  const hasLinksPage = buttons.length > 0 || hasPix;

  // ---------- Página 1: a arte do convite ----------
  const page1 = pdfDoc.addPage([PAGE_W, PAGE_H]);
  drawHeaderBand(page1, bold, regular, name, "Você é nosso convidado especial!");
  let cursorY = PAGE_H - 92;

  if (details.videoMode) {
    // Convite em vídeo: o PDF traz um quadro com o título no lugar da arte;
    // o vídeo mesmo se assiste na página do convite, dentro do aplicativo.
    const boxH = 300;
    const boxY = cursorY - 26 - boxH;
    page1.drawSvgPath(roundedRectPath(CONTENT_W, boxH, 18), {
      x: MARGIN,
      y: boxY + boxH,
      color: rgb(0.93, 0.89, 0.99),
      borderColor: rgb(0.64, 0.56, 0.82),
      borderWidth: 1.5,
    });
    drawCentered(page1, bold, "Convite em vídeo animado", boxY + boxH - 120, 19, INK);
    drawCentered(
      page1,
      regular,
      "Este convite também tem um vídeo animado, que se assiste",
      boxY + boxH - 152,
      11.5,
      DIM,
    );
    drawCentered(
      page1,
      regular,
      "na página do convite, dentro do aplicativo.",
      boxY + boxH - 170,
      11.5,
      DIM,
    );
    if (details.celebrantName) {
      drawCentered(
        page1,
        bold,
        details.age ? `${details.celebrantName} — ${details.age}` : details.celebrantName,
        boxY + 62,
        14,
        INK,
      );
    }
    cursorY = boxY;
  } else {
    const canvas = await renderDesignCanvas(design, urls, 2);
    const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!pngBlob) throw new Error("Não foi possível gerar a arte do convite.");
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
    const png = await pdfDoc.embedPng(pngBytes);
    const artW = 408;
    const artH = artW * 1.25;
    const artY = cursorY - 22 - artH;
    page1.drawImage(png, { x: (PAGE_W - artW) / 2, y: artY, width: artW, height: artH });
    cursorY = artY;
  }

  // Informações do evento, em texto de verdade (dá para selecionar/copiar).
  cursorY -= 30;
  const infoLines: string[] = [];
  if (details.headline) infoLines.push(details.headline);
  if (details.eventDate) {
    infoLines.push(
      `Data: ${formatDateBR(details.eventDate)}${details.eventTime ? ` às ${details.eventTime}` : ""}`,
    );
  }
  const address = [details.venueName, details.street, details.number, details.district, details.city, details.state]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(", ");
  if (address) infoLines.push(`Local: ${address}`);
  for (const line of infoLines.slice(0, 3)) {
    const clean = pdfText(line);
    if (!clean) continue;
    const size = fitFontSize(regular, clean, CONTENT_W, 11.5);
    drawCentered(page1, regular, clean, cursorY, size, DIM);
    cursorY -= 17;
  }

  if (hasLinksPage) {
    cursorY -= 10;
    drawCentered(
      page1,
      bold,
      "Na próxima página estão os botões clicáveis deste convite:",
      cursorY,
      11.5,
      INK,
    );
    cursorY -= 17;
    drawCentered(
      page1,
      regular,
      "localização, confirmar presença no WhatsApp e Pix.",
      cursorY,
      11,
      DIM,
    );
  }
  drawFooter(page1, regular);

  // ---------- Página 2: botões clicáveis + Pix ----------
  if (hasLinksPage) {
    const page2 = pdfDoc.addPage([PAGE_W, PAGE_H]);
    drawHeaderBand(page2, bold, regular, "Links do convite", "Toque em um botão para abrir — eles funcionam de verdade");
    let y = PAGE_H - 92 - 34;

    const BTN_H = 52;
    for (const btn of buttons) {
      const rect: LinkRect = { x: MARGIN, y: y - BTN_H, w: CONTENT_W, h: BTN_H };
      page2.drawSvgPath(roundedRectPath(rect.w, rect.h, 14), {
        x: rect.x,
        y: rect.y + rect.h,
        color: btn.color,
      });
      const label = pdfText(btn.label);
      const size = fitFontSize(bold, label, rect.w - 32, 14);
      const tw = bold.widthOfTextAtSize(label, size);
      page2.drawText(label, {
        x: rect.x + (rect.w - tw) / 2,
        y: rect.y + rect.h / 2 - size / 2 + 2,
        size,
        font: bold,
        color: WHITE,
      });
      addLinkAnnotation(page2, rect, btn.url);
      y -= BTN_H + 14;
    }

    if (hasPix) {
      y -= 8;
      drawCentered(page2, bold, "Presentear com Pix", y, 14, INK);
      y -= 20;
      if (details.pixName.trim()) {
        drawCentered(page2, regular, `Beneficiário: ${details.pixName}`, y, 11, DIM);
        y -= 17;
      }
      if (details.pixAmount.trim()) {
        drawCentered(page2, regular, `Valor sugerido: R$ ${details.pixAmount}`, y, 11, DIM);
        y -= 17;
      }
      y -= 4;
      drawCentered(page2, regular, "Chave Pix (toque e segure para copiar):", y, 10.5, DIM);
      y -= 20;
      const key = pdfText(details.pixKey);
      const keySize = fitFontSize(courierBold, key, CONTENT_W, 13);
      drawCentered(page2, courierBold, key, y, keySize, INK);
      y -= 26;
      if (pixPayload) {
        drawCentered(page2, regular, "Código Pix copia e cola:", y, 10.5, DIM);
        y -= 15;
        // Courier 7.5pt: cada caractere tem 4.5pt — quebra o código em
        // linhas que cabem na página, tudo como texto selecionável.
        const charW = courier.widthOfTextAtSize("M", 7.5);
        const perLine = Math.max(20, Math.floor(CONTENT_W / charW));
        for (let i = 0; i < pixPayload.length && y > 90; i += perLine) {
          drawCentered(page2, courier, pixPayload.slice(i, i + perLine), y, 7.5, DIM);
          y -= 10.5;
        }
      }
    }

    drawFooter(page2, regular);
  }

  const bytes = await pdfDoc.save();
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// Busca o convite completo no servidor e gera o PDF — usado onde a tela só
// tem o resumo do convite (modal de compartilhar do painel e painel do
// convite).
export async function exportPdfForInvitation(id: number): Promise<void> {
  const full = await api.getInvitation({ id });
  const design = parseDesign(full.design);
  const details = parseDetails(full.details);
  const keys = new Set<string>();
  if (design.bgBlobKey) keys.add(design.bgBlobKey);
  for (const el of design.elements) if (el.blobKey) keys.add(el.blobKey);
  for (const g of details.gifts) if (g.blobKey) keys.add(g.blobKey);
  let urls: Record<string, string> = {};
  if (keys.size > 0) {
    const res = await api.getBlobUrls({ keys: [...keys] });
    urls = res.urls;
  }
  await exportClickablePdf({
    design,
    details,
    urls,
    name: full.name,
    filename: `${slugify(full.name) || "convite"}.pdf`,
  });
}

// Texto da mensagem de WhatsApp que acompanha o PDF anexado.
export function whatsappPdfShareText(name: string): string {
  return (
    `Você é nosso convidado! Segue o convite de ${name} em PDF, aqui na conversa. ` +
    "Os botões dentro do PDF funcionam: localização, confirmar presença e Pix."
  );
}
