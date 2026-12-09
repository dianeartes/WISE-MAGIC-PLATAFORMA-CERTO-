// Local Storage client that provides 100% offline & seamless persistence without requiring Supabase auth or login.

export interface UserSession {
  user: {
    id: string;
    email: string;
  };
}

const DEFAULT_USER_ID = "diane-artes-user";
const DEFAULT_USER_EMAIL = "dianearts58@gmail.com";

// ---------------------------------------------------------------------------
// Dados por cliente: o Precifiq Artes guarda tudo no navegador (localStorage),
// então cada conta logada na WiseMagic usa seu próprio espaço — a chave de
// cada tabela leva a conta. A dona (dianearts58@gmail.com) continua usando
// as chaves de antes, então os dados atuais dela não mudam de lugar. Outra
// cliente começa com as tabelas vazias: os materiais, produtos, clientes,
// vendas e orçamentos de exemplo da dona NÃO são copiados para ela.
// O e-mail vem do App.tsx (conta logada na WiseMagic).
// ---------------------------------------------------------------------------
let activeUserId = DEFAULT_USER_ID;
let activeUserEmail = DEFAULT_USER_EMAIL;

function slugifyEmail(email: string): string {
  return (
    email
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "usuario"
  );
}

/** Define de quem são os dados deste navegador (chamado pelo App.tsx ao abrir o aplicativo). */
export function setPrecifiqUser(email?: string | null): void {
  if (email && email.trim()) {
    activeUserEmail = email.trim();
    activeUserId =
      activeUserEmail.toLowerCase() === DEFAULT_USER_EMAIL
        ? DEFAULT_USER_ID
        : slugifyEmail(activeUserEmail);
  } else {
    activeUserId = DEFAULT_USER_ID;
    activeUserEmail = DEFAULT_USER_EMAIL;
  }
}

function tableKey(table: string): string {
  return activeUserId === DEFAULT_USER_ID
    ? `precifiq_${table}`
    : `precifiq_${activeUserId}_${table}`;
}

function fileKey(bucket: string, path: string): string {
  return activeUserId === DEFAULT_USER_ID
    ? `precifiq_file_${bucket}_${path}`
    : `precifiq_file_${activeUserId}_${bucket}_${path}`;
}

const INITIAL_CONFIG = {
  id: "cfg-diane",
  user_id: DEFAULT_USER_ID,
  nome_atelie: "Ateliê Diane Artes",
  cnpj_cpf: "64179648334",
  endereco: "Quadra x casa 38 Teresina-Piauí",
  logo_url: "",
  horas_dia: 8,
  dias_semana: 5,
  semanas_mes: 4,
  salario_desejado: 2500,
  percentual_ferias: 11.11,
  percentual_13: 8.33,
  percentual_custo_fixo: 30,
  usar_padrao_encargos: true,
  valor_investido: 10000,
  vida_util_anos: 5,
  mei: 75,
  software: 6,
  equipamentos: 4,
  frete: 0,
  outros: 15,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const INITIAL_MATERIAIS = [
  {
    id: "mat-1",
    user_id: DEFAULT_USER_ID,
    nome: "Tecido Oxford Sublimático (m²)",
    tipo: "area",
    custo_calculado: 12.5,
    unidade: "m²",
    comprimento: 100,
    largura: 150,
    custo_total_area: 18.75,
    observacoes: "Ideal para necessaires, almofadas e estojos",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "mat-2",
    user_id: DEFAULT_USER_ID,
    nome: "Zíper nº 5 por metro",
    tipo: "simples",
    custo_calculado: 2.2,
    unidade: "m",
    custo_simples: 2.2,
    unidade_simples: "metro",
    observacoes: "Zíper reforçado",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "mat-3",
    user_id: DEFAULT_USER_ID,
    nome: "Cursor para Zíper nº 5",
    tipo: "simples",
    custo_calculado: 0.6,
    unidade: "un",
    custo_simples: 0.6,
    unidade_simples: "unidade",
    observacoes: "Niquelado",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "mat-4",
    user_id: DEFAULT_USER_ID,
    nome: "Sublimação A4 (Papel + Tinta)",
    tipo: "sublimacao",
    custo_calculado: 2.8,
    unidade: "folha",
    custo_pacote_papel: 35.0,
    custo_kit_tinta: 120.0,
    observacoes: "Impressão fotográfica de alta definição",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const INITIAL_PRODUTOS = [
  {
    id: "prod-1",
    user_id: DEFAULT_USER_ID,
    nome: "Necessaire Box Personalizada",
    descricao: "Necessaire estruturada com forro e zíper nº 5",
    horas_prod: 0.75,
    horasProd: 0.75,
    comprimento: 20,
    largura: 10,
    altura: 10,
    peso: 120,
    custo_total: 11.2,
    custoTotal: 11.2,
    preco: 35.0,
    categoria: "Necessaires",
    foto: "/src/components/moldes-box/assets/images/box1_real.jpg",
    foto_url: "/src/components/moldes-box/assets/images/box1_real.jpg",
    componentes: [
      { id: 1, materialId: "mat-1", materialNome: "Tecido Oxford Sublimático (m²)", quantidade: 0.25, custoUnitario: 12.5, custoTotal: 3.13 },
      { id: 2, materialId: "mat-2", materialNome: "Zíper nº 5 por metro", quantidade: 0.4, custoUnitario: 2.2, custoTotal: 0.88 },
      { id: 3, materialId: "mat-3", materialNome: "Cursor para Zíper nº 5", quantidade: 1, custoUnitario: 0.6, custoTotal: 0.6 },
      { id: 4, materialId: "mat-4", materialNome: "Sublimação A4", quantidade: 1, custoUnitario: 2.8, custoTotal: 2.8 },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "prod-2",
    user_id: DEFAULT_USER_ID,
    nome: "Almofada 30x30 cm Personalizada",
    descricao: "Almofada decorativa em tecido Oxford sublimado",
    horas_prod: 0.5,
    horasProd: 0.5,
    comprimento: 30,
    largura: 30,
    altura: 10,
    peso: 200,
    custo_total: 14.5,
    custoTotal: 14.5,
    preco: 42.0,
    categoria: "Almofadas",
    foto: "/src/components/precifique/assets/conheca-hero.png",
    foto_url: "/src/components/precifique/assets/conheca-hero.png",
    componentes: [
      { id: 1, materialId: "mat-1", materialNome: "Tecido Oxford Sublimático (m²)", quantidade: 0.45, custoUnitario: 12.5, custoTotal: 5.63 },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const INITIAL_CLIENTES = [
  {
    id: "cli-1",
    user_id: DEFAULT_USER_ID,
    nome: "Juliana Silveira",
    telefone: "(86) 99842-1133",
    email: "juliana.silveira@email.com",
    cidade: "Teresina",
    dataNascimento: "1990-05-14",
    endereco: "Rua das Flores, 120",
    outrasInformacoes: "Cliente frequente para brindes corporativos",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "cli-2",
    user_id: DEFAULT_USER_ID,
    nome: "Mariana Costa",
    telefone: "(86) 98123-4567",
    email: "mariana.costa@email.com",
    cidade: "Teresina",
    dataNascimento: "1988-11-20",
    endereco: "Av. Frei Serafim, 450",
    outrasInformacoes: "Prefere estampas florais e tons pastéis",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const INITIAL_VENDAS = [
  {
    id: "venda-1",
    user_id: DEFAULT_USER_ID,
    produto_id: "prod-1",
    produto_nome: "Necessaire Box Personalizada",
    produtoNome: "Necessaire Box Personalizada",
    cliente_nome: "Juliana Silveira",
    clienteNome: "Juliana Silveira",
    quantidade: 10,
    valor_total: 350.0,
    valorTotal: 350.0,
    custo_total: 112.0,
    lucro: 238.0,
    margem_lucro: 68,
    forma_pagamento: "PIX",
    formaPagamento: "PIX",
    status_pagamento: "Pago",
    statusPagamento: "Pago",
    data_venda: new Date(Date.now() - 3600000 * 24 * 3).toISOString().slice(0, 10),
    data: new Date(Date.now() - 3600000 * 24 * 3).toISOString().slice(0, 10),
    observacoes: "Lembrancinhas de aniversário",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "venda-2",
    user_id: DEFAULT_USER_ID,
    produto_id: "prod-2",
    produto_nome: "Almofada 30x30 cm Personalizada",
    produtoNome: "Almofada 30x30 cm Personalizada",
    cliente_nome: "Mariana Costa",
    clienteNome: "Mariana Costa",
    quantidade: 2,
    valor_total: 84.0,
    valorTotal: 84.0,
    custo_total: 29.0,
    lucro: 55.0,
    margem_lucro: 65,
    forma_pagamento: "Cartão Crédito",
    formaPagamento: "Cartão Crédito",
    status_pagamento: "Pago",
    statusPagamento: "Pago",
    data_venda: new Date(Date.now() - 3600000 * 24).toISOString().slice(0, 10),
    data: new Date(Date.now() - 3600000 * 24).toISOString().slice(0, 10),
    observacoes: "Presente de casamento",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const INITIAL_ORCAMENTOS = [
  {
    id: "orc-1",
    user_id: DEFAULT_USER_ID,
    cliente_nome: "Juliana Silveira",
    cliente_telefone: "(86) 99842-1133",
    cliente_email: "juliana.silveira@email.com",
    descricao: "15 Necessaires Box personalizadas com nome de cada convidada",
    medidas: "20x10x10 cm",
    cores: "Rosa seco e dourado",
    personalizacao: "Nomes individuais estampados",
    data_entrega: new Date(Date.now() + 3600000 * 24 * 10).toISOString().slice(0, 10),
    forma_pagamento: "PIX (50% sinal + 50% entrega)",
    valor_total: 525.0,
    observacoes: "Entrega agendada para Teresina",
    foto_url: "/src/components/moldes-box/assets/images/box1_real.jpg",
    created_at: new Date().toISOString(),
  },
];

function getStoredTable(table: string): any[] {
  if (typeof window === "undefined") return [];
  const key = tableKey(table);
  const raw = localStorage.getItem(key);

  // Primeira vez: a chave nunca existiu — só aqui o exemplo pode nascer.
  // Dados de exemplo só para a dona. Outra cliente começa vazia: os
  // materiais, produtos, clientes, vendas e orçamentos da dona não
  // aparecem na conta dela.
  if (raw === null) {
    if (activeUserId !== DEFAULT_USER_ID) return [];
    // Seed default data if empty
    let seed: any[] = [];
    if (table === "materiais") seed = INITIAL_MATERIAIS;
    else if (table === "produtos") seed = INITIAL_PRODUTOS;
    else if (table === "clientes") seed = INITIAL_CLIENTES;
    else if (table === "vendas") seed = INITIAL_VENDAS;
    else if (table === "orcamentos") seed = INITIAL_ORCAMENTOS;
    else if (table === "user_config" || table === "user_settings") seed = [INITIAL_CONFIG];
    else if (table === "subscriptions") {
      seed = [{ id: "sub-active", user_id: DEFAULT_USER_ID, status: "active", expires_at: "2099-12-31T23:59:59.000Z" }];
    } else if (table === "user_roles") {
      seed = [{ id: "role-1", user_id: DEFAULT_USER_ID, role: "admin" }];
    }

    if (seed.length > 0) {
      try {
        localStorage.setItem(key, JSON.stringify(seed));
      } catch {
        // Sem espaço até para o exemplo: devolve em memória sem apagar nada.
      }
    }
    return seed;
  }

  // A chave existe: NUNCA escrever o exemplo por cima — nem se o valor
  // estiver vazio ("[]"). Vazio é um estado válido: a dona apagou tudo.
  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Valor ilegível: guarda uma cópia de segurança e devolve vazio.
    // Nunca apaga e nunca coloca o exemplo por cima.
    try {
      localStorage.setItem(`${key}__backup_${Date.now()}`, raw);
    } catch {
      // Sem espaço até para o backup: não há nada a fazer aqui.
    }
    console.error(`[Precifiq] Dados de "${table}" ilegíveis; cópia guardada em ${key}__backup.`);
    return [];
  }
  if (!Array.isArray(parsed)) {
    try {
      localStorage.setItem(`${key}__backup_${Date.now()}`, raw);
    } catch {
      // ignore
    }
    return [];
  }

  if (table === "produtos" && Array.isArray(parsed)) {
    parsed.forEach((p: any) => {
      if (!p.foto && !p.foto_url) {
        if (p.id === "prod-1" || (p.nome && p.nome.includes("Necessaire"))) {
          p.foto = "/src/components/moldes-box/assets/images/box1_real.jpg";
          p.foto_url = "/src/components/moldes-box/assets/images/box1_real.jpg";
        } else if (p.id === "prod-2" || (p.nome && p.nome.includes("Almofada"))) {
          p.foto = "/src/components/precifique/assets/conheca-hero.png";
          p.foto_url = "/src/components/precifique/assets/conheca-hero.png";
        }
      }
    });
  }
  if (table === "orcamentos" && Array.isArray(parsed)) {
    parsed.forEach((o: any) => {
      if (!o.foto_url && (o.descricao?.includes("Necessaire") || o.id === "orc-1")) {
        o.foto_url = "/src/components/moldes-box/assets/images/box1_real.jpg";
      }
    });
  }
  return parsed;
}

function setStoredTable(table: string, data: any[]) {
  if (typeof window === "undefined") return;
  const key = tableKey(table);
  const value = JSON.stringify(data);
  try {
    localStorage.setItem(key, value);
  } catch (err: any) {
    if (err?.name === "QuotaExceededError" || err?.code === 22) {
      // Sem espaço: tenta liberar apagando fotos órfãs (arquivos que
      // nenhuma tabela referencia mais) e tenta de novo uma vez.
      freeOrphanedFiles();
      try {
        localStorage.setItem(key, value);
        return;
      } catch {
        // Continua para o erro claro abaixo.
      }
    }
    throw new Error(
      "Não foi possível gravar: o armazenamento do navegador está cheio. Apague fotos antigas e tente de novo."
    );
  }
}

/** Apaga arquivos de foto guardados que nenhuma tabela usa mais.
 *  Melhor esforço: nunca lança erro. */
function freeOrphanedFiles(): void {
  try {
    const allKeys = Object.keys(localStorage);
    const tableKeys = allKeys.filter(
      (k) => k.startsWith("precifiq_") && !k.startsWith("precifiq_file_") && !k.includes("__backup_")
    );
    let haystack = "";
    for (const k of tableKeys) {
      const raw = localStorage.getItem(k);
      if (raw) haystack += raw + "\n";
    }
    for (const k of allKeys) {
      if (!k.startsWith("precifiq_file_")) continue;
      const marker = "product-images_";
      const idx = k.indexOf(marker);
      const path = idx >= 0 ? k.slice(idx + marker.length) : k;
      if (!haystack.includes(path)) {
        localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
  }
}

function generateId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

class QueryBuilder {
  private table: string;
  private action: "select" | "insert" | "update" | "delete" | "upsert";
  private payload: any;
  private filters: Array<(item: any) => boolean> = [];
  private orderField: string | null = null;
  private orderAscending = true;
  private limitCount: number | null = null;
  private countMode: string | null = null;
  private headOnly = false;
  private returnSingle = false;
  private returnMaybeSingle = false;

  constructor(table: string, action: "select" | "insert" | "update" | "delete" | "upsert" = "select", payload: any = null) {
    this.table = table;
    this.action = action;
    this.payload = payload;
  }

  select(fields?: string, options?: { count?: "exact"; head?: boolean }) {
    if (options?.count) {
      this.countMode = options.count;
    }
    if (options?.head) {
      this.headOnly = true;
    }
    return this;
  }

  insert(data: any) {
    this.action = "insert";
    this.payload = data;
    return this;
  }

  update(data: any) {
    this.action = "update";
    this.payload = data;
    return this;
  }

  upsert(data: any, _options?: any) {
    this.action = "upsert";
    this.payload = data;
    return this;
  }

  delete() {
    this.action = "delete";
    return this;
  }

  eq(field: string, val: any) {
    this.filters.push((item) => item[field] === val);
    return this;
  }

  neq(field: string, val: any) {
    this.filters.push((item) => item[field] !== val);
    return this;
  }

  gte(field: string, val: any) {
    this.filters.push((item) => item[field] >= val);
    return this;
  }

  lte(field: string, val: any) {
    this.filters.push((item) => item[field] <= val);
    return this;
  }

  order(field: string, options?: { ascending?: boolean }) {
    this.orderField = field;
    this.orderAscending = options?.ascending !== false;
    return this;
  }

  limit(count: number) {
    this.limitCount = count;
    return this;
  }

  single() {
    this.returnSingle = true;
    return this;
  }

  maybeSingle() {
    this.returnMaybeSingle = true;
    return this;
  }

  async execute(): Promise<any> {
    let items = getStoredTable(this.table);

    if (this.action === "insert") {
      const toInsert = Array.isArray(this.payload) ? this.payload : [this.payload];
      const inserted = toInsert.map((item) => ({
        ...item,
        id: item.id || generateId(),
        user_id: item.user_id || activeUserId,
        created_at: item.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));
      items = [...items, ...inserted];
      setStoredTable(this.table, items);
      return { data: Array.isArray(this.payload) ? inserted : inserted[0], error: null };
    }

    if (this.action === "upsert") {
      const toUpsert = Array.isArray(this.payload) ? this.payload : [this.payload];
      for (const item of toUpsert) {
        const id = item.id;
        const userId = item.user_id || activeUserId;
        let index = -1;
        if (id) {
          index = items.findIndex((x) => x.id === id);
        } else if (this.table === "user_config" || this.table === "user_settings") {
          index = items.findIndex((x) => x.user_id === userId);
        }

        if (index >= 0) {
          items[index] = { ...items[index], ...item, updated_at: new Date().toISOString() };
        } else {
          items.push({
            ...item,
            id: item.id || generateId(),
            user_id: userId,
            created_at: item.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        }
      }
      setStoredTable(this.table, items);
      return { data: this.payload, error: null };
    }

    if (this.action === "update") {
      let updatedCount = 0;
      items = items.map((item) => {
        let matches = true;
        for (const f of this.filters) {
          if (!f(item)) {
            matches = false;
            break;
          }
        }
        if (matches) {
          updatedCount++;
          return { ...item, ...this.payload, updated_at: new Date().toISOString() };
        }
        return item;
      });
      setStoredTable(this.table, items);
      return { data: this.payload, error: null, count: updatedCount };
    }

    if (this.action === "delete") {
      const remaining: any[] = [];
      for (const item of items) {
        let matches = true;
        for (const f of this.filters) {
          if (!f(item)) {
            matches = false;
            break;
          }
        }
        if (!matches) {
          remaining.push(item);
        }
      }
      setStoredTable(this.table, remaining);
      return { data: null, error: null };
    }

    // Default: select
    let result = [...items];
    for (const f of this.filters) {
      result = result.filter(f);
    }

    if (this.orderField) {
      const field = this.orderField;
      const asc = this.orderAscending;
      result.sort((a, b) => {
        const valA = a[field];
        const valB = b[field];
        if (valA === valB) return 0;
        if (valA == null) return asc ? -1 : 1;
        if (valB == null) return asc ? 1 : -1;
        return asc ? (valA < valB ? -1 : 1) : valA > valB ? -1 : 1;
      });
    }

    const totalCount = result.length;

    if (this.limitCount !== null) {
      result = result.slice(0, this.limitCount);
    }

    if (this.headOnly) {
      return { count: totalCount, data: null, error: null };
    }

    if (this.returnSingle) {
      return { data: result[0] || null, error: result.length === 0 ? { message: "Item não encontrado" } : null };
    }

    if (this.returnMaybeSingle) {
      return { data: result[0] || null, error: null };
    }

    return { data: result, count: totalCount, error: null };
  }

  // Promise-compatible then
  then(onfulfilled?: (value: any) => any, onrejected?: (reason: any) => any) {
    return this.execute().then(onfulfilled, onrejected);
  }

  catch(onrejected?: (reason: any) => any) {
    return this.execute().catch(onrejected);
  }
}

/** Diminui a foto antes de guardar no navegador (máx. 1024 px, JPEG).
 *  Foto de celular cai para 100–300 KB e cabe na cota. Se não der para
 *  comprimir, devolve o arquivo original. */
async function compressImageFile(file: File | Blob): Promise<Blob> {
  if (typeof window === "undefined" || !file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const MAX = 1024;
    const scale = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= 300 * 1024) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82)
    );
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export const supabase = {
  auth: {
    async getUser() {
      return {
        data: {
          user: {
            id: activeUserId,
            email: activeUserEmail,
            user_metadata: {
              name:
                activeUserEmail === DEFAULT_USER_EMAIL
                  ? "Diane Artes"
                  : activeUserEmail.split("@")[0],
            },
          },
        },
        error: null,
      };
    },

    async getSession() {
      return {
        data: {
          session: {
            user: {
              id: activeUserId,
              email: activeUserEmail,
            },
          },
        },
        error: null,
      };
    },

    onAuthStateChange(_callback: any) {
      return {
        data: {
          subscription: {
            unsubscribe: () => {},
          },
        },
      };
    },

    async signOut() {
      return { error: null };
    },

    async signInWithPassword(_credentials: any) {
      return {
        data: {
          session: {
            user: { id: activeUserId, email: activeUserEmail },
          },
        },
        error: null,
      };
    },

    async signUp(_credentials: any) {
      return {
        data: {
          user: { id: activeUserId, email: activeUserEmail },
        },
        error: null,
      };
    },

    async resetPasswordForEmail(_email: string, _opts?: any) {
      return { data: {}, error: null };
    },

    async updateUser(_attributes: any) {
      return {
        data: {
          user: { id: activeUserId, email: activeUserEmail },
        },
        error: null,
      };
    },
  },

  from(table: string) {
    return new QueryBuilder(table);
  },

  rpc(name: string, _args?: any) {
    if (name === "is_email_vip") {
      return Promise.resolve({ data: true, error: null });
    }
    if (name === "has_role") {
      return Promise.resolve({ data: true, error: null });
    }
    return Promise.resolve({ data: true, error: null });
  },

  storage: {
    from(bucket: string) {
      return {
        async upload(path: string, file: File | Blob, _options?: any) {
          try {
            const compressed = await compressImageFile(file);
            const dataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(compressed);
            });
            localStorage.setItem(fileKey(bucket, path), dataUrl);
            return { data: { path }, error: null };
          } catch (err: any) {
            return { data: null, error: err };
          }
        },

        async createSignedUrl(path: string, _expiresIn?: number) {
          const stored = localStorage.getItem(fileKey(bucket, path));
          return {
            data: {
              signedUrl: stored || path,
            },
            error: null,
          };
        },

        getPublicUrl(path: string) {
          const stored = localStorage.getItem(fileKey(bucket, path));
          return {
            data: {
              publicUrl: stored || path,
            },
          };
        },

        async remove(paths: string[]) {
          for (const p of paths) {
            localStorage.removeItem(fileKey(bucket, p));
          }
          return { data: null, error: null };
        },
      };
    },
  },

  functions: {
    async invoke(_name: string, _options?: any) {
      return { data: {}, error: null };
    },
  },
};

export default supabase;