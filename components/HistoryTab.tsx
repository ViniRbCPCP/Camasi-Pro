
import React, { useState } from 'react';
import { Trash2, FileText, Package, AlertCircle, BarChart3 } from 'lucide-react';
import { generateProgrammingPDF, generateMaterialPDF, generateAnalysisSnapshotPDF } from '../services/pdfService';
import { ProgrammingItem, ComponentMaster, StockItem } from '../types';

interface HistoryTabProps {
  history: any[];
  clearHistory: () => void;
  logoUrl: string;
  masterList: ComponentMaster[];
  stockData: StockItem[];
}

const HistoryTab: React.FC<HistoryTabProps> = ({ history, clearHistory, logoUrl, masterList, stockData }) => {
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);
  
  const handleDownloadProg = (items: ProgrammingItem[], sessionNum: number) => {
    const filtered = items
      .filter(p => Number(p.quantidadeProgramada) > 0)
      .sort((a, b) => {
        const valA = (a.sequencia === 0 || a.sequencia === undefined) ? Infinity : a.sequencia;
        const valB = (b.sequencia === 0 || b.sequencia === undefined) ? Infinity : b.sequencia;
        return valA - valB;
      });
    
    if (filtered.length === 0) {
      alert("Esta programação não possui itens com quantidade maior que zero.");
      return;
    }
    generateProgrammingPDF(filtered, logoUrl, sessionNum);
  };

  const handleDownloadSnapshot = (items: ProgrammingItem[], sessionNum: number, date: string) => {
    generateAnalysisSnapshotPDF(items, logoUrl, sessionNum, date);
  };

  const handleDownloadMaterial = (items: ProgrammingItem[]) => {
    const filtered = items.filter(p => Number(p.quantidadeProgramada) > 0 || Number(p.quantidadeVendidoTotal) > 0);
    
    if (filtered.length === 0) {
      alert("Esta programação não possui requisitos de material.");
      return;
    }
    generateMaterialPDF(filtered, masterList, stockData, logoUrl);
  };

  const onClearAll = () => {
    if (isConfirmingClear) {
      clearHistory();
      setIsConfirmingClear(false);
    } else {
      setIsConfirmingClear(true);
      setTimeout(() => setIsConfirmingClear(false), 4000);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-slate-800">Histórico de Programações</h2>
        <button 
          type="button"
          onPointerDown={(e) => { e.stopPropagation(); onClearAll(); }}
          className={`min-w-[120px] h-10 px-4 rounded-lg transition-all flex items-center justify-center gap-2 font-bold border-2 ${isConfirmingClear ? 'bg-red-600 border-red-700 text-white scale-105 shadow-lg' : 'bg-white border-red-200 text-red-600 hover:bg-red-50'}`}
        >
          {isConfirmingClear ? (
             <><AlertCircle size={18} className="pointer-events-none" /> CLIQUE PARA APAGAR TUDO</>
          ) : (
             <><Trash2 size={18} className="pointer-events-none" /> Limpar Tudo</>
          )}
        </button>
      </div>

      {history.length === 0 ? (
        <div className="bg-white p-12 rounded-xl text-center border-2 border-dashed border-slate-200">
           <p className="text-slate-400 italic">Nenhum registro de programação encontrado no histórico.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {history.map(entry => (
            <div key={entry.id} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 flex flex-wrap justify-between items-center group transition hover:shadow-md gap-4">
              <div className="flex items-center gap-4">
                <div className="bg-amber-100 p-3 rounded-xl text-amber-600 font-black text-xl">
                  #{entry.sessionNumber}
                </div>
                <div>
                  <div className="font-bold text-slate-700">Programação de {entry.date}</div>
                  <div className="text-sm text-slate-500 font-medium">{entry.items.length} itens registrados.</div>
                </div>
              </div>
              
              <div className="flex flex-wrap gap-2">
                <button 
                  type="button"
                  onClick={() => handleDownloadSnapshot(entry.items, entry.sessionNumber, entry.date)}
                  className="flex items-center gap-2 px-3 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-md text-xs font-black transition border border-blue-200 shadow-sm active:scale-95"
                  title="PDF de Análise Técnica"
                >
                  <BarChart3 size={16} /> Ver Análise
                </button>
                <button 
                  type="button"
                  onClick={() => handleDownloadProg(entry.items, entry.sessionNumber)}
                  className="flex items-center gap-2 px-3 py-2 bg-amber-50 text-amber-600 hover:bg-amber-100 rounded-md text-xs font-black transition border border-amber-200 shadow-sm active:scale-95"
                  title="Baixar PDF de Programação"
                >
                  <FileText size={16} /> Baixar Programação
                </button>
                <button 
                  type="button"
                  onClick={() => handleDownloadMaterial(entry.items)}
                  className="flex items-center gap-2 px-3 py-2 bg-slate-50 text-slate-600 hover:bg-slate-100 rounded-md text-xs font-black transition border border-slate-200 shadow-sm active:scale-95"
                  title="Baixar PDF de Matéria-Prima"
                >
                  <Package size={16} /> Baixar Matéria-Prima
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default HistoryTab;
