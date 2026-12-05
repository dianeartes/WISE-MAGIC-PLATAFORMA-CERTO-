// Geração da ficha técnica em PDF (jsPDF, 100% no cliente).

import { jsPDF } from "jspdf";
import { fmt, type CutPart, type SupplyCalc } from "./engine";

export type FichaData = {
  patternName: string;
  category: string;
  version: number;
  status: string;
  constructionType: string;
  unit: string;
  finalMeasures: { label: string; value: number }[];
  seamMargin: number;
  finishMargin: number;
  qty: number;
  cutParts: CutPart[];
  supplies: SupplyCalc[];
  fabricSummary: { material: string; width: number; length: number; utilization: number; isEstimate: boolean }[];
  instructions: string;
};

export function downloadFichaPdf(data: FichaData) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = 210;
  const margin = 15;
  const maxW = pageW - margin * 2;
  let y = 18;

  const ensure = (h: number) => {
    if (y + h > 282) {
      doc.addPage();
      y = 18;
    }
  };
  const title = (text: string) => {
    ensure(12);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(90, 60, 160);
    doc.text(text, margin, y);
    y += 6;
    doc.setTextColor(30, 30, 30);
  };
  const line = (text: string, size = 10, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, maxW) as string[];
    for (const l of lines) {
      ensure(6);
      doc.text(l, margin, y);
      y += 5;
    }
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.setTextColor(60, 40, 120);
  doc.text("Ficha Técnica — Magic Costura", margin, y);
  y += 9;
  doc.setTextColor(30, 30, 30);
  line(`${data.patternName} · ${data.category} · Receita v${data.version} · Status: ${data.status}`, 12, true);
  if (data.constructionType) line(`Construção: ${data.constructionType}`);
  line(`Quantidade nesta ficha: ${data.qty} unidade(s)`);
  y += 3;

  title("Medidas finais");
  for (const m of data.finalMeasures) line(`• ${m.label}: ${fmt(m.value)} ${data.unit}`);
  line(`Margem de costura: ${fmt(data.seamMargin)} ${data.unit} · Margem de acabamento: ${fmt(data.finishMargin)} ${data.unit}`);
  y += 3;

  title("Partes de corte (medidas já com as margens da receita)");
  for (const cp of data.cutParts) {
    const total = cp.part.qty * data.qty;
    if (cp.cutL !== null && cp.cutW !== null) {
      line(
        `• ${cp.part.name} (${cp.part.material || "material não informado"}): cortar ${fmt(cp.cutL)} × ${fmt(cp.cutW)} ${data.unit} — ${cp.part.qty} por peça, ${total} no total${cp.part.allowRotate ? " · pode girar no encaixe" : ""}`,
      );
    } else {
      line(`• ${cp.part.name}: fórmula com erro (${cp.errorL ?? cp.errorW ?? "verifique a receita"})`);
    }
  }
  y += 3;

  title("Consumo de tecido (encaixe)");
  if (data.fabricSummary.length === 0) {
    line("Encaixe não calculado nesta ficha.");
  } else {
    for (const f of data.fabricSummary) {
      line(
        `• ${f.material}: largura útil ${fmt(f.width)} ${data.unit}, comprimento estimado ${fmt(f.length)} ${data.unit}, aproveitamento ${fmt(f.utilization)}%${f.isEstimate ? " (estimativa — há partes com recortes/curvas)" : ""}`,
      );
    }
  }
  y += 3;

  title("Aviamentos e materiais");
  if (data.supplies.length === 0) {
    line("Nenhum aviamento cadastrado na receita.");
  } else {
    for (const s of data.supplies) {
      line(
        `• ${s.supply.name}: ${fmt(s.technical)} ${s.supply.unit} (técnico)${s.supply.roll ? ` · perda estimada ${fmt(s.loss)} · comprar ${fmt(s.purchase)} ${s.supply.unit}` : ""}${s.supply.where.trim() ? ` · onde vai: ${s.supply.where}` : ""}`,
      );
    }
  }
  y += 3;

  title("Instruções");
  line(data.instructions.trim() ? data.instructions : "Sem instruções cadastradas na receita.");

  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  doc.text(`Gerado pelo Magic Costura em ${new Date().toLocaleDateString("pt-BR")}. Confira as medidas antes de cortar.`, margin, 290);

  const safeName = data.patternName.replace(/[^a-zA-Z0-9À-ÿ -]/g, "").trim().replace(/\s+/g, "-").toLowerCase();
  doc.save(`ficha-tecnica-${safeName || "molde"}.pdf`);
}
