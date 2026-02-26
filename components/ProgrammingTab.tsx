
import React, { useState, useMemo } from 'react';
import { BOMItem, StockItem, ComponentMaster, ProgrammingItem, InventorySectors } from '../types';
import FileImporter from './FileImporter';
// Added ChevronDown to the lucide-react imports
import { Info, Expand, Shrink, FileText, CheckCircle2, Package, Database, TrendingUp, Calculator, ArrowUpDown, Plus, Trash2, X, Settings2, Filter, Search, ChevronDown, RotateCcw } from 'lucide-react';
import { generateProgrammingPDF, generateMaterialPDF } from '../services/pdfService';

interface ProgrammingTabProps {
  masterList: ComponentMaster[];
  bomData: BOMItem[];
  stockData: StockItem[];
  onImportBOM: (data: any[]) => void;
  onImportStock: (data: any[]) => void;
  onFinish: (items: ProgrammingItem[]) => void;
  logoUrl: string;
  currentSessionNumber: number;
}

interface SortConfig {
  field: keyof ProgrammingItem | 'saldoProjetado' | 'cobertura';
  direction: 'asc' | 'desc';
}

interface FilterConfig {
  field: keyof ProgrammingItem;
  value: string;
}

const ProgrammingTab: React.FC<ProgrammingTabProps> = ({ 
  masterList, bomData, stockData, onImportBOM, onImportStock, onFinish, logoUrl, currentSessionNumber 
}) => {
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [showSortModal, setShowSortModal] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showPdfPrintModal, setShowPdfPrintModal] = useState(false);
  const [methodModalItem, setMethodModalItem] = useState<string | null>(null);
  const [isResetConfirming, setIsResetConfirming] = useState(false);
  
  const [sortConfigs, setSortConfigs] = useState<SortConfig[]>([
    { field: 'sequencia', direction: 'asc' }
  ]);

  const [filterConfigs, setFilterConfigs] = useState<FilterConfig[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [programming, setProgramming] = useState<Record<string, Partial<ProgrammingItem>>>(() => {
    const saved = localStorage.getItem('camasi_draft_prog');
    return saved ? JSON.parse(saved) : {};
  });

  const rawConsolidatedList = useMemo(() => {
    if (!bomData || bomData.length === 0 || !masterList || masterList.length === 0) return [];
    
    const groupedMap = new Map<string, ProgrammingItem>();
    
    bomData.forEach(rawItem => {
      const codigoProduto = String(rawItem.codigoProduto || "").trim();
      const master = masterList.find(m => String(m.codigoComponente).trim() === codigoProduto);
      if (!master) return;
      
      const qtdeUtilizada = Number(rawItem.qtdeUtilizada || 0);
      const pdVendido = Number(rawItem.pdVendido || 0);
      const vmVendaMedia = Number(rawItem.vmVendaMedia || 0);
      const estoquePA = Number(rawItem.estoquePA || 0);
      
      const soldQty = pdVendido * qtdeUtilizada;
      const vmQty = vmVendaMedia * qtdeUtilizada;
      const estoquePAComp = estoquePA * qtdeUtilizada;

      if (!groupedMap.has(codigoProduto)) {
        groupedMap.set(codigoProduto, {
          codigoComponente: codigoProduto,
          descricao: master.descSimplificada || String(rawItem.descricaoProduto || ""),
          pesoUnitario: Number(master.pesoUnitario || 0),
          quantidadeVendidoTotal: soldQty,
          vendaMediaTotal: vmQty,
          pesoVendidoTotal: soldQty * Number(master.pesoUnitario || 0),
          estoqueSistema: estoquePAComp,
          inventarioSetores: { corteDobra: 0, solda: 0, pintura: 0, montagem: 0 },
          quantidadeProgramada: 0,
          qtyManual: 0,
          qtyPerfiladeira: 0,
          sequencia: 0,
          observacao: '',
          ordemProducao: '',
          isManual: false,
          pesoProducaoProgramada: 0
        });
      } else {
        const existing = groupedMap.get(codigoProduto)!;
        existing.quantidadeVendidoTotal += soldQty;
        existing.vendaMediaTotal += vmQty;
        existing.pesoVendidoTotal += (soldQty * Number(master.pesoUnitario || 0));
        existing.estoqueSistema += estoquePAComp;
      }
    });

    return Array.from(groupedMap.values()).map(item => ({
      ...item,
      ...(programming[item.codigoComponente] || {})
    }));
  }, [bomData, masterList, programming]);

  const filteredAndSortedList = useMemo(() => {
    let result = rawConsolidatedList.map(item => {
      const prog = programming[item.codigoComponente] || {};
      const totalInv = Number(prog.inventarioSetores?.corteDobra || 0) + 
                       Number(prog.inventarioSetores?.solda || 0) + 
                       Number(prog.inventarioSetores?.pintura || 0) + 
                       Number(prog.inventarioSetores?.montagem || 0);
      const saldoProjetado = (Number(item.estoqueSistema) + totalInv) - Number(item.quantidadeVendidoTotal);
      const cobertura = Number(item.vendaMediaTotal) > 0 ? saldoProjetado / Number(item.vendaMediaTotal) : 0;
      
      return {
        ...item,
        totalInventario: totalInv,
        saldoProjetado,
        cobertura
      };
    });

    // 1. Aplicar Filtro de Busca (Texto livre)
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(item => 
        item.codigoComponente.toLowerCase().includes(term) || 
        item.descricao.toLowerCase().includes(term)
      );
    }

    // 2. Aplicar Filtros Estruturados (Modal)
    filterConfigs.forEach(filter => {
      if (filter.value) {
        result = result.filter(item => {
          const val = String((item as any)[filter.field]).toLowerCase();
          return val.includes(filter.value.toLowerCase());
        });
      }
    });

    // 3. Aplicar Ordenação
    if (sortConfigs.length > 0) {
      result.sort((a, b) => {
        for (const config of sortConfigs) {
          let valA = (a as any)[config.field];
          let valB = (b as any)[config.field];

          // Melhoria 3: Se o campo for sequência e estiver vazio (0 ou undefined), tratar como infinito
          if (config.field === 'sequencia') {
            valA = (valA === 0 || valA === undefined || valA === null) ? Infinity : valA;
            valB = (valB === 0 || valB === undefined || valB === null) ? Infinity : valB;
          }

          if (valA === valB) continue;
          const modifier = config.direction === 'asc' ? 1 : -1;
          
          if (typeof valA === 'number' && typeof valB === 'number') {
            return (valA - valB) * modifier;
          }
          return String(valA).localeCompare(String(valB)) * modifier;
        }
        return 0;
      });
    }
    return result;
  }, [rawConsolidatedList, sortConfigs, filterConfigs, searchTerm, programming]);

  const updateProgrammingItem = (code: string, field: string, value: any) => {
    const currentProg = programming[code] || {};
    const updated = {
      ...programming,
      [code]: { ...currentProg, [field]: value }
    };
    
    if (field === 'qtyManual' || field === 'qtyPerfiladeira') {
      const qm = Number(field === 'qtyManual' ? value : (currentProg.qtyManual || 0));
      const qp = Number(field === 'qtyPerfiladeira' ? value : (currentProg.qtyPerfiladeira || 0));
      const total = qm + qp;
      
      updated[code].quantidadeProgramada = total;
      updated[code].qtyManual = qm;
      updated[code].qtyPerfiladeira = qp;
      
      const item = rawConsolidatedList.find(c => c.codigoComponente === code);
      if (item) {
        updated[code].pesoProducaoProgramada = total * Number(item.pesoUnitario);
      }
    }
    
    if (field === 'quantidadeProgramada') {
      const item = rawConsolidatedList.find(c => c.codigoComponente === code);
      if (item) {
        const total = Number(value);
        updated[code].pesoProducaoProgramada = total * Number(item.pesoUnitario);
        updated[code].qtyPerfiladeira = total;
        updated[code].qtyManual = 0;
        updated[code].quantidadeProgramada = total;
      }
    }
    
    setProgramming(updated);
    localStorage.setItem('camasi_draft_prog', JSON.stringify(updated));
  };

  const updateInventory = (code: string, sector: keyof InventorySectors, value: number) => {
    const current = programming[code]?.inventarioSetores || { corteDobra: 0, solda: 0, pintura: 0, montagem: 0 };
    updateProgrammingItem(code, 'inventarioSetores', { ...current, [sector]: Number(value) });
  };

  const handleImportInventory = (data: any[]) => {
    const updated = { ...programming };
    data.forEach(item => {
      const code = String(item["Código"] || "").trim();
      if (!code) return;
      
      const corteDobra = Number(item["CORTEDOBRA"] || 0);
      const solda = Number(item["SOLDA"] || 0);
      const pintura = Number(item["PINTURA"] || 0);
      const montagem = Number(item["MONTAGEM"] || 0);
      
      if (!updated[code]) {
        updated[code] = {};
      }
      
      updated[code].inventarioSetores = {
        corteDobra,
        solda,
        pintura,
        montagem
      };
    });
    
    setProgramming(updated);
    localStorage.setItem('camasi_draft_prog', JSON.stringify(updated));
    alert("Inventário importado com sucesso!");
  };

  const handleResetProgramming = () => {
    if (!isResetConfirming) {
      setIsResetConfirming(true);
      setTimeout(() => setIsResetConfirming(false), 3000);
      return;
    }
    setProgramming({});
    localStorage.removeItem('camasi_draft_prog');
    setIsResetConfirming(false);
  };

  const toggleExpand = (code: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(code)) newExpanded.delete(code);
    else newExpanded.add(code);
    setExpandedRows(newExpanded);
  };

  const calculateTotalMpStock = (master: ComponentMaster) => {
    const mps = [master.codMpPrincipal, ...master.alternativas];
    let total = 0;
    const breakdown: { code: string, proc: number, gal: number }[] = [];
    mps.forEach(code => {
      const s = stockData.find(st => String(st.codigo).trim() === String(code).trim());
      if (s) {
        total += (Number(s.almoxarifadoProcessada) + Number(s.almoxarifadoGalpao));
        breakdown.push({ code, proc: Number(s.almoxarifadoProcessada), gal: Number(s.almoxarifadoGalpao) });
      }
    });
    return { total, breakdown };
  };

  const handleFinishProgramming = () => {
    const finalProg: ProgrammingItem[] = rawConsolidatedList.map(item => ({
      ...item,
      ...programming[item.codigoComponente]
    }));
    onFinish(finalProg);
    alert(`Programação #${currentSessionNumber} salva no histórico!`);
  };

  const handlePrintProgrammingAction = (methodFilter: 'all' | 'manual' | 'perfiladeira') => {
    let finalProg = filteredAndSortedList
      .filter(p => (Number(p.quantidadeProgramada) || 0) > 0);

    if (methodFilter === 'manual') {
      finalProg = finalProg.filter(p => (p.qtyManual || 0) > 0);
    } else if (methodFilter === 'perfiladeira') {
      finalProg = finalProg.filter(p => (p.qtyPerfiladeira || 0) > 0);
    }

    const progItems = finalProg.map(p => p as unknown as ProgrammingItem);
    generateProgrammingPDF(progItems, logoUrl, currentSessionNumber, methodFilter);
    setShowPdfPrintModal(false);
  };

  const handlePrintMaterial = () => {
    const finalProg = filteredAndSortedList
      .filter(p => (Number(p.quantidadeProgramada) || 0) > 0 || Number(p.quantidadeVendidoTotal) > 0)
      .map(p => p as unknown as ProgrammingItem);
    generateMaterialPDF(finalProg, masterList, stockData, logoUrl);
  };

  const availableFields: { label: string, value: keyof ProgrammingItem | 'saldoProjetado' | 'cobertura' }[] = [
    { label: 'Sequência', value: 'sequencia' },
    { label: 'Código Componente', value: 'codigoComponente' },
    { label: 'Descrição', value: 'descricao' },
    { label: 'Vendido', value: 'quantidadeVendidoTotal' },
    { label: 'VM Total', value: 'vendaMediaTotal' },
    { label: 'Saldo Projetado', value: 'saldoProjetado' as any },
    { label: 'Cobertura', value: 'cobertura' as any },
    { label: 'Qtd Programada', value: 'quantidadeProgramada' },
    { label: 'Peso Produção', value: 'pesoProducaoProgramada' }
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <FileImporter 
          label="1. Importar Matéria-prima (BOM + Vendas)" 
          templateType="bom"
          onDataLoaded={onImportBOM}
          requiredHeaders={["Código do produto PAI", "Descrição do produto PAI", "Código do produto", "Descrição do produto", "Qtde utilizada", "PD produto PAI", "VM produto PAI", "Estoque PA produto PAI"]}
        />
        <FileImporter 
          label="2. Importar Saldo de Estoque Bobinas" 
          templateType="stock"
          onDataLoaded={onImportStock}
          requiredHeaders={["Codigo", "ALMOXARIFADO MATÉRIA PRIMA PROCESSADA", "ALMOXARIFADO GALPÃO BOBINA"]}
        />
        <FileImporter 
          label="3. Importar Inventário Setores" 
          templateType="inventory"
          onDataLoaded={handleImportInventory}
          requiredHeaders={["Código", "CORTEDOBRA", "SOLDA", "PINTURA", "MONTAGEM"]}
        />
        <div className="bg-white p-4 border rounded-lg shadow-sm flex flex-col justify-between">
          <label className="text-sm font-semibold text-slate-700">Ações de Documentação</label>
          <div className="flex gap-2">
            <button onClick={() => setShowPdfPrintModal(true)} className="flex-1 bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold py-2 rounded-md flex items-center justify-center gap-2 transition text-sm shadow-sm active:scale-95">
              <FileText size={16} /> PDF Programação
            </button>
            <button onClick={handlePrintMaterial} className="flex-1 bg-slate-700 hover:bg-slate-800 text-white font-bold py-2 rounded-md flex items-center justify-center gap-2 transition text-sm shadow-sm active:scale-95">
              <Package size={16} /> PDF Matéria-Prima
            </button>
          </div>
          <button onClick={handleFinishProgramming} className="w-full mt-2 border border-amber-500 text-amber-600 font-bold py-1.5 rounded-md hover:bg-amber-50 transition text-sm flex items-center justify-center gap-2 shadow-sm active:scale-95">
            <CheckCircle2 size={16} /> Finalizar Sessão #{currentSessionNumber}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 bg-slate-50 border-b flex flex-wrap justify-between items-center gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-bold text-slate-700">Lista de Itens para Programação</h2>
            
            <div className="flex gap-1">
              <button 
                onClick={() => setShowSortModal(true)}
                className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-600 hover:bg-slate-100 transition shadow-sm"
              >
                <ArrowUpDown size={14} /> Classificação
              </button>
              <button 
                onClick={() => setShowFilterModal(true)}
                className={`flex items-center gap-2 px-3 py-1.5 border rounded text-xs font-bold transition shadow-sm ${filterConfigs.length > 0 ? 'bg-amber-100 border-amber-300 text-amber-700' : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'}`}
              >
                <Filter size={14} /> Filtros {filterConfigs.length > 0 && `(${filterConfigs.length})`}
              </button>
              <button 
                onClick={handleResetProgramming}
                className={`flex items-center gap-2 px-3 py-1.5 border rounded text-xs font-bold transition shadow-sm ${isResetConfirming ? 'bg-red-500 border-red-600 text-white animate-pulse' : 'bg-white border-slate-300 text-red-600 hover:bg-red-50'}`}
                title={isResetConfirming ? "Clique novamente para confirmar o reset" : "Resetar todos os dados da programação"}
              >
                <RotateCcw size={14} className={isResetConfirming ? 'animate-spin' : ''} />
                {isResetConfirming ? 'Confirmar Reset?' : 'Resetar'}
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
              <input 
                type="text"
                placeholder="Busca rápida..."
                className="pl-8 pr-3 py-1.5 border border-slate-300 rounded-md text-xs bg-white outline-amber-500 w-48 font-medium"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 bg-slate-200 px-2 py-1 rounded uppercase font-bold tracking-wider">Sessão Atual #{currentSessionNumber}</span>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[70vh]">
          {filteredAndSortedList.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-4">
               <Info size={48} className="text-slate-200" />
               <p className="font-medium">Nenhum dado encontrado com os filtros aplicados.</p>
            </div>
          ) : (
            <table className="w-full text-[11px] border-collapse">
              <thead className="sticky top-0 z-[50] bg-slate-100 shadow-sm">
                <tr className="text-slate-600 border-b">
                  <th className="px-2 py-3 text-left w-8 bg-slate-100">Exp.</th>
                  <th className="px-2 py-3 text-left w-20 bg-slate-100">Seq.</th>
                  <th className="px-2 py-3 text-left bg-slate-100">Código / Descrição</th>
                  <th className="px-2 py-3 text-center bg-slate-100">Peso</th>
                  <th className="px-2 py-3 text-center bg-slate-100">Vend.</th>
                  <th className="px-2 py-3 text-center bg-slate-100">VM</th>
                  <th className="px-2 py-3 text-center bg-slate-100">Peso Venda</th>
                  <th className="px-2 py-3 text-center bg-slate-100">Estoque Comp.</th>
                  <th className="px-2 py-3 text-center bg-slate-100">Saldo MP</th>
                  <th className="px-2 py-3 text-center bg-slate-100">Inv.</th>
                  <th className="px-2 py-3 text-center bg-slate-100">S. Proj.</th>
                  <th className="px-2 py-3 text-center bg-slate-100">Cobert.</th>
                  <th className="px-2 py-3 text-center w-16 bg-slate-100">Qtd Total</th>
                  <th className="px-2 py-3 text-center bg-slate-100">P. Prg.</th>
                  <th className="px-2 py-3 text-center w-20 bg-slate-100">O.P.</th>
                  <th className="px-2 py-3 text-center bg-slate-100">Método Fab.</th>
                  <th className="px-2 py-3 text-left bg-slate-100">Obs.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAndSortedList.map(item => {
                  const prog = programming[item.codigoComponente] || {};
                  const master = masterList.find(m => String(m.codigoComponente).trim() === String(item.codigoComponente).trim());
                  const isExpanded = expandedRows.has(item.codigoComponente);
                  const mpStockInfo = master ? calculateTotalMpStock(master) : { total: 0, breakdown: [] };
                  const totalInv = Number((item as any).totalInventario || 0);
                  const saldoProjetado = Number((item as any).saldoProjetado || 0);
                  const cobertura = Number((item as any).cobertura || 0);

                  const qm = Number(prog.qtyManual || 0);
                  const qp = Number(prog.qtyPerfiladeira || 0);
                  const qTotal = qm + qp;

                  return (
                    <React.Fragment key={item.codigoComponente}>
                      <tr className="hover:bg-amber-50/30 transition group">
                        <td className="px-2 py-2 text-center">
                          <button onClick={() => toggleExpand(item.codigoComponente)}>
                            {isExpanded ? <Shrink size={14} className="text-slate-400" /> : <Expand size={14} className="text-slate-400" />}
                          </button>
                        </td>
                        <td className="px-2 py-2">
                          <input 
                            type="number" 
                            className="w-16 p-1.5 border border-slate-300 rounded text-center bg-amber-50 font-bold text-slate-900 shadow-inner" 
                            value={prog.sequencia || ''}
                            onChange={e => updateProgrammingItem(item.codigoComponente, 'sequencia', Number(e.target.value))}
                          />
                        </td>
                        <td className="px-2 py-2 min-w-[140px]">
                          <div className="font-bold text-slate-900">
                            {item.descricao}
                          </div>
                          <div className="text-slate-500 text-[9px] flex items-center gap-1">
                            {item.codigoComponente}
                            <div className="relative group/tooltip inline-block">
                               <Info size={10} className="text-blue-400 cursor-help" />
                               <div className="hidden group-hover/tooltip:block absolute left-full ml-2 top-0 z-50 w-64 bg-slate-800 text-white p-2 rounded shadow-xl border border-slate-700 text-[10px]">
                                  <p className="font-bold border-b border-slate-600 mb-1 pb-0.5">MP Principal:</p>
                                  <p className="text-amber-400 font-bold">{master?.codMpPrincipal}</p>
                                  <p className="text-slate-400 italic mb-1">{master?.descMpPrincipal}</p>
                                  <p className="font-bold border-b border-slate-600 mb-1 mt-2 pb-0.5">Alternativas:</p>
                                  <p className="text-slate-300">{master?.alternativas.join(', ') || 'Nenhuma alternativa cadastrada'}</p>
                               </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-2 text-center">{Number(item.pesoUnitario).toFixed(3)}</td>
                        <td className="px-2 py-2 text-center text-red-600 font-bold">{item.quantidadeVendidoTotal}</td>
                        <td className="px-2 py-2 text-center text-blue-600">{Number(item.vendaMediaTotal).toFixed(1)}</td>
                        <td className="px-2 py-2 text-center">{Number(item.pesoVendidoTotal).toFixed(1)}</td>
                        <td className="px-2 py-2 text-center text-slate-500">{item.estoqueSistema}</td>
                        <td className="px-2 py-2 text-center">
                          <div className="group/stock relative inline-block cursor-help bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-bold border border-blue-100">
                            {mpStockInfo.total.toFixed(1)}
                            <div className="hidden group-hover/stock:block absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 bg-white border border-slate-300 p-2 rounded shadow-lg text-slate-800 z-50">
                               <p className="font-bold text-[10px] border-b mb-1 flex items-center gap-1"><Database size={12} /> Detalhe Saldo Bobinas</p>
                               <div className="space-y-1 max-h-40 overflow-y-auto pr-1 text-left">
                                 {mpStockInfo.breakdown.map((b, idx) => (
                                   <div key={idx} className="text-[9px] bg-slate-50 p-1 rounded border border-slate-100">
                                     <div className="font-bold text-blue-600">{b.code} {idx === 0 ? '(Principal)' : '(Alt)'}</div>
                                     <div className="flex justify-between"><span>Processada:</span> <span className="font-bold">{b.proc.toFixed(1)}kg</span></div>
                                     <div className="flex justify-between"><span>Galpão:</span> <span className="font-bold">{b.gal.toFixed(1)}kg</span></div>
                                   </div>
                                 ))}
                                 {mpStockInfo.breakdown.length === 0 && <p className="text-[9px] text-slate-400 italic">Nenhum estoque encontrado para as MPs vinculadas.</p>}
                               </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-2 text-center font-bold text-green-600">{totalInv}</td>
                        <td className={`px-2 py-2 text-center font-black ${saldoProjetado < 0 ? 'text-red-500' : 'text-indigo-700'}`}>
                          {saldoProjetado.toFixed(0)}
                        </td>
                        <td className="px-2 py-2 text-center font-bold text-indigo-500 bg-indigo-50/30">
                          {cobertura.toFixed(2)}
                        </td>
                        <td className="px-2 py-2 text-center">
                          <input 
                            type="number" 
                            readOnly
                            className="w-full p-1 border border-slate-200 rounded text-center font-black bg-white text-indigo-700 shadow-inner" 
                            value={qTotal}
                          />
                        </td>
                        <td className="px-2 py-2 text-center font-bold">{(prog.pesoProducaoProgramada || 0).toFixed(1)}</td>
                        <td className="px-2 py-2">
                          <input 
                            className="w-full p-1 border border-slate-300 rounded bg-amber-50 text-slate-900 text-[9px]" 
                            placeholder="O.P." 
                            value={prog.ordemProducao || ''}
                            onChange={e => updateProgrammingItem(item.codigoComponente, 'ordemProducao', e.target.value)}
                          />
                        </td>
                        <td className="px-2 py-2 text-center">
                          <button 
                            onClick={() => setMethodModalItem(item.codigoComponente)}
                            className={`flex items-center justify-center gap-1 w-full p-1.5 border rounded text-[9px] font-bold transition ${ (qm > 0 || qp > 0) ? 'bg-indigo-600 text-white border-indigo-700' : 'bg-white text-slate-400 border-slate-300'}`}
                          >
                            <Settings2 size={12} />
                            {qm > 0 && qp > 0 ? 'Híbrido' : qm > 0 ? 'Manual' : qp > 0 ? 'Perf.' : 'Config.'}
                          </button>
                        </td>
                        <td className="px-2 py-2">
                          <input 
                            className="w-full p-1 border border-slate-300 rounded bg-amber-50 text-slate-900 text-[9px]" 
                            placeholder="..."
                            value={prog.observacao || ''}
                            onChange={e => updateProgrammingItem(item.codigoComponente, 'observacao', e.target.value)}
                          />
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-slate-50 border-x border-slate-200">
                          <td colSpan={17} className="px-6 py-3">
                            <div className="flex gap-6 items-start">
                               <div className="grid grid-cols-2 gap-x-3 gap-y-2 bg-white p-3 rounded border border-slate-300 shadow-sm">
                                <h4 className="col-span-2 font-bold text-slate-700 mb-1 flex items-center gap-1"><Calculator size={12} /> Inventário</h4>
                                {['corteDobra', 'solda', 'pintura', 'montagem'].map((sector) => (
                                  <div key={sector} className="flex flex-col text-left">
                                    <label className="text-[9px] uppercase text-slate-400 font-bold">{sector}</label>
                                    <input 
                                      type="number" className="border border-slate-300 p-1 rounded w-16 bg-amber-50 text-slate-900 font-bold"
                                      value={(prog.inventarioSetores as any)?.[sector] || 0}
                                      onChange={e => updateInventory(item.codigoComponente, sector as any, Number(e.target.value))}
                                    />
                                  </div>
                                ))}
                              </div>
                              <div className="bg-white p-3 rounded border border-slate-300 shadow-sm space-y-2 flex-1 max-w-xs text-left">
                                <h4 className="font-bold text-slate-700 flex items-center gap-1"><TrendingUp size={12} /> Medidas Adicionais</h4>
                                <div className="grid grid-cols-2 gap-2">
                                  <input placeholder="Med. 1" className="border border-slate-300 p-1 rounded text-[10px] bg-amber-50 text-slate-900" value={prog.medida1 || ''} onChange={e => updateProgrammingItem(item.codigoComponente, 'medida1', e.target.value)} />
                                  <input placeholder="Med. 2" className="border border-slate-300 p-1 rounded text-[10px] bg-amber-50 text-slate-900" value={prog.medida2 || ''} onChange={e => updateProgrammingItem(item.codigoComponente, 'medida2', e.target.value)} />
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* MODAL: Tipo de Impressão PDF */}
      {showPdfPrintModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[250] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="bg-amber-500 p-5 text-slate-900 flex justify-between items-center">
              <h3 className="font-black flex items-center gap-2 text-lg"><FileText size={20} /> Filtrar Impressão</h3>
              <button onClick={() => setShowPdfPrintModal(false)} className="hover:bg-black/10 p-1 rounded-full"><X size={24} /></button>
            </div>
            <div className="p-6 space-y-3">
              <p className="text-sm font-bold text-slate-600 mb-4">Escolha o que deseja imprimir nesta programação:</p>
              <button onClick={() => handlePrintProgrammingAction('all')} className="w-full p-4 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold flex items-center justify-between group transition">
                 Tudo (Híbrido) <ChevronDown className="opacity-0 group-hover:opacity-100" />
              </button>
              <button onClick={() => handlePrintProgrammingAction('perfiladeira')} className="w-full p-4 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl font-bold flex items-center justify-between group transition">
                 Apenas Perfiladeira <ChevronDown className="opacity-0 group-hover:opacity-100" />
              </button>
              <button onClick={() => handlePrintProgrammingAction('manual')} className="w-full p-4 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-xl font-bold flex items-center justify-between group transition">
                 Apenas Manual <ChevronDown className="opacity-0 group-hover:opacity-100" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Advanced Sort Modal */}
      {showSortModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="bg-[#001b3d] p-4 text-white flex justify-between items-center">
              <h3 className="font-bold flex items-center gap-2"><ArrowUpDown size={18} /> Classificação Avançada</h3>
              <button onClick={() => setShowSortModal(false)} className="hover:bg-white/10 p-1 rounded transition"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-3">
                {sortConfigs.map((config, idx) => (
                  <div key={idx} className="flex gap-2 items-end bg-slate-50 p-3 rounded-lg border border-slate-200 relative group">
                    <div className="flex-1 space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase">{idx === 0 ? 'Ordenar por' : 'E depois por'}</label>
                      <select 
                        className="w-full p-2 border border-slate-300 rounded text-sm bg-white"
                        value={config.field}
                        onChange={e => {
                          const newConfigs = [...sortConfigs];
                          newConfigs[idx].field = e.target.value as any;
                          setSortConfigs(newConfigs);
                        }}
                      >
                        {availableFields.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                      </select>
                    </div>
                    <div className="w-32 space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase">Ordem</label>
                      <select 
                        className="w-full p-2 border border-slate-300 rounded text-sm bg-white"
                        value={config.direction}
                        onChange={e => {
                          const newConfigs = [...sortConfigs];
                          newConfigs[idx].direction = e.target.value as any;
                          setSortConfigs(newConfigs);
                        }}
                      >
                        <option value="asc">Crescente</option>
                        <option value="desc">Decrescente</option>
                      </select>
                    </div>
                    <button 
                      onClick={() => setSortConfigs(prev => prev.filter((_, i) => i !== idx))}
                      className="p-2 text-slate-300 hover:text-red-500 transition mb-0.5 active:scale-90"
                    >
                      <Trash2 size={18} className="pointer-events-none" />
                    </button>
                  </div>
                ))}
              </div>
              <button 
                onClick={() => setSortConfigs(prev => [...prev, { field: 'codigoComponente', direction: 'asc' }])}
                className="w-full py-2 border-2 border-dashed border-slate-300 rounded-lg text-slate-500 text-sm font-bold hover:bg-slate-50 flex items-center justify-center gap-2 transition"
              >
                <Plus size={16} /> Adicionar Nível
              </button>
            </div>
            <div className="bg-slate-50 p-4 border-t flex gap-3">
              <button 
                onClick={() => { setSortConfigs([]); setShowSortModal(false); }}
                className="flex-1 py-2 text-slate-600 font-bold text-sm"
              >
                Limpar
              </button>
              <button 
                onClick={() => setShowSortModal(false)}
                className="flex-[2] bg-amber-500 hover:bg-amber-600 text-slate-900 font-black py-2 rounded-lg shadow-lg shadow-amber-500/20 transition transform active:scale-95"
              >
                Aplicar Ordenação
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filtros Modal */}
      {showFilterModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="bg-slate-700 p-4 text-white flex justify-between items-center">
              <h3 className="font-bold flex items-center gap-2"><Filter size={18} /> Filtros de Tabela</h3>
              <button onClick={() => setShowFilterModal(false)} className="hover:bg-white/10 p-1 rounded transition"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              {filterConfigs.map((config, idx) => (
                <div key={idx} className="flex gap-2 items-end bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div className="flex-1 space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Campo</label>
                    <select 
                      className="w-full p-2 border border-slate-300 rounded text-sm bg-white"
                      value={config.field}
                      onChange={e => {
                        const newFilters = [...filterConfigs];
                        newFilters[idx].field = e.target.value as any;
                        setFilterConfigs(newFilters);
                      }}
                    >
                      {availableFields.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                  </div>
                  <div className="flex-[2] space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Contém</label>
                    <input 
                      className="w-full p-2 border border-slate-300 rounded text-sm bg-white"
                      value={config.value}
                      onChange={e => {
                        const newFilters = [...filterConfigs];
                        newFilters[idx].value = e.target.value;
                        setFilterConfigs(newFilters);
                      }}
                    />
                  </div>
                  <button 
                    onClick={() => setFilterConfigs(prev => prev.filter((_, i) => i !== idx))}
                    className="p-2 text-red-500 hover:bg-red-50 rounded"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
              <button 
                onClick={() => setFilterConfigs(prev => [...prev, { field: 'codigoComponente', value: '' }])}
                className="w-full py-2 border-2 border-dashed border-slate-300 rounded-lg text-slate-500 text-sm font-bold hover:bg-slate-50 flex items-center justify-center gap-2 transition"
              >
                <Plus size={16} /> Adicionar Filtro
              </button>
            </div>
            <div className="bg-slate-50 p-4 border-t flex gap-3">
              <button 
                onClick={() => { setFilterConfigs([]); setShowFilterModal(false); }}
                className="flex-1 py-2 text-slate-600 font-bold text-sm"
              >
                Limpar Tudo
              </button>
              <button 
                onClick={() => setShowFilterModal(false)}
                className="flex-[2] bg-slate-800 text-white font-black py-2 rounded-lg shadow-lg transition transform active:scale-95"
              >
                Aplicar Filtros
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manufacturing Method Modal */}
      {methodModalItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[200] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-300">
            <div className="bg-indigo-700 p-5 text-white flex justify-between items-center">
              <div>
                <h3 className="font-bold flex items-center gap-2 text-lg"><Settings2 size={20} /> Método de Fabricação</h3>
                <p className="text-indigo-200 text-xs">Item: {methodModalItem}</p>
              </div>
              <button onClick={() => setMethodModalItem(null)} className="hover:bg-white/10 p-2 rounded-full transition"><X size={24} /></button>
            </div>
            <div className="p-8 space-y-8">
              <div className="space-y-6">
                <div className="flex items-center justify-between bg-slate-50 p-4 rounded-xl border border-slate-200 shadow-inner">
                  <div className="space-y-1">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-widest">Qtd Perfiladeira</label>
                    <p className="text-[10px] text-slate-400">Produção automática</p>
                  </div>
                  <input 
                    type="number" 
                    className="w-24 p-3 border-2 border-slate-300 rounded-lg text-center font-black text-slate-900 focus:border-indigo-500 outline-none text-lg"
                    value={programming[methodModalItem]?.qtyPerfiladeira || 0}
                    onChange={e => updateProgrammingItem(methodModalItem, 'qtyPerfiladeira', e.target.value)}
                  />
                </div>
                
                <div className="flex items-center justify-between bg-slate-50 p-4 rounded-xl border border-slate-200 shadow-inner">
                  <div className="space-y-1">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-widest">Qtd Manual</label>
                    <p className="text-[10px] text-slate-400">Produção externa/manual</p>
                  </div>
                  <input 
                    type="number" 
                    className="w-24 p-3 border-2 border-slate-300 rounded-lg text-center font-black text-slate-900 focus:border-indigo-500 outline-none text-lg"
                    value={programming[methodModalItem]?.qtyManual || 0}
                    onChange={e => updateProgrammingItem(methodModalItem, 'qtyManual', e.target.value)}
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <div className="flex justify-between items-center px-2">
                  <span className="text-slate-500 font-bold">TOTAL PROGRAMADO:</span>
                  <span className="text-2xl font-black text-indigo-700">
                    {Number(programming[methodModalItem]?.qtyPerfiladeira || 0) + Number(programming[methodModalItem]?.qtyManual || 0)}
                  </span>
                </div>
              </div>
              
              <button 
                onClick={() => setMethodModalItem(null)}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black py-4 rounded-xl shadow-lg shadow-indigo-200 transition transform active:scale-95"
              >
                Confirmar Configuração
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProgrammingTab;
