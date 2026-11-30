export interface Material {
  id: string;
  nome: string;
  tipo: string;
  custoCalculado: number;
  unidade: string;
}

export interface Componente {
  id: number;
  materialId: string;
  materialNome: string;
  quantidade: number;
  custoUnitario: number;
  custoTotal: number;
}

export interface Produto {
  id: string;
  nome: string;
  descricao: string;
  horasProd: number;
  comprimento: number;
  largura: number;
  altura: number;
  peso: number;
  foto: string;
  fotoPath?: string;
  fotoFile?: File | null;
  componentes: Componente[];
  custoTotal: number;
}

export interface ConfiguracoesCusto {
  valorHora: number;
  percentualCustosFixos: number;
  percentualReserva13: number;
  percentualReservaFerias: number;
  percentualReservaManutencao: number;
}

export const configuracoesPadrao: ConfiguracoesCusto = {
  valorHora: 15.63,
  percentualCustosFixos: 30,
  percentualReserva13: 8.33,
  percentualReservaFerias: 11.11,
  percentualReservaManutencao: 3.00,
};
