
import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Trash2, AlertTriangle, CheckCircle, Scale, Maximize2, Hash, FileText, Save, Download, History as HistoryIcon, ClipboardCopy, AlertCircle } from 'lucide-react';
import { generateSlitterPDF } from '../services/pdfService';

interface StripRow {
  id: string;
  quantity: number;
  width: number;
}

interface SolverHistoryEntry {
  id: number;
  date: string;
  params: {
    espessura: number;
    larguraMae: number;
    larguraFaca: number;
    pesoTotal: number;
  };
  strips: StripRow[];
  results: {
    stripsTotalWidth: number;
    scrapWidth: number;
    efficiency: number;
    weightUsed: number;
    weightScrap: number;
    isViable: boolean;
    weightPerMm: number;
  };
}

interface SolverTabProps {
  logoUrl: string;
}

const SolverTab: React.FC<SolverTabProps> = ({ logoUrl }) => {
  const [espessura, setEspessura] = useState<number>(0.40);
  const [larguraMae, setLarguraMae] = useState<number>(1200);
  const [larguraFaca, setLarguraFaca] = useState<number>(10);
  const [pesoTotal, setPesoTotal] = useState<number>(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmHistId, setConfirmHistId] = useState<number | null>(null);

  const [strips, setStrips] = useState<StripRow[]>([
    { id: '1', quantity: 1, width: 325 },
    { id: '2', quantity: 1, width: 375 },
    { id: '3', quantity: 1, width: 475 },
  ]);

  const [solverHistory, setSolverHistory] = useState<SolverHistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem('camasi_solver_history');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  useEffect(() => {
    localStorage.setItem('camasi_solver_history', JSON.stringify(solverHistory));
  }, [solverHistory]);

  const addRow = () => {
    setStrips([...strips, { id: Date.now().toString(), quantity: 1, width: 0 }]);
  };

  const removeRow = (id: string) => {
    if (confirmDeleteId === id) {
      setStrips(prev => prev.filter(s => s.id !== id));
      setConfirmDeleteId(null);
    } else {
      setConfirmDeleteId(id);
      setTimeout(() => setConfirmDeleteId(null), 3000);
    }
  };

  const updateRow = (id: string, field: keyof StripRow, value: number) => {
    setStrips(strips.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const results = useMemo(() => {
    const stripsTotalWidth = strips.reduce((acc, curr) => acc + (curr.quantity * curr.width), 0);
    const totalConsumedWidth = stripsTotalWidth + larguraFaca;
    const scrapWidth = larguraMae - totalConsumedWidth;
    const isViable = scrapWidth >= 0;
    
    const weightPerMm = larguraMae > 0 ? (pesoTotal / larguraMae) : 0;
    const weightUsed = stripsTotalWidth * weightPerMm;
    const weightScrap = (larguraMae - stripsTotalWidth) * weightPerMm;
    
    const efficiency = larguraMae > 0 ? (stripsTotalWidth / larguraMae) * 100 : 0;

    return {
      stripsTotalWidth,
      totalConsumedWidth,
      scrapWidth,
      isViable,
      weightUsed,
      weightScrap,
      efficiency,
      weightPerMm
    };
  }, [larguraMae, larguraFaca, pesoTotal, strips]);

  const handlePrint = () => {
    generateSlitterPDF(
      strips, 
      { esp: espessura, larg: larguraMae, faca: larguraFaca, peso: pesoTotal },
      results,
      logoUrl 
    );
  };

  const handleSavePlan = () => {
    if (strips.length === 0 || strips.some(s => s.width <= 0)) {
      alert("Por favor, adicione fitas válidas antes de salvar.");
      return;
    }

    const newEntry: SolverHistoryEntry = {
      id: Date.now(),
      date: new Date().toLocaleString(),
      params: { espessura, larguraMae, larguraFaca, pesoTotal },
      strips: [...strips],
      results: { ...results }
    };

    setSolverHistory(prev => [newEntry, ...prev]);
    alert("Plano de corte salvo no histórico!");
  };

  const copyToClipboard = (entry: SolverHistoryEntry) => {
    const espStr = entry.params.espessura.toFixed(2).replace('.', ',');
    const header = `Bobina Mãe: ${espStr}x${entry.params.larguraMae}mm`;
    const stripsStr = entry.strips.map(s => `${s.quantity} fita ${espStr}x${s.width}mm`).join(' // ');
    const fullString = `${header} // ${stripsStr}`;
    
    navigator.clipboard.writeText(fullString).then(() => {
      alert("Plano de corte copiado para a área de transferência!");
    });
  };

  const deleteHistoryEntry = (id: number) => {
    if (confirmHistId === id) {
      setSolverHistory(prev => prev.filter(h => h.id !== id));
      setConfirmHistId(null);
    } else {
      setConfirmHistId(id);
      setTimeout(() => setConfirmHistId(null), 3000);
    }
  };

  const downloadHistoryPDF = (entry: SolverHistoryEntry) => {
    generateSlitterPDF(
      entry.strips,
      { 
        esp: entry.params.espessura, 
        larg: entry.params.larguraMae, 
        faca: entry.params.larguraFaca, 
        peso: entry.params.pesoTotal 
      },
      entry.results,
      logoUrl
    );
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <div className="flex items-center gap-3 mb-2">
        <div className="bg-amber-100 p-2 rounded-lg">
          <Maximize2 className="text-amber-600" size={24} />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Solver de Plano de Corte (Slitter)</h2>
          <p className="text-sm text-slate-500">Otimize o aproveitamento da bobina mãe e calcule sucata.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-4">
          <h3 className="font-bold text-slate-700 flex items-center gap-2 border-b pb-2">
            <Hash size={18} className="text-amber-500" /> Parâmetros da Bobina Mãe
          </h3>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-slate-400">Espessura (mm)</label>
              <input 
                type="number" step="0.01" className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-amber-500 outline-none bg-amber-50 font-medium text-slate-900"
                value={espessura || ''} onChange={e => setEspessura(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-slate-400">Largura Mãe (mm)</label>
              <input 
                type="number" className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-amber-500 outline-none bg-amber-50 font-bold text-slate-900"
                value={larguraMae || ''} onChange={e => setLarguraMae(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-slate-400">Largura Faca (mm)</label>
              <input 
                type="number" className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-amber-500 outline-none bg-amber-50 font-bold text-red-600"
                value={larguraFaca || ''} onChange={e => setLarguraFaca(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-slate-400">Peso Total (kg)</label>
              <input 
                type="number" className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-amber-500 outline-none bg-amber-50 font-bold text-slate-900"
                value={pesoTotal || ''} onChange={e => setPesoTotal(Number(e.target.value))}
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <div className="flex justify-between items-center mb-4 border-b pb-2">
            <h3 className="font-bold text-slate-700 flex items-center gap-2">
              <Plus size={18} className="text-amber-500" /> Montagem das Fitas
            </h3>
            <button 
              type="button"
              onClick={addRow}
              className="bg-amber-50 text-amber-600 hover:bg-amber-100 px-3 py-1 rounded text-xs font-bold flex items-center gap-1 transition border border-amber-200 shadow-sm"
            >
              <Plus size={14} /> Adicionar Fita
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-400 text-[10px] uppercase font-bold text-left border-b">
                  <th className="px-2 py-2">Qtd de Fitas</th>
                  <th className="px-2 py-2">Largura da Fita (mm)</th>
                  <th className="px-2 py-2">Total Largura (mm)</th>
                  <th className="px-2 py-2">Peso Estimado (kg)</th>
                  <th className="px-2 py-2 w-32"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {strips.map(strip => (
                  <tr key={strip.id} className="hover:bg-slate-50 transition">
                    <td className="px-2 py-3">
                      <input 
                        type="number" className="w-20 p-1.5 border border-slate-300 rounded bg-amber-50 font-bold text-slate-900"
                        value={strip.quantity} onChange={e => updateRow(strip.id, 'quantity', Number(e.target.value))}
                      />
                    </td>
                    <td className="px-2 py-3">
                      <input 
                        type="number" className="w-32 p-1.5 border border-slate-300 rounded bg-amber-50 font-bold text-slate-900"
                        value={strip.width || ''} onChange={e => updateRow(strip.id, 'width', Number(e.target.value))}
                      />
                    </td>
                    <td className="px-2 py-3 font-bold text-slate-700">
                      {(strip.quantity * strip.width).toFixed(0)} mm
                    </td>
                    <td className="px-2 py-3 text-slate-600">
                      {((strip.quantity * strip.width) * results.weightPerMm).toFixed(2)} kg
                    </td>
                    <td className="px-2 py-3 text-right">
                      <button 
                        type="button"
                        onPointerDown={(e) => { e.stopPropagation(); removeRow(strip.id); }}
                        className={`min-w-[40px] h-10 px-2 rounded-lg transition-all flex items-center justify-center border-2 ${confirmDeleteId === strip.id ? 'bg-red-600 border-red-700 text-white scale-110' : 'bg-red-50 border-red-100 text-red-500 hover:bg-red-100'}`}
                        title="Remover Fita"
                      >
                        {confirmDeleteId === strip.id ? (
                           <AlertCircle size={18} className="pointer-events-none" />
                        ) : (
                           <Trash2 size={18} className="pointer-events-none" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-xl border-2 shadow-sm ${results.isViable ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
          <div className="flex justify-between items-start mb-2">
            <span className="text-[10px] font-bold uppercase text-slate-500">Status Viabilidade</span>
            {results.isViable ? <CheckCircle className="text-green-500" size={20} /> : <AlertTriangle className="text-red-500" size={20} />}
          </div>
          <div className={`text-2xl font-black ${results.isViable ? 'text-green-700' : 'text-red-700'}`}>
            {results.isViable ? 'OK - DENTRO' : 'EXCEDIDO'}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold uppercase text-slate-400">Sucata Resultante</span>
          <div className="text-2xl font-black text-slate-800">
            {results.scrapWidth.toFixed(0)} mm
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold uppercase text-slate-400">Consumo de Largura</span>
          <div className="text-2xl font-black text-slate-800">
            {results.stripsTotalWidth.toFixed(0)} mm
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold uppercase text-slate-400">Aproveitamento Total</span>
          <div className="text-2xl font-black text-blue-600">
            {results.efficiency.toFixed(1)}%
          </div>
        </div>
      </div>

      <div className="bg-slate-800 text-white p-6 rounded-xl shadow-lg flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="flex items-center gap-4">
          <div className="bg-slate-700 p-3 rounded-full">
            <Scale size={32} className="text-amber-400" />
          </div>
          <div>
            <div className="text-sm text-slate-400 uppercase font-bold tracking-wider">Peso Total Aproveitado</div>
            <div className="text-4xl font-black">{results.weightUsed.toFixed(2)} <span className="text-xl font-normal">kg</span></div>
          </div>
        </div>
        
        <div className="flex gap-4">
          <button 
            type="button"
            onClick={handleSavePlan}
            className="bg-slate-700 hover:bg-slate-600 text-white font-bold px-6 py-3 rounded-lg flex items-center gap-2 transition border border-slate-600 shadow-lg shadow-black/20"
          >
            <Save size={20} /> Salvar Plano
          </button>
          <button 
            type="button"
            onClick={handlePrint}
            className="bg-amber-500 hover:bg-amber-600 text-slate-900 font-black px-6 py-3 rounded-lg flex items-center gap-2 transition shadow-lg shadow-amber-500/20"
          >
            <FileText size={20} /> Imprimir PDF
          </button>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
        <div className="flex items-center gap-2 mb-6 border-b pb-4">
          <HistoryIcon className="text-slate-400" size={20} />
          <h3 className="text-lg font-bold text-slate-700">Histórico de Planos Salvos</h3>
        </div>

        {solverHistory.length === 0 ? (
          <div className="py-12 text-center text-slate-400 italic">Nenhum plano salvo.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-400 text-[10px] uppercase font-bold text-left border-b">
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Medidas Bobina</th>
                  <th className="px-4 py-3">Fitas</th>
                  <th className="px-4 py-3">Aproveitamento</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {solverHistory.map(entry => (
                  <tr key={entry.id} className="hover:bg-slate-50 transition group">
                    <td className="px-4 py-4 text-slate-500 text-xs">{entry.date}</td>
                    <td className="px-4 py-4 font-bold text-slate-700">{entry.params.espessura.toFixed(2)}x{entry.params.larguraMae}mm</td>
                    <td className="px-4 py-4 text-slate-500">{entry.strips.length} fitas</td>
                    <td className="px-4 py-4 font-black text-blue-600">{entry.results.efficiency.toFixed(1)}%</td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex justify-end gap-2 items-center">
                        <button 
                          type="button"
                          onClick={() => copyToClipboard(entry)}
                          className="p-2 text-indigo-600 hover:bg-indigo-50 rounded transition"
                          title="Copiar Texto"
                        >
                          <ClipboardCopy size={18} />
                        </button>
                        <button 
                          type="button"
                          onClick={() => downloadHistoryPDF(entry)}
                          className="p-2 text-amber-600 hover:bg-amber-50 rounded transition"
                          title="Baixar PDF"
                        >
                          <Download size={18} />
                        </button>
                        <button 
                          type="button"
                          onPointerDown={(e) => { e.stopPropagation(); deleteHistoryEntry(entry.id); }}
                          className={`min-w-[40px] h-10 px-2 rounded-lg transition-all flex items-center justify-center border-2 ${confirmHistId === entry.id ? 'bg-red-600 border-red-700 text-white scale-110 shadow-md' : 'bg-red-50 border-red-100 text-red-500 hover:bg-red-100'}`}
                          title="Excluir Plano do Histórico"
                        >
                          {confirmHistId === entry.id ? (
                             <div className="flex items-center gap-1 font-black text-[9px] uppercase">
                               <AlertCircle size={14} /> Excluir?
                             </div>
                          ) : (
                             <Trash2 size={20} className="pointer-events-none" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default SolverTab;
