// Teste da limpeza automática de contas inadimplentes.
// Rodar: npx tsx scripts/test-account-cleanup.ts
// Usa só pastas temporárias: não toca nos dados de verdade.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  cleanupSchedule,
  deletionDueAt,
  dueNoticeStage,
  getAccountCleanupStatus,
  runAccountCleanup,
  type CleanupEmail,
} from "../server/account-cleanup";

const at = (iso: string) => Date.parse(iso);

// Vencimento: 15/jan/2026 ao meio-dia (horário de Brasília).
const periodEnd = at("2026-01-15T12:00:00-03:00");
const schedule = cleanupSchedule(periodEnd);
assert.equal(schedule.oneMonthAt, at("2026-02-15T12:00:00-03:00"));
assert.equal(schedule.deletionAt, at("2026-04-15T12:00:00-03:00"));
assert.equal(schedule.finalNoticeAt, at("2026-04-08T12:00:00-03:00"));

// Avisos: no vencimento, com 1 mês, aviso final 7 dias antes.
assert.equal(dueNoticeStage(periodEnd, periodEnd), "vencimento");
assert.equal(dueNoticeStage(periodEnd, at("2026-02-15T12:00:00-03:00")), "um-mes");
// 2 meses e 23 dias: ainda não é o aviso final, e nada é apagado.
const doisMeses23 = at("2026-04-07T12:00:00-03:00");
assert.equal(dueNoticeStage(periodEnd, doisMeses23), "um-mes");
assert.equal(deletionDueAt(periodEnd, null), null);
assert.ok(deletionDueAt(periodEnd, schedule.finalNoticeAt)! > doisMeses23);
// 3 meses: apaga, se o aviso final foi enviado 7 dias antes.
assert.equal(
  deletionDueAt(periodEnd, schedule.finalNoticeAt),
  at("2026-04-15T12:00:00-03:00"),
);
// Aviso final atrasado: a exclusão espera 7 dias depois dele.
assert.equal(
  deletionDueAt(periodEnd, at("2026-04-20T12:00:00-03:00")),
  at("2026-04-27T12:00:00-03:00"),
);

// Tela de contas: dona, ativa e quem nunca assinou não entram.
const base = {
  userId: 2,
  email: "cliente@exemplo.com",
  role: "member",
  subscriptionStatus: "expired",
  currentPeriodEnd: new Date(periodEnd).toISOString(),
};
assert.equal(
  getAccountCleanupStatus({ ...base, role: "owner" }, periodEnd, {
    version: 1,
    notices: {},
    deletions: {},
    events: [],
  }),
  null,
);
assert.equal(
  getAccountCleanupStatus(
    { ...base, subscriptionStatus: "none", currentPeriodEnd: null },
    periodEnd,
    { version: 1, notices: {}, deletions: {}, events: [] },
  ),
  null,
);
assert.equal(
  getAccountCleanupStatus(
    {
      ...base,
      subscriptionStatus: "active",
      currentPeriodEnd: new Date(at("2026-05-15T12:00:00-03:00")).toISOString(),
    },
    periodEnd,
    { version: 1, notices: {}, deletions: {}, events: [] },
  ),
  null,
);

// --- Integração numa pasta temporária -------------------------------------

function makeDataDir(users: unknown[], subscriptions: unknown[]): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wisemagic-cleanup-"));
  fs.writeFileSync(
    path.join(dir, "auth.json"),
    JSON.stringify(
      {
        users,
        subscriptions,
        sessions: [{ id: 1, tokenHash: "x", userId: 2, expiresAt: 9999999999999, createdAt: 1 }],
        recovery_codes: [{ id: 1, userId: 2, codeHash: "y", purpose: "password_reset", expiresAt: null, usedAt: null, createdAt: 1 }],
        admin_sessions: [],
        admin_password: [{ id: 1, passwordHash: "hash", passwordSalt: "salt", updatedAt: 1 }],
        settings: [{ id: 1, googleClientId: "", mercadoPagoLink: "", mercadoPagoAccessToken: "", emailApiKey: "", emailFrom: "" }],
      },
      null,
      2,
    ),
  );
  return dir;
}

function seedAccountFiles(dir: string, email: string) {
  const key = email.toLowerCase().replace(/[^a-z0-9_-]/g, "_");
  const artisan = email.replace(/[^a-zA-Z0-9_-]/g, "_");
  fs.writeFileSync(path.join(dir, `artisan_${artisan}.json`), "{}");
  fs.mkdirSync(path.join(dir, "apps"), { recursive: true });
  fs.mkdirSync(path.join(dir, "uploads", `studio-moldes_${key}`), { recursive: true });
  fs.writeFileSync(path.join(dir, "apps", `studio-moldes_${key}.json`), "{}");
  fs.writeFileSync(path.join(dir, "uploads", `studio-moldes_${key}`, "molde.json"), "{}");
  // Financeiro: histórico que nunca pode ser apagado.
  fs.writeFileSync(path.join(dir, "apps", "financeiro.json"), '{"pagamentos":[1]}');
  return { key, artisan };
}

const owner = { id: 1, name: "Dona", email: "dona@exemplo.com", passwordHash: null, passwordSalt: null, googleSub: null, telefone: "", role: "owner", createdAt: 1 };
const cliente = { id: 2, name: "Cliente Vencida", email: "cliente@exemplo.com", passwordHash: null, passwordSalt: null, googleSub: null, telefone: "", role: "member", createdAt: 1 };
const ativa = { id: 3, name: "Cliente Ativa", email: "ativa@exemplo.com", passwordHash: null, passwordSalt: null, googleSub: null, telefone: "", role: "member", createdAt: 1 };
const nunca = { id: 4, name: "Nunca Assinou", email: "nunca@exemplo.com", passwordHash: null, passwordSalt: null, googleSub: null, telefone: "", role: "member", createdAt: 1 };
const sub = (userId: number, status: string, end: number | null) => ({
  id: userId,
  userId,
  plan: "Mensal",
  priceCents: 4990,
  status,
  currentPeriodEnd: end,
  createdAt: 1,
  updatedAt: 1,
});

async function scenarioNormal() {
  const dir = makeDataDir(
    [owner, cliente, ativa, nunca],
    [
      sub(1, "expired", periodEnd), // dona vencida: nunca apaga
      sub(2, "active", periodEnd), // venceu e não renovou
      sub(3, "active", at("2026-05-15T12:00:00-03:00")),
      sub(4, "none", null),
    ],
  );
  const files = seedAccountFiles(dir, cliente.email);
  const sent: CleanupEmail[] = [];
  const sendEmail = async (email: CleanupEmail) => {
    sent.push(email);
  };
  const run = (iso: string) =>
    runAccountCleanup({
      dataDir: dir,
      now: at(iso),
      sendEmail,
      subscribeLink: "https://mpago.la/teste",
    });

  let r = await run("2026-01-15T12:00:00-03:00");
  assert.equal(r.noticesSent, 1);
  assert.equal(sent[0]!.stage, "vencimento");
  assert.equal(sent[0]!.to, cliente.email);

  r = await run("2026-02-15T12:00:00-03:00");
  assert.equal(r.noticesSent, 1);
  assert.equal(sent[1]!.stage, "um-mes");

  r = await run("2026-04-07T12:00:00-03:00"); // 2 meses e 23 dias
  assert.equal(r.noticesSent, 0);
  assert.equal(r.deletionsCompleted, 0);

  r = await run("2026-04-08T12:00:00-03:00"); // aviso final
  assert.equal(r.noticesSent, 1);
  assert.equal(sent[2]!.stage, "final");

  r = await run("2026-04-14T12:00:00-03:00");
  assert.equal(r.deletionsCompleted, 0);

  r = await run("2026-04-15T12:00:00-03:00"); // 3 meses completos
  assert.equal(r.deletionsCompleted, 1);

  const auth = JSON.parse(fs.readFileSync(path.join(dir, "auth.json"), "utf-8"));
  assert.deepEqual(
    auth.users.map((u: { id: number }) => u.id).sort(),
    [1, 3, 4],
    "só a vencida sai; dona, ativa e quem nunca assinou ficam",
  );
  assert.equal(auth.sessions.length, 0);
  assert.equal(auth.recovery_codes.length, 0);
  assert.equal(auth.admin_password.length, 1, "senha do admin preservada");
  assert.ok(!fs.existsSync(path.join(dir, `artisan_${files.artisan}.json`)));
  assert.ok(!fs.existsSync(path.join(dir, "apps", `studio-moldes_${files.key}.json`)));
  assert.ok(!fs.existsSync(path.join(dir, "uploads", `studio-moldes_${files.key}`)));
  assert.equal(
    fs.readFileSync(path.join(dir, "apps", "financeiro.json"), "utf-8"),
    '{"pagamentos":[1]}',
    "histórico do Financeiro fica",
  );
  const state = JSON.parse(
    fs.readFileSync(path.join(dir, "account-cleanup.json"), "utf-8"),
  );
  assert.ok(state.events.some((e: { type: string }) => e.type === "deletion-completed"));
  fs.rmSync(dir, { recursive: true, force: true });
}

async function scenarioLateFinalAndPaidAgain() {
  // Conta já vencida há mais de 3 meses quando a regra entra: recebe o
  // aviso final e ainda tem 7 dias.
  const dir = makeDataDir([owner, cliente], [sub(1, "none", null), sub(2, "expired", periodEnd)]);
  seedAccountFiles(dir, cliente.email);
  const sent: CleanupEmail[] = [];
  const run = (iso: string) =>
    runAccountCleanup({
      dataDir: dir,
      now: at(iso),
      sendEmail: async (email) => {
        sent.push(email);
      },
      subscribeLink: "https://mpago.la/teste",
    });

  let r = await run("2026-04-20T12:00:00-03:00");
  assert.equal(r.noticesSent, 1);
  assert.equal(sent[0]!.stage, "final");
  assert.equal(r.deletionsCompleted, 0);

  r = await run("2026-04-26T12:00:00-03:00");
  assert.equal(r.deletionsCompleted, 0);

  // Pagou de novo no meio do caminho: sai da limpeza, nada é apagado.
  const authPath = path.join(dir, "auth.json");
  const auth = JSON.parse(fs.readFileSync(authPath, "utf-8"));
  auth.subscriptions = auth.subscriptions.map((s: { userId: number }) =>
    s.userId === 2
      ? { ...s, status: "active", currentPeriodEnd: at("2026-05-27T12:00:00-03:00") }
      : s,
  );
  fs.writeFileSync(authPath, JSON.stringify(auth, null, 2));

  r = await run("2026-04-27T12:00:00-03:00");
  assert.equal(r.deletionsCompleted, 0);
  assert.equal(r.noticesSent, 0);
  const after = JSON.parse(fs.readFileSync(authPath, "utf-8"));
  assert.ok(after.users.some((u: { id: number }) => u.id === 2));
  fs.rmSync(dir, { recursive: true, force: true });
}

async function scenarioEmailFailureBlocksDeletion() {
  const dir = makeDataDir([owner, cliente], [sub(1, "none", null), sub(2, "expired", periodEnd)]);
  seedAccountFiles(dir, cliente.email);
  let fail = true;
  const run = (iso: string) =>
    runAccountCleanup({
      dataDir: dir,
      now: at(iso),
      sendEmail: async () => {
        if (fail) throw new Error("Resend fora do ar (teste)");
      },
      subscribeLink: "https://mpago.la/teste",
    });

  let r = await run("2026-04-08T12:00:00-03:00");
  assert.equal(r.noticesFailed, 1);
  r = await run("2026-04-15T12:00:00-03:00");
  assert.equal(r.deletionsCompleted, 0, "sem aviso final enviado, não apaga");

  fail = false;
  r = await run("2026-04-16T12:00:00-03:00");
  assert.equal(r.noticesSent, 1);
  r = await run("2026-04-22T12:00:00-03:00");
  assert.equal(r.deletionsCompleted, 0);
  r = await run("2026-04-23T12:00:00-03:00");
  assert.equal(r.deletionsCompleted, 1);
  fs.rmSync(dir, { recursive: true, force: true });
}

await scenarioNormal();
await scenarioLateFinalAndPaidAgain();
await scenarioEmailFailureBlocksDeletion();
console.log("OK: limpeza automática passou em todos os casos.");
