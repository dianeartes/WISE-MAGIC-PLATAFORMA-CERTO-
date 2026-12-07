import { integer, sqliteTable, text } from "../../space-compat";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"),
  passwordSalt: text("password_salt"),
  googleSub: text("google_sub"),
  // WhatsApp da cliente (opcional): ela informa no cadastro ou na Minha
  // Conta. O Financeiro automático usa esse número para a dona falar com
  // ela; nunca é exigido para criar a conta, entrar ou pagar.
  telefone: text("telefone").notNull().default(""),
  role: text("role", { enum: ["owner", "member"] })
    .notNull()
    .default("member"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const sessions = sqliteTable("sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tokenHash: text("token_hash").notNull().unique(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  expiresAt: integer("expires_at").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const recoveryCodes = sqliteTable("recovery_codes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  codeHash: text("code_hash").notNull(),
  purpose: text("purpose", { enum: ["password_reset", "backup"] }).notNull(),
  expiresAt: integer("expires_at"),
  usedAt: integer("used_at"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const subscriptions = sqliteTable("subscriptions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id")
    .notNull()
    .unique()
    .references(() => users.id),
  plan: text("plan").notNull().default("Mensal"),
  priceCents: integer("price_cents").notNull().default(4990),
  status: text("status", {
    enum: ["none", "pending", "active", "expired"],
  })
    .notNull()
    .default("none"),
  currentPeriodEnd: integer("current_period_end"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  googleClientId: text("google_client_id").notNull().default(""),
  mercadoPagoLink: text("mercado_pago_link").notNull().default(""),
  mercadoPagoAccessToken: text("mercado_pago_access_token").notNull().default(""),
  emailApiKey: text("email_api_key").notNull().default(""),
  emailFrom: text("email_from").notNull().default(""),
});
