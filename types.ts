
export interface ComponentMaster {
  codigoComponente: string;
  descSimplificada: string;
  maquina: string;
  pesoUnitario: number;
  codMpPrincipal: string;
  descMpPrincipal: string;
  alternativas: string[]; // List of alternative MP codes
}

export interface BOMItem {
  codigoPai: string;
  descricaoPai: string;
  codigoProduto: string; // Matches codigoComponente
  descricaoProduto: string;
  qtdeUtilizada: number;
  pdVendido: number;
  vmVendaMedia: number;
  estoquePA: number;
}

export interface StockItem {
  codigo: string;
  descricao: string;
  almoxarifadoProcessada: number;
  almoxarifadoGalpao: number;
}

export interface InventorySectors {
  corteDobra: number;
  solda: number;
  pintura: number;
  montagem: number;
}

export interface ProgrammingItem {
  codigoComponente: string;
  descricao: string;
  pesoUnitario: number;
  quantidadeVendidoTotal: number;
  vendaMediaTotal: number; 
  pesoVendidoTotal: number;
  inventarioSetores: InventorySectors;
  quantidadeProgramada: number; // Sum of manual and perfiladeira
  qtyManual?: number;
  qtyPerfiladeira?: number;
  sequencia: number;
  observacao: string;
  ordemProducao: string;
  medida1?: string;
  medida2?: string;
  isManual: boolean; // Kept for compatibility, but logic uses qtyManual/Perfiladeira
  pesoProducaoProgramada: number;
  estoqueSistema: number;
}
