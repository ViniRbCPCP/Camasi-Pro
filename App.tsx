import React, { useState, useEffect } from 'react';
import { Layout, Database, ClipboardList, History, Package, Download, Trash2, Edit3, Plus, ChevronDown, ChevronUp, FileText, Info, Scissors } from 'lucide-react';
import * as XLSX from 'xlsx';
import { ComponentMaster, BOMItem, StockItem, ProgrammingItem } from './types';
import ComponentDBTab from './components/ComponentDBTab';
import ProgrammingTab from './components/ProgrammingTab';
import HistoryTab from './components/HistoryTab';
import SolverTab from './components/SolverTab';

const LOGO_URL = "https://lh3.googleusercontent.com/d/1eKGfnhvBBCoNc1t-HNLFxjpZFV00XL4g";

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'db' | 'prog' | 'hist' | 'solver'>('prog');
  const [loading, setLoading] = useState(true); // NOVO: Para esperar o banco responder
  
  const [componentMasterList, setComponentMasterList] = useState<ComponentMaster[]>([]);
  const [bomData, setBomData] = useState<BOMItem[]>([]);
  const [stockData, setStockData] = useState<StockItem[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [progCounter, setProgCounter] = useState<number>(0);

  // --- LOGICA DE CONEXÃO COM O BANCO NEON ---
  
  // 1. Carregar dados do banco assim que o site abrir
  useEffect(() => {
    async function loadFromNeon() {
      try {
        const res = await fetch('/.netlify/functions/database');
        const data = await res.json();
        
        data.forEach((row: any) => {
          const content = JSON.parse(row.content);
          if (row.id === 'camasi_master_db') setComponentMasterList(content);
          if (row.id === 'camasi_bom_data') setBomData(content);
          if (row.id === 'camasi_stock_data') setStockData(content);
          if (row.id === 'camasi_history') setHistory(content);
          if (row.id === 'camasi_prog_counter') setProgCounter(content);
        });
      } catch (e) {
        console.error("Sem dados no banco ainda, usando vazio.");
      } finally {
        setLoading(false);
      }
    }
    loadFromNeon();
  }, []);

  // 2. Função para salvar qualquer mudança no banco
  const saveToNeon = async (id: string, content: any) => {
    try {
      await fetch('/.netlify/functions/database', {
        method: 'POST',
        body: JSON.stringify({ id, content: JSON.stringify(content) })
      });
    } catch (e) {
      console.error("Erro ao salvar no Neon:", e);
    }
  };

  // --- FIM DA LOGICA DO BANCO ---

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
    saveToNeon('camasi_bom_data', mapped); // SALVA NO NEON
  };

  const handleImportStock = (data: any[]) => {
    const mapped = data.map(item => ({
      codigo: String(item["Codigo"] || ""),
      descricao: String(item["Descrição"] || ""),
      almoxarifadoProcessada: Number(item["ALMOXARIFADO MATÉRIA PRIMA PROCESSADA"] || 0),
      almoxarifadoGalpao: Number(item["ALMOXARIFADO GALPÃO BOBINA"] || 0)
    }));
    setStockData(mapped);
    saveToNeon('camasi_stock_data', mapped); // SALVA NO NEON
  };

  const handleImportMaster = (data: ComponentMaster[]) => {
    setComponentMasterList(data);
    saveToNeon('camasi_master_db', data); // SALVA NO NEON
  };

  const saveToHistory = (programming: ProgrammingItem[]) => {
    const newCount = progCounter + 1;
    const entry = {
      id: Date.now(),
      sessionNumber: newCount,
      date: new Date().toLocaleString(),
      items: programming
    };
    const newHistory = [entry, ...history];
    
    setProgCounter(newCount);
    setHistory(newHistory);
    
    saveToNeon('camasi_prog_counter', newCount); // SALVA NO NEON
    saveToNeon('camasi_history', newHistory);    // SALVA NO NEON
  };

  // Tela de carregamento bonitinha
  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#001b3d] text-white">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-amber-500 mb-4"></div>
        <p className="text-lg font-medium">Conectando ao banco Neon...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-sans text-slate-900">
      <header className="bg-[#001b3d] text-white p-4 shadow-lg flex justify-between items-center sticky top-0 z-[100]">
        <div className="flex items-center gap-6">
          <img src={LOGO_URL} alt="Só Aço" className="h-10 object-contain bg-white p-1 rounded" />
          <div className="h-8 w-px bg-slate-700 hidden sm:block"></div>
          <h1 className="text-xl font-bold tracking-tight hidden md:block">Camasi 1000 - Programação</h1>
        </div>
        <nav className="flex gap-1 overflow-x-auto no-scrollbar">
          <button onClick={() => setActiveTab('prog')} className={`flex items-center gap-2 px-4 py-2 rounded-md transition whitespace-nowrap ${activeTab === 'prog' ? 'bg-amber-500 text-slate-900 font-bold shadow-md' : 'hover:bg-slate-800'}`}><ClipboardList size={18} /> Programação</button>
          <button onClick={() => setActiveTab('solver')} className={`flex items-center gap-2 px-4 py-2 rounded-md transition whitespace-nowrap ${activeTab === 'solver' ? 'bg-amber-500 text-slate-900 font-bold shadow-md' : 'hover:bg-slate-800'}`}><Scissors size={18} /> Solver (Slitter)</button>
          <button onClick={() => setActiveTab('db')} className={`flex items-center gap-2 px-4 py-2 rounded-md transition whitespace-nowrap ${activeTab === 'db' ? 'bg-amber-500 text-slate-900 font-bold shadow-md' : 'hover:bg-slate-800'}`}><Database size={18} /> Componentes MP</button>
          <button onClick={() => setActiveTab('hist')} className={`flex items-center gap-2 px-4 py-2 rounded-md transition whitespace-nowrap ${activeTab === 'hist' ? 'bg-amber-500 text-slate-900 font-bold shadow-md' : 'hover:bg-slate-800'}`}><History size={18} /> Histórico</button>
        </nav>
      </header>

      <main className="flex-1 p-6 overflow-auto">
        {activeTab === 'db' && (
          <ComponentDBTab 
            masterList={componentMasterList} 
            setMasterList={(newList) => { setComponentMasterList(newList); saveToNeon('camasi_master_db', newList); }} 
            onImport={handleImportMaster}
          />
        )}
        
        {activeTab === 'prog' && (
          <ProgrammingTab 
            masterList={componentMasterList}
            bomData={bomData}
            stockData={stockData}
            onImportBOM={handleImportBOM}
            onImportStock={handleImportStock}
            onFinish={saveToHistory}
            logoUrl={LOGO_URL}
            currentSessionNumber={progCounter + 1}
          />
        )}

        {activeTab === 'solver' && <SolverTab logoUrl={LOGO_URL} />}

        {activeTab === 'hist' && (
          <HistoryTab 
            history={history} 
            clearHistory={() => {
              if(window.confirm("Isso apagará todo o histórico e resetará o contador. Confirma?")) {
                setHistory([]);
                setProgCounter(0);
                saveToNeon('camasi_history', []);
                saveToNeon('camasi_prog_counter', 0);
              }
            }}
            logoUrl={LOGO_URL}
            masterList={componentMasterList}
            stockData={stockData}
          />
        )}
      </main>

      <footer className="bg-slate-200 p-2 text-xs text-slate-500 flex justify-between px-6 border-t border-slate-300">
        <div>Bases carregadas: BOM ({bomData.length}) | Estoque ({stockData.length}) | Componentes ({componentMasterList.length})</div>
        <div>v1.4.0 Camasi 1000 Pro - Só Aço Branding</div>
      </footer>
    </div>
  );
};

export default App;