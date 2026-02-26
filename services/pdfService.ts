
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ProgrammingItem, ComponentMaster, StockItem } from '../types';

const tryAddLogo = (doc: jsPDF, logoUrl: string) => {
  try {
    // Adiciona o logotipo no canto superior esquerdo do cabeçalho
    doc.addImage(logoUrl, 'PNG', 10, 5, 35, 15);
  } catch (e) {
    console.warn("Could not load logo in PDF", e);
  }
}

export const generateProgrammingPDF = (items: ProgrammingItem[], logoUrl: string, sessionNumber?: number, methodFilter: string = 'all') => {
  const doc = new jsPDF('l', 'mm', 'a4');
  
  doc.setFillColor(0, 27, 61);
  doc.rect(0, 0, 297, 25, 'F');
  
  tryAddLogo(doc, logoUrl);
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  const sessionLabel = sessionNumber ? ` #${sessionNumber}` : '';
  const filterLabel = methodFilter !== 'all' ? ` (${methodFilter.toUpperCase()})` : '';
  doc.text(`PROGRAMAÇÃO DE PRODUÇÃO${sessionLabel}${filterLabel}`, 148, 15, { align: 'center' });
  doc.setFontSize(10);
  doc.text(`Data: ${new Date().toLocaleDateString()}`, 280, 15, { align: 'right' });

  const tableBody: any[] = [];
  
  items.forEach(item => {
    const qp = item.qtyPerfiladeira || 0;
    const qm = item.qtyManual || 0;

    // Lógica para filtrar no PDF também se necessário
    if (qp > 0 && (methodFilter === 'all' || methodFilter === 'perfiladeira')) {
      tableBody.push([
        item.sequencia || '-',
        item.codigoComponente,
        item.descricao,
        qp,
        item.ordemProducao || '-',
        'Perfiladeira',
        item.medida1 || '-',
        item.medida2 || '-',
        item.observacao || '-'
      ]);
    }
    
    if (qm > 0 && (methodFilter === 'all' || methodFilter === 'manual')) {
      tableBody.push([
        item.sequencia || '-',
        item.codigoComponente,
        item.descricao,
        qm,
        item.ordemProducao || '-',
        'Manual',
        item.medida1 || '-',
        item.medida2 || '-',
        item.observacao || '-'
      ]);
    }
  });

  autoTable(doc, {
    startY: 30,
    head: [['Seq', 'Cód.', 'Descrição', 'Qtd Fabr.', 'O.P.', 'Método', 'Medida 1', 'Medida 2', 'Observação']],
    body: tableBody,
    headStyles: { fillColor: [245, 158, 11], textColor: [0, 0, 0], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    styles: { fontSize: 8 }
  });

  doc.save(`programacao_soaco_sessao_${sessionNumber || 'avulsa'}.pdf`);
};

export const generateAnalysisSnapshotPDF = (items: ProgrammingItem[], logoUrl: string, sessionNumber: number, date: string) => {
  const doc = new jsPDF('l', 'mm', 'a4');
  
  doc.setFillColor(30, 41, 59);
  doc.rect(0, 0, 297, 25, 'F');
  
  tryAddLogo(doc, logoUrl);
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text(`ANÁLISE TÉCNICA DE PROGRAMAÇÃO - SESSÃO #${sessionNumber}`, 148, 12, { align: 'center' });
  doc.setFontSize(9);
  doc.text(`Registro Histórico: ${date}`, 148, 18, { align: 'center' });

  const tableBody = items.map(p => {
    const totalInv = (p.inventarioSetores?.corteDobra || 0) + 
                     (p.inventarioSetores?.solda || 0) + 
                     (p.inventarioSetores?.pintura || 0) + 
                     (p.inventarioSetores?.montagem || 0);
    
    // Recalcular saldo e cobertura da época se não estiverem explícitos
    const saldo = (p.estoqueSistema || 0) + totalInv - (p.quantidadeVendidoTotal || 0);
    const cobertura = (p.vendaMediaTotal || 0) > 0 ? (saldo / p.vendaMediaTotal).toFixed(2) : '0';

    return [
      p.sequencia || '-',
      p.codigoComponente,
      p.descricao,
      p.quantidadeVendidoTotal,
      p.vendaMediaTotal.toFixed(1),
      p.estoqueSistema,
      totalInv,
      saldo.toFixed(0),
      cobertura,
      p.quantidadeProgramada,
      p.pesoProducaoProgramada.toFixed(1) + ' kg',
      p.ordemProducao || '-'
    ];
  });

  autoTable(doc, {
    startY: 30,
    head: [['Seq', 'Código', 'Descrição', 'Vend', 'VM', 'Est.', 'Inv', 'S.Proj', 'Cob', 'Prog', 'P.Prog', 'O.P.']],
    body: tableBody,
    headStyles: { fillColor: [51, 65, 85], fontSize: 7 },
    styles: { fontSize: 6.5 },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 22 },
      2: { cellWidth: 40 },
    }
  });

  doc.save(`analise_tecnica_sessao_${sessionNumber}.pdf`);
};

export const generateMaterialPDF = (items: ProgrammingItem[], masterList: ComponentMaster[], stockData: StockItem[], logoUrl: string) => {
  const doc = new jsPDF('p', 'mm', 'a4');
  
  doc.setFillColor(30, 41, 59);
  doc.rect(0, 0, 210, 25, 'F');
  
  tryAddLogo(doc, logoUrl);
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text("REQUISITOS DE MATÉRIA-PRIMA", 115, 15, { align: 'center' });

  const mpNeeds = new Map<string, any>();

  items.forEach(p => {
    const master = masterList.find(m => m.codigoComponente === p.codigoComponente);
    if (!master) return;

    const mpCode = master.codMpPrincipal;
    if (!mpNeeds.has(mpCode)) {
      const stock = stockData.find(s => s.codigo === mpCode);
      const alternatesStock = master.alternativas.reduce((acc, altCode) => {
        const s = stockData.find(st => st.codigo === altCode);
        return acc + (s ? (s.almoxarifadoProcessada + s.almoxarifadoGalpao) : 0);
      }, 0);

      mpNeeds.set(mpCode, {
        descricao: master.descMpPrincipal,
        pesoVendido: 0,
        pesoProduzir: 0,
        estoquePrincipal: stock ? (stock.almoxarifadoProcessada + stock.almoxarifadoGalpao) : 0,
        estoqueAlternativo: alternatesStock
      });
    }

    const entry = mpNeeds.get(mpCode);
    entry.pesoVendido += (p.pesoVendidoTotal || 0);
    entry.pesoProduzir += (p.pesoProducaoProgramada || 0);
  });

  autoTable(doc, {
    startY: 30,
    head: [['MP Código', 'Descrição', 'Peso Venda (kg)', 'Peso Produção (kg)', 'Estoque Princ.', 'Saldo Estoque Alt.']],
    body: Array.from(mpNeeds.entries()).map(([code, data]) => [
      code,
      data.descricao || 'N/A',
      data.pesoVendido.toFixed(2),
      data.pesoProduzir.toFixed(2),
      data.estoquePrincipal.toFixed(2),
      data.estoqueAlternativo.toFixed(2)
    ]),
    headStyles: { fillColor: [51, 65, 85] },
    styles: { fontSize: 8 }
  });

  doc.save(`materiaprima_soaco_${Date.now()}.pdf`);
};

export const generateSlitterPDF = (
  strips: any[], 
  masterData: { esp: number, larg: number, faca: number, peso: number }, 
  results: any,
  logoUrl: string
) => {
  const doc = new jsPDF('p', 'mm', 'a4');
  
  doc.setFillColor(0, 27, 61);
  doc.rect(0, 0, 210, 25, 'F');
  
  tryAddLogo(doc, logoUrl);
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text("PLANO DE CORTE (SLITTER)", 115, 15, { align: 'center' });

  doc.setTextColor(0, 0, 0);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("PARÂMETROS DA BOBINA MÃE", 14, 35);
  doc.setFont("helvetica", "normal");
  doc.text(`Espessura: ${masterData.esp} mm`, 14, 40);
  doc.text(`Largura Mãe: ${masterData.larg} mm`, 60, 40);
  doc.text(`Desperdício Faca: ${masterData.faca} mm`, 110, 40);
  doc.text(`Peso Total: ${masterData.peso} kg`, 160, 40);

  autoTable(doc, {
    startY: 45,
    head: [['Qtd Fitas', 'Largura Fita (mm)', 'Total Largura (mm)', 'Peso Estimado (kg)']],
    body: strips.map(s => [
      s.quantity,
      s.width,
      (s.quantity * s.width).toFixed(0),
      ((s.quantity * s.width) * results.weightPerMm).toFixed(2)
    ]),
    headStyles: { fillColor: [245, 158, 11] },
    styles: { fontSize: 9 }
  });

  const finalY = (doc as any).lastAutoTable.finalY + 10;
  doc.setFillColor(241, 245, 249);
  doc.rect(14, finalY, 182, 35, 'F');
  
  doc.setFont("helvetica", "bold");
  doc.text("RESUMO DO APROVEITAMENTO", 20, finalY + 7);
  doc.setFont("helvetica", "normal");
  doc.text(`Consumo Útil: ${results.stripsTotalWidth.toFixed(0)} mm`, 20, finalY + 15);
  doc.text(`Sucata/Resto: ${results.scrapWidth.toFixed(0)} mm`, 20, finalY + 22);
  doc.text(`Eficiência: ${results.efficiency.toFixed(1)}%`, 20, finalY + 29);

  doc.text(`Peso Aproveitado: ${results.weightUsed.toFixed(2)} kg`, 100, finalY + 15);
  doc.text(`Peso Sucata: ${results.weightScrap.toFixed(2)} kg`, 100, finalY + 22);
  
  if(results.isViable) {
    doc.setTextColor(22, 163, 74);
    doc.setFont("helvetica", "bold");
    doc.text("STATUS: PLANO VIÁVEL", 100, finalY + 29);
  } else {
    doc.setTextColor(220, 38, 38);
    doc.setFont("helvetica", "bold");
    doc.text("STATUS: EXCEDIDO", 100, finalY + 29);
  }

  doc.save(`planodecorte_soaco_${Date.now()}.pdf`);
};
