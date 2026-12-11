import fs from "fs";
import path from "path";
import { defineAction, z, type ActionsModule, type Ctx } from "../../space-compat";
import { privileged } from "../../space-compat";
import { and, desc, eq, isNull, sanitizeUserKey } from "../../space-compat";
import { getEffectiveSettings, sanitizeId } from "../../db";
import { checkMercadoPagoPayment } from "../../mercadopago";
import {
  recordSubscriptionPayment,
  syncTelefoneToFinanceiro,
} from "../financeiro/recordPayment";
import {
  APP_DOMAIN as DOMAIN,
  PLAN_NAME,
  PLAN_PRICE_BRL,
  PLAN_PRICE_CENTS,
  PLAN_LINK_DEFAULT,
  RESET_MS,
  SESSION_MS,
} from "../../subscriptions";
import * as schema from "./schema";

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Informe seu e-mail")
  .max(120)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "E-mail inválido");
const passwordSchema = z
  .string()
  .min(6, "A senha precisa de pelo menos 6 caracteres")
  .max(72);

// WhatsApp obrigatório: a dona precisa do número para falar com a cliente.
// Vale DDD + número (10 dígitos para fixo, 11 para celular); o valor é
// guardado como digitado, sem normalizar para só dígitos no banco.
const telefoneSchema = z.preprocess(
  (v) => (typeof v === "string" ? v : ""),
  z
    .string()
    .trim()
    .max(30)
    .refine(
      (v) => {
        const digits = v.replace(/\D/g, "");
        return digits.length === 10 || digits.length === 11;
      },
      "Informe seu WhatsApp com DDD, só números",
    ),
);

// Pure-JS SHA-256 (verified against node:crypto) for hashing session tokens
// and recovery codes at rest; password hashing uses scrypt via privileged.
function sha256Hex(input: string): string {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  let H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const bytes: number[] = [];
  const utf8 = unescape(encodeURIComponent(input));
  for (let i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i) & 0xff);
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  bytes.push(0, 0, 0, 0);
  bytes.push((bitLen >>> 24) & 0xff, (bitLen >>> 16) & 0xff, (bitLen >>> 8) & 0xff, bitLen & 0xff);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const W = new Array<number>(64).fill(0);
  for (let block = 0; block < bytes.length; block += 64) {
    for (let t = 0; t < 16; t++) {
      const o = block + t * 4;
      W[t] = ((bytes[o]! << 24) | (bytes[o + 1]! << 16) | (bytes[o + 2]! << 8) | bytes[o + 3]!) >>> 0;
    }
    for (let t = 16; t < 64; t++) {
      const s0 = (rotr(W[t - 15]!, 7) ^ rotr(W[t - 15]!, 18) ^ (W[t - 15]! >>> 3)) >>> 0;
      const s1 = (rotr(W[t - 2]!, 17) ^ rotr(W[t - 2]!, 19) ^ (W[t - 2]! >>> 10)) >>> 0;
      W[t] = (W[t - 16]! + s0 + W[t - 7]! + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H as [number, number, number, number, number, number, number, number];
    for (let t = 0; t < 64; t++) {
      const S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const temp1 = (h + S1 + ch + K[t]! + W[t]!) >>> 0;
      const S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H = [
      (H[0]! + a) >>> 0, (H[1]! + b) >>> 0, (H[2]! + c) >>> 0, (H[3]! + d) >>> 0,
      (H[4]! + e) >>> 0, (H[5]! + f) >>> 0, (H[6]! + g) >>> 0, (H[7]! + h) >>> 0,
    ];
  }
  return H.map((x) => x.toString(16).padStart(8, "0")).join("");
}

function normalizeCode(code: string): string {
  return code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

// External APIs (Mercado Pago, Resend, Google) are always called with a hard
// timeout: without one, a slow or unreachable network hangs the whole action
// until the platform gives up and the user only sees a generic
// "could not confirm the result" error, even though nothing was charged.
function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(url, { ...init, signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

type Db = ReturnType<Ctx["db"]>;

async function randomHex(ctx: Ctx, bytes: number): Promise<string> {
  const r = await ctx.executePrivileged(privileged.genRandomHex, { bytes });
  return r.hex;
}

type Settings = {
  googleClientId: string;
  mercadoPagoLink: string;
  mercadoPagoAccessToken: string;
  emailApiKey: string;
  emailFrom: string;
};

async function ensureSettings(db: Db): Promise<Settings> {
  const rows = await db.select().from(schema.settings);
  if (rows.length === 0) {
    await db.insert(schema.settings).values({
      id: 1,
      googleClientId: "",
      mercadoPagoLink: "",
      mercadoPagoAccessToken: "",
      emailApiKey: "",
      emailFrom: "",
    });
  }
  // O .env da VPS manda sobre o que foi salvo na tela (veja
  // getEffectiveSettings em server/db.ts); o link da assinatura tem o link
  // oficial do plano como padrão quando nada foi configurado.
  const env = getEffectiveSettings();
  const row = (await db.select().from(schema.settings))[0]!;
  return {
    googleClientId: env.googleClientId || row.googleClientId,
    mercadoPagoLink:
      env.mercadoPagoLink || row.mercadoPagoLink || PLAN_LINK_DEFAULT,
    mercadoPagoAccessToken:
      env.mercadoPagoAccessToken || row.mercadoPagoAccessToken,
    emailApiKey: env.emailApiKey || row.emailApiKey,
    emailFrom: env.emailFrom || row.emailFrom,
  };
}

// Sends the password recovery code to the account's own e-mail through the
// Resend API, using the key the platform owner saved in Configurações.
// Returns false when e-mail sending is not configured or the send fails;
// the caller then shows the code in-app instead of pretending it was sent.
async function sendResetEmail(cfg: Settings, to: string, code: string): Promise<boolean> {
  if (!cfg.emailApiKey || !cfg.emailFrom) return false;
  try {
    const res = await fetchWithTimeout(
      "https://api.resend.com/emails",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.emailApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: cfg.emailFrom,
          to: [to],
          subject: "Seu código de recuperação WiseMagic",
          text: `Olá! Seu código de recuperação da WiseMagic é ${code}. Ele vale por 30 minutos. Se você não pediu a troca de senha, ignore este e-mail.`,
        }),
      },
      10000,
    );
    return res.ok;
  } catch {
    return false;
  }
}

// A verificação do Mercado Pago vive em server/mercadopago.ts (mesma lógica
// do espaço: assinatura autorizada ou pagamento aprovado recente no valor do
// plano liberam o Premium sozinhos, sem cobrar nada e sem confirmação manual).

async function createSession(ctx: Ctx, db: Db, userId: number): Promise<string> {
  const token = await randomHex(ctx, 32);
  await db.insert(schema.sessions).values({
    tokenHash: sha256Hex(token),
    userId,
    expiresAt: Date.now() + SESSION_MS,
  });
  return token;
}

async function userFromToken(db: Db, token: string) {
  const rows = await db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.tokenHash, sha256Hex(token)));
  const session = rows[0];
  if (!session || session.expiresAt < Date.now()) {
    throw new Error("Sessão expirada. Entre de novo para continuar.");
  }
  const users = await db.select().from(schema.users).where(eq(schema.users.id, session.userId));
  const user = users[0];
  if (!user) throw new Error("Conta não encontrada. Entre de novo.");
  return user;
}

// --- Senha separada do admin (só a dona) ---------------------------------
// A senha com que a dona entra na plataforma continua a mesma; a senha do
// admin é outra, só para abrir o painel do dono. Guardada com hash scrypt
// + salt, como a senha de login. O desbloqueio dura 8 horas e vale só
// para a sessão do navegador (fechar a aba tranca o admin de novo).
const ADMIN_SESSION_MS = 8 * 60 * 60 * 1000;
const ADMIN_UNLOCK_MAX_FAILS = 5;
const ADMIN_UNLOCK_WINDOW_MS = 10 * 60 * 1000;

// Pasta de dados da plataforma (mesma regra do server/db.ts e do
// server/space-compat.ts): é de onde saem os arquivos por conta.
const DATA_DIR = path.resolve(process.cwd(), "data");

// Módulos com dados separados por conta (perUser): cada cliente usa o seu
// próprio arquivo e a sua própria pasta de uploads.
const PER_USER_MODULES = ["costura", "grafts", "studio-moldes"] as const;
// Tentativas erradas da senha do admin, por conta, só em memória —
// reiniciar o servidor zera a contagem. O limite geral de /api/auth (30
// tentativas por IP a cada 10 minutos) continua valendo por cima.
const adminUnlockFails = new Map<number, { count: number; resetAt: number }>();

async function getAdminPasswordRow(db: Db) {
  const rows = await db.select().from(schema.adminPassword);
  return rows[0] ?? null;
}

async function isAdminPasswordConfigured(db: Db): Promise<boolean> {
  const row = await getAdminPasswordRow(db);
  return row != null && row.passwordHash != null && row.passwordSalt != null;
}

async function createAdminSession(ctx: Ctx, db: Db, userId: number): Promise<string> {
  const token = await randomHex(ctx, 32);
  await db.insert(schema.adminSessions).values({
    tokenHash: sha256Hex(token),
    userId,
    expiresAt: Date.now() + ADMIN_SESSION_MS,
  });
  return token;
}

async function isAdminUnlocked(
  db: Db,
  userId: number,
  adminToken: string | undefined,
): Promise<boolean> {
  if (!adminToken) return false;
  const rows = await db
    .select()
    .from(schema.adminSessions)
    .where(eq(schema.adminSessions.tokenHash, sha256Hex(adminToken)));
  const session = rows[0];
  if (!session || session.userId !== userId || session.expiresAt < Date.now()) return false;
  return true;
}

// Exige o desbloqueio do admin quando a senha do admin já foi definida.
// As ações do dono que guardam segredos (Configurações e Contas) chamam
// isso; sem desbloqueio, recusam mesmo com a sessão da plataforma.
async function requireAdminUnlock(
  db: Db,
  userId: number,
  adminToken: string | undefined,
): Promise<void> {
  if (!(await isAdminPasswordConfigured(db))) return;
  if (!(await isAdminUnlocked(db, userId, adminToken))) {
    throw new Error("Digite a senha do admin para continuar.");
  }
}

function checkAdminUnlockAttempts(userId: number): void {
  const rec = adminUnlockFails.get(userId);
  if (rec && Date.now() < rec.resetAt && rec.count >= ADMIN_UNLOCK_MAX_FAILS) {
    throw new Error("Muitas tentativas erradas. Aguarde 10 minutos e tente de novo.");
  }
}

function registerAdminUnlockFail(userId: number): void {
  const now = Date.now();
  const rec = adminUnlockFails.get(userId);
  if (!rec || now > rec.resetAt) {
    adminUnlockFails.set(userId, { count: 1, resetAt: now + ADMIN_UNLOCK_WINDOW_MS });
  } else {
    rec.count += 1;
  }
}

async function effectiveSubscription(db: Db, userId: number) {
  const rows = await db
    .select()
    .from(schema.subscriptions)
    .where(eq(schema.subscriptions.userId, userId));
  let sub = rows[0];
  if (!sub) {
    const inserted = await db
      .insert(schema.subscriptions)
      .values({ userId, plan: PLAN_NAME, priceCents: PLAN_PRICE_CENTS, status: "none" })
      .returning();
    sub = inserted[0]!;
  }
  let status: string = sub.status;
  if (status === "active" && sub.currentPeriodEnd != null && sub.currentPeriodEnd < Date.now()) {
    status = "expired";
    await db
      .update(schema.subscriptions)
      .set({ status: "expired", updatedAt: new Date() })
      .where(eq(schema.subscriptions.id, sub.id));
  }
  return {
    status,
    plan: sub.plan,
    priceBRL: sub.priceCents / 100,
    currentPeriodEnd:
      sub.currentPeriodEnd != null ? new Date(sub.currentPeriodEnd).toISOString() : null,
  };
}

async function authPayload(db: Db, user: typeof schema.users.$inferSelect) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    telefone: user.telefone ?? "",
    role: user.role as string,
    hasGoogle: user.googleSub != null && user.googleSub !== "",
    hasPassword: user.passwordHash != null,
    createdAt: user.createdAt.toISOString(),
    subscription: await effectiveSubscription(db, user.id),
  };
}

const userPayloadSchema = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string(),
  telefone: z.string(),
  role: z.string(),
  hasGoogle: z.boolean(),
  hasPassword: z.boolean(),
  createdAt: z.string(),
  subscription: z.object({
    status: z.string(),
    plan: z.string(),
    priceBRL: z.number(),
    currentPeriodEnd: z.string().nullable(),
  }),
});

const okResponse = z.object({ ok: z.literal(true) });
const ALL_PRIVILEGED = [privileged.genRandomHex, privileged.hashPassword, privileged.verifyPassword];

export const Actions = {
  getPublicConfig: defineAction({
    description: "Returns the public login configuration: plan, domain, Google client id and Mercado Pago link.",
    request: z.object({}),
    response: z.object({
      googleClientId: z.string(),
      mercadoPagoLink: z.string(),
      domain: z.string(),
      planName: z.string(),
      planPriceBRL: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const cfg = await ensureSettings(db);
      return {
        googleClientId: cfg.googleClientId,
        mercadoPagoLink: cfg.mercadoPagoLink,
        domain: DOMAIN,
        planName: PLAN_NAME,
        planPriceBRL: PLAN_PRICE_BRL,
      };
    },
  }),

  register: defineAction({
    description: "Creates a real account with name, e-mail and password and signs the user in.",
    request: z.object({
      name: z.string().trim().min(2, "Informe seu nome").max(80),
      email: emailSchema,
      password: passwordSchema,
      // WhatsApp obrigatório: nome, e-mail e WhatsApp para criar a conta.
      telefone: telefoneSchema,
    }),
    response: z.object({
      token: z.string(),
      user: userPayloadSchema,
    }),
    privileged: ALL_PRIVILEGED,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, args.email));
      if (existing.length > 0) {
        throw new Error("Já existe uma conta com esse e-mail. Toque em Entrar.");
      }
      const all = await db.select({ id: schema.users.id }).from(schema.users);
      const salt = await randomHex(ctx, 16);
      const { hash } = await ctx.executePrivileged(privileged.hashPassword, {
        password: args.password,
        salt,
      });
      const inserted = await db
        .insert(schema.users)
        .values({
          name: args.name,
          email: args.email,
          passwordHash: hash,
          passwordSalt: salt,
          telefone: args.telefone,
          role: all.length === 0 ? "owner" : "member",
        })
        .returning();
      const user = inserted[0]!;
      await db.insert(schema.subscriptions).values({
        userId: user.id,
        plan: PLAN_NAME,
        priceCents: PLAN_PRICE_CENTS,
        status: "none",
      });
      const token = await createSession(ctx, db, user.id);
      ctx.invalidateQueries();
      return { token, user: await authPayload(db, user) };
    },
  }),

  login: defineAction({
    description: "Signs in with e-mail and password and returns a session token.",
    request: z.object({ email: emailSchema, password: z.string().min(1).max(72) }),
    response: z.object({ token: z.string(), user: userPayloadSchema }),
    privileged: ALL_PRIVILEGED,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, args.email));
      const user = rows[0];
      if (!user || !user.passwordHash || !user.passwordSalt) {
        throw new Error("E-mail ou senha incorretos.");
      }
      const { ok } = await ctx.executePrivileged(privileged.verifyPassword, {
        password: args.password,
        salt: user.passwordSalt,
        expected: user.passwordHash,
      });
      if (!ok) throw new Error("E-mail ou senha incorretos.");
      const token = await createSession(ctx, db, user.id);
      return { token, user: await authPayload(db, user) };
    },
  }),

  loginWithGoogle: defineAction({
    description: "Signs in or creates an account from a verified Google ID token; also links Google to an existing e-mail account.",
    request: z.object({ idToken: z.string().min(10).max(8192) }),
    response: z.object({
      token: z.string(),
      user: userPayloadSchema,
    }),
    privileged: ALL_PRIVILEGED,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const cfg = await ensureSettings(db);
      if (!cfg.googleClientId) {
        throw new Error("A entrada com Google ainda não foi ativada nas Configurações.");
      }
      const res = await fetchWithTimeout(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(args.idToken)}`,
        {},
        10000,
      );
      if (!res.ok) throw new Error("Não foi possível confirmar sua conta Google. Tente de novo.");
      const info = (await res.json()) as Record<string, unknown>;
      const aud = typeof info["aud"] === "string" ? info["aud"] : "";
      const sub = typeof info["sub"] === "string" ? info["sub"] : "";
      const email = typeof info["email"] === "string" ? info["email"].toLowerCase() : "";
      const name = typeof info["name"] === "string" ? info["name"] : "";
      const emailVerified = info["email_verified"] === "true" || info["email_verified"] === true;
      if (aud !== cfg.googleClientId || !sub || !email || !emailVerified) {
        throw new Error("Conta Google não confirmada para este aplicativo.");
      }
      let user: typeof schema.users.$inferSelect | undefined;
      const bySub = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.googleSub, sub));
      user = bySub[0];
      if (!user) {
        const byEmail = await db
          .select()
          .from(schema.users)
          .where(eq(schema.users.email, email));
        if (byEmail[0]) {
          await db
            .update(schema.users)
            .set({ googleSub: sub })
            .where(eq(schema.users.id, byEmail[0].id));
          user = { ...byEmail[0], googleSub: sub };
        } else {
          const all = await db.select({ id: schema.users.id }).from(schema.users);
          const inserted = await db
            .insert(schema.users)
            .values({
              name: name || email.split("@")[0] || "Assinante",
              email,
              googleSub: sub,
              role: all.length === 0 ? "owner" : "member",
            })
            .returning();
          user = inserted[0]!;
          await db.insert(schema.subscriptions).values({
            userId: user.id,
            plan: PLAN_NAME,
            priceCents: PLAN_PRICE_CENTS,
            status: "none",
          });
        }
      }
      const token = await createSession(ctx, db, user.id);
      ctx.invalidateQueries();
      return { token, user: await authPayload(db, user) };
    },
  }),

  me: defineAction({
    description: "Returns the signed-in account and subscription status for a session token.",
    request: z.object({ token: z.string().min(10).max(200) }),
    response: z.object({ user: userPayloadSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const user = await userFromToken(db, args.token);
      return { user: await authPayload(db, user) };
    },
  }),

  logout: defineAction({
    description: "Ends the session for the given token.",
    request: z.object({ token: z.string().min(1).max(200) }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.sessions)
        .where(eq(schema.sessions.tokenHash, sha256Hex(args.token)));
      return { ok: true };
    },
  }),

  requestPasswordReset: defineAction({
    description: "Creates an expiring 6-digit password recovery code and sends it automatically to the account's e-mail when e-mail sending is configured.",
    request: z.object({ email: emailSchema }),
    response: z.object({
      ok: z.literal(true),
      code: z.string().nullable(),
      sentByEmail: z.boolean(),
      expiresMinutes: z.number(),
    }),
    privileged: ALL_PRIVILEGED,
    handler: async (
      ctx,
      args,
    ): Promise<{ ok: true; code: string | null; sentByEmail: boolean; expiresMinutes: number }> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, args.email));
      const user = rows[0];
      if (!user) return { ok: true, code: null, sentByEmail: false, expiresMinutes: 30 };
      await db
        .update(schema.recoveryCodes)
        .set({ usedAt: Date.now() })
        .where(
          and(
            eq(schema.recoveryCodes.userId, user.id),
            eq(schema.recoveryCodes.purpose, "password_reset"),
            isNull(schema.recoveryCodes.usedAt),
          ),
        );
      const hex = await randomHex(ctx, 4);
      const code = String((parseInt(hex, 16) % 900000) + 100000);
      await db.insert(schema.recoveryCodes).values({
        userId: user.id,
        codeHash: sha256Hex(normalizeCode(code)),
        purpose: "password_reset",
        expiresAt: Date.now() + RESET_MS,
      });
      const cfg = await ensureSettings(db);
      const sentByEmail = await sendResetEmail(cfg, user.email, code);
      // When the code went out by e-mail it is not shown in-app; when e-mail
      // sending is not configured yet, the code appears on this screen so
      // recovery still works.
      return { ok: true, code: sentByEmail ? null : code, sentByEmail, expiresMinutes: 30 };
    },
  }),

  resetPasswordWithCode: defineAction({
    description: "Sets a new password using the 6-digit recovery code sent for the account e-mail.",
    request: z.object({
      email: emailSchema,
      code: z.string().trim().min(4).max(12),
      newPassword: passwordSchema,
    }),
    response: okResponse,
    privileged: ALL_PRIVILEGED,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, args.email));
      const user = rows[0];
      if (!user) throw new Error("Código inválido ou vencido. Peça um código novo.");
      const codes = await db
        .select()
        .from(schema.recoveryCodes)
        .where(
          and(
            eq(schema.recoveryCodes.userId, user.id),
            eq(schema.recoveryCodes.purpose, "password_reset"),
            eq(schema.recoveryCodes.codeHash, sha256Hex(normalizeCode(args.code))),
            isNull(schema.recoveryCodes.usedAt),
          ),
        );
      const match = codes[0];
      if (!match || (match.expiresAt != null && match.expiresAt < Date.now())) {
        throw new Error("Código inválido ou vencido. Peça um código novo.");
      }
      const salt = await randomHex(ctx, 16);
      const { hash } = await ctx.executePrivileged(privileged.hashPassword, {
        password: args.newPassword,
        salt,
      });
      await db
        .update(schema.users)
        .set({ passwordHash: hash, passwordSalt: salt })
        .where(eq(schema.users.id, user.id));
      await db
        .update(schema.recoveryCodes)
        .set({ usedAt: Date.now() })
        .where(eq(schema.recoveryCodes.id, match.id));
      await db.delete(schema.sessions).where(eq(schema.sessions.userId, user.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  changeEmail: defineAction({
    description: "Changes the account e-mail after proving ownership with the current password.",
    request: z.object({
      token: z.string().min(10).max(200),
      newEmail: emailSchema,
      proof: z.string().min(1).max(72),
    }),
    response: z.object({ user: userPayloadSchema }),
    privileged: ALL_PRIVILEGED,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const user = await userFromToken(db, args.token);
      let proven = false;
      if (user.passwordHash && user.passwordSalt) {
        const { ok } = await ctx.executePrivileged(privileged.verifyPassword, {
          password: args.proof,
          salt: user.passwordSalt,
          expected: user.passwordHash,
        });
        proven = ok;
      }
      if (!proven) throw new Error("Senha atual incorreta.");
      const taken = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, args.newEmail));
      if (taken.length > 0 && taken[0]!.id !== user.id) {
        throw new Error("Esse e-mail já está em outra conta.");
      }
      await db
        .update(schema.users)
        .set({ email: args.newEmail })
        .where(eq(schema.users.id, user.id));
      const fresh = { ...user, email: args.newEmail };
      ctx.invalidateQueries();
      return { user: await authPayload(db, fresh) };
    },
  }),

  updateTelefone: defineAction({
    description:
      "Saves the signed-in account's WhatsApp (required). The owner uses it to talk to the client; it is also synced to the Financeiro when the client is already registered there.",
    request: z.object({
      token: z.string().min(10).max(200),
      telefone: telefoneSchema,
    }),
    response: z.object({ user: userPayloadSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const user = await userFromToken(db, args.token);
      await db
        .update(schema.users)
        .set({ telefone: args.telefone })
        .where(eq(schema.users.id, user.id));
      // Leva o número para o Financeiro (só preenche quando está vazio lá).
      await syncTelefoneToFinanceiro(user.email, args.telefone);
      const fresh = { ...user, telefone: args.telefone };
      ctx.invalidateQueries();
      return { user: await authPayload(db, fresh) };
    },
  }),

  // --- Senha separada do admin (só a dona) -------------------------------
  getAdminPasswordStatus: defineAction({
    description: "Owner-only: tells whether a separate admin password is already set.",
    request: z.object({ token: z.string().min(10).max(200) }),
    response: z.object({ configured: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const owner = await userFromToken(db, args.token);
      if (owner.role !== "owner") throw new Error("Só o dono da plataforma vê isso.");
      return { configured: await isAdminPasswordConfigured(db) };
    },
  }),

  setAdminPassword: defineAction({
    description:
      "Owner-only: defines the separate admin password for the first time and returns an admin unlock token.",
    request: z.object({
      token: z.string().min(10).max(200),
      newPassword: passwordSchema,
    }),
    response: z.object({ ok: z.literal(true), adminToken: z.string() }),
    privileged: ALL_PRIVILEGED,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const owner = await userFromToken(db, args.token);
      if (owner.role !== "owner")
        throw new Error("Só o dono da plataforma define a senha do admin.");
      if (await isAdminPasswordConfigured(db)) {
        throw new Error("A senha do admin já existe. Use a troca de senha em Configurações.");
      }
      const salt = await randomHex(ctx, 16);
      const { hash } = await ctx.executePrivileged(privileged.hashPassword, {
        password: args.newPassword,
        salt,
      });
      await db.insert(schema.adminPassword).values({
        id: 1,
        passwordHash: hash,
        passwordSalt: salt,
        updatedAt: new Date(),
      });
      const adminToken = await createAdminSession(ctx, db, owner.id);
      ctx.invalidateQueries();
      return { ok: true as const, adminToken };
    },
  }),

  changeAdminPassword: defineAction({
    description:
      "Owner-only: changes the separate admin password after proving the current one. Changing it locks the admin everywhere until the new password is typed.",
    request: z.object({
      token: z.string().min(10).max(200),
      currentPassword: z.string().min(1).max(72),
      newPassword: passwordSchema,
    }),
    response: okResponse,
    privileged: ALL_PRIVILEGED,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const owner = await userFromToken(db, args.token);
      if (owner.role !== "owner")
        throw new Error("Só o dono da plataforma troca a senha do admin.");
      const row = await getAdminPasswordRow(db);
      if (!row || !row.passwordHash || !row.passwordSalt) {
        throw new Error("A senha do admin ainda não foi definida. Defina uma primeiro.");
      }
      const { ok } = await ctx.executePrivileged(privileged.verifyPassword, {
        password: args.currentPassword,
        salt: row.passwordSalt,
        expected: row.passwordHash,
      });
      if (!ok) throw new Error("Senha atual do admin incorreta.");
      const salt = await randomHex(ctx, 16);
      const { hash } = await ctx.executePrivileged(privileged.hashPassword, {
        password: args.newPassword,
        salt,
      });
      await db
        .update(schema.adminPassword)
        .set({ passwordHash: hash, passwordSalt: salt, updatedAt: new Date() })
        .where(eq(schema.adminPassword.id, 1));
      // Trocar a senha tranca o admin em todo lugar: é preciso digitar a
      // senha nova para entrar de novo.
      await db.delete(schema.adminSessions).where(eq(schema.adminSessions.userId, owner.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  unlockAdmin: defineAction({
    description:
      "Owner-only: checks the separate admin password and returns an 8-hour admin unlock token.",
    request: z.object({
      token: z.string().min(10).max(200),
      password: z.string().min(1).max(72),
    }),
    response: z.object({ adminToken: z.string() }),
    privileged: ALL_PRIVILEGED,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const owner = await userFromToken(db, args.token);
      if (owner.role !== "owner") throw new Error("Só o dono da plataforma entra no admin.");
      const row = await getAdminPasswordRow(db);
      if (!row || !row.passwordHash || !row.passwordSalt) {
        throw new Error("A senha do admin ainda não foi definida. Defina uma primeiro.");
      }
      checkAdminUnlockAttempts(owner.id);
      const { ok } = await ctx.executePrivileged(privileged.verifyPassword, {
        password: args.password,
        salt: row.passwordSalt,
        expected: row.passwordHash,
      });
      if (!ok) {
        registerAdminUnlockFail(owner.id);
        throw new Error("Senha do admin incorreta.");
      }
      adminUnlockFails.delete(owner.id);
      const adminToken = await createAdminSession(ctx, db, owner.id);
      return { adminToken };
    },
  }),

  checkAdminUnlock: defineAction({
    description: "Owner-only: tells whether an admin unlock token is still valid.",
    request: z.object({
      token: z.string().min(10).max(200),
      adminToken: z.string().min(10).max(200),
    }),
    response: z.object({ unlocked: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const owner = await userFromToken(db, args.token);
      if (owner.role !== "owner") return { unlocked: false };
      return { unlocked: await isAdminUnlocked(db, owner.id, args.adminToken) };
    },
  }),

  lockAdmin: defineAction({
    description: "Owner-only: ends an admin unlock (locks the admin again).",
    request: z.object({
      token: z.string().min(10).max(200),
      adminToken: z.string().min(10).max(200),
    }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const owner = await userFromToken(db, args.token);
      if (owner.role !== "owner") throw new Error("Só o dono da plataforma tranca o admin.");
      await db
        .delete(schema.adminSessions)
        .where(eq(schema.adminSessions.tokenHash, sha256Hex(args.adminToken)));
      return { ok: true };
    },
  }),

  startSubscription: defineAction({
    description: "Marks the signed-in account's Mensal subscription as awaiting payment and returns the Mercado Pago link.",
    request: z.object({ token: z.string().min(10).max(200) }),
    response: z.object({ mercadoPagoLink: z.string(), status: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const user = await userFromToken(db, args.token);
      const sub = await effectiveSubscription(db, user.id);
      if (sub.status !== "active") {
        await db
          .update(schema.subscriptions)
          .set({ status: "pending", updatedAt: new Date() })
          .where(eq(schema.subscriptions.userId, user.id));
      }
      const cfg = await ensureSettings(db);
      ctx.invalidateQueries();
      return {
        mercadoPagoLink: cfg.mercadoPagoLink,
        status: sub.status === "active" ? "active" : "pending",
      };
    },
  }),

  syncSubscription: defineAction({
    description: "Checks Mercado Pago automatically for the signed-in account's payment and activates Premium as soon as the payment is confirmed there, with no manual step by the owner.",
    request: z.object({ token: z.string().min(10).max(200) }),
    response: z.object({
      status: z.string(),
      currentPeriodEnd: z.string().nullable(),
      mercadoPagoConnected: z.boolean(),
      mercadoPagoReachable: z.boolean(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const user = await userFromToken(db, args.token);
      const before = await effectiveSubscription(db, user.id);
      const cfg = await ensureSettings(db);
      const connected = cfg.mercadoPagoAccessToken !== "";
      if (before.status === "active") {
        return {
          status: before.status,
          currentPeriodEnd: before.currentPeriodEnd,
          mercadoPagoConnected: connected,
          mercadoPagoReachable: true,
        };
      }
      if (!connected) {
        return {
          status: before.status,
          currentPeriodEnd: before.currentPeriodEnd,
          mercadoPagoConnected: false,
          mercadoPagoReachable: false,
        };
      }
      const check = await checkMercadoPagoPayment(cfg.mercadoPagoAccessToken, user.email);
      if (check.paid) {
        await db
          .update(schema.subscriptions)
          .set({
            status: "active",
            currentPeriodEnd: check.periodEnd ?? Date.now() + 30 * 24 * 60 * 60 * 1000,
            updatedAt: new Date(),
          })
          .where(eq(schema.subscriptions.userId, user.id));
        // O pagamento cai sozinho no Admin Financeiro (cliente, assinatura
        // e pagamento). Sem o ID do recurso não há como evitar duplicata,
        // então só lança quando o Mercado Pago devolveu os detalhes.
        if (check.details) {
          await recordSubscriptionPayment({
            email: user.email,
            mercadoPagoId: check.details.mercadoPagoId,
            amountBRL: check.details.amountBRL,
            approvedAt: check.details.approvedAt ?? undefined,
            periodEnd: check.periodEnd ?? Date.now() + 30 * 24 * 60 * 60 * 1000,
            formaPagamento: check.details.formaPagamento,
            phone: check.details.phone || (user.telefone ?? ""),
          });
        }
        ctx.invalidateQueries();
        const after = await effectiveSubscription(db, user.id);
        return {
          status: after.status,
          currentPeriodEnd: after.currentPeriodEnd,
          mercadoPagoConnected: true,
          mercadoPagoReachable: check.reachable,
        };
      }
      return {
        status: before.status,
        currentPeriodEnd: before.currentPeriodEnd,
        mercadoPagoConnected: true,
        mercadoPagoReachable: check.reachable,
      };
    },
  }),

  listAccounts: defineAction({
    description: "Owner-only: lists all accounts with their subscription status.",
    request: z.object({
      token: z.string().min(10).max(200),
      adminToken: z.string().min(10).max(200).optional(),
    }),
    response: z.object({
      accounts: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          email: z.string(),
          role: z.string(),
          hasGoogle: z.boolean(),
          subscriptionStatus: z.string(),
          currentPeriodEnd: z.string().nullable(),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const owner = await userFromToken(db, args.token);
      if (owner.role !== "owner") throw new Error("Só o dono da plataforma vê as contas.");
      await requireAdminUnlock(db, owner.id, args.adminToken);
      const rows = await db
        .select()
        .from(schema.users)
        .orderBy(desc(schema.users.id));
      const accounts = [];
      for (const u of rows) {
        const sub = await effectiveSubscription(db, u.id);
        accounts.push({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role as string,
          hasGoogle: u.googleSub != null && u.googleSub !== "",
          subscriptionStatus: sub.status,
          currentPeriodEnd: sub.currentPeriodEnd,
          createdAt: u.createdAt.toISOString(),
        });
      }
      return { accounts };
    },
  }),

  deleteAccount: defineAction({
    description:
      "Owner-only: exclui uma conta (nunca a da dona). Apaga a conta, a assinatura, as sessões, os códigos de recuperação e os arquivos por conta dela (ateliê, costura, grafts e moldes). O histórico do Financeiro não é apagado.",
    request: z.object({
      token: z.string().min(10).max(200),
      adminToken: z.string().min(10).max(200).optional(),
      accountId: z.number().int().positive(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const owner = await userFromToken(db, args.token);
      if (owner.role !== "owner") throw new Error("Só o dono da plataforma exclui contas.");
      await requireAdminUnlock(db, owner.id, args.adminToken);
      const rows = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.id, args.accountId));
      const target = rows[0];
      if (!target) throw new Error("Conta não encontrada.");
      if (target.id === owner.id) throw new Error("Você não pode excluir a sua própria conta.");
      if (target.role === "owner") throw new Error("A conta da dona não pode ser excluída.");
      const userId = target.id;
      const email = target.email;
      await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
      await db.delete(schema.recoveryCodes).where(eq(schema.recoveryCodes.userId, userId));
      await db.delete(schema.adminSessions).where(eq(schema.adminSessions.userId, userId));
      await db.delete(schema.subscriptions).where(eq(schema.subscriptions.userId, userId));
      await db.delete(schema.users).where(eq(schema.users.id, userId));
      // Arquivos por conta: sem apagar, os dados voltariam se o mesmo
      // e-mail criasse outra conta depois.
      const key = sanitizeUserKey(email);
      const files = [path.join(DATA_DIR, `artisan_${sanitizeId(email)}.json`)];
      for (const mod of PER_USER_MODULES) {
        files.push(path.join(DATA_DIR, "apps", `${mod}_${key}.json`));
      }
      for (const f of files) {
        try {
          fs.unlinkSync(f);
        } catch {
          // já não existe
        }
      }
      for (const mod of PER_USER_MODULES) {
        try {
          fs.rmSync(path.join(DATA_DIR, "uploads", `${mod}_${key}`), {
            recursive: true,
            force: true,
          });
        } catch {
          // já não existe
        }
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getSettings: defineAction({
    description: "Owner-only: returns the integration settings state (secrets are reported only as connected or not, never shown).",
    request: z.object({
      token: z.string().min(10).max(200),
      adminToken: z.string().min(10).max(200).optional(),
    }),
    response: z.object({
      googleClientId: z.string(),
      mercadoPagoLink: z.string(),
      emailFrom: z.string(),
      mercadoPagoConnected: z.boolean(),
      emailConnected: z.boolean(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const owner = await userFromToken(db, args.token);
      if (owner.role !== "owner") throw new Error("Só o dono da plataforma vê as configurações.");
      await requireAdminUnlock(db, owner.id, args.adminToken);
      const cfg = await ensureSettings(db);
      return {
        googleClientId: cfg.googleClientId,
        mercadoPagoLink: cfg.mercadoPagoLink,
        emailFrom: cfg.emailFrom,
        mercadoPagoConnected: cfg.mercadoPagoAccessToken !== "",
        emailConnected: cfg.emailApiKey !== "" && cfg.emailFrom !== "",
      };
    },
  }),

  updateSettings: defineAction({
    description: "Owner-only: saves the Google client id, the Mercado Pago subscription link and access token, and the e-mail sending key used by the login. An empty secret field keeps the saved secret.",
    request: z.object({
      token: z.string().min(10).max(200),
      adminToken: z.string().min(10).max(200).optional(),
      googleClientId: z.string().trim().max(200),
      mercadoPagoLink: z
        .string()
        .trim()
        .max(500)
        .refine((v) => v === "" || v.startsWith("https://"), "Use um link https:// do Mercado Pago"),
      mercadoPagoAccessToken: z.string().trim().max(500),
      emailApiKey: z.string().trim().max(300),
      emailFrom: z
        .string()
        .trim()
        .max(160)
        .refine(
          (v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
          "Informe um e-mail de remetente válido",
        ),
    }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const owner = await userFromToken(db, args.token);
      if (owner.role !== "owner") throw new Error("Só o dono da plataforma altera as configurações.");
      await requireAdminUnlock(db, owner.id, args.adminToken);
      const current = await ensureSettings(db);
      await db
        .update(schema.settings)
        .set({
          googleClientId: args.googleClientId,
          mercadoPagoLink: args.mercadoPagoLink,
          mercadoPagoAccessToken:
            args.mercadoPagoAccessToken !== ""
              ? args.mercadoPagoAccessToken
              : current.mercadoPagoAccessToken,
          emailApiKey: args.emailApiKey !== "" ? args.emailApiKey : current.emailApiKey,
          emailFrom: args.emailFrom,
        })
        .where(eq(schema.settings.id, 1));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
