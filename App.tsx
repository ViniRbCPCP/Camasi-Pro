import React, { useState, useEffect } from 'react';
import { Layout, Database, ClipboardList, History, Package, Download, Trash2, Edit3, Plus, ChevronDown, ChevronUp, FileText, Info, Scissors } from 'lucide-react';
import * as XLSX from 'xlsx';
import { ComponentMaster, BOMItem, StockItem, ProgrammingItem } from './types';
import ComponentDBTab from './components/ComponentDBTab';
import ProgrammingTab from './components/ProgrammingTab';
import HistoryTab from './components/HistoryTab';
import SolverTab from './components/SolverTab';

const LOGO_URL = "https://lh3.googleusercontent.com";

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'db' | 'prog' | 'hist' | 'solver'>('prog');
  const [componentMasterList, setComponentMasterList] = useState<ComponentMaster[]>([]);
  const [bomData, setBomData] = useState<BOMItem[]>([]);
  const [stockData, setStockData] = useState<StockItem[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [progCounter, setProgCounter] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await fetch('/.netlify/functions/get-data');
      const data = await res.json();
      if (data) {
        setComponentMasterList(data.master || []);
        setBomData(data.bom || []);
        setStockData(data.stock || []);
        setHistory(data.history || []);
        setProgCounter(data.counter || 0);
      }
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  const saveToDatabase = async (key: string, value: any) => {
    try {
      await fetch('/.netlify/functions/save-data', {
        method: 'POST',
        body: JSON.stringify({ key, value }),
      });
    } catch (err) { console.error(err); }
  };

  useEffect(() => { fetchData(); }, []);

  useEffect(() => { if (!loading) saveToDatabase('camasi_master_db', componentMasterList); }, [componentMasterList]);
  useEffect(() => { if (!loading) saveToDatabase('camasi_bom_data', bomData); }, [bomData]);
  useEffect(() => { if (!loading) saveToDatabase('camasi_stock_data', stockData); }, [stockData]);
  useEffect(() => { if (!loading) saveToDatabase('camasi_history', history); }, [history]);
  useEffect(() => { if (!loading) saveToDatabase('camasi_prog_counter', progCounter); }, [progCounter]);

  const handleImportBOM = (data: any[]) => {
    const mapped = data.map(item => ({
      codigoPai: String(item["Código do produto PAI"] || ""),
      descricaoPai: String(item["Descrição do produto PAI"] || ""),
      codigoProduto: String(item["Código do produto"] || ""),
      descricaoProduto: String(item["Descrição do produto"] || ""),
      qtdeUtilizada: Number(item["Qtde utilizada"] || 0),
      pdVendido: Number(item["PD produto PAI"] || 0),
      vmVendaMedia: Number(item["VM produto PAI"] || 0),
      estoquePA: Number(item["Estoque PA produto PAI"] || 0)
    }));
    setBomData(mapped);
  };

  const handleImportStock = (data: any[]) => {
    const mapped = data.map(item => ({
      codigo: String(item["Codigo"] || ""),
      descricao: String(item["Descrição"] || ""),
      almoxarifadoProcessada: Number(item["ALMOXARIFADO MATÉRIA PRIMA PROCESSADA"] || 0),
      almoxarifadoGalpao: Number(item["ALMOXARIFADO GALPÃO BOBINA"] || 0)
    }));
    setStockData(mapped);
  };

  const handleImportMaster = (data: ComponentMaster[]) => setComponentMasterList(data);

  const saveToHistory = (programming: ProgrammingItem[]) => {
    const newCount = progCounter + 1;
    setProgCounter(newCount);
    const entry = { id: Date.now(), sessionNumber: newCount, date: new Date().toLocaleString(), items: programming };
    setHistory(prev => [entry, ...prev]);
  };

  if (loading) return <div className="flex h-screen items-center justify-center bg-[#001b3d] text-white font-bold">Conectando ao Banco Neon...</div>;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-sans text-slate-900">
      <header className="bg-[#001b3d] text-white p-4 shadow-lg flex justify-between items-center sticky top-0 z-[100]">
        <div className="flex items-center gap-6">
          <img src={LOGO_URL} alt="Só Aço" className="h-10 object-contain bg-white p-1 rounded" />
          <h1 className="text-xl font-bold tracking-tight hidden md:block">Camasi 1000 - Programação</h1>
        </div>
        <nav className="flex gap-1 overflow-x-auto no-scrollbar">
          <button onClick={() => setActiveTab('prog')} className={`flex items-center gap-2 px-4 py-2 rounded-md transition whitespace-nowrap ${activeTab === 'prog' ? 'bg-amber-500 text-slate-900 font-bold' : 'hover:bg-slate-800'}`}><ClipboardList size={18} /> Programação</button>
          <button onClick={() => setActiveTab('solver')} className={`flex items-center gap-2 px-4 py-2 rounded-md transition whitespace-nowrap ${activeTab === 'solver' ? 'bg-amber-500 text-slate-900 font-bold' : 'hover:bg-slate-800'}`}><Scissors size={18} /> Solver</button>
          <button onClick={() => setActiveTab('db')} className={`flex items-center gap-2 px-4 py-2 rounded-md transition whitespace-nowrap ${activeTab === 'db' ? 'bg-amber-500 text-slate-900 font-bold' : 'hover:bg-slate-800'}`}><Database size={18} /> Componentes MP</button>
          <button onClick={() => setActiveTab('hist')} className={`flex items-center gap-2 px-4 py-2 rounded-md transition whitespace-nowrap ${activeTab === 'hist' ? 'bg-amber-500 text-slate-900 font-bold' : 'hover:bg-slate-800'}`}><History size={18} /> Histórico</button>
        </nav>
      </header>
      <main className="flex-1 p-6 overflow-auto">
        {activeTab === 'db' && <ComponentDBTab masterList={componentMasterList} setMasterList={setComponentMasterList} onImport={handleImportMaster} />}
        {activeTab === 'prog' && <ProgrammingTab masterList={componentMasterList} bomData={bomData} stockData={stockData} onImportBOM={handleImportBOM} onImportStock={handleImportStock} onFinish={saveToHistory} logoUrl={LOGO_URL} currentSessionNumber={progCounter + 1} />}
        {activeTab === 'solver' && <SolverTab logoUrl={LOGO_URL} />}
        {activeTab === 'hist' && <HistoryTab history={history} clearHistory={() => { if(window.confirm("Zerar histórico?")) { setHistory([]); setProgCounter(0); } }} logoUrl={LOGO_URL} masterList={componentMasterList} stockData={stockData} />}
      </main>
      <footer className="bg-slate-200 p-2 text-xs text-slate-500 flex justify-between px-6 border-t border-slate-300">
        <div>Bases: BOM ({bomData.length}) | Estoque ({stockData.length}) | Componentes ({componentMasterList.length})</div>
        <div className="font-bold text-blue-700">● BANCO DE DADOS ATIVO</div>
      </footer>
    </div>
  );
};

export default App;
