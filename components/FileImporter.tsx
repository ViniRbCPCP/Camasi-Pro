
import React from 'react';
import * as XLSX from 'xlsx';
import { Download, Upload } from 'lucide-react';

interface FileImporterProps {
  label: string;
  onDataLoaded: (data: any[]) => void;
  templateType: 'bom' | 'stock' | 'components' | 'inventory';
  requiredHeaders: string[];
}

const FileImporter: React.FC<FileImporterProps> = ({ label, onDataLoaded, templateType, requiredHeaders }) => {
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws);
      onDataLoaded(data);
    };
    reader.readAsBinaryString(file);
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet([
      requiredHeaders.reduce((acc, header) => ({ ...acc, [header]: "" }), {})
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Modelo");
    XLSX.writeFile(wb, `modelo_${templateType}.xlsx`);
  };

  return (
    <div className="flex flex-col gap-2 p-4 border rounded-lg bg-white shadow-sm">
      <div className="flex items-center justify-between">
        <label className="text-sm font-semibold text-slate-700">{label}</label>
        <button 
          onClick={downloadTemplate}
          className="text-xs flex items-center gap-1 text-blue-600 hover:text-blue-800 transition"
        >
          <Download size={14} /> Baixar Modelo
        </button>
      </div>
      <div className="relative">
        <input 
          type="file" 
          accept=".xlsx" 
          onChange={handleFileUpload}
          className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 transition cursor-pointer"
        />
      </div>
    </div>
  );
};

export default FileImporter;
