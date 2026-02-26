
import React, { useState } from 'react';
import { ComponentMaster } from '../types';
import { Plus, Trash2, Search, AlertCircle, Check } from 'lucide-react';
import FileImporter from './FileImporter';

interface ComponentDBTabProps {
  masterList: ComponentMaster[];
  setMasterList: React.Dispatch<React.SetStateAction<ComponentMaster[]>>;
  onImport: (data: any[]) => void;
}

const ComponentDBTab: React.FC<ComponentDBTabProps> = ({ masterList, setMasterList, onImport }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [newComp, setNewComp] = useState<Partial<ComponentMaster>>({
    codigoComponente: '',
    descSimplificada: '',
    maquina: 'Camasi_1000',
    pesoUnitario: 0,
    codMpPrincipal: '',
    descMpPrincipal: '',
    alternativas: []
  });

  const filteredList = masterList.filter(c => 
    c.codigoComponente.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.descSimplificada.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAdd = () => {
    if (!newComp.codigoComponente) return;
    setMasterList(prev => [...prev, newComp as ComponentMaster]);
    setNewComp({
      codigoComponente: '',
      descSimplificada: '',
      maquina: 'Camasi_1000',
      pesoUnitario: 0,
      codMpPrincipal: '',
      descMpPrincipal: '',
      alternativas: []
    });
  };

  const handleDelete = (code: string) => {
    if (confirmDelete === code) {
      setMasterList(prev => prev.filter(c => c.codigoComponente !== code));
      setConfirmDelete(null);
    } else {
      setConfirmDelete(code);
      // Reseta após 3 segundos se não confirmar
      setTimeout(() => setConfirmDelete(null), 3000);
    }
  };

  const handleImportedData = (data: any[]) => {
    const formatted: ComponentMaster[] = data.map(item => ({
      codigoComponente: String(item["Código do componente"] || ""),
      descSimplificada: String(item["Desc Simplificada"] || ""),
      maquina: String(item["Máquina"] || "Camasi_1000"),
      pesoUnitario: typeof item["Peso unitário"] === 'string' 
        ? parseFloat(item["Peso unitário"].replace(',', '.')) 
        : Number(item["Peso unitário"] || 0),
      codMpPrincipal: String(item["Cód_MP_principal"] || ""),
      descMpPrincipal: String(item["Desc_MP_principal"] || ""),
      alternativas: [
        item["Cód_alternativa"], 
        item["Cód_alternativa_2"], 
        item["Cód_alternativa_3"], 
        item["Cód_alternativa_4"], 
        item["Cód_alternativa_5"], 
        item["Cód_alternativa_6"], 
        item["Cód_alternativa_7"], 
        item["Cód_alternativa_8"]
      ].filter(a => a && a !== "-" && String(a).trim() !== "")
    }));
    setMasterList(formatted);
  };

  const componentHeaders = [
    "Código do componente", "Desc Simplificada", "Máquina", "Peso unitário", 
    "Cód_MP_principal", "Desc_MP_principal", 
    "Cód_alternativa", "Desc_alternativa",
    "Cód_alternativa_2", "Desc_alternativa_2",
    "Cód_alternativa_3", "Desc_alternativa_3",
    "Cód_alternativa_4", "Desc_alternativa_4",
    "Cód_alternativa_5", "Desc_alternativa_5",
    "Cód_alternativa_6", "Desc_alternativa_6",
    "Cód_alternativa_7", "Desc_alternativa_7",
    "Cód_alternativa_8", "Desc_alternativa_8"
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
            <Plus className="text-amber-500" /> Adicionar Componente
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <input 
              placeholder="Código Componente"
              className="p-2 border border-slate-300 rounded bg-amber-50 text-slate-900 font-bold outline-amber-500"
              value={newComp.codigoComponente}
              onChange={e => setNewComp({...newComp, codigoComponente: e.target.value})}
            />
            <input 
              placeholder="Descrição"
              className="p-2 border border-slate-300 rounded bg-amber-50 text-slate-900 font-bold outline-amber-500"
              value={newComp.descSimplificada}
              onChange={e => setNewComp({...newComp, descSimplificada: e.target.value})}
            />
            <input 
              placeholder="Peso Unitário"
              type="number"
              className="p-2 border border-slate-300 rounded bg-amber-50 text-slate-900 font-bold outline-amber-500"
              value={newComp.pesoUnitario}
              onChange={e => setNewComp({...newComp, pesoUnitario: Number(e.target.value)})}
            />
            <input 
              placeholder="MP Principal"
              className="p-2 border border-slate-300 rounded bg-amber-50 text-slate-900 font-bold outline-amber-500"
              value={newComp.codMpPrincipal}
              onChange={e => setNewComp({...newComp, codMpPrincipal: e.target.value})}
            />
            <button 
              type="button"
              onClick={handleAdd}
              className="col-span-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold p-2 rounded transition shadow-md"
            >
              Adicionar à Base
            </button>
          </div>
        </div>

        <FileImporter 
          label="Importar Base de Componentes (XLSX)" 
          templateType="components"
          onDataLoaded={handleImportedData}
          requiredHeaders={componentHeaders}
        />
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b bg-slate-50 flex items-center justify-between">
          <h2 className="font-bold text-slate-700">Banco de Dados de Componentes</h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              className="pl-9 pr-4 py-1.5 border border-slate-300 rounded-full text-sm outline-amber-500 bg-amber-50 font-medium text-slate-900" 
              placeholder="Pesquisar..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-600">
                <th className="px-4 py-3 text-left">Código</th>
                <th className="px-4 py-3 text-left">Descrição</th>
                <th className="px-4 py-3 text-left">Peso (kg)</th>
                <th className="px-4 py-3 text-left">MP Principal</th>
                <th className="px-4 py-3 text-left">Alternativas</th>
                <th className="px-4 py-3 text-center w-32">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredList.map(item => (
                <tr key={item.codigoComponente} className="hover:bg-amber-50/20 transition">
                  <td className="px-4 py-3 font-bold text-slate-900">{item.codigoComponente}</td>
                  <td className="px-4 py-3 text-slate-600 font-medium">{item.descSimplificada}</td>
                  <td className="px-4 py-3 font-bold">{item.pesoUnitario.toFixed(3)}</td>
                  <td className="px-4 py-3 font-medium text-blue-700">{item.codMpPrincipal}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {item.alternativas.map((alt, idx) => (
                        <span key={idx} className="bg-blue-50 text-blue-600 px-1.5 rounded border border-blue-100 text-xs font-bold">
                          {alt}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button 
                      type="button"
                      onPointerDown={(e) => { e.stopPropagation(); handleDelete(item.codigoComponente); }}
                      className={`min-w-[40px] h-10 px-3 rounded-lg transition-all flex items-center justify-center mx-auto border-2 ${confirmDelete === item.codigoComponente ? 'bg-red-600 border-red-700 text-white scale-110 shadow-lg' : 'bg-red-50 border-red-100 text-red-500 hover:bg-red-100'}`}
                      title="Excluir Componente"
                    >
                      {confirmDelete === item.codigoComponente ? (
                        <div className="flex items-center gap-1 font-bold text-[10px] uppercase">
                          <AlertCircle size={16} className="pointer-events-none" /> Excluir?
                        </div>
                      ) : (
                        <Trash2 size={20} className="pointer-events-none" />
                      )}
                    </button>
                  </td>
                </tr>
              ))}
              {filteredList.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400 italic">Nenhum componente encontrado na base.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ComponentDBTab;
