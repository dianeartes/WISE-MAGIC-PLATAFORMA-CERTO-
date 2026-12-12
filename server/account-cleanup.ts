// ---------------------------------------------------------------------------
// Limpeza automática de contas inadimplentes — WiseMagic.
//
// Regra aprovada pela dona: quando a assinatura vence, a cliente recebe
// aviso por e-mail; recebe outro com 1 mês sem pagar e um aviso final
// 7 dias antes da limpeza. Com 3 meses completos de vencimento sem pagar,
// a conta, a loja e os dados por conta dela são apagados para não pesarem
// no servidor. O histórico do Financeiro fica guardado.
//
// Travas de segurança:
// - a conta da dona (role "owner") nunca entra na limpeza;
// - conta com período pago no futuro nunca entra (pagou de novo = para);
// - conta que nunca assinou (sem fim de período pago) não entra;
// - nada é apagado antes dos 3 meses completos;
// - nada é apagado sem o aviso final ter sido enviado; se o aviso final
//   atrasar (servidor fora do ar, e-mail falhando, conta já vencida há
//   mais de 3 meses quando a regra entra no ar), a exclusão espera mais
//   7 dias depois dele;
// - se auth.json ou o registro da limpeza estiverem ilegíveis, a rotina
//   para sem apagar nada (falha fechada).
//
// O registro fica em data/account-cleanup.json: avisos enviados/falhados,
// exclusões em andamento/concluídas e um histórico de eventos para a dona
// conferir. A exclusão manual da lixeira de Contas usa o mesmo caminho
// (deleteAccountAndData), então manual e automática apagam as mesmas
// coisas: conta, assinatura, sessões, códigos de recuperação, ateliê/loja
// e os arquivos por conta de costura, grafts e moldes.
// ---------------------------------------------------------------------------
import fs from "node:fs";
import path from "node:path";
import {
  getEffectiveSettings,
  sanitizeId,
  type AuthSubscription,
  type AuthUser,
} from "./db";
import { PLAN_LINK_DEFAULT } from "./subscriptions";
import { sanitizeUserKey } from "./space-compat";

const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_ZONE = "America/Sao_Paulo";
const SITE_URL = "https://www.wisemagic.com.br/";
const PER_USER_MODULES = ["costura", "grafts", "studio-moldes", "mascotinho-escolar"] as const;
const ELIGIBLE_STATUSES = new Set(["active", "expired", "pending"]);

export type CleanupNoticeStage = "vencimento" | "um-mes" | "final";

const NOTICE_STAGES: CleanupNoticeStage[] = ["vencimento", "um-mes", "final"];

export interface CleanupSchedule {
  /** Quando o período pago terminou. */
  expiredAt: number;
  /** Aviso de 1 mês sem pagar. */
  oneMonthAt: number;
  /** Aviso final: 7 dias antes da limpeza. */
  finalNoticeAt: number;
  /** Limpeza: 3 meses completos depois do vencimento. */
  deletionAt: number;
}

interface NoticeRecord {
  userId: number;
  email: string;
  periodEnd: number;
  stage: CleanupNoticeStage;
  status: "sent" | "failed" | "skipped";
  attempts: number;
  sentAt?: number;
  lastAttemptAt?: number;
  lastError?: string;
}

interface DeletionJob {
  userId: number;
  email: string;
  name: string;
  source: "manual" | "automatic";
  periodEnd: number | null;
  status:
    | "pending"
    | "files-pending"
    | "completed"
    | "cancelled"
    | "interrupted"
    | "blocked-new-account";
  startedAt: number;
  authDeletedAt?: number;
  completedAt?: number;
  attempts: number;
  lastAttemptAt?: number;
  lastError?: string;
  filesDeleted: string[];
}

interface CleanupEvent {
  at: number;
  type: string;
  userId?: number;
  email?: string;
  stage?: CleanupNoticeStage;
  message: string;
}

export interface AccountCleanupState {
  version: 1;
  notices: Record<string, NoticeRecord>;
  deletions: Record<string, DeletionJob>;
  events: CleanupEvent[];
}

type RawAuth = Record<string, unknown> & {
  users: AuthUser[];
  subscriptions: AuthSubscription[];
};

function defaultDataDir(): string {
  return path.resolve(process.cwd(), "data");
}

function emptyState(): AccountCleanupState {
  return { version: 1, notices: {}, deletions: {}, events: [] };
}

function stateFile(dataDir: string): string {
  return path.join(dataDir, "account-cleanup.json");
}

function writeJsonAtomic(filePath: string, value: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), "utf-8");
  fs.renameSync(tmp, filePath);
}

/**
 * Lê o registro da limpeza. Arquivo ausente = registro vazio. Arquivo
 * ilegível = erro: sem saber quais avisos já foram, a rotina não apaga
 * nada.
 */
export function readAccountCleanupState(
  dataDir: string = defaultDataDir(),
): AccountCleanupState {
  const file = stateFile(dataDir);
  if (!fs.existsSync(file)) return emptyState();
  const parsed = JSON.parse(fs.readFileSync(file, "utf-8")) as Partial<
    AccountCleanupState
  >;
  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof parsed.notices !== "object" ||
    parsed.notices === null ||
    typeof parsed.deletions !== "object" ||
    parsed.deletions === null ||
    !Array.isArray(parsed.events)
  ) {
    throw new Error("Registro da limpeza automática ilegível.");
  }
  return {
    version: 1,
    notices: parsed.notices as Record<string, NoticeRecord>,
    deletions: parsed.deletions as Record<string, DeletionJob>,
    events: parsed.events as CleanupEvent[],
  };
}

function saveState(dataDir: string, state: AccountCleanupState): void {
  // Histórico com teto: o registro é para conferir, não para crescer sem fim.
  if (state.events.length > 1000) {
    state.events = state.events.slice(-1000);
  }
  writeJsonAtomic(stateFile(dataDir), state);
}

function addEvent(
  state: AccountCleanupState,
  event: CleanupEvent,
): void {
  state.events.push(event);
}

/**
 * Lê data/auth.json sem inventar um banco vazio quando algo está errado.
 * Diferente da leitura comum (que devolve vazio para a tela não cair),
 * aqui arquivo ausente/ilegível/malformado para a limpeza: apagar conta
 * com base numa leitura errada é o pior resultado possível.
 */
function readAuthStrict(dataDir: string): RawAuth {
  const file = path.join(dataDir, "auth.json");
  const parsed = JSON.parse(fs.readFileSync(file, "utf-8")) as Record<
    string,
    unknown
  >;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("auth.json ilegível: limpeza automática interrompida.");
  }
  if (!Array.isArray(parsed.users) || !Array.isArray(parsed.subscriptions)) {
    throw new Error("auth.json sem contas/assinaturas: limpeza interrompida.");
  }
  for (const user of parsed.users as Array<Record<string, unknown>>) {
    if (
      !user ||
      typeof user.id !== "number" ||
      typeof user.email !== "string" ||
      typeof user.role !== "string"
    ) {
      throw new Error("auth.json com conta malformada: limpeza interrompida.");
    }
  }
  for (const sub of parsed.subscriptions as Array<Record<string, unknown>>) {
    if (
      !sub ||
      typeof sub.userId !== "number" ||
      typeof sub.status !== "string" ||
      (sub.currentPeriodEnd !== null &&
        sub.currentPeriodEnd !== undefined &&
        typeof sub.currentPeriodEnd !== "number")
    ) {
      throw new Error(
        "auth.json com assinatura malformada: limpeza interrompida.",
      );
    }
  }
  return parsed as RawAuth;
}

// --- Datas: meses de calendário no fuso da dona ---------------------------

interface WallTime {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function wallTimeInZone(ms: number, timeZone: string): WallTime {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ms));
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") % 24,
    minute: get("minute"),
    second: get("second"),
  };
}

function zonedTimeToUtc(wall: WallTime, ms: number, timeZone: string): number {
  const wallAsUtc = Date.UTC(
    wall.year,
    wall.month - 1,
    wall.day,
    wall.hour,
    wall.minute,
    wall.second,
    ms,
  );
  // Deslocamento do fuso naquele instante; duas passadas para acertar
  // viradas de horário de verão, se um dia voltarem.
  let utc = wallAsUtc;
  for (let i = 0; i < 2; i++) {
    const seen = wallTimeInZone(utc, timeZone);
    const seenAsUtc = Date.UTC(
      seen.year,
      seen.month - 1,
      seen.day,
      seen.hour,
      seen.minute,
      seen.second,
      ms,
    );
    utc = wallAsUtc - (seenAsUtc - utc);
  }
  return utc;
}

/** Soma meses de calendário (15/jan + 3 meses = 15/abr), no fuso da dona. */
export function addCalendarMonths(
  ms: number,
  months: number,
  timeZone: string = TIME_ZONE,
): number {
  const wall = wallTimeInZone(ms, timeZone);
  const totalMonths = wall.year * 12 + (wall.month - 1) + months;
  const year = Math.floor(totalMonths / 12);
  const month = (totalMonths % 12) + 1;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(wall.day, daysInMonth);
  return zonedTimeToUtc(
    { ...wall, year, month, day },
    ((ms % 1000) + 1000) % 1000,
    timeZone,
  );
}

export function cleanupSchedule(periodEnd: number): CleanupSchedule {
  const deletionAt = addCalendarMonths(periodEnd, 3);
  return {
    expiredAt: periodEnd,
    oneMonthAt: addCalendarMonths(periodEnd, 1),
    finalNoticeAt: deletionAt - 7 * DAY_MS,
    deletionAt,
  };
}

function noticeThreshold(
  schedule: CleanupSchedule,
  stage: CleanupNoticeStage,
): number {
  if (stage === "vencimento") return schedule.expiredAt;
  if (stage === "um-mes") return schedule.oneMonthAt;
  return schedule.finalNoticeAt;
}

/** Aviso mais avançado que já venceu (não manda três de uma vez). */
export function dueNoticeStage(
  periodEnd: number,
  now: number,
): CleanupNoticeStage | null {
  const schedule = cleanupSchedule(periodEnd);
  let due: CleanupNoticeStage | null = null;
  for (const stage of NOTICE_STAGES) {
    if (now >= noticeThreshold(schedule, stage)) due = stage;
  }
  return due;
}

/**
 * Quando a exclusão pode acontecer: 3 meses completos E pelo menos 7 dias
 * depois do aviso final enviado. Sem aviso final enviado, não apaga.
 */
export function deletionDueAt(
  periodEnd: number,
  finalNoticeSentAt: number | null | undefined,
): number | null {
  if (!finalNoticeSentAt) return null;
  return Math.max(
    cleanupSchedule(periodEnd).deletionAt,
    finalNoticeSentAt + 7 * DAY_MS,
  );
}

// --- Quem entra na limpeza -------------------------------------------------

export interface CleanupCandidate {
  user: AuthUser;
  periodEnd: number;
  subscriptionStatus: string;
}

function candidateForUser(
  user: AuthUser,
  subscriptions: AuthSubscription[],
  now: number,
): CleanupCandidate | null {
  if (user.role === "owner") return null;
  const mine = subscriptions.filter((s) => s.userId === user.id);
  const periodEnds = mine
    .map((s) => s.currentPeriodEnd)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (periodEnds.length === 0) return null; // nunca assinou: não entra
  // Período pago ainda no futuro (assinatura ativa ou cancelada mas paga
  // até lá): não é inadimplência ainda.
  if (periodEnds.some((end) => end > now)) return null;
  const eligible = mine.filter(
    (s) =>
      ELIGIBLE_STATUSES.has(s.status) &&
      typeof s.currentPeriodEnd === "number" &&
      Number.isFinite(s.currentPeriodEnd),
  );
  if (eligible.length === 0) return null;
  const periodEnd = Math.max(...eligible.map((s) => s.currentPeriodEnd!));
  // Se existe um período mais novo fora dos status conhecidos, os dados
  // estão estranhos: não mexe.
  if (Math.max(...periodEnds) !== periodEnd) return null;
  const sub = eligible.find((s) => s.currentPeriodEnd === periodEnd)!;
  return { user, periodEnd, subscriptionStatus: sub.status };
}

function noticeKey(
  userId: number,
  email: string,
  periodEnd: number,
  stage: CleanupNoticeStage,
): string {
  return `${userId}:${email.trim().toLowerCase()}:${periodEnd}:${stage}`;
}

function finalNoticeSentAt(
  state: AccountCleanupState,
  userId: number,
  email: string,
  periodEnd: number,
): number | null {
  const rec = state.notices[noticeKey(userId, email, periodEnd, "final")];
  return rec?.status === "sent" && typeof rec.sentAt === "number"
    ? rec.sentAt
    : null;
}

// --- Situação para a tela Contas e assinaturas ----------------------------

export interface AccountCleanupStatus {
  stage:
    | "vencida"
    | "um-mes"
    | "aviso-final"
    | "aguardando-aviso-final"
    | "pronta-para-limpeza";
  expiredAt: string;
  deletionAt: string | null;
  daysUntilDeletion: number | null;
  finalNoticeSentAt: string | null;
}

export function getAccountCleanupStatus(
  input: {
    userId: number;
    email: string;
    role: string;
    subscriptionStatus: string;
    currentPeriodEnd: string | number | null;
  },
  now: number = Date.now(),
  state?: AccountCleanupState | null,
): AccountCleanupStatus | null {
  if (input.role === "owner") return null;
  if (!ELIGIBLE_STATUSES.has(input.subscriptionStatus)) return null;
  const periodEnd =
    typeof input.currentPeriodEnd === "number"
      ? input.currentPeriodEnd
      : input.currentPeriodEnd
        ? Date.parse(input.currentPeriodEnd)
        : NaN;
  if (!Number.isFinite(periodEnd) || periodEnd > now) return null;

  let resolvedState = state;
  if (resolvedState === undefined) {
    try {
      resolvedState = readAccountCleanupState();
    } catch {
      resolvedState = null;
    }
  }
  const sentAt = resolvedState
    ? finalNoticeSentAt(resolvedState, input.userId, input.email, periodEnd)
    : null;
  const dueAt = deletionDueAt(periodEnd, sentAt);
  const schedule = cleanupSchedule(periodEnd);

  let stage: AccountCleanupStatus["stage"];
  if (dueAt !== null && now >= dueAt) stage = "pronta-para-limpeza";
  else if (now >= schedule.finalNoticeAt && sentAt === null)
    stage = "aguardando-aviso-final";
  else if (now >= schedule.finalNoticeAt) stage = "aviso-final";
  else if (now >= schedule.oneMonthAt) stage = "um-mes";
  else stage = "vencida";

  return {
    stage,
    expiredAt: new Date(periodEnd).toISOString(),
    deletionAt: dueAt !== null ? new Date(dueAt).toISOString() : null,
    daysUntilDeletion:
      dueAt !== null
        ? Math.max(0, Math.ceil((dueAt - now) / DAY_MS))
        : null,
    finalNoticeSentAt:
      sentAt !== null ? new Date(sentAt).toISOString() : null,
  };
}

// --- Avisos por e-mail ------------------------------------------------------

export interface CleanupEmail {
  to: string;
  subject: string;
  text: string;
  stage: CleanupNoticeStage;
  userId: number;
  periodEnd: number;
  deletionAt: number;
}

export type SendCleanupEmail = (email: CleanupEmail) => Promise<void>;

function fmtDatePtBr(ms: number): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(ms));
}

function composeEmail(
  candidate: CleanupCandidate,
  stage: CleanupNoticeStage,
  now: number,
  subscribeLink: string,
): CleanupEmail {
  const schedule = cleanupSchedule(candidate.periodEnd);
  // No aviso final atrasado, a limpeza espera 7 dias contados de hoje.
  const deletionAt =
    stage === "final"
      ? Math.max(schedule.deletionAt, now + 7 * DAY_MS)
      : schedule.deletionAt;
  const firstName = (candidate.user.name || "").trim().split(/\s+/)[0] || "";
  const hello = firstName ? `Olá, ${firstName}!` : "Olá!";
  const expired = fmtDatePtBr(candidate.periodEnd);
  const deletion = fmtDatePtBr(deletionAt);
  const howToPay = [
    `Para continuar, assine de novo aqui: ${subscribeLink}`,
    `Use o mesmo e-mail desta conta (${candidate.user.email}) para a WiseMagic reconhecer o pagamento. Depois, entre em ${SITE_URL} e toque em "Já paguei — verificar agora".`,
    "Se você já pagou, pode ignorar este aviso: assim que o pagamento for reconhecido, nada é apagado.",
  ].join("\n\n");

  let subject: string;
  let body: string;
  if (stage === "vencimento") {
    subject = "Sua assinatura WiseMagic venceu";
    body = [
      hello,
      `Sua assinatura da WiseMagic venceu em ${expired} e o acesso Premium ficou pausado.`,
      `Sua loja e seus dados continuam guardados por enquanto. Se a assinatura não for renovada, eles serão apagados em ${deletion} (3 meses depois do vencimento), para não pesarem no sistema. Antes disso, você ainda recebe outros avisos.`,
      howToPay,
    ].join("\n\n");
  } else if (stage === "um-mes") {
    subject = "Faz 1 mês que sua assinatura WiseMagic venceu";
    body = [
      hello,
      `Sua assinatura da WiseMagic venceu em ${expired} e continua sem renovação.`,
      `Sua loja e seus dados ainda estão guardados, mas serão apagados em ${deletion} se a assinatura não for renovada até lá. Depois de apagados, não tem como recuperar.`,
      howToPay,
    ].join("\n\n");
  } else {
    subject = "Último aviso: sua loja WiseMagic será apagada em 7 dias";
    body = [
      hello,
      `Este é o último aviso. Sua assinatura da WiseMagic venceu em ${expired} e não foi renovada.`,
      `Em ${deletion}, sua conta, sua loja e seus dados serão apagados de vez para não pesarem no sistema. Depois disso, não tem como recuperar.`,
      howToPay,
    ].join("\n\n");
  }

  return {
    to: candidate.user.email,
    subject,
    text: `${body}\n\nWiseMagic — um só lugar pra criar, vender e crescer.`,
    stage,
    userId: candidate.user.id,
    periodEnd: candidate.periodEnd,
    deletionAt,
  };
}

async function sendEmailViaResend(email: CleanupEmail): Promise<void> {
  const cfg = getEffectiveSettings();
  if (!cfg.emailApiKey || !cfg.emailFrom) {
    throw new Error("E-mail automático (Resend) não configurado.");
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.emailApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: cfg.emailFrom,
        to: [email.to],
        subject: email.subject,
        text: email.text,
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      throw new Error(`Resend recusou o envio (HTTP ${res.status}).`);
    }
  } finally {
    clearTimeout(timer);
  }
}

// --- Exclusão da conta e dos dados -----------------------------------------

function perAccountPaths(
  dataDir: string,
  email: string,
): Array<{ full: string; label: string }> {
  const key = sanitizeUserKey(email);
  const paths = [
    {
      full: path.join(dataDir, `artisan_${sanitizeId(email)}.json`),
      label: `artisan_${sanitizeId(email)}.json`,
    },
  ];
  for (const mod of PER_USER_MODULES) {
    paths.push({
      full: path.join(dataDir, "apps", `${mod}_${key}.json`),
      label: `apps/${mod}_${key}.json`,
    });
    paths.push({
      full: path.join(dataDir, "uploads", `${mod}_${key}`),
      label: `uploads/${mod}_${key}`,
    });
  }
  return paths;
}

function deletePerAccountFiles(
  dataDir: string,
  email: string,
): { deleted: string[]; errors: string[] } {
  const deleted: string[] = [];
  const errors: string[] = [];
  for (const { full, label } of perAccountPaths(dataDir, email)) {
    try {
      const stat = fs.lstatSync(full);
      if (stat.isSymbolicLink()) {
        // Nunca seguir link: apaga só o link, não o destino.
        fs.unlinkSync(full);
      } else {
        fs.rmSync(full, { recursive: true, force: true });
      }
      deleted.push(label);
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") continue;
      errors.push(
        `${label}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
  return { deleted, errors };
}

export interface DeleteAccountAndDataOptions {
  dataDir?: string;
  source: "manual" | "automatic";
  /** Na automática: só apaga se o vencimento continuar exatamente este. */
  expectedPeriodEnd?: number;
  now?: number;
}

export interface DeleteAccountAndDataResult {
  userId: number;
  email: string;
  name: string;
  filesDeleted: string[];
  fileErrors: string[];
  jobStatus: DeletionJob["status"];
}

/**
 * Apaga uma conta e os dados por conta dela — o mesmo caminho para a
 * lixeira manual e para a limpeza automática. O histórico do Financeiro
 * (data/apps/financeiro.json) nunca é tocado.
 *
 * Ordem pensada para não deixar a conta quebrada pela metade: primeiro o
 * registro da exclusão é gravado; depois a conta sai do auth.json numa
 * escrita só (conferindo tudo de novo no mesmo instante, sem espera no
 * meio — se ela pagou, a automática desiste); por último os arquivos. Se
 * algum arquivo falhar, a exclusão fica registrada como pendente e a
 * rotina tenta de novo depois, sem apagar arquivos de uma conta nova que
 * tenha sido criada com o mesmo e-mail.
 */
export function deleteAccountAndData(
  userId: number,
  opts: DeleteAccountAndDataOptions,
): DeleteAccountAndDataResult {
  const dataDir = opts.dataDir ?? defaultDataDir();
  const now = opts.now ?? Date.now();
  fs.mkdirSync(dataDir, { recursive: true });

  const state = readAccountCleanupState(dataDir);
  const auth = readAuthStrict(dataDir);
  const target = auth.users.find((u) => u.id === userId);
  if (!target) throw new Error("Conta não encontrada.");
  if (target.role === "owner") {
    throw new Error("A conta da dona não pode ser excluída.");
  }
  if (opts.source === "automatic") {
    const candidate = candidateForUser(target, auth.subscriptions, now);
    const sentAt =
      candidate && opts.expectedPeriodEnd !== undefined
        ? finalNoticeSentAt(state, target.id, target.email, candidate.periodEnd)
        : null;
    const dueAt =
      candidate && opts.expectedPeriodEnd !== undefined
        ? deletionDueAt(candidate.periodEnd, sentAt)
        : null;
    if (
      !candidate ||
      candidate.periodEnd !== opts.expectedPeriodEnd ||
      dueAt === null ||
      now < dueAt
    ) {
      throw new Error(
        "A conta não está mais na limpeza (pagou, foi renovada ou ainda não venceu o prazo). Nada foi apagado.",
      );
    }
  }

  const jobKey =
    opts.source === "automatic"
      ? `automatic:${target.id}:${target.email.trim().toLowerCase()}:${opts.expectedPeriodEnd}`
      : `manual:${target.id}:${target.email.trim().toLowerCase()}:${now}`;
  const job: DeletionJob = state.deletions[jobKey] ?? {
    userId: target.id,
    email: target.email,
    name: target.name,
    source: opts.source,
    periodEnd: opts.expectedPeriodEnd ?? null,
    status: "pending",
    startedAt: now,
    attempts: 0,
    filesDeleted: [],
  };
  job.status = "pending";
  job.attempts += 1;
  job.lastAttemptAt = now;
  state.deletions[jobKey] = job;
  addEvent(state, {
    at: now,
    type: "deletion-started",
    userId: target.id,
    email: target.email,
    message:
      opts.source === "automatic"
        ? "Limpeza automática iniciada (3 meses sem pagar, com aviso final enviado)."
        : "Exclusão manual iniciada pela dona.",
  });
  // Sem registro gravado, não apaga: a dona precisa poder conferir depois.
  saveState(dataDir, state);

  // Conferência final e escrita no mesmo instante, sem await no meio:
  // nenhum pagamento consegue entrar entre a conferência e a exclusão.
  const fresh = readAuthStrict(dataDir);
  const freshTarget = fresh.users.find((u) => u.id === userId);
  if (!freshTarget) throw new Error("Conta não encontrada.");
  if (freshTarget.role === "owner") {
    throw new Error("A conta da dona não pode ser excluída.");
  }
  if (opts.source === "automatic") {
    const candidate = candidateForUser(freshTarget, fresh.subscriptions, now);
    if (!candidate || candidate.periodEnd !== opts.expectedPeriodEnd) {
      job.status = "cancelled";
      job.lastError = "Conta saiu da limpeza antes da exclusão.";
      addEvent(state, {
        at: now,
        type: "deletion-cancelled",
        userId: target.id,
        email: target.email,
        message: "Exclusão automática cancelada: a conta não estava mais vencida.",
      });
      saveState(dataDir, state);
      throw new Error(
        "A conta não está mais na limpeza (pagou ou foi renovada). Nada foi apagado.",
      );
    }
  }
  for (const table of [
    "sessions",
    "recovery_codes",
    "admin_sessions",
    "subscriptions",
    "users",
  ]) {
    const rows = fresh[table];
    if (rows !== undefined && !Array.isArray(rows)) {
      throw new Error(`auth.json com tabela ${table} ilegível. Nada foi apagado.`);
    }
  }
  const byUserId = <T,>(rows: T): T =>
    Array.isArray(rows)
      ? (rows.filter(
          (r) =>
            !r ||
            typeof r !== "object" ||
            (r as Record<string, unknown>).userId !== userId,
        ) as T)
      : rows;
  fresh.sessions = byUserId(fresh.sessions);
  fresh.recovery_codes = byUserId(fresh.recovery_codes);
  fresh.admin_sessions = byUserId(fresh.admin_sessions);
  fresh.subscriptions = byUserId(fresh.subscriptions);
  fresh.users = fresh.users.filter((u) => u.id !== userId);
  writeJsonAtomic(path.join(dataDir, "auth.json"), fresh);

  job.status = "files-pending";
  job.authDeletedAt = now;
  try {
    saveState(dataDir, state);
  } catch {
    // O registro em disco continua "pending" sem a conta: a rotina
    // reconhece e termina de apagar os arquivos depois.
  }

  const { deleted, errors } = deletePerAccountFiles(dataDir, target.email);
  job.filesDeleted = [...new Set([...job.filesDeleted, ...deleted])];
  if (errors.length === 0) {
    job.status = "completed";
    job.completedAt = now;
    delete job.lastError;
    addEvent(state, {
      at: now,
      type: "deletion-completed",
      userId: target.id,
      email: target.email,
      message: `Conta e dados apagados (${deleted.length} arquivo(s)/pasta(s) por conta). Histórico do Financeiro mantido.`,
    });
  } else {
    job.status = "files-pending";
    job.lastError = errors.join("; ");
    addEvent(state, {
      at: now,
      type: "deletion-files-pending",
      userId: target.id,
      email: target.email,
      message: `Conta apagada, mas arquivo(s) ficaram pendentes: ${errors.join("; ")}`,
    });
  }
  try {
    saveState(dataDir, state);
  } catch (err) {
    console.error("[limpeza] não foi possível gravar o registro:", err);
  }

  return {
    userId: target.id,
    email: target.email,
    name: target.name,
    filesDeleted: deleted,
    fileErrors: errors,
    jobStatus: job.status,
  };
}

// --- Rotina periódica --------------------------------------------------------

export interface RunAccountCleanupOptions {
  now?: number;
  dataDir?: string;
  sendEmail?: SendCleanupEmail;
  subscribeLink?: string;
}

export interface RunAccountCleanupResult {
  checked: number;
  noticesSent: number;
  noticesFailed: number;
  deletionsCompleted: number;
  deletionsPending: number;
  alreadyRunning: boolean;
}

let cleanupRunning = false;

/**
 * Uma passada da limpeza: termina exclusões pendentes, manda os avisos
 * que venceram e apaga quem completou 3 meses com aviso final enviado.
 * Sem WhatsApp: não existe caminho de envio de WhatsApp no servidor (só
 * links wa.me para a cliente abrir), então os avisos são só por e-mail.
 */
export async function runAccountCleanup(
  opts: RunAccountCleanupOptions = {},
): Promise<RunAccountCleanupResult> {
  const result: RunAccountCleanupResult = {
    checked: 0,
    noticesSent: 0,
    noticesFailed: 0,
    deletionsCompleted: 0,
    deletionsPending: 0,
    alreadyRunning: false,
  };
  if (cleanupRunning) {
    result.alreadyRunning = true;
    return result;
  }
  cleanupRunning = true;
  try {
    const dataDir = opts.dataDir ?? defaultDataDir();
    const now = opts.now ?? Date.now();
    const sendEmail = opts.sendEmail ?? sendEmailViaResend;
    const subscribeLink =
      opts.subscribeLink ??
      getEffectiveSettings().mercadoPagoLink ??
      PLAN_LINK_DEFAULT;
    const link = subscribeLink || PLAN_LINK_DEFAULT;

    // Leitura estrita: auth ou registro ilegível = não mexe em nada.
    let auth = readAuthStrict(dataDir);
    let state = readAccountCleanupState(dataDir);

    // 1. Exclusões que ficaram pelo caminho (ex.: servidor reiniciou no
    // meio, ou um arquivo não apagou).
    for (const [jobKey, job] of Object.entries(state.deletions)) {
      if (job.status !== "pending" && job.status !== "files-pending") continue;
      const stillThere = auth.users.find((u) => u.id === job.userId);
      if (stillThere && job.status === "pending") {
        // A conta continua lá: se saiu da limpeza (pagou), cancela o
        // registro; se continua vencida, a passada abaixo cuida dela.
        const candidate =
          job.source === "automatic"
            ? candidateForUser(stillThere, auth.subscriptions, now)
            : null;
        if (job.source === "manual" || !candidate || candidate.periodEnd !== job.periodEnd) {
          job.status = job.source === "manual" ? "interrupted" : "cancelled";
          job.lastError =
            job.source === "manual"
              ? "Exclusão manual interrompida antes de apagar a conta."
              : "Conta saiu da limpeza antes da exclusão.";
          addEvent(state, {
            at: now,
            type: "deletion-cancelled",
            userId: job.userId,
            email: job.email,
            message: job.lastError,
          });
          saveState(dataDir, state);
        }
        continue;
      }
      if (stillThere) continue; // files-pending com conta presente: não mexe
      // Conta já apagada: só faltam os arquivos. Se uma conta nova foi
      // criada com o mesmo e-mail, os arquivos podem ser dela: não apaga.
      const recreated = auth.users.some(
        (u) => u.email.trim().toLowerCase() === job.email.trim().toLowerCase(),
      );
      if (recreated) {
        job.status = "blocked-new-account";
        job.lastError =
          "Uma conta nova com o mesmo e-mail existe; arquivos antigos não foram apagados para não mexer nos dados dela.";
        addEvent(state, {
          at: now,
          type: "deletion-files-blocked",
          userId: job.userId,
          email: job.email,
          message: job.lastError,
        });
        saveState(dataDir, state);
        continue;
      }
      const { deleted, errors } = deletePerAccountFiles(dataDir, job.email);
      job.attempts += 1;
      job.lastAttemptAt = now;
      job.filesDeleted = [...new Set([...job.filesDeleted, ...deleted])];
      if (errors.length === 0) {
        job.status = "completed";
        job.completedAt = now;
        delete job.lastError;
        result.deletionsCompleted += 1;
        addEvent(state, {
          at: now,
          type: "deletion-completed",
          userId: job.userId,
          email: job.email,
          message: "Arquivos pendentes apagados; exclusão concluída.",
        });
      } else {
        job.status = "files-pending";
        job.lastError = errors.join("; ");
        result.deletionsPending += 1;
        addEvent(state, {
          at: now,
          type: "deletion-files-pending",
          userId: job.userId,
          email: job.email,
          message: `Arquivo(s) ainda pendentes: ${errors.join("; ")}`,
        });
      }
      state.deletions[jobKey] = job;
      saveState(dataDir, state);
    }

    // 2. Avisos e exclusões das contas vencidas. Relê a cada conta: um
    // pagamento pode cair enquanto o e-mail da conta anterior é enviado,
    // e quem pagou não recebe aviso nem entra na exclusão.
    auth = readAuthStrict(dataDir);
    const userIds = auth.users.map((u) => u.id);
    for (const userId of userIds) {
      auth = readAuthStrict(dataDir);
      state = readAccountCleanupState(dataDir);
      const user = auth.users.find((u) => u.id === userId);
      if (!user) continue;
      const candidate = candidateForUser(user, auth.subscriptions, now);
      if (!candidate) continue;
      result.checked += 1;

      const sentAt = finalNoticeSentAt(
        state,
        user.id,
        user.email,
        candidate.periodEnd,
      );
      const dueAt = deletionDueAt(candidate.periodEnd, sentAt);
      if (dueAt !== null && now >= dueAt) {
        try {
          const deleted = deleteAccountAndData(user.id, {
            dataDir,
            source: "automatic",
            expectedPeriodEnd: candidate.periodEnd,
            now,
          });
          if (deleted.jobStatus === "completed") {
            result.deletionsCompleted += 1;
          } else {
            result.deletionsPending += 1;
          }
        } catch (err) {
          // Pagou no meio do caminho ou algo falhou antes de apagar:
          // registra e segue; a próxima passada confere de novo.
          console.warn(
            `[limpeza] exclusão automática de ${user.email} não aconteceu:`,
            err instanceof Error ? err.message : err,
          );
        }
        // O auth mudou: relê antes da próxima conta.
        auth = readAuthStrict(dataDir);
        state = readAccountCleanupState(dataDir);
        continue;
      }

      const stage = dueNoticeStage(candidate.periodEnd, now);
      if (!stage) continue;
      const key = noticeKey(user.id, user.email, candidate.periodEnd, stage);
      const existing = state.notices[key];
      if (existing?.status === "sent" || existing?.status === "skipped") {
        continue;
      }
      const email = composeEmail(candidate, stage, now, link);
      try {
        await sendEmail(email);
        state.notices[key] = {
          userId: user.id,
          email: user.email,
          periodEnd: candidate.periodEnd,
          stage,
          status: "sent",
          attempts: (existing?.attempts ?? 0) + 1,
          sentAt: now,
          lastAttemptAt: now,
        };
        // Avisos anteriores que nunca foram não vão em enxurrada depois:
        // o mais avançado já conta a história inteira.
        for (const earlier of NOTICE_STAGES) {
          if (earlier === stage) break;
          const earlierKey = noticeKey(
            user.id,
            user.email,
            candidate.periodEnd,
            earlier,
          );
          if (!state.notices[earlierKey]) {
            state.notices[earlierKey] = {
              userId: user.id,
              email: user.email,
              periodEnd: candidate.periodEnd,
              stage: earlier,
              status: "skipped",
              attempts: 0,
            };
          }
        }
        addEvent(state, {
          at: now,
          type: "notice-sent",
          userId: user.id,
          email: user.email,
          stage,
          message: `Aviso "${stage}" enviado por e-mail. Limpeza prevista para ${fmtDatePtBr(email.deletionAt)} se não pagar.`,
        });
        saveState(dataDir, state);
        result.noticesSent += 1;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        state.notices[key] = {
          userId: user.id,
          email: user.email,
          periodEnd: candidate.periodEnd,
          stage,
          status: "failed",
          attempts: (existing?.attempts ?? 0) + 1,
          lastAttemptAt: now,
          lastError: message,
        };
        addEvent(state, {
          at: now,
          type: "notice-failed",
          userId: user.id,
          email: user.email,
          stage,
          message: `Aviso "${stage}" não foi enviado: ${message} A exclusão espera o aviso final ser enviado.`,
        });
        saveState(dataDir, state);
        result.noticesFailed += 1;
      }
    }
    return result;
  } finally {
    cleanupRunning = false;
  }
}

let schedulerStarted = false;

/**
 * Liga a limpeza no servidor: uma passada logo depois de subir e depois
 * de tempos em tempos, sem a dona precisar apertar nada.
 */
export function startAccountCleanupScheduler(
  opts: { initialDelayMs?: number; intervalMs?: number } = {},
): () => void {
  if (schedulerStarted) return () => {};
  schedulerStarted = true;
  const run = () => {
    runAccountCleanup()
      .then((r) => {
        if (
          r.noticesSent > 0 ||
          r.noticesFailed > 0 ||
          r.deletionsCompleted > 0 ||
          r.deletionsPending > 0
        ) {
          console.log("[limpeza] passada concluída:", r);
        }
      })
      .catch((err) => {
        console.error(
          "[limpeza] passada interrompida sem apagar nada:",
          err instanceof Error ? err.message : err,
        );
      });
  };
  const initial = setTimeout(run, opts.initialDelayMs ?? 15000);
  const interval = setInterval(run, opts.intervalMs ?? 6 * 60 * 60 * 1000);
  initial.unref?.();
  interval.unref?.();
  return () => {
    clearTimeout(initial);
    clearInterval(interval);
    schedulerStarted = false;
  };
}
