// Gera PDFs para baixar (lista de atletas e resultados), com jsPDF carregado só quando precisa.

import { carregarScript } from "./lib.js";

const JSPDF = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js";
const TABELA = "https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js";

const AZUL = [21, 32, 59];

// Fontes padrão do PDF só têm caracteres latinos: troca o que poderia sair como símbolo estranho.
const limpo = v => String(v ?? "").replace(/[—–]/g, "-").replace(/[“”]/g, '"').replace(/[^\x20-\x7E -ÿ]/g, "");

export function nomeArquivo(txt) {
  return limpo(txt).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 _-]+/g, "").trim().replace(/\s+/g, " ") || "documento";
}

// secoes: [{ titulo, colunas: [..], linhas: [[..]], destaque?: (linha, col) => [r,g,b] | null }]
export async function baixarPDF({ titulo, subtitulo = "", resumo = "", secoes, arquivo, paisagem = false }) {
  await carregarScript(JSPDF);
  await carregarScript(TABELA);

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: paisagem ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const larg = doc.internal.pageSize.getWidth();
  let y = 16;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...AZUL);
  doc.text(limpo(titulo), 14, y);
  y += 6;

  if (subtitulo) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(90, 100, 120);
    doc.text(limpo(subtitulo), 14, y);
    y += 5;
  }

  if (resumo) {
    doc.setFontSize(10);
    doc.setTextColor(40, 40, 40);
    doc.text(limpo(resumo), 14, y);
    y += 5;
  }

  secoes.forEach((s, i) => {
    if (s.titulo) {
      if (y > doc.internal.pageSize.getHeight() - 30) {
        doc.addPage();
        y = 16;
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(...AZUL);
      doc.text(limpo(s.titulo), 14, y + 5);
      y += 7;
    }

    doc.autoTable({
      startY: y,
      head: [s.colunas.map(limpo)],
      body: s.linhas.map(l => l.map(limpo)),
      theme: "grid",
      styles: { font: "helvetica", fontSize: 9, cellPadding: 1.8, lineColor: [213, 219, 230], lineWidth: 0.2 },
      headStyles: { fillColor: AZUL, textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 247, 251] },
      columnStyles: s.estilos || {},
      margin: { left: 14, right: 14 },
      didParseCell: d => {
        if (d.section === "body" && s.destaque) {
          const cor = s.destaque(s.linhas[d.row.index], d.column.index);

          if (cor) {
            d.cell.styles.textColor = cor;
            d.cell.styles.fontStyle = "bold";
          }
        }
      }
    });

    y = doc.lastAutoTable.finalY + (i < secoes.length - 1 ? 8 : 0);
  });

  const paginas = doc.getNumberOfPages();

  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")}`, 14, doc.internal.pageSize.getHeight() - 8);
    doc.text(`Página ${p} de ${paginas}`, larg - 14, doc.internal.pageSize.getHeight() - 8, { align: "right" });
  }

  doc.save(`${nomeArquivo(arquivo)}.pdf`);
}
