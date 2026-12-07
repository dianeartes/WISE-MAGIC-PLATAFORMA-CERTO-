import {
  ArtisanProfile,
  Product,
  Client,
  Order,
  AgendaTask,
  Quote,
  FinanceSummary,
  FinanceEntry,
  DeliveryAlert,
  TechSheetItem,
} from './types';
import { ACCOUNT_EMAIL_KEY, readSessionToken } from '../lib/space-client';

const STORAGE_KEY_ARTISAN = 'meu_atelie_current_artisan';

/**
 * De quem são os dados do ateliê: o e-mail da conta logada (guardado pelo
 * AuthContext ao entrar). Sem login, vazio — o servidor é quem decide, pelo
 * token da sessão, e nunca cai no arquivo de outra artesã. O valor antigo
 * guardado em 'meu_atelie_current_artisan' não é mais usado como identidade.
 */
export function getActiveArtisanId(): string {
  try {
    const email = localStorage.getItem(ACCOUNT_EMAIL_KEY);
    if (email && email.includes('@')) return email.trim().toLowerCase();
  } catch {
    // sem localStorage, o servidor resolve pelo token
  }
  return '';
}

/** Compatibilidade: o seletor de artesã de teste foi removido; não troca
 * mais a identidade de ninguém. Mantida só para não quebrar importações. */
export function setActiveArtisanId(_artisanId: string): void {
  try {
    localStorage.removeItem(STORAGE_KEY_ARTISAN);
  } catch {
    // ignora
  }
}

function getHeaders(): HeadersInit {
  const token = readSessionToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'x-session-token': token } : {}),
  };
}

export const api = {
  // Artisan
  async getProfile(): Promise<ArtisanProfile> {
    const res = await fetch('/api/artisan/profile', { headers: getHeaders() });
    return res.json();
  },
  async updateProfile(profile: Partial<ArtisanProfile>): Promise<ArtisanProfile> {
    const res = await fetch('/api/artisan/profile', {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(profile),
    });
    return res.json();
  },

  // Products
  async getProducts(): Promise<Product[]> {
    const res = await fetch('/api/products', { headers: getHeaders() });
    return res.json();
  },
  async createProduct(product: Partial<Product>): Promise<Product> {
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(product),
    });
    return res.json();
  },
  async updateProduct(id: string, product: Partial<Product>): Promise<Product> {
    const res = await fetch(`/api/products/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(product),
    });
    return res.json();
  },
  async duplicateProduct(id: string): Promise<Product> {
    const res = await fetch(`/api/products/${id}/duplicate`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return res.json();
  },
  async deleteProduct(id: string): Promise<void> {
    await fetch(`/api/products/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
  },

  // Clients
  async getClients(): Promise<Client[]> {
    const res = await fetch('/api/clients', { headers: getHeaders() });
    return res.json();
  },
  async createClient(client: Partial<Client>): Promise<Client> {
    const res = await fetch('/api/clients', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(client),
    });
    return res.json();
  },
  async updateClient(id: string, client: Partial<Client>): Promise<Client> {
    const res = await fetch(`/api/clients/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(client),
    });
    return res.json();
  },
  async deleteClient(id: string): Promise<void> {
    await fetch(`/api/clients/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
  },

  // Orders
  async getOrders(): Promise<Order[]> {
    const res = await fetch('/api/orders', { headers: getHeaders() });
    return res.json();
  },
  async createOrder(order: any): Promise<Order> {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(order),
    });
    return res.json();
  },
  async updateOrder(id: string, order: Partial<Order>): Promise<Order> {
    const res = await fetch(`/api/orders/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(order),
    });
    return res.json();
  },
  async confirmOrder(id: string, deliveryDate?: string): Promise<{ success: boolean; order: Order }> {
    const res = await fetch(`/api/orders/${id}/confirm`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ deliveryDate }),
    });
    return res.json();
  },
  async addPayment(id: string, payment: { amount: number; method: string; date?: string; note?: string }): Promise<Order> {
    const res = await fetch(`/api/orders/${id}/payments`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payment),
    });
    return res.json();
  },
  async dismissReminder(id: string): Promise<void> {
    await fetch(`/api/orders/${id}/dismiss-reminder`, {
      method: 'POST',
      headers: getHeaders(),
    });
  },
  async snoozeReminder(id: string): Promise<void> {
    await fetch(`/api/orders/${id}/snooze-reminder`, {
      method: 'POST',
      headers: getHeaders(),
    });
  },
  async deleteOrder(id: string): Promise<void> {
    await fetch(`/api/orders/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
  },

  // Agenda
  async getTasks(): Promise<AgendaTask[]> {
    const res = await fetch('/api/agenda', { headers: getHeaders() });
    return res.json();
  },
  async createTask(task: Partial<AgendaTask>): Promise<AgendaTask> {
    const res = await fetch('/api/agenda', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(task),
    });
    return res.json();
  },
  async updateTask(id: string, task: Partial<AgendaTask>): Promise<AgendaTask> {
    const res = await fetch(`/api/agenda/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(task),
    });
    return res.json();
  },
  async toggleTask(id: string): Promise<AgendaTask> {
    const res = await fetch(`/api/agenda/${id}/toggle`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return res.json();
  },
  async deleteTask(id: string): Promise<void> {
    await fetch(`/api/agenda/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
  },

  // Quotes
  async getQuotes(): Promise<Quote[]> {
    const res = await fetch('/api/quotes', { headers: getHeaders() });
    return res.json();
  },
  async createQuote(quote: Partial<Quote>): Promise<Quote> {
    const res = await fetch('/api/quotes', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(quote),
    });
    return res.json();
  },
  async updateQuote(id: string, quote: Partial<Quote>): Promise<Quote> {
    const res = await fetch(`/api/quotes/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(quote),
    });
    return res.json();
  },
  async convertQuoteToOrder(id: string): Promise<{ order: Order; quote: Quote }> {
    const res = await fetch(`/api/quotes/${id}/convert-to-order`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return res.json();
  },
  async deleteQuote(id: string): Promise<void> {
    await fetch(`/api/quotes/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
  },

  // Finance
  async getFinance(): Promise<FinanceSummary> {
    const res = await fetch('/api/finance', { headers: getHeaders() });
    return res.json();
  },
  async addFinanceEntry(entry: Partial<FinanceEntry>): Promise<FinanceEntry> {
    const res = await fetch('/api/finance/entry', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(entry),
    });
    return res.json();
  },
  async deleteFinanceEntry(id: string): Promise<void> {
    await fetch(`/api/finance/entry/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
  },

  // Notifications & Delivery Alarms
  async getNotifications(): Promise<{ today: string; reminderDaysConfigured: number; alerts: DeliveryAlert[] }> {
    const res = await fetch('/api/notifications', { headers: getHeaders() });
    return res.json();
  },

  // Public Storefront (customer side)
  async getPublicStore(artisanId: string): Promise<{ artisan: any; products: Product[] }> {
    const res = await fetch(`/api/store/${encodeURIComponent(artisanId)}/public`);
    return res.json();
  },
  async submitPublicOrder(artisanId: string, payload: any): Promise<any> {
    const res = await fetch(`/api/store/${encodeURIComponent(artisanId)}/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.json();
  },
  async shortenUrl(url: string): Promise<string> {
    try {
      const token = readSessionToken();
      const res = await fetch('/api/shorten-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'x-session-token': token } : {}),
        },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      return data.shortUrl || url;
    } catch {
      return url;
    }
  },

  // Tech Sheets (Ficha Técnica do Produto & Produção)
  async getTechSheets(): Promise<TechSheetItem[]> {
    const res = await fetch('/api/tech-sheets', { headers: getHeaders() });
    return res.json();
  },
  async createTechSheet(material: Partial<TechSheetItem>): Promise<TechSheetItem> {
    const res = await fetch('/api/tech-sheets', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(material),
    });
    return res.json();
  },
  async updateTechSheet(id: string, material: Partial<TechSheetItem>): Promise<TechSheetItem> {
    const res = await fetch(`/api/tech-sheets/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(material),
    });
    return res.json();
  },
  async adjustTechSheetStock(id: string, delta?: number, newStock?: number): Promise<{ success: boolean; item?: TechSheetItem }> {
    const res = await fetch(`/api/tech-sheets/${id}/adjust-stock`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ delta, newStock }),
    });
    return res.json();
  },
  async deleteTechSheet(id: string): Promise<void> {
    await fetch(`/api/tech-sheets/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
  },
};
