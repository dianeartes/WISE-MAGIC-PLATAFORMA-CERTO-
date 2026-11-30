import jsPDF from 'jspdf';
import { ArtisanProfile, Order, Quote } from '../types';

/**
 * Downloads a jsPDF document safely in browser and iframe environments
 */
export function downloadDocSafely(doc: jsPDF, fileName: string): string {
  // 1. Attempt direct save
  try {
    doc.save(fileName);
  } catch (err) {
    console.warn('doc.save deferred to manual link/blob:', err);
  }

  // 2. Generate blob and object URL
  const blob = doc.output('blob');
  const blobUrl = URL.createObjectURL(blob);

  // 3. Trigger programmatic click
  try {
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      if (document.body.contains(link)) {
        document.body.removeChild(link);
      }
    }, 800);
  } catch (linkErr) {
    console.warn('Programmatic click blocked:', linkErr);
  }

  return blobUrl;
}

/**
 * Generates an official, beautifully styled Quote PDF
 */
export function generateQuotePdf(quote: Quote, profile: ArtisanProfile | null): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const atelierName = profile?.name || 'Diane Artes';
  const artisanName = profile?.artisanName || 'Diane Rocha';
  const phone = profile?.phone || '(11) 98765-4321';
  const email = profile?.email || 'dianearts58@gmail.com';
  const pixKey = profile?.pixKey || email;

  // Header background
  doc.setFillColor(49, 11, 72); // #310B48
  doc.rect(0, 0, pageWidth, 32, 'F');

  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(atelierName.toUpperCase(), 14, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(230, 200, 255);
  doc.text(`${artisanName}  •  WhatsApp: ${phone}  •  ${email}`, 14, 23);

  // Quote Badge
  doc.setFillColor(230, 21, 168); // #E615A8
  doc.roundedRect(pageWidth - 65, 8, 51, 14, 3, 3, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PROPOSTA / ORÇAMENTO', pageWidth - 40, 16, { align: 'center' });

  let y = 42;

  // Client Info Box
  doc.setFillColor(250, 247, 242); // #FAF7F2
  doc.setDrawColor(213, 199, 176);
  doc.roundedRect(14, y, pageWidth - 28, 26, 3, 3, 'FD');

  doc.setTextColor(49, 11, 72);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('DADOS DO CLIENTE', 18, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(60, 60, 60);
  doc.text(`Cliente: ${quote.clientName}`, 18, y + 14);
  if (quote.clientPhone) {
    doc.text(`WhatsApp: ${quote.clientPhone}`, 18, y + 20);
  }
  const dateStr = quote.createdAt ? new Date(quote.createdAt).toLocaleDateString('pt-BR') : new Date().toLocaleDateString('pt-BR');
  doc.text(`Data de Emissão: ${dateStr}`, pageWidth - 70, y + 14);
  doc.text(`Validade da Proposta: ${quote.validityDays} dias`, pageWidth - 70, y + 20);

  y += 34;

  // Table Header
  doc.setFillColor(114, 25, 182); // #7219B6
  doc.rect(14, y, pageWidth - 28, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('ITEM / DESCRIÇÃO DA PEÇA', 18, y + 6);
  doc.text('QTD', 125, y + 6, { align: 'center' });
  doc.text('VALOR UNIT.', 150, y + 6, { align: 'right' });
  doc.text('SUBTOTAL', pageWidth - 18, y + 6, { align: 'right' });

  y += 9;

  // Items
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  quote.items.forEach((item, index) => {
    const rowBg = index % 2 === 0 ? 255 : 250;
    doc.setFillColor(rowBg, rowBg, rowBg);
    doc.rect(14, y, pageWidth - 28, 10, 'F');

    doc.setTextColor(40, 40, 40);
    const itemName = item.name.length > 48 ? `${item.name.substring(0, 48)}...` : item.name;
    doc.text(itemName, 18, y + 6.5);
    doc.text(item.quantity.toString(), 125, y + 6.5, { align: 'center' });
    doc.text(`R$ ${item.unitPrice.toFixed(2)}`, 150, y + 6.5, { align: 'right' });
    const sub = item.unitPrice * item.quantity;
    doc.text(`R$ ${sub.toFixed(2)}`, pageWidth - 18, y + 6.5, { align: 'right' });

    y += 10;
  });

  // Total Box
  y += 4;
  doc.setFillColor(242, 229, 255); // #F2E5FF
  doc.setDrawColor(186, 102, 242);
  doc.roundedRect(pageWidth - 85, y, 71, 24, 3, 3, 'FD');

  doc.setTextColor(114, 25, 182);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Prazo Estimado:', pageWidth - 80, y + 7);
  doc.setTextColor(60, 60, 60);
  doc.setFont('helvetica', 'normal');
  doc.text(`~${quote.estimatedDeliveryDays} dias úteis`, pageWidth - 20, y + 7, { align: 'right' });

  doc.setTextColor(49, 11, 72);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('TOTAL:', pageWidth - 80, y + 17);
  doc.setTextColor(230, 21, 168);
  doc.setFontSize(13);
  doc.text(`R$ ${quote.total.toFixed(2)}`, pageWidth - 20, y + 17, { align: 'right' });

  y += 32;

  // Payment & Terms
  doc.setFillColor(255, 253, 249);
  doc.setDrawColor(213, 199, 176);
  doc.roundedRect(14, y, pageWidth - 28, 30, 3, 3, 'FD');

  doc.setTextColor(49, 11, 72);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('CONDIÇÕES DE PAGAMENTO & PIX', 18, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(60, 60, 60);
  doc.text(`Chave PIX: ${pixKey}`, 18, y + 14);
  doc.text('Entrada de 50% para confirmação e reserva de agenda, e restante na entrega.', 18, y + 20);
  if (quote.notes) {
    doc.text(`Observações: ${quote.notes.substring(0, 90)}`, 18, y + 26);
  }

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(130, 130, 130);
  doc.text(
    `${atelierName}  •  Peças artesanais exclusivas feitas sob encomenda  •  ${new Date().toLocaleDateString('pt-BR')}`,
    pageWidth / 2,
    pageHeight - 8,
    { align: 'center' }
  );

  const fileName = `Orcamento_${quote.clientName.replace(/\s+/g, '_')}.pdf`;
  return downloadDocSafely(doc, fileName);
}

/**
 * Generates an official Payment Receipt PDF
 */
export function generateReceiptPdf(order: Order, profile: ArtisanProfile | null): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const atelierName = profile?.name || 'Diane Artes';
  const artisanName = profile?.artisanName || 'Diane Rocha';
  const phone = profile?.phone || '(11) 98765-4321';
  const email = profile?.email || 'dianearts58@gmail.com';
  const pixKey = profile?.pixKey || email;

  // Header
  doc.setFillColor(49, 11, 72);
  doc.rect(0, 0, pageWidth, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(atelierName.toUpperCase(), 14, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(230, 200, 255);
  doc.text(`${artisanName}  •  WhatsApp: ${phone}  •  ${email}`, 14, 23);

  // Badge
  doc.setFillColor(16, 185, 129); // emerald-500
  doc.roundedRect(pageWidth - 65, 8, 51, 14, 3, 3, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('RECIBO DE PAGAMENTO', pageWidth - 40, 16, { align: 'center' });

  let y = 44;

  // Certificate Box
  doc.setFillColor(250, 247, 242);
  doc.setDrawColor(213, 199, 176);
  doc.roundedRect(14, y, pageWidth - 28, 55, 3, 3, 'FD');

  doc.setTextColor(49, 11, 72);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('DECLARAÇÃO DE RECEBIMENTO', 18, y + 8);

  const amountPaid = order.depositPaid || order.total || 0;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(50, 50, 50);

  const text1 = `Recebemos de ${order.clientName || 'Cliente'} a quantia de:`;
  doc.text(text1, 18, y + 17);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(16, 140, 100);
  doc.text(`R$ ${amountPaid.toFixed(2)}`, 18, y + 25);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(60, 60, 60);
  const itemsDesc = order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ');
  doc.text(`Referente à encomenda: ${itemsDesc.substring(0, 80)}`, 18, y + 34);
  doc.text(`Status do Pagamento: ${order.paymentStatus || 'Pago'}  •  Chave PIX: ${pixKey}`, 18, y + 41);
  doc.text(`Data: ${new Date().toLocaleDateString('pt-BR')}`, 18, y + 48);

  y += 65;

  // Signature line
  doc.setDrawColor(150, 150, 150);
  doc.line(pageWidth / 2 - 40, y + 20, pageWidth / 2 + 40, y + 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text(artisanName, pageWidth / 2, y + 26, { align: 'center' });
  doc.setFontSize(8);
  doc.text(`${atelierName}  •  Artesã Responsável`, pageWidth / 2, y + 31, { align: 'center' });

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(140, 140, 140);
  doc.text(
    `Documento emitido eletronicamente por ${atelierName}  •  ${new Date().toLocaleDateString('pt-BR')}`,
    pageWidth / 2,
    pageHeight - 8,
    { align: 'center' }
  );

  const fileName = `Recibo_${(order.clientName || 'Cliente').replace(/\s+/g, '_')}.pdf`;
  return downloadDocSafely(doc, fileName);
}
