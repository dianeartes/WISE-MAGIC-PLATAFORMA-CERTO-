/**
 * Camada de compatibilidade — portagem dos aplicativos feitos no Muse
 * (Login WiseMesk, Magic Grafts, Magic Convite, Magic Costura e os 6 admins)
 * para o Express deste repositório, sem reescrever as ações.
 *
 * Os arquivos de ações e esquemas dos aplicativos usam a mesma API de antes
 * (defineAction, z, drizzle-lite), e esta camada executa tudo sobre arquivos
 * JSON em data/, no mesmo padrão do server/db.ts (escrita atômica via
 * temporário + rename). Nada aqui vai para o git: data/ está no .gitignore.
 *
 * Arquivos binários (fotos, ZIPs) vão para data/uploads/<modulo>/<chave> e
 * são servidos em /api/files/<modulo>/<chave>.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Router } from 'express';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { authorize, type AuthedRequest } from "./session";
import type { AuthUser } from "./db";
import { getGeminiApiKey } from "./gemini";

export { z };
export type { Request, Response };

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

// Senha separada do admin (server/apps/login/schema.ts): quando a dona já
// definiu a senha, os módulos do admin só respondem com um desbloqueio
// válido (cabeçalho x-admin-token). Lê data/auth.json direto para não
// criar dependência circular com o esquema do login. Sem senha definida,
// o guarda de dono de antes continua valendo sozinho.
function isAdminUnlockedForRequest(req: Request, userId: number): boolean {
  try {
    const raw = fs.readFileSync(path.join(DATA_DIR, 'auth.json'), 'utf-8');
    const data = JSON.parse(raw) as Record<string, Array<Record<string, unknown>>>;
    const rows = data['admin_password'] ?? [];
    const configured = rows.some((r) => r['passwordHash'] && r['passwordSalt']);
    if (!configured) return true;
    const token = req.header('x-admin-token');
    if (!token || !token.trim()) return false;
    const hash = crypto.createHash('sha256').update(token.trim(), 'utf-8').digest('hex');
    const sessions = data['admin_sessions'] ?? [];
    return sessions.some(
      (s) =>
        s['tokenHash'] === hash &&
        s['userId'] === userId &&
        typeof s['expiresAt'] === 'number' &&
        (s['expiresAt'] as number) > Date.now(),
    );
  } catch {
    // Sem arquivo de auth ainda, não há senha do admin definida.
    return true;
  }
}

// ---------------------------------------------------------------------------
// zod (re-exportado para as ações)
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Colunas e tabelas (drizzle-lite: mesma forma de declarar do drizzle)
// ---------------------------------------------------------------------------

export interface ColDef {
  _kind: 'col';
  name: string;
  // Chave JS da coluna no objeto da tabela (ex.: createdAt). O nome de
  // banco (name, ex.: created_at) NÃO casa com as chaves das linhas, que
  // são sempre as chaves JS — por isso toda leitura de linha usa rowKey().
  key?: string;
  tableName?: string;
  type: 'integer' | 'text' | 'real';
  mode?: 'timestamp_ms' | 'boolean';
  enumValues?: string[];
  primary?: boolean;
  autoIncrement?: boolean;
  isNotNull?: boolean;
  isUnique?: boolean;
  defaultValue?: unknown;
  hasDefault?: boolean;
  defaultFn?: () => unknown;
  // Métodos encadeáveis (mesma API do drizzle). Os nomes dos métodos são
  // diferentes dos campos de dados (isNotNull/isUnique) de propósito: no
  // drizzle, chamar .notNull() não apaga o método; aqui o campo guarda o
  // estado e o método só o marca.
  primaryKey: (opts?: { autoIncrement?: boolean }) => ColDef;
  notNull: () => ColDef;
  default: (v: unknown) => ColDef;
  unique: () => ColDef;
  references: (fn: () => ColDef) => ColDef;
  $defaultFn: (fn: () => unknown) => ColDef;
}

function makeCol(
  name: string,
  type: 'integer' | 'text' | 'real',
  opts: { mode?: 'timestamp_ms' | 'boolean'; enum?: string[] } = {},
): ColDef {
  const col = {
    _kind: 'col',
    name,
    type,
    mode: opts.mode,
    enumValues: opts.enum,
  } as ColDef;
  col.primaryKey = (o) => {
    col.primary = true;
    col.autoIncrement = !!o?.autoIncrement;
    return col;
  };
  col.notNull = () => {
    col.isNotNull = true;
    return col;
  };
  col.default = (v: unknown) => {
    col.defaultValue = v;
    col.hasDefault = true;
    return col;
  };
  col.unique = () => {
    col.isUnique = true;
    return col;
  };
  col.references = () => col;
  col.$defaultFn = (fn: () => unknown) => {
    col.defaultFn = fn;
    return col;
  };
  return col;
}

export function integer(
  name: string,
  opts: { mode?: 'timestamp_ms' | 'boolean' } = {},
): ColDef {
  return makeCol(name, 'integer', opts);
}

export function text(
  name: string,
  opts: { enum?: string[] } = {},
): ColDef {
  return makeCol(name, 'text', opts);
}

export function real(name: string): ColDef {
  return makeCol(name, 'real');
}

export interface TableDef {
  _tableName: string;
  _columns: Record<string, ColDef>;
  // Tipos de linha (mesma ideia do $inferSelect/$inferInsert do drizzle):
  // as ações usam `typeof schema.users.$inferSelect` para tipar as linhas.
  $inferSelect: Row;
  $inferInsert: Row;
  // As colunas também são acessadas direto na tabela (schema.users.id).
  // O índice é `any` de propósito: a camada é um shim de compatibilidade e
  // as ações portadas foram escritas contra a API tipada do drizzle.
  [key: string]: any;
}

export function sqliteTable(
  name: string,
  columns: Record<string, ColDef>,
): TableDef {
  const table: TableDef = {
    _tableName: name,
    _columns: columns,
    $inferSelect: {} as Row,
    $inferInsert: {} as Row,
  };
  for (const [key, col] of Object.entries(columns)) {
    col.tableName = name;
    col.key = key;
    table[key] = col;
  }
  return table;
}

// Chave com que uma coluna aparece nas linhas (sempre a chave JS).
function rowKey(col: ColDef): string {
  return col.key ?? col.name;
}

// ---------------------------------------------------------------------------
// Predicados e ordenação (drizzle-lite)
// ---------------------------------------------------------------------------

export type Pred =
  | { __pred: 'eq'; col: ColDef; value: unknown }
  | { __pred: 'isNull'; col: ColDef }
  | { __pred: 'isNotNull'; col: ColDef }
  | { __pred: 'and'; parts: Pred[] }
  | { __pred: 'or'; parts: Pred[] }
  | { __pred: 'sql'; text: string; values: unknown[] };

export function eq(col: ColDef, value: unknown): Pred {
  return { __pred: 'eq', col, value };
}

export function and(...parts: Pred[]): Pred {
  return { __pred: 'and', parts };
}

export function or(...parts: Pred[]): Pred {
  return { __pred: 'or', parts };
}

export function isNull(col: ColDef): Pred {
  return { __pred: 'isNull', col };
}

export function isNotNull(col: ColDef): Pred {
  return { __pred: 'isNotNull', col };
}

export interface OrderDef {
  __order: 'asc' | 'desc';
  col: ColDef;
}

export function asc(col: ColDef): OrderDef {
  return { __order: 'asc', col };
}

export function desc(col: ColDef): OrderDef {
  return { __order: 'desc', col };
}

export function count(_col?: ColDef): { __count: true } {
  return { __count: true };
}

/**
 * Subconjunto do `sql` do drizzle usado pelas ações: lower(col) = lower(v),
 * lower(col) like '%x%', `col + 1` em .set() e count(*) em .select().
 */
export function sql<T = unknown>(
  strings: TemplateStringsArray,
  ...values: unknown[]
): Pred & { __sqlSet?: boolean; __sqlType?: T } {
  const text = strings.join('§');
  return { __pred: 'sql', text, values } as Pred & {
    __sqlSet?: boolean;
    __sqlType?: T;
  };
}

// ---------------------------------------------------------------------------
// Armazenamento JSON (um arquivo por módulo, em data/apps/<modulo>.json)
// ---------------------------------------------------------------------------

type Row = Record<string, any>;

function toStored(value: unknown): unknown {
  if (value instanceof Date) return value.getTime();
  return value;
}

function fromStored(value: unknown, col?: ColDef): unknown {
  if (col?.mode === 'timestamp_ms') {
    if (typeof value === 'number') return new Date(value);
    // Defesa: se algum caminho gravou a data como string ISO, hidrata do mesmo jeito.
    if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) {
      return new Date(value);
    }
  }
  return value;
}

function normForCompare(value: unknown): unknown {
  if (value instanceof Date) return value.getTime();
  return value;
}

function evalPred(pred: Pred, row: Row): boolean {
  switch (pred.__pred) {
    case 'eq':
      return normForCompare(row[rowKey(pred.col)]) === normForCompare(pred.value);
    case 'isNull':
      return row[rowKey(pred.col)] == null;
    case 'isNotNull':
      return row[rowKey(pred.col)] != null;
    case 'and':
      return pred.parts.every((p) => evalPred(p, row));
    case 'or':
      return pred.parts.some((p) => evalPred(p, row));
    case 'sql': {
      // lower(col) = lower(val)  |  lower(col) like '%val%'
      const parts = pred.text.split('§');
      const joined = parts
        .join('')
        .replace(/§/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      const colName = rowKey(pred.values[0] as ColDef);
      const val = pred.values[1];
      if (!colName) return false;
      const cell = String(row[colName] ?? '').toLowerCase();
      if (/lower\(\)\s*=\s*lower\(\)/.test(joined)) {
        return cell === String(val ?? '').toLowerCase();
      }
      if (/lower\(\)\s+like\s+/i.test(joined)) {
        const needle = String(val ?? '')
          .replace(/^%/, '')
          .replace(/%$/, '')
          .toLowerCase();
        return cell.includes(needle);
      }
      return false;
    }
    default:
      return true;
  }
}

function applySetValue(
  current: Row,
  colName: string,
  value: unknown,
): unknown {
  if (
    value &&
    typeof value === 'object' &&
    (value as Pred).__pred === 'sql'
  ) {
    const sqlVal = value as unknown as { text: string; values: unknown[] };
    const parts = sqlVal.text.split('§');
    const joined = parts
      .join('')
      .replace(/§/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    // `col + 1`
    if (/\+ 1$/.test(joined)) {
      return (Number(current[colName]) || 0) + 1;
    }
    return current[colName];
  }
  return toStored(value);
}

/** Resolve um lado de um predicado de junção: coluna ou valor literal. */
function resolveJoinSide(
  side: unknown,
  left: Row,
  right: Row,
  leftTable: TableDef,
): unknown {
  if (side && typeof side === 'object' && (side as ColDef)._kind === 'col') {
    const col = side as ColDef;
    const row = col.tableName === leftTable._tableName ? left : right;
    return row[rowKey(col)];
  }
  return side;
}

function evalJoinPred(
  pred: Pred,
  left: Row,
  right: Row,
  leftTable: TableDef,
): boolean {
  switch (pred.__pred) {
    case 'eq': {
      const a = resolveJoinSide(pred.col, left, right, leftTable);
      const b = resolveJoinSide(pred.value, left, right, leftTable);
      return normForCompare(a) === normForCompare(b);
    }
    case 'and':
      return pred.parts.every((p) => evalJoinPred(p, left, right, leftTable));
    case 'or':
      return pred.parts.some((p) => evalJoinPred(p, left, right, leftTable));
    default:
      return true;
  }
}

/** Agregado de um sql`...` sobre um grupo de linhas (count/sum). */
function evalSqlAggregate(
  sqlPred: Pred & { __pred: 'sql' },
  rows: Row[],
): number {
  const text = sqlPred.text.replace(/§/g, '');
  if (/count\s*\(/i.test(text)) return rows.length;
  if (/sum\s*\(/i.test(text)) {
    const col = sqlPred.values[0] as ColDef | undefined;
    if (!col || typeof col !== 'object' || col._kind !== 'col') return 0;
    return rows.reduce((sum, r) => sum + (Number(r[rowKey(col)]) || 0), 0);
  }
  return rows.length;
}

class SelectQuery implements PromiseLike<Row[]> {
  private pred?: Pred;
  private orders: OrderDef[] = [];
  private limitN?: number;
  private offsetN = 0;
  private join?: { table: TableDef; pred: Pred };
  private groupCols: ColDef[] = [];

  constructor(
    private store: JsonStore,
    private table: TableDef,
    private projection?: Record<string, ColDef | { __count: true } | unknown> | null,
  ) {}

  from(table: TableDef): this {
    this.table = table;
    return this;
  }

  where(pred: Pred): this {
    this.pred = pred;
    return this;
  }

  // $dynamic() do drizzle: marca a consulta como dinâmica (mesma consulta
  // com filtros opcionais). Aqui não muda nada — os filtros já são opcionais.
  $dynamic(): this {
    return this;
  }

  innerJoin(table: TableDef, pred: Pred): this {
    this.join = { table, pred };
    return this;
  }

  groupBy(...cols: ColDef[]): this {
    this.groupCols = cols;
    return this;
  }

  orderBy(...orders: OrderDef[]): this {
    this.orders = orders;
    return this;
  }

  limit(n: number): this {
    this.limitN = n;
    return this;
  }

  offset(n: number): this {
    this.offsetN = n;
    return this;
  }

  async execute(): Promise<Row[]> {
    let leftRows = this.store.readTable(this.table._tableName);
    if (this.pred) leftRows = leftRows.filter((r) => evalPred(this.pred!, r));

    // Pares (esquerda, direita) — sem junção, a direita é null.
    type Pair = { left: Row; right: Row | null };
    let pairs: Pair[] = leftRows.map((left) => ({ left, right: null }));
    if (this.join) {
      const rightRows = this.store.readTable(this.join.table._tableName);
      pairs = [];
      for (const left of leftRows) {
        for (const right of rightRows) {
          if (evalJoinPred(this.join.pred, left, right, this.table)) {
            pairs.push({ left, right });
          }
        }
      }
    }

    const colValue = (pair: Pair, col: ColDef): unknown => {
      const side =
        this.join && col.tableName === this.join.table._tableName
          ? pair.right
          : pair.left;
      return side ? side[rowKey(col)] : undefined;
    };

    if (this.orders.length > 0) {
      pairs = [...pairs].sort((a, b) => {
        for (const o of this.orders) {
          const av = normForCompare(colValue(a, o.col)) as number | string;
          const bv = normForCompare(colValue(b, o.col)) as number | string;
          if (av === bv) continue;
          if (av == null) return 1;
          if (bv == null) return -1;
          const cmp = av < bv ? -1 : 1;
          return o.__order === 'desc' ? -cmp : cmp;
        }
        return 0;
      });
    }
    if (this.offsetN) pairs = pairs.slice(this.offsetN);
    if (this.limitN !== undefined) pairs = pairs.slice(0, this.limitN);

    // groupBy: uma linha de saída por grupo, com os agregados do grupo.
    if (this.groupCols.length > 0) {
      const groups = new Map<string, { key: unknown[]; pairs: Pair[] }>();
      for (const pair of pairs) {
        const key = this.groupCols.map((c) => colValue(pair, c));
        const id = JSON.stringify(key);
        let g = groups.get(id);
        if (!g) {
          g = { key, pairs: [] };
          groups.set(id, g);
        }
        g.pairs.push(pair);
      }
      const out: Row[] = [];
      for (const g of groups.values()) {
        const row: Row = {};
        for (const [k, sel] of Object.entries(this.projection ?? {})) {
          if (
            sel &&
            typeof sel === 'object' &&
            (sel as { __count?: boolean }).__count === true
          ) {
            row[k] = g.pairs.length;
          } else if (
            sel &&
            typeof sel === 'object' &&
            (sel as Pred).__pred === 'sql'
          ) {
            row[k] = evalSqlAggregate(
              sel as Pred & { __pred: 'sql' },
              g.pairs.map((p) => p.left),
            );
          } else if (sel && typeof sel === 'object' && (sel as ColDef)._kind === 'col') {
            const col = sel as ColDef;
            const idx = this.groupCols.findIndex((c) => c.name === col.name);
            row[k] = fromStored(
              idx >= 0 ? g.key[idx] : colValue(g.pairs[0]!, col),
              col,
            );
          } else {
            row[k] = g.key[0];
          }
        }
        out.push(row);
      }
      return out;
    }

    const cols = this.table._columns;
    if (!this.projection) {
      return pairs.map(({ left }) => hydrateRow(left, cols));
    }
    // Projeção só de contagem (ex.: .select({ n: sql`count(*)` })):
    // o drizzle devolve uma linha mesmo com zero registros.
    const projEntries = Object.entries(this.projection);
    const isCountOnly = projEntries.every(
      ([, sel]) =>
        (sel &&
          typeof sel === 'object' &&
          (sel as { __count?: boolean }).__count === true) ||
        (sel &&
          typeof sel === 'object' &&
          (sel as Pred).__pred === 'sql'),
    );
    if (isCountOnly) {
      const out: Row = {};
      for (const [key, sel] of projEntries) {
        out[key] =
          sel &&
          typeof sel === 'object' &&
          (sel as Pred).__pred === 'sql'
            ? evalSqlAggregate(
                sel as Pred & { __pred: 'sql' },
                pairs.map((p) => p.left),
              )
            : pairs.length;
      }
      return [out];
    }
    return pairs.map((pair) => {
      const out: Row = {};
      for (const [key, sel] of Object.entries(this.projection!)) {
        if (
          sel &&
          typeof sel === 'object' &&
          (sel as { __count?: boolean }).__count === true
        ) {
          out[key] = pairs.length;
        } else if (
          sel &&
          typeof sel === 'object' &&
          (sel as Pred).__pred === 'sql'
        ) {
          // count(*) em .select({ n: sql`count(*)` })
          out[key] = evalSqlAggregate(
            sel as Pred & { __pred: 'sql' },
            pairs.map((p) => p.left),
          );
        } else if (
          sel &&
          typeof sel === 'object' &&
          (sel as { _tableName?: string })._tableName
        ) {
          // Projeção de uma tabela inteira (ex.: { project: schema.projects })
          const t = sel as TableDef;
          const side =
            this.join && t._tableName === this.join.table._tableName
              ? pair.right
              : pair.left;
          out[key] = side ? hydrateRow(side, t._columns) : null;
        } else if (sel && typeof sel === 'object' && (sel as ColDef)._kind === 'col') {
          const col = sel as ColDef;
          out[key] = fromStored(colValue(pair, col), col);
        } else {
          out[key] = pair.left[key];
        }
      }
      return out;
    });
  }

  then<TResult1 = Row[], TResult2 = never>(
    onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

function hydrateRow(row: Row, cols: Record<string, ColDef>): Row {
  const out: Row = {};
  for (const [key, value] of Object.entries(row)) {
    // `cols` é indexado pela chave JS da coluna (ex.: createdAt); o nome
    // de banco (ex.: created_at) vive em col.name e NÃO casa com a chave.
    out[key] = fromStored(value, cols[key]);
  }
  return out;
}

class InsertQuery implements PromiseLike<Row[]> {
  private rows: Row[] = [];
  private doNothing = false;
  private doUpdate?: { target: ColDef; set: Record<string, unknown> };

  constructor(
    private store: JsonStore,
    private table: TableDef,
  ) {}

  values(data: Row | Row[]): this {
    this.rows = Array.isArray(data) ? data : [data];
    return this;
  }

  onConflictDoNothing(): this {
    this.doNothing = true;
    return this;
  }

  onConflictDoUpdate(opts: {
    target: ColDef;
    set: Record<string, unknown>;
  }): this {
    this.doUpdate = opts;
    return this;
  }

  async returning(
    projection?: Record<string, ColDef>,
  ): Promise<Row[]> {
    const rows = await this.execute();
    if (!projection) return rows;
    const cols = this.table._columns;
    return rows.map((r) => {
      const out: Row = {};
      for (const [key, col] of Object.entries(projection)) {
        out[key] = fromStored(r[rowKey(col)], col);
      }
      return out;
    });
  }

  async execute(): Promise<Row[]> {
    const cols = this.table._columns;
    const tableRows = this.store.readTable(this.table._tableName);
    const inserted: Row[] = [];
    for (const input of this.rows) {
      const pkCol = Object.values(cols).find(
        (c) => c.primary && c.autoIncrement,
      );
      const targetCol = this.doUpdate?.target;
      const conflictValue =
        targetCol && input[rowKey(targetCol)] !== undefined
          ? normForCompare(input[rowKey(targetCol)])
          : undefined;
      const existingIdx =
        conflictValue !== undefined
          ? tableRows.findIndex(
              (r) => normForCompare(r[rowKey(targetCol!)]) === conflictValue,
            )
          : -1;
      if (existingIdx >= 0) {
        if (this.doNothing) continue;
        if (this.doUpdate) {
          const row = tableRows[existingIdx]!;
          for (const [k, v] of Object.entries(this.doUpdate.set)) {
            row[k] = applySetValue(row, k, v);
          }
          this.store.writeTable(this.table._tableName, tableRows);
          inserted.push(hydrateRow(row, cols));
          continue;
        }
      }
      const row: Row = {};
      for (const [key, col] of Object.entries(cols)) {
        const hasValue =
          input[key] !== undefined && input[key] !== null;
        if (hasValue) {
          row[key] = toStored(input[key]);
        } else if (col.defaultFn) {
          row[key] = toStored(col.defaultFn());
        } else if (col.hasDefault) {
          row[key] = toStored(col.defaultValue);
        } else if (col.primary && col.autoIncrement) {
          const maxId = tableRows.reduce(
            (m, r) => Math.max(m, Number(r[key]) || 0),
            0,
          );
          row[key] = maxId + 1;
        } else {
          row[key] = null;
        }
      }
      // Campos fora do esquema (não acontecem nas ações, mas não perder dados)
      for (const [key, value] of Object.entries(input)) {
        if (!(key in row)) row[key] = toStored(value);
      }
      tableRows.push(row);
      inserted.push(hydrateRow(row, cols));
    }
    this.store.writeTable(this.table._tableName, tableRows);
    return inserted;
  }

  then<TResult1 = Row[], TResult2 = never>(
    onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

class UpdateQuery implements PromiseLike<Row[]> {
  private pred?: Pred;
  private setData: Record<string, unknown> = {};

  constructor(
    private store: JsonStore,
    private table: TableDef,
  ) {}

  set(data: Record<string, unknown>): this {
    this.setData = data;
    return this;
  }

  where(pred: Pred): this {
    this.pred = pred;
    return this;
  }

  async returning(): Promise<Row[]> {
    return this.execute();
  }

  async execute(): Promise<Row[]> {
    const cols = this.table._columns;
    const tableRows = this.store.readTable(this.table._tableName);
    const updated: Row[] = [];
    for (const row of tableRows) {
      if (this.pred && !evalPred(this.pred, row)) continue;
      for (const [key, value] of Object.entries(this.setData)) {
        row[key] = applySetValue(row, key, value);
      }
      updated.push(hydrateRow(row, cols));
    }
    this.store.writeTable(this.table._tableName, tableRows);
    return updated;
  }

  then<TResult1 = Row[], TResult2 = never>(
    onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

class DeleteQuery implements PromiseLike<Row[]> {
  private pred?: Pred;

  constructor(
    private store: JsonStore,
    private table: TableDef,
  ) {}

  where(pred: Pred): this {
    this.pred = pred;
    return this;
  }

  async returning(): Promise<Row[]> {
    return this.execute();
  }

  async execute(): Promise<Row[]> {
    const cols = this.table._columns;
    const tableRows = this.store.readTable(this.table._tableName);
    const kept: Row[] = [];
    const removed: Row[] = [];
    for (const row of tableRows) {
      if (this.pred && evalPred(this.pred, row)) removed.push(hydrateRow(row, cols));
      else kept.push(row);
    }
    this.store.writeTable(this.table._tableName, kept);
    return removed;
  }

  then<TResult1 = Row[], TResult2 = never>(
    onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

export type BatchItem<T extends string = string> = PromiseLike<any>;

export class JsonStore {
  constructor(
    private filePath: string,
    private tables: TableDef[],
  ) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
  }

  private readAll(): Record<string, Row[]> {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const data = JSON.parse(raw) as Record<string, Row[]>;
      for (const t of this.tables) {
        if (!Array.isArray(data[t._tableName])) data[t._tableName] = [];
      }
      return data;
    } catch {
      const empty: Record<string, Row[]> = {};
      for (const t of this.tables) empty[t._tableName] = [];
      return empty;
    }
  }

  private writeAll(data: Record<string, Row[]>): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmp, this.filePath);
  }

  readTable(name: string): Row[] {
    return this.readAll()[name] ?? [];
  }

  writeTable(name: string, rows: Row[]): void {
    const data = this.readAll();
    data[name] = rows;
    this.writeAll(data);
  }

  select(
    projection?: Record<string, ColDef | { __count: true } | unknown> | null,
  ): SelectQuery {
    // A tabela vem no .from(); guardamos o store e criamos o builder depois.
    return new SelectQuery(
      this,
      { _tableName: '', _columns: {}, $inferSelect: {}, $inferInsert: {} },
      projection,
    );
  }

  insert(table: TableDef): InsertQuery {
    return new InsertQuery(this, table);
  }

  update(table: TableDef): UpdateQuery {
    return new UpdateQuery(this, table);
  }

  delete(table: TableDef): DeleteQuery {
    return new DeleteQuery(this, table);
  }

  async batch(items: Array<PromiseLike<unknown>>): Promise<unknown[]> {
    const out: unknown[] = [];
    for (const item of items) out.push(await item);
    return out;
  }
}

export class JsonDb {
  private store: JsonStore;

  constructor(
    moduleName: string,
    schemaModule: Record<string, unknown>,
    storeFile?: string,
  ) {
    const tables = Object.values(schemaModule).filter(
      (v): v is TableDef =>
        !!v &&
        typeof v === 'object' &&
        '_tableName' in (v as Record<string, unknown>),
    );
    this.store = new JsonStore(
      storeFile
        ? path.join(DATA_DIR, storeFile)
        : path.join(DATA_DIR, 'apps', `${moduleName}.json`),
      tables,
    );
  }

  select(
    projection?: Record<string, ColDef | { __count: true } | unknown> | null,
  ): SelectQuery {
    return this.store.select(projection);
  }

  insert(table: TableDef): InsertQuery {
    return this.store.insert(table);
  }

  update(table: TableDef): UpdateQuery {
    return this.store.update(table);
  }

  delete(table: TableDef): DeleteQuery {
    return this.store.delete(table);
  }

  batch(items: Array<PromiseLike<unknown>>): Promise<unknown[]> {
    return this.store.batch(items);
  }
}

// ---------------------------------------------------------------------------
// Blobs (arquivos em data/uploads/<modulo>/<chave>)
// ---------------------------------------------------------------------------

export interface BlobStore {
  put: (
    key: string,
    bytes: Uint8Array,
    opts?: { contentType?: string | null },
  ) => Promise<void>;
  getUrl: (key: string) => Promise<string>;
  delete: (key: string) => Promise<void>;
}

function safeKey(key: string): string {
  const cleaned = key.replace(/[^A-Za-z0-9._/-]/g, '_').replace(/^\//, '');
  // A chave nunca pode sair da pasta do módulo: antes, ".." passava
  // direto e path.join(dir, "../../auth.json") resolvia para fora de
  // data/uploads (ex.: data/auth.json). Remove "." e ".." e barras vazias.
  const parts = cleaned.split('/').filter((p) => p && p !== '.' && p !== '..');
  return parts.join('/');
}

export function createBlobStore(moduleName: string): BlobStore {
  const dir = path.join(UPLOADS_DIR, moduleName);
  return {
    async put(key, bytes, opts) {
      const safe = safeKey(key);
      const full = path.join(dir, safe);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, Buffer.from(bytes));
      if (opts?.contentType) {
        fs.writeFileSync(
          `${full}.meta.json`,
          JSON.stringify({ contentType: opts.contentType }),
          'utf-8',
        );
      }
    },
    async getUrl(key) {
      return `/api/files/${moduleName}/${safeKey(key)}`;
    },
    async delete(key) {
      const full = path.join(dir, safeKey(key));
      for (const p of [full, `${full}.meta.json`]) {
        try {
          fs.unlinkSync(p);
        } catch {
          // já não existe
        }
      }
    },
  };
}

/** Rota estática que serve os blobs em /api/files/<modulo>/<chave>. */
export function filesRouter(): ReturnType<typeof express.static> {
  return express.static(UPLOADS_DIR, { maxAge: '7d' });
}

// ---------------------------------------------------------------------------
// Operações privilegiadas (mesma semântica do espaço: scrypt + aleatório)
// ---------------------------------------------------------------------------

export const privileged = {
  genRandomHex: { __priv: 'genRandomHex' },
  hashPassword: { __priv: 'hashPassword' },
  verifyPassword: { __priv: 'verifyPassword' },
} as const;

export async function executePrivileged(
  fn: unknown,
  args: Record<string, unknown>,
): Promise<Record<string, any>> {
  const kind = (fn as { __priv?: string })?.__priv;
  if (kind === 'genRandomHex') {
    return {
      hex: crypto.randomBytes(Number(args.bytes)).toString('hex'),
    };
  }
  if (kind === 'hashPassword') {
    return {
      hash: crypto
        .scryptSync(String(args.password), String(args.salt), 64)
        .toString('hex'),
    };
  }
  if (kind === 'verifyPassword') {
    const actual = crypto.scryptSync(
      String(args.password),
      String(args.salt),
      64,
    );
    const want = Buffer.from(String(args.expected), 'hex');
    return {
      ok:
        actual.length === want.length &&
        crypto.timingSafeEqual(actual, want),
    };
  }
  throw new Error('Operação privilegiada desconhecida.');
}

// ---------------------------------------------------------------------------
// Inferência (Gemini) — usada pelo Assistente do Magic Grafts
// ---------------------------------------------------------------------------

function zodToJsonSchema(schema: z.ZodTypeAny): Record<string, unknown> {
  const def = (schema as unknown as { _def: Record<string, unknown> })
    ._def;
  const typeName = def.typeName as string;
  const unwrap = (s: z.ZodTypeAny): z.ZodTypeAny => {
    const d = (s as unknown as { _def: Record<string, unknown> })._def;
    if (
      d.typeName === 'ZodOptional' ||
      d.typeName === 'ZodNullable' ||
      d.typeName === 'ZodDefault' ||
      d.typeName === 'ZodEffects'
    ) {
      return unwrap(
        (d.innerType ??
          d.schema ??
          (d as { type?: unknown }).type) as z.ZodTypeAny,
      );
    }
    return s;
  };
  const inner = unwrap(schema);
  const innerDef = (inner as unknown as { _def: Record<string, unknown> })
    ._def;
  const innerType = innerDef.typeName as string;
  switch (innerType) {
    case 'ZodObject': {
      const shape = (
        inner as unknown as {
          shape: Record<string, z.ZodTypeAny>;
        }
      ).shape;
      const properties: Record<string, unknown> = {};
      const required: string[] = [];
      for (const [key, field] of Object.entries(shape)) {
        properties[key] = zodToJsonSchema(field);
        const fdef = (field as unknown as { _def: { typeName: string } })
          ._def;
        if (fdef.typeName !== 'ZodOptional') required.push(key);
      }
      return { type: 'object', properties, required };
    }
    case 'ZodArray':
      return {
        type: 'array',
        items: zodToJsonSchema(
          (innerDef.type as unknown as z.ZodTypeAny) ?? z.string(),
        ),
      };
    case 'ZodEnum':
      return {
        type: 'string',
        enum: (innerDef.values as string[]) ?? [],
      };
    case 'ZodLiteral':
      return { type: 'string', enum: [innerDef.value as string] };
    case 'ZodNumber':
      return { type: 'number' };
    case 'ZodBoolean':
      return { type: 'boolean' };
    default:
      return { type: 'string' };
  }
}

async function inferenceComplete(
  prompt: string,
  opts?: { schema?: z.ZodTypeAny; model?: string },
): Promise<any> {
  // A chave vale a mesma do resto da plataforma: primeiro GEMINI_API_KEY
  // do .env, senão a chave salva no Admin API WiseMagic. Antes só lia o
  // .env, então no servidor a IA dos prompts não funcionava mesmo com a
  // chave salva no admin. A chave nunca sai do servidor.
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      'A chave do Gemini ainda não foi cadastrada. Cadastre no Admin Magic Prompts, na seção de Inteligência Artificial.',
    );
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const body: Record<string, unknown> = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.4 },
    };
    if (opts?.schema) {
      body.generationConfig = {
        temperature: 0.4,
        responseMimeType: 'application/json',
        responseSchema: zodToJsonSchema(opts.schema),
      };
    }
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`,
      {
        method: 'POST',
        // Chave no header x-goog-api-key, nunca na URL: as chaves novas de
        // autorização do AI Studio (AQ. ...) só valem por header.
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body),
        signal: controller.signal,
      },
    );
    if (!res.ok) {
      throw new Error(
        'O Gemini não respondeu agora. Tente de novo em alguns minutos.',
      );
    }
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('') ?? '';
    if (opts?.schema) {
      const start = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (start >= 0 && end > start) {
        return JSON.parse(text.slice(start, end + 1));
      }
      return JSON.parse(text);
    }
    return { text };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// defineAction + roteador Express por módulo
// ---------------------------------------------------------------------------

export interface ActionDef {
  description?: string;
  request: z.ZodTypeAny;
  response: z.ZodTypeAny;
  privileged?: unknown[];
  handler: (ctx: Ctx, args: never) => Promise<unknown>;
}

export type ActionsModule = Record<string, ActionDef>;

export function defineAction<TReq extends z.ZodTypeAny, TRes extends z.ZodTypeAny>(def: {
  description?: string;
  request: TReq;
  response: TRes;
  privileged?: unknown[];
  handler: (ctx: Ctx, args: z.infer<TReq>) => Promise<z.infer<TRes>>;
}): {
  description?: string;
  request: TReq;
  response: TRes;
  privileged?: unknown[];
  handler: (ctx: Ctx, args: z.infer<TReq>) => Promise<z.infer<TRes>>;
} {
  return def;
}

export interface Ctx {
  db: <T = unknown>() => JsonDb;
  executePrivileged: typeof executePrivileged;
  blobs: BlobStore;
  inference: { complete: typeof inferenceComplete };
  invalidateQueries: () => void;
  /** Usuário da sessão que chamou a ação (só existe quando o módulo tem
   * guarda — sem sessão a ação nem chega a rodar). */
  user?: AuthUser;
}

/** Chave segura para usar o e-mail da conta no nome de um arquivo ou
 * pasta (mesma regra do server/db.ts): só letras, números, _ e -. */
export function sanitizeUserKey(email: string): string {
  return (email || "sem-email")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_");
}

export function createModuleRouter(
  moduleName: string,
  Actions: Record<string, ActionDef>,
  schemaModule: Record<string, unknown>,
  opts?: {
    storeFile?: string;
    /** Guarda aplicado a TODAS as ações do módulo: "premium" (dona ou
     * assinatura ativa) ou "owner" (só a dona). Sem guarda, público. */
    guard?: "premium" | "owner";
    /** Quando true, cada conta logada usa seu próprio arquivo de dados
     * (data/apps/<modulo>_<email>.json) e sua própria pasta de uploads
     * (data/uploads/<modulo>_<email>/), então uma cliente só vê, edita e
     * apaga os próprios cálculos, materiais e gastos. A dona continua
     * usando o arquivo compartilhado de antes (data/apps/<modulo>.json),
     * então os dados atuais dela não mudam de lugar nem se perdem.
     * Exige sessão: sem guarda informado, o guarda vira "premium". */
    perUser?: boolean;
  },
): Router {
  const router = Router();
  const sharedDb = new JsonDb(moduleName, schemaModule, opts?.storeFile);
  const sharedBlobs = createBlobStore(moduleName);

  router.post('/:action', async (req: Request, res: Response) => {
    const def = Actions[req.params.action];
    if (!def) {
      res.status(404).json({ success: false, error: 'Ação não encontrada.' });
      return;
    }
    // Portão de acesso: sem sessão (ou sem assinatura / sem ser dono), a
    // ação nem chega a rodar. O token vem no cabeçalho x-session-token ou
    // Authorization (veja src/lib/space-client.ts) ou no corpo { token }.
    // Módulo por usuário exige sessão mesmo sem guarda informado.
    const guard = opts?.guard ?? (opts?.perUser ? "premium" : undefined);
    let user: AuthUser | undefined;
    if (guard) {
      if (!authorize(req, res, guard)) return;
      user = (req as AuthedRequest).user;
      // Segunda tranca do admin: com a senha do admin já definida, só a
      // dona com o desbloqueio válido entra nos módulos do admin — mesmo
      // com a sessão da plataforma, sem a senha do admin não entra.
      if (guard === "owner" && user && !isAdminUnlockedForRequest(req, user.id)) {
        res.status(403).json({
          success: false,
          error: "Digite a senha do admin para entrar no painel do dono.",
        });
        return;
      }
    }
    const args = (req.body ?? {}) as Record<string, unknown>;
    const parsed = def.request.safeParse(args);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      res.status(400).json({
        success: false,
        error: first
          ? `Dados inválidos: ${first.path.join('.') || 'campo'} — ${first.message}`
          : 'Dados inválidos.',
      });
      return;
    }
    // Banco e arquivos do usuário da sessão (ou os compartilhados, como
    // antes, nos módulos que não são por usuário). A dona usa o arquivo
    // compartilhado de antes; cada cliente usa o seu próprio arquivo, que
    // começa vazio — nada de uma conta aparece na outra.
    let db = sharedDb;
    let blobs = sharedBlobs;
    if (opts?.perUser && user && user.role !== "owner") {
      const key = sanitizeUserKey(user.email);
      db = new JsonDb(moduleName, schemaModule, `apps/${moduleName}_${key}.json`);
      blobs = createBlobStore(`${moduleName}_${key}`);
    }
    let invalidated = false;
    const ctx: Ctx = {
      db: () => db,
      executePrivileged,
      blobs,
      inference: { complete: inferenceComplete },
      // No espaço, invalidateQueries() sem argumentos invalida todas as
      // consultas ativas do cliente; o cliente (space-client) refaz as
      // consultas quando a resposta traz invalidated: true.
      invalidateQueries: () => {
        invalidated = true;
      },
      user,
    };
    try {
      const result = await def.handler(ctx, parsed.data as never);
      res.json({ success: true, data: result, invalidated });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Algo deu errado. Tente de novo.';
      res.status(400).json({ success: false, error: message });
    }
  });

  return router;
}
