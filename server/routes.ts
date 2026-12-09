import { Router, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { handleGenerateContent, handleGenerateImage, handleStreamContent, getGeminiApiKey, sanitizeGeminiError } from './gemini';
import { handleVideoStart, handleVideoStatus, handleVideoUsage } from './gemini-video';
import { getSessionUser, requirePremium } from './session';
import { geminiRateLimit, geminiPayloadLimit } from './gemini-limits';
import {
  readArtisanData,
  findArtisanData,
  saveArtisanData,
  ArtisanProfile,
  Product,
  Client,
  Order,
  AgendaTask,
  Quote,
  FinanceEntry,
  OrderPayment,
  TechSheetItem,
} from './db';

export const apiRouter = Router();

// Portão de acesso do apiRouter: tudo aqui é ferramenta da plataforma e
// exige dona ou assinatura ativa. Só a vitrine pública da loja (/store/*)
// fica aberta, porque o comprador não tem conta na plataforma.
// (O webhook do Mercado Pago e o login vivem em roteadores separados.)
//
// Atenção à ordem de montagem em server.ts: este roteador fica em /api,
// ANTES de /api/auth e dos módulos (/api/grafts, /api/costura...). Por isso
// o guarda só age nas rotas que são DESTE roteador; qualquer outro caminho
// passa adiante (next()) para o roteador certo atender.
const API_PROTECTED_PREFIXES = [
  '/artisan',
  '/products',
  '/tech-sheets',
  '/clients',
  '/orders',
  '/agenda',
  '/quotes',
  '/finance',
  '/notifications',
  '/ai',
  '/mockup-necessaire',
  '/proxy-image',
  '/remove-bg',
  '/gemini',
  '/shorten-url',
];
apiRouter.use((req: Request, res: Response, next) => {
  if (req.path.startsWith('/store/')) return next();
  const mine = API_PROTECTED_PREFIXES.some(
    (pre) => req.path === pre || req.path.startsWith(`${pre}/`),
  );
  if (!mine) return next();
  return requirePremium(req, res, next);
});

// Identificação da artesã DONA dos dados: é o e-mail da sessão logada.
// Não há mais fallback para a conta da Diane e nem cabeçalho/query que
// deixe um cliente ler ou escrever no arquivo de outra artesã. Sem sessão
// (o guarda acima já barrou), lança erro em vez de inventar uma dona.
function getArtisanId(req: Request): string {
  const user = getSessionUser(req);
  if (!user) {
    throw new Error('Sessão inválida. Entre na sua conta de novo.');
  }
  return user.email;
}

// -------------------------------------------------------------
// PROFILE & SETTINGS
// -------------------------------------------------------------
apiRouter.get('/artisan/profile', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  res.json(data.profile);
});

apiRouter.put('/artisan/profile', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const updatedName = req.body.name !== undefined ? req.body.name : data.profile.name;
  const updatedSlug = req.body.slug ? req.body.slug : (data.profile.slug || updatedName);

  data.profile = {
    ...data.profile,
    ...req.body,
    name: updatedName,
    slug: (updatedSlug || 'diane-artes').toString().toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-'),
    id: artisanId,
  };
  saveArtisanData(artisanId, data);
  res.json(data.profile);
});

apiRouter.post('/shorten-url', async (req: Request, res: Response) => {
  const { url } = req.body;
  if (!url) {
    return res.status(400).json({ error: 'URL is required' });
  }
  try {
    const tinyRes = await fetch(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(url)}`);
    const shortUrl = await tinyRes.text();
    if (shortUrl && shortUrl.startsWith('http')) {
      return res.json({ shortUrl });
    }
    const isGdRes = await fetch(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(url)}`);
    const isGdUrl = await isGdRes.text();
    if (isGdUrl && isGdUrl.startsWith('http')) {
      return res.json({ shortUrl: isGdUrl });
    }
    res.json({ shortUrl: url });
  } catch (err) {
    console.error('Error shortening url:', err);
    res.json({ shortUrl: url });
  }
});

// -------------------------------------------------------------
// PRODUCTS
// -------------------------------------------------------------
apiRouter.get('/products', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  res.json(data.products);
});

apiRouter.post('/products', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const photos = Array.isArray(req.body.photos) && req.body.photos.length > 0
    ? req.body.photos.slice(0, 5)
    : [req.body.photo || 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80'];
  const photo = photos[0];

  const newProduct: Product = {
    id: `prod-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    artisanId,
    name: req.body.name || 'Novo Produto Artesanal',
    description: req.body.description || '',
    photo,
    photos,
    category: req.body.category || 'Costura Criativa',
    price: Number(req.body.price) || 0,
    promoPrice: req.body.promoPrice ? Number(req.body.promoPrice) : undefined,
    productionDays: Number(req.body.productionDays) || 5,
    available: req.body.available !== false,
    isFeatured: Boolean(req.body.isFeatured),
    displayOrder: req.body.displayOrder ? Number(req.body.displayOrder) : data.products.length,
    quantity: Number(req.body.quantity) || 10,
    variations: req.body.variations || [],
    isCustomizable: Boolean(req.body.isCustomizable),
    customizationPrompt: req.body.customizationPrompt || '',
    lengthCm: req.body.lengthCm ? Number(req.body.lengthCm) : undefined,
    widthCm: req.body.widthCm ? Number(req.body.widthCm) : undefined,
    heightCm: req.body.heightCm ? Number(req.body.heightCm) : undefined,
    weightGrams: req.body.weightGrams ? Number(req.body.weightGrams) : undefined,
    customizationDetails: req.body.customizationDetails || undefined,
    careInstructions: req.body.careInstructions || undefined,
    createdAt: new Date().toISOString(),
  };

  data.products.unshift(newProduct);
  saveArtisanData(artisanId, data);
  res.status(201).json(newProduct);
});

apiRouter.put('/products/:id', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const idx = data.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Produto não encontrado' });
  }

  const existing = data.products[idx];
  let photos = existing.photos || [existing.photo];
  if (Array.isArray(req.body.photos) && req.body.photos.length > 0) {
    photos = req.body.photos.slice(0, 5);
  } else if (req.body.photo) {
    photos = [req.body.photo];
  }

  data.products[idx] = {
    ...existing,
    ...req.body,
    photos,
    photo: photos[0] || req.body.photo || existing.photo,
    id: req.params.id,
    artisanId,
  };
  saveArtisanData(artisanId, data);
  res.json(data.products[idx]);
});

apiRouter.post('/products/:id/duplicate', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const prod = data.products.find((p) => p.id === req.params.id);
  if (!prod) {
    return res.status(404).json({ error: 'Produto não encontrado' });
  }

  const duplicated: Product = {
    ...prod,
    id: `prod-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: `${prod.name} (Cópia)`,
    createdAt: new Date().toISOString(),
  };

  data.products.unshift(duplicated);
  saveArtisanData(artisanId, data);
  res.status(201).json(duplicated);
});

apiRouter.delete('/products/:id', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  data.products = data.products.filter((p) => p.id !== req.params.id);
  saveArtisanData(artisanId, data);
  res.json({ success: true });
});

// -------------------------------------------------------------
// TECH SHEETS (FICHA TÉCNICA)
// -------------------------------------------------------------
apiRouter.get('/tech-sheets', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  res.json(data.techSheets || []);
});

apiRouter.post('/tech-sheets', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  if (!data.techSheets) data.techSheets = [];

  const newItem: TechSheetItem = {
    id: `mat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    artisanId,
    productId: req.body.productId || undefined,
    productName: req.body.productName || 'Geral / Multiuso',
    materialName: req.body.materialName || 'Novo Insumo',
    category: req.body.category || 'Geral',
    supplier: req.body.supplier || 'Fornecedor Local',
    supplierPhone: req.body.supplierPhone || '',
    supplierLink: req.body.supplierLink || '',
    storeAddress: req.body.storeAddress || '',
    unit: req.body.unit || 'un',
    quantityUsedPerPiece: Number(req.body.quantityUsedPerPiece) || 1,
    quantityPurchased: Number(req.body.quantityPurchased) || 0,
    currentStock: Number(req.body.currentStock) || 0,
    minStockAlert: Number(req.body.minStockAlert) || 5,
    costPrice: Number(req.body.costPrice) || 0,
    photo: req.body.photo || '',
    notes: req.body.notes || '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  data.techSheets.unshift(newItem);
  saveArtisanData(artisanId, data);
  res.status(201).json(newItem);
});

apiRouter.put('/tech-sheets/:id', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  if (!data.techSheets) data.techSheets = [];

  const idx = data.techSheets.findIndex((m) => m.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Insumo não encontrado' });
  }

  data.techSheets[idx] = {
    ...data.techSheets[idx],
    ...req.body,
    updatedAt: new Date().toISOString(),
  };

  saveArtisanData(artisanId, data);
  res.json(data.techSheets[idx]);
});

apiRouter.post('/tech-sheets/:id/adjust-stock', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  if (!data.techSheets) data.techSheets = [];

  const item = data.techSheets.find((m) => m.id === req.params.id);
  if (!item) {
    return res.status(404).json({ error: 'Insumo não encontrado' });
  }

  if (typeof req.body.newStock === 'number') {
    item.currentStock = Math.max(0, req.body.newStock);
  } else if (typeof req.body.delta === 'number') {
    item.currentStock = Math.max(0, (item.currentStock || 0) + req.body.delta);
  }
  item.updatedAt = new Date().toISOString();

  saveArtisanData(artisanId, data);
  res.json({ success: true, item });
});

apiRouter.delete('/tech-sheets/:id', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  if (!data.techSheets) data.techSheets = [];

  data.techSheets = data.techSheets.filter((m) => m.id !== req.params.id);
  saveArtisanData(artisanId, data);
  res.json({ success: true });
});

// -------------------------------------------------------------
// CLIENTS
// -------------------------------------------------------------
apiRouter.get('/clients', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  res.json(data.clients);
});

apiRouter.post('/clients', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const newClient: Client = {
    id: `cli-${Date.now()}`,
    artisanId,
    name: req.body.name,
    phone: req.body.phone,
    email: req.body.email || '',
    city: req.body.city || '',
    birthday: req.body.birthday || '',
    address: req.body.address || '',
    notes: req.body.notes || '',
    createdAt: new Date().toISOString(),
  };
  data.clients.unshift(newClient);
  saveArtisanData(artisanId, data);
  res.status(201).json(newClient);
});

apiRouter.put('/clients/:id', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const idx = data.clients.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Cliente não encontrado' });
  }
  data.clients[idx] = {
    ...data.clients[idx],
    ...req.body,
    id: req.params.id,
    artisanId,
  };
  saveArtisanData(artisanId, data);
  res.json(data.clients[idx]);
});

apiRouter.delete('/clients/:id', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  data.clients = data.clients.filter((c) => c.id !== req.params.id);
  saveArtisanData(artisanId, data);
  res.json({ success: true });
});

// -------------------------------------------------------------
// ORDERS (ENCOMENDAS)
// -------------------------------------------------------------
apiRouter.get('/orders', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  res.json(data.orders);
});

apiRouter.post('/orders', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);

  // Generate readable sequential ID
  const orderNum = 1000 + data.orders.length + 1;
  const orderId = `ENC-${orderNum}`;

  const subtotal = Number(req.body.subtotal) || 0;
  const discount = Number(req.body.discount) || 0;
  const shipping = Number(req.body.shipping) || 0;
  const total = Math.max(0, subtotal - discount + shipping);
  const depositPaid = Number(req.body.depositPaid) || 0;
  const balanceDue = Math.max(0, total - depositPaid);

  const initialPayments: OrderPayment[] = [];
  if (depositPaid > 0) {
    initialPayments.push({
      id: `pay-${Date.now()}`,
      date: req.body.orderDate || new Date().toISOString().split('T')[0],
      amount: depositPaid,
      method: req.body.paymentMethod || 'Pix',
      note: 'Sinal inicial cadastrado na criação da encomenda',
    });
  }

  // Ensure client exists in database or link to existing
  let clientId = req.body.clientId;
  if (!clientId && req.body.clientName) {
    const existing = data.clients.find(
      (c) => c.phone && req.body.clientPhone && c.phone.replace(/\D/g, '') === req.body.clientPhone.replace(/\D/g, '')
    );
    if (existing) {
      clientId = existing.id;
    } else {
      const newCli: Client = {
        id: `cli-${Date.now()}`,
        artisanId,
        name: req.body.clientName,
        phone: req.body.clientPhone || '',
        address: req.body.clientAddress || '',
        createdAt: new Date().toISOString(),
      };
      data.clients.unshift(newCli);
      clientId = newCli.id;
    }
  }

  let paymentStatus: Order['paymentStatus'] = 'Pendente';
  if (depositPaid >= total && total > 0) {
    paymentStatus = 'Pago total';
  } else if (depositPaid > 0) {
    paymentStatus = 'Sinal pago';
  }

  const newOrder: Order = {
    id: orderId,
    artisanId,
    clientId: clientId || 'cli-generic',
    clientName: req.body.clientName || 'Cliente',
    clientPhone: req.body.clientPhone || '',
    clientAddress: req.body.clientAddress || '',
    items: req.body.items || [],
    subtotal,
    discount,
    shipping,
    total,
    depositPaid,
    balanceDue,
    payments: initialPayments,
    orderDate: req.body.orderDate || new Date().toISOString().split('T')[0],
    deliveryDate: req.body.deliveryDate || new Date().toISOString().split('T')[0],
    productionStatus: req.body.productionStatus || 'Novo pedido',
    paymentStatus,
    notes: req.body.notes || '',
    source: req.body.source || 'Manual',
    reminderDismissed: false,
    history: [
      {
        timestamp: new Date().toISOString(),
        action: `Pedido criado (${req.body.source || 'Manual'})`,
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  data.orders.unshift(newOrder);

  // Auto create agenda task for delivery
  data.tasks.push({
    id: `task-ord-${newOrder.id}`,
    artisanId,
    title: `Entrega: ${newOrder.clientName} (${newOrder.items[0]?.name || 'Encomenda'})`,
    date: newOrder.deliveryDate,
    time: '15:00',
    category: 'Entrega',
    completed: false,
    orderId: newOrder.id,
    createdAt: new Date().toISOString(),
  });

  saveArtisanData(artisanId, data);
  res.status(201).json(newOrder);
});

apiRouter.put('/orders/:id', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const idx = data.orders.findIndex((o) => o.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Encomenda não encontrada' });
  }

  const current = data.orders[idx];
  const oldDeliveryDate = current.deliveryDate;
  const oldStatus = current.productionStatus;

  const subtotal = req.body.subtotal !== undefined ? Number(req.body.subtotal) : current.subtotal;
  const discount = req.body.discount !== undefined ? Number(req.body.discount) : current.discount;
  const shipping = req.body.shipping !== undefined ? Number(req.body.shipping) : current.shipping;
  const total = Math.max(0, subtotal - discount + shipping);

  // Sum payments
  const payments = req.body.payments || current.payments;
  const paidSoFar = payments.reduce((acc: number, p: OrderPayment) => acc + (Number(p.amount) || 0), 0);
  const balanceDue = Math.max(0, total - paidSoFar);

  let paymentStatus: Order['paymentStatus'] = 'Pendente';
  if (paidSoFar >= total && total > 0) {
    paymentStatus = 'Pago total';
  } else if (paidSoFar > 0) {
    paymentStatus = 'Sinal pago';
  }

  const updatedDeliveryDate = req.body.deliveryDate || current.deliveryDate;
  const updatedStatus = req.body.productionStatus || current.productionStatus;

  // Track history
  const history = [...current.history];
  if (req.body.productionStatus && req.body.productionStatus !== oldStatus) {
    history.push({
      timestamp: new Date().toISOString(),
      action: `Status alterado de "${oldStatus}" para "${req.body.productionStatus}"`,
    });
  }
  if (req.body.deliveryDate && req.body.deliveryDate !== oldDeliveryDate) {
    history.push({
      timestamp: new Date().toISOString(),
      action: `Data de entrega remarcada de ${oldDeliveryDate} para ${req.body.deliveryDate}`,
    });
  }

  // If delivery date changed, reset reminder dismissed flag and update agenda task
  const reminderDismissed =
    req.body.deliveryDate && req.body.deliveryDate !== oldDeliveryDate
      ? false
      : req.body.reminderDismissed !== undefined
      ? req.body.reminderDismissed
      : current.reminderDismissed;

  data.orders[idx] = {
    ...current,
    ...req.body,
    subtotal,
    discount,
    shipping,
    total,
    depositPaid: paidSoFar,
    balanceDue,
    payments,
    paymentStatus,
    deliveryDate: updatedDeliveryDate,
    productionStatus: updatedStatus,
    reminderDismissed,
    history,
    updatedAt: new Date().toISOString(),
  };

  // Sync with agenda task
  const agendaIdx = data.tasks.findIndex((t) => t.orderId === current.id);
  if (agendaIdx !== -1) {
    data.tasks[agendaIdx].date = updatedDeliveryDate;
    if (updatedStatus === 'Entregue') {
      data.tasks[agendaIdx].completed = true;
    }
  }

  saveArtisanData(artisanId, data);
  res.json(data.orders[idx]);
});

apiRouter.post('/orders/:id/payments', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const order = data.orders.find((o) => o.id === req.params.id);
  if (!order) {
    return res.status(404).json({ error: 'Encomenda não encontrada' });
  }

  const amount = Number(req.body.amount);
  if (!amount || amount <= 0) {
    return res.status(400).json({ error: 'Valor de pagamento inválido' });
  }

  const payment: OrderPayment = {
    id: `pay-${Date.now()}`,
    date: req.body.date || new Date().toISOString().split('T')[0],
    amount,
    method: req.body.method || 'Pix',
    note: req.body.note || 'Pagamento recebido',
  };

  order.payments.push(payment);
  const totalPaid = order.payments.reduce((acc, p) => acc + p.amount, 0);
  order.depositPaid = totalPaid;
  order.balanceDue = Math.max(0, order.total - totalPaid);

  if (totalPaid >= order.total) {
    order.paymentStatus = 'Pago total';
  } else if (totalPaid > 0) {
    order.paymentStatus = 'Sinal pago';
  }

  order.history.push({
    timestamp: new Date().toISOString(),
    action: `Pagamento registrado: R$ ${amount.toFixed(2)} via ${payment.method}`,
  });
  order.updatedAt = new Date().toISOString();

  saveArtisanData(artisanId, data);
  res.json(order);
});

apiRouter.post('/orders/:id/confirm', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const order = data.orders.find((o) => o.id === req.params.id);
  if (!order) {
    return res.status(404).json({ error: 'Encomenda não encontrada' });
  }

  const deliveryDate = req.body.deliveryDate || order.deliveryDate;
  order.productionStatus = 'Encomenda confirmada';
  order.deliveryDate = deliveryDate;
  order.history.push({
    timestamp: new Date().toISOString(),
    action: `Encomenda confirmada manualmente pela artesã. Data de entrega: ${deliveryDate}`,
  });
  order.updatedAt = new Date().toISOString();

  // Sync / create task in agenda
  const existingTask = data.tasks.find((t) => t.orderId === order.id);
  if (existingTask) {
    existingTask.date = deliveryDate;
    existingTask.title = `Entrega Confirmada: ${order.clientName} (${order.items[0]?.name || 'Encomenda'})`;
  } else {
    data.tasks.push({
      id: `task-ord-${order.id}`,
      artisanId,
      title: `Entrega Confirmada: ${order.clientName} (${order.items[0]?.name || 'Encomenda'})`,
      date: deliveryDate,
      time: '14:00',
      category: 'Entrega',
      completed: false,
      orderId: order.id,
      createdAt: new Date().toISOString(),
    });
  }

  saveArtisanData(artisanId, data);
  res.json({ success: true, order });
});

apiRouter.post('/orders/:id/dismiss-reminder', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const order = data.orders.find((o) => o.id === req.params.id);
  if (!order) {
    return res.status(404).json({ error: 'Encomenda não encontrada' });
  }

  order.reminderDismissed = true;
  saveArtisanData(artisanId, data);
  res.json({ success: true, order });
});

apiRouter.post('/orders/:id/snooze-reminder', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const order = data.orders.find((o) => o.id === req.params.id);
  if (!order) {
    return res.status(404).json({ error: 'Encomenda não encontrada' });
  }

  // Snooze by 1 day from today (or tomorrow)
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  order.reminderSnoozeUntil = tomorrow.toISOString().split('T')[0];
  order.reminderDismissed = false;

  saveArtisanData(artisanId, data);
  res.json({ success: true, order });
});

apiRouter.delete('/orders/:id', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  data.orders = data.orders.filter((o) => o.id !== req.params.id);
  data.tasks = data.tasks.filter((t) => t.orderId !== req.params.id);
  saveArtisanData(artisanId, data);
  res.json({ success: true });
});

// -------------------------------------------------------------
// AGENDA (ORGANIZE SEU DIA)
// -------------------------------------------------------------
apiRouter.get('/agenda', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  res.json(data.tasks);
});

apiRouter.post('/agenda', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const newTask: AgendaTask = {
    id: `task-${Date.now()}`,
    artisanId,
    title: req.body.title,
    date: req.body.date || new Date().toISOString().split('T')[0],
    time: req.body.time || '10:00',
    category: req.body.category || 'Produção',
    completed: false,
    notes: req.body.notes || '',
    orderId: req.body.orderId,
    createdAt: new Date().toISOString(),
  };
  data.tasks.push(newTask);
  saveArtisanData(artisanId, data);
  res.status(201).json(newTask);
});

apiRouter.put('/agenda/:id', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const idx = data.tasks.findIndex((t) => t.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Tarefa não encontrada' });
  }
  data.tasks[idx] = {
    ...data.tasks[idx],
    ...req.body,
    id: req.params.id,
    artisanId,
  };
  saveArtisanData(artisanId, data);
  res.json(data.tasks[idx]);
});

apiRouter.post('/agenda/:id/toggle', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const task = data.tasks.find((t) => t.id === req.params.id);
  if (!task) {
    return res.status(404).json({ error: 'Tarefa não encontrada' });
  }
  task.completed = !task.completed;
  saveArtisanData(artisanId, data);
  res.json(task);
});

apiRouter.delete('/agenda/:id', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  data.tasks = data.tasks.filter((t) => t.id !== req.params.id);
  saveArtisanData(artisanId, data);
  res.json({ success: true });
});

// -------------------------------------------------------------
// QUOTES & RECIBOS (ORÇAMENTOS)
// -------------------------------------------------------------
apiRouter.get('/quotes', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  res.json(data.quotes);
});

apiRouter.post('/quotes', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);

  const quoteNum = 2000 + data.quotes.length + 1;
  const quoteId = `ORC-${quoteNum}`;

  const subtotal = Number(req.body.subtotal) || 0;
  const discount = Number(req.body.discount) || 0;
  const shipping = Number(req.body.shipping) || 0;
  const total = Math.max(0, subtotal - discount + shipping);

  const newQuote: Quote = {
    id: quoteId,
    artisanId,
    clientId: req.body.clientId || 'cli-generic',
    clientName: req.body.clientName || 'Cliente',
    clientPhone: req.body.clientPhone || '',
    clientAddress: req.body.clientAddress || '',
    items: req.body.items || [],
    subtotal,
    discount,
    shipping,
    total,
    validityDays: Number(req.body.validityDays) || 10,
    estimatedDeliveryDays: Number(req.body.estimatedDeliveryDays) || 7,
    paymentTerms: req.body.paymentTerms || '50% no pedido e 50% na entrega',
    notes: req.body.notes || '',
    status: 'Pendente',
    createdAt: new Date().toISOString(),
  };

  data.quotes.unshift(newQuote);
  saveArtisanData(artisanId, data);
  res.status(201).json(newQuote);
});

apiRouter.put('/quotes/:id', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const idx = data.quotes.findIndex((q) => q.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Orçamento não encontrado' });
  }

  const subtotal = req.body.subtotal !== undefined ? Number(req.body.subtotal) : data.quotes[idx].subtotal;
  const discount = req.body.discount !== undefined ? Number(req.body.discount) : data.quotes[idx].discount;
  const shipping = req.body.shipping !== undefined ? Number(req.body.shipping) : data.quotes[idx].shipping;
  const total = Math.max(0, subtotal - discount + shipping);

  data.quotes[idx] = {
    ...data.quotes[idx],
    ...req.body,
    subtotal,
    discount,
    shipping,
    total,
    id: req.params.id,
    artisanId,
  };
  saveArtisanData(artisanId, data);
  res.json(data.quotes[idx]);
});

apiRouter.post('/quotes/:id/convert-to-order', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const quote = data.quotes.find((q) => q.id === req.params.id);
  if (!quote) {
    return res.status(404).json({ error: 'Orçamento não encontrado' });
  }

  // Calculate delivery date based on estimated days
  const deliveryDateObj = new Date();
  deliveryDateObj.setDate(deliveryDateObj.getDate() + (quote.estimatedDeliveryDays || 7));
  const deliveryDateStr = deliveryDateObj.toISOString().split('T')[0];

  const orderNum = 1000 + data.orders.length + 1;
  const orderId = `ENC-${orderNum}`;

  const newOrder: Order = {
    id: orderId,
    artisanId,
    clientId: quote.clientId,
    clientName: quote.clientName,
    clientPhone: quote.clientPhone,
    clientAddress: quote.clientAddress,
    items: quote.items,
    subtotal: quote.subtotal,
    discount: quote.discount,
    shipping: quote.shipping,
    total: quote.total,
    depositPaid: 0,
    balanceDue: quote.total,
    payments: [],
    orderDate: new Date().toISOString().split('T')[0],
    deliveryDate: deliveryDateStr,
    productionStatus: 'Novo pedido',
    paymentStatus: 'Pendente',
    notes: `Convertido a partir do Orçamento #${quote.id}. ${quote.notes || ''}`.trim(),
    source: 'Orçamento Convertido',
    reminderDismissed: false,
    history: [
      {
        timestamp: new Date().toISOString(),
        action: `Convertido automaticamente a partir do Orçamento #${quote.id}`,
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  data.orders.unshift(newOrder);

  // Mark quote as converted
  quote.status = 'Convertido';
  quote.convertedOrderId = newOrder.id;

  // Add agenda task
  data.tasks.push({
    id: `task-ord-${newOrder.id}`,
    artisanId,
    title: `Entrega: ${newOrder.clientName} (Origem: Orçamento #${quote.id})`,
    date: newOrder.deliveryDate,
    time: '14:00',
    category: 'Entrega',
    completed: false,
    orderId: newOrder.id,
    createdAt: new Date().toISOString(),
  });

  saveArtisanData(artisanId, data);
  res.status(201).json({ order: newOrder, quote });
});

apiRouter.delete('/quotes/:id', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  data.quotes = data.quotes.filter((q) => q.id !== req.params.id);
  saveArtisanData(artisanId, data);
  res.json({ success: true });
});

// -------------------------------------------------------------
// FINANCIAL MANAGEMENT (CONTROLE FINANCEIRO)
// -------------------------------------------------------------
apiRouter.get('/finance', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);

  // Calculate real revenue strictly from actual payments received
  let totalPaymentsReceived = 0;
  let totalPendingReceivable = 0;
  let totalSalesBilled = 0;

  const paymentBreakdown: Record<string, number> = {
    Pix: 0,
    'Cartão de Crédito': 0,
    'Cartão de Débito': 0,
    Dinheiro: 0,
    Outros: 0,
  };

  for (const order of data.orders) {
    if (order.productionStatus === 'Cancelado') continue;

    totalSalesBilled += order.total;
    totalPendingReceivable += order.balanceDue;

    for (const pay of order.payments) {
      totalPaymentsReceived += pay.amount;
      const key = paymentBreakdown[pay.method] !== undefined ? pay.method : 'Outros';
      paymentBreakdown[key] += pay.amount;
    }
  }

  // Extra direct revenues
  for (const entry of data.financeEntries) {
    if (entry.type === 'Receita') {
      totalPaymentsReceived += entry.amount;
      const key = paymentBreakdown[entry.paymentMethod] !== undefined ? entry.paymentMethod : 'Outros';
      paymentBreakdown[key] += entry.amount;
    }
  }

  // Total expenses
  let totalExpenses = 0;
  const expenseByCategory: Record<string, number> = {};

  for (const entry of data.financeEntries) {
    if (entry.type === 'Despesa') {
      totalExpenses += entry.amount;
      expenseByCategory[entry.category] = (expenseByCategory[entry.category] || 0) + entry.amount;
    }
  }

  // Real estimated net profit = actual cash received - actual expenses
  const netProfit = totalPaymentsReceived - totalExpenses;

  res.json({
    totalSalesBilled,
    totalPaymentsReceived,
    totalPendingReceivable,
    totalExpenses,
    netProfit,
    expenseByCategory,
    paymentBreakdown,
    entries: data.financeEntries,
  });
});

apiRouter.post('/finance/entry', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);

  const newEntry: FinanceEntry = {
    id: `fin-${Date.now()}`,
    artisanId,
    type: req.body.type === 'Receita' ? 'Receita' : 'Despesa',
    category: req.body.category || 'Outros',
    description: req.body.description || 'Lançamento financeiro',
    amount: Number(req.body.amount) || 0,
    date: req.body.date || new Date().toISOString().split('T')[0],
    paymentMethod: req.body.paymentMethod || 'Pix',
    createdAt: new Date().toISOString(),
  };

  data.financeEntries.unshift(newEntry);
  saveArtisanData(artisanId, data);
  res.status(201).json(newEntry);
});

apiRouter.delete('/finance/entry/:id', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  data.financeEntries = data.financeEntries.filter((f) => f.id !== req.params.id);
  saveArtisanData(artisanId, data);
  res.json({ success: true });
});

// -------------------------------------------------------------
// PUBLIC STORE & CHECKOUT (VITRINE ONLINE)
// -------------------------------------------------------------
apiRouter.get('/store/:artisanId/public', (req: Request, res: Response) => {
  const rawId = req.params.artisanId;
  // Vitrine pública: mostra SÓ a artesã do endereço. Sem arquivo dela,
  // 404 — nunca cai no arquivo da dona nem inventa uma loja.
  const data = findArtisanData(rawId);
  if (!data) {
    return res.status(404).json({ error: 'Loja não encontrada.' });
  }

  const hideUnavailable = data.profile.storeSettings?.hideUnavailable ?? false;
  let publicProducts = data.products.filter((p) => (hideUnavailable ? p.available : true));

  // Sort products if custom order is defined
  const productOrder = data.profile.storeSettings?.productOrder;
  if (Array.isArray(productOrder) && productOrder.length > 0) {
    publicProducts.sort((a, b) => {
      const idxA = productOrder.indexOf(a.id);
      const idxB = productOrder.indexOf(b.id);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return 0;
    });
  }

  res.json({
    artisan: {
      id: data.profile.id,
      name: data.profile.name,
      artisanName: data.profile.artisanName,
      phone: data.profile.phone,
      slug: data.profile.slug,
      instagram: data.profile.instagram,
      youtube: data.profile.youtube,
      facebook: data.profile.facebook,
      tiktok: data.profile.tiktok,
      pinterest: data.profile.pinterest,
      otherSocial: data.profile.otherSocial,
      otherSocialLabel: data.profile.otherSocialLabel,
      email: data.profile.email,
      bio: data.profile.bio,
      tagline: data.profile.tagline,
      logo: data.profile.logo,
      banner: data.profile.banner,
      mobileBanner: data.profile.mobileBanner,
      bannerTagline: data.profile.bannerTagline,
      banners: data.profile.banners,
      fontSizePreference: data.profile.fontSizePreference,
      primaryColor: data.profile.primaryColor,
      storeTheme: data.profile.storeTheme,
      storeSettings: data.profile.storeSettings,
      deliveryOptions: data.profile.deliveryOptions,
      deliveryInfo: data.profile.deliveryInfo,
      address: data.profile.address,
      pixKey: data.profile.pixKey,
    },
    products: publicProducts,
  });
});

// CRITICAL REQUIREMENT: "REGRA ESSENCIAL: o pedido finalizado deve ser registrado
// no sistema da artesã ANTES de abrir o WhatsApp, evitando perda de pedidos caso a cliente não envie a mensagem."
apiRouter.post('/store/:artisanId/order', (req: Request, res: Response) => {
  const artisanId = req.params.artisanId;
  // O pedido cai no arquivo da artesã da vitrine — nunca no da dona.
  // Sem arquivo dela, não há loja para receber o pedido.
  const data = findArtisanData(artisanId);
  if (!data) {
    return res.status(404).json({ error: 'Loja não encontrada.' });
  }

  const { customer, items, shippingMethod, notes } = req.body;

  if (!customer?.name || !customer?.phone) {
    return res.status(400).json({ error: 'Nome e telefone do cliente são obrigatórios' });
  }

  // Calculate totals
  let subtotal = 0;
  const orderItems: any[] = [];

  for (const item of items || []) {
    const prod = data.products.find((p) => p.id === item.productId);
    const unitPrice = prod ? prod.price : Number(item.unitPrice) || 0;
    const qty = Number(item.quantity) || 1;
    subtotal += unitPrice * qty;

    orderItems.push({
      productId: item.productId,
      name: item.name || prod?.name || 'Item do Pedido',
      photo: prod?.photo || item.photo,
      quantity: qty,
      unitPrice,
      selectedVariation: item.selectedVariation,
      customizationNotes: item.customizationNotes,
    });
  }

  const shipping = Number(shippingMethod?.price) || 0;
  const total = subtotal + shipping;

  // Find or create client
  let client = data.clients.find(
    (c) => c.phone.replace(/\D/g, '') === customer.phone.replace(/\D/g, '')
  );
  if (!client) {
    client = {
      id: `cli-${Date.now()}`,
      artisanId,
      name: customer.name,
      phone: customer.phone,
      email: customer.email || '',
      address: customer.address || '',
      notes: 'Cadastrado automaticamente via Loja Online',
      createdAt: new Date().toISOString(),
    };
    data.clients.unshift(client);
  }

  // Calculate estimated delivery date: today + max production days of items
  let maxProdDays = 7;
  for (const item of items || []) {
    const prod = data.products.find((p) => p.id === item.productId);
    if (prod && prod.productionDays > maxProdDays) {
      maxProdDays = prod.productionDays;
    }
  }

  const deliveryDateObj = new Date();
  deliveryDateObj.setDate(deliveryDateObj.getDate() + maxProdDays);
  const deliveryDateStr = deliveryDateObj.toISOString().split('T')[0];

  const orderNum = 1000 + data.orders.length + 1;
  const orderId = `ENC-${orderNum}`;

  const newOrder: Order = {
    id: orderId,
    artisanId,
    clientId: client.id,
    clientName: client.name,
    clientPhone: client.phone,
    clientAddress: customer.address || client.address || 'A combinar',
    items: orderItems,
    subtotal,
    discount: 0,
    shipping,
    total,
    depositPaid: 0,
    balanceDue: total,
    payments: [],
    orderDate: new Date().toISOString().split('T')[0],
    deliveryDate: deliveryDateStr,
    productionStatus: 'Aguardando confirmação',
    paymentStatus: 'Pendente',
    notes: `Pedido realizado pela vitrine online. ${notes ? `Observações: ${notes}` : ''}`.trim(),
    source: 'Loja Online',
    reminderDismissed: false,
    history: [
      {
        timestamp: new Date().toISOString(),
        action: 'Pedido recebido e gravado automaticamente da Loja Online',
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  data.orders.unshift(newOrder);

  // Add delivery date to calendar
  data.tasks.push({
    id: `task-ord-${newOrder.id}`,
    artisanId,
    title: `Entrega (Loja): ${newOrder.clientName}`,
    date: newOrder.deliveryDate,
    time: '14:00',
    category: 'Entrega',
    completed: false,
    orderId: newOrder.id,
    createdAt: new Date().toISOString(),
  });

  saveArtisanData(artisanId, data);

  // Build preformatted WhatsApp message
  const lines: string[] = [
    `🌸 Olá, *${data.profile.name}*! Acabei de fazer um pedido na sua loja online!`,
    `📋 *Pedido:* ${newOrder.id}`,
    `👤 *Cliente:* ${customer.name}`,
    `📱 *WhatsApp:* ${customer.phone}`,
  ];

  if (customer.address) {
    lines.push(`📍 *Endereço/Entrega:* ${customer.address} (${shippingMethod?.name || 'Entrega'})`);
  }

  lines.push('', '🛍️ *Itens do Pedido:*');
  for (const it of orderItems) {
    let itemLine = `• ${it.quantity}x ${it.name} - R$ ${(it.unitPrice * it.quantity).toFixed(2)}`;
    if (it.selectedVariation) itemLine += ` (${it.selectedVariation})`;
    if (it.customizationNotes) itemLine += ` [Personalização: "${it.customizationNotes}"]`;
    lines.push(itemLine);
  }

  lines.push('');
  if (shipping > 0) {
    lines.push(`📦 *Frete/Entrega:* R$ ${shipping.toFixed(2)}`);
  }
  lines.push(`💰 *Total:* R$ ${total.toFixed(2)}`);

  if (notes) {
    lines.push(`📝 *Observações:* ${notes}`);
  }

  lines.push('', 'Aguardando sua confirmação e chave Pix para o pagamento. Muito obrigada! ✨');

  const whatsappMessage = lines.join('\n');
  const cleanPhone = (data.profile.phone || '').replace(/\D/g, '');
  const encodedMsg = encodeURIComponent(whatsappMessage);
  const whatsappUrl = `https://wa.me/55${cleanPhone}?text=${encodedMsg}`;

  res.status(201).json({
    success: true,
    orderId: newOrder.id,
    order: newOrder,
    whatsappUrl,
    whatsappMessage,
  });
});

// -------------------------------------------------------------
// LIVE NOTIFICATIONS & DELIVERY ALARMS
// -------------------------------------------------------------
apiRouter.get('/notifications', (req: Request, res: Response) => {
  const artisanId = getArtisanId(req);
  const data = readArtisanData(artisanId);
  const reminderDays = data.profile.reminderDaysBefore || 2;

  // Reference today as 2026-10-12
  const todayStr = '2026-10-12';
  const today = new Date(`${todayStr}T00:00:00`);

  const alerts: Array<{
    id: string;
    orderId: string;
    clientName: string;
    productName: string;
    deliveryDate: string;
    daysDiff: number;
    type: 'critical_2_days' | 'today' | 'overdue' | 'upcoming';
    title: string;
    message: string;
    productionStatus: string;
    depositPaid: number;
    total: number;
  }> = [];

  for (const order of data.orders) {
    // Deliveries finished, canceled, or awaiting confirmation don't trigger delivery alarm
    if (
      order.productionStatus === 'Entregue' ||
      order.productionStatus === 'Cancelado' ||
      order.productionStatus === 'Aguardando confirmação'
    ) {
      continue;
    }
    if (order.reminderDismissed) {
      continue;
    }

    const delDate = new Date(`${order.deliveryDate}T00:00:00`);
    const diffTime = delDate.getTime() - today.getTime();
    const daysDiff = Math.round(diffTime / (1000 * 60 * 60 * 24));

    const firstItemName = order.items[0]?.name || 'Encomenda personalizada';

    if (daysDiff < 0) {
      alerts.push({
        id: `alert-overdue-${order.id}`,
        orderId: order.id,
        clientName: order.clientName,
        productName: firstItemName,
        deliveryDate: order.deliveryDate,
        daysDiff,
        type: 'overdue',
        title: `PEDIDO ATRASADO! (${Math.abs(daysDiff)} dias de atraso)`,
        message: `A entrega para ${order.clientName} estava prevista para ${order.deliveryDate}.`,
        productionStatus: order.productionStatus,
        depositPaid: order.depositPaid,
        total: order.total,
      });
    } else if (daysDiff === 0) {
      alerts.push({
        id: `alert-today-${order.id}`,
        orderId: order.id,
        clientName: order.clientName,
        productName: firstItemName,
        deliveryDate: order.deliveryDate,
        daysDiff,
        type: 'today',
        title: `ENTREGA É HOJE! PRIORIDADE MÁXIMA`,
        message: `Entrega de hoje para ${order.clientName}: ${firstItemName}.`,
        productionStatus: order.productionStatus,
        depositPaid: order.depositPaid,
        total: order.total,
      });
    } else if (daysDiff <= reminderDays) {
      // Exactly matches the requirement:
      // "ATENÇÃO! FALTAM 2 DIAS PARA ESTA ENTREGA!"
      alerts.push({
        id: `alert-reminder-${order.id}`,
        orderId: order.id,
        clientName: order.clientName,
        productName: firstItemName,
        deliveryDate: order.deliveryDate,
        daysDiff,
        type: 'critical_2_days',
        title: `ATENÇÃO! FALTAM ${daysDiff} DIA${daysDiff > 1 ? 'S' : ''} PARA ESTA ENTREGA!`,
        message: `Cliente: ${order.clientName} | Produto: ${firstItemName} | Data: ${order.deliveryDate}`,
        productionStatus: order.productionStatus,
        depositPaid: order.depositPaid,
        total: order.total,
      });
    }
  }

  res.json({
    today: todayStr,
    reminderDaysConfigured: reminderDays,
    alerts,
  });
});

// -------------------------------------------------------------
// MOCKUPAI STUDIO / CANECAS - AI PROXY ROUTES
// -------------------------------------------------------------
apiRouter.post('/ai/narration', geminiPayloadLimit('text'), geminiRateLimit('text'), async (req: Request, res: Response) => {
  const key = getGeminiApiKey();
  if (!key) {
    return res.status(400).json({
      ok: false,
      message: 'Configure a chave do Gemini no Admin API da WiseMagic ou no .env do servidor para baixar narrações com IA.',
    });
  }
  const { text, voice, tone } = req.body || {};
  if (!text || typeof text !== 'string') {
    return res.status(400).json({ ok: false, message: 'Texto da narração é obrigatório.' });
  }
  const genderStyle = voice === 'Kore' ? 'Use um timbre feminino natural.' : 'Use um timbre masculino natural.';
  const toneMap: Record<string, string> = {
    alegre: 'Fale em português brasileiro com uma voz naturalmente alegre, simpática e envolvente. Ritmo animado, sem arrastar as palavras. É uma divulgação de produto artesanal.',
    suave: 'Fale em português brasileiro, com carinho, delicadeza e um sorriso na voz. Ritmo natural e acolhedor.',
    comercial: 'Narração de venda em português brasileiro, clara, confiante e empolgante, sem exagerar, com ótimo ritmo para um vídeo curto de produto.',
  };
  const style = genderStyle + ' ' + (toneMap[tone] || toneMap.comercial);
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        model: 'gemini-3.8-flash-tts',
        input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style }] }] }],
        response_format: { type: 'audio' },
        generation_config: { speech_config: [{ voice: voice || 'Kore' }] },
      }),
      signal: AbortSignal.timeout(55_000),
    });
    const result: any = await response.json();
    if (!response.ok) {
      return res.status(400).json({ ok: false, message: result.error?.message ?? 'A IA não conseguiu gerar o áudio.' });
    }
    const audio = result.output_audio?.data ?? result.steps?.flatMap((step: any) => step.content ?? []).find((part: any) => part.type === 'audio')?.data;
    if (!audio) {
      return res.status(400).json({ ok: false, message: 'A IA não retornou um arquivo de áudio.' });
    }
    return res.json({ ok: true, audioBase64: audio });
  } catch {
    return res.status(500).json({ ok: false, message: 'Falha ao conectar com a IA.' });
  }
});

apiRouter.post('/ai/scene', geminiPayloadLimit('image'), geminiRateLimit('image'), async (req: Request, res: Response) => {
  // A IA de cenários liga sozinha quando há chave válida (no .env ou salva
  // no Admin API); não precisa mais de variável de ativação.
  const key = getGeminiApiKey();
  if (!key) {
    return res.status(400).json({
      ok: false,
      message: 'Configure a chave do Gemini no Admin API da WiseMagic ou no .env do servidor para gerar cenários com IA.',
    });
  }
  const { style, format, detail } = req.body || {};
  const locations: Record<string, string> = {
    cozinha: 'a welcoming modern kitchen, pale stone countertop, warm morning light, elegant soft-focus cabinets',
    madeira: 'a cozy rustic wooden tabletop near a window, soft bokeh plants and warm natural sunlight',
    natal: 'a tasteful Christmas dining room, festive fairy lights and pine branches in the soft-focus background, refined holiday atmosphere',
    atelie: 'a modern creative sewing and sublimation craft studio, pretty fabrics, tools and shelves softly blurred behind a clean desk',
    luxo: 'a luxurious editorial product photography set, elegant plum, blush pink and lilac decor, subtle golden accents, premium studio lighting',
  };
  const prompt = [
    'Photorealistic empty lifestyle setting for premium craft product advertising.',
    locations[style] || locations.cozinha,
    'No product of any kind: NO mug, bottle, tumbler, cup or packaging. No people, text, logos or watermarks.',
    'Leave the central 55% open for a separate 3D product to be added later. A subtle tabletop across the lower third, realistic perspective and soft light. Refined, beautiful, commercial photography.',
    detail ? `Extra atmosphere requested: ${detail}` : '',
  ].filter(Boolean).join(' ');

  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        model: 'gemini-nano-banana-2.1',
        input: [{ type: 'text', text: prompt }],
        response_format: {
          type: 'image',
          // A Interactions API só aceita image/jpeg aqui: image/png dá
          // o erro "The value 'image/png' is not supported for
          // 'response_format.mime_type'".
          mime_type: 'image/jpeg',
          aspect_ratio: format === 'story' ? '9:16' : '1:1',
          image_size: '2K',
        },
      }),
      signal: AbortSignal.timeout(85_000),
    });
    const result: any = await response.json();
    if (!response.ok) {
      return res.status(400).json({ ok: false, message: result.error?.message ?? 'A IA não conseguiu criar o cenário.' });
    }
    const image = result.output_image ?? result.steps?.flatMap((step: any) => step.content ?? []).find((item: any) => item.type === 'image');
    if (!image?.data) {
      return res.status(400).json({ ok: false, message: 'A IA não retornou uma imagem.' });
    }
    return res.json({ ok: true, dataUrl: `data:${image.mime_type ?? 'image/jpeg'};base64,${image.data}` });
  } catch {
    return res.status(500).json({ ok: false, message: 'Não foi possível conectar à IA agora.' });
  }
});

// -------------------------------------------------------------
// MOCKUP NECESSAIRE & BOLSAS - AI CUSTOMIZATION API ROUTE
// -------------------------------------------------------------
// -------------------------------------------------------------
// MOCKUP NECESSAIRE & BOLSAS - AI CUSTOMIZATION API ROUTE
// -------------------------------------------------------------
apiRouter.post('/mockup-necessaire/generate', geminiPayloadLimit('image'), geminiRateLimit('image'), async (req: Request, res: Response) => {
  const { baseImage, patternImage, zipperColor, zipperColorName, strapColor, strapColorName } = req.body || {};

  if (!baseImage) {
    return res.status(400).json({ ok: false, message: 'Envie a foto da peça (base) primeiro.' });
  }

  if (!patternImage) {
    return res.status(400).json({ ok: false, message: 'Envie a foto da estampa que será aplicada na peça.' });
  }

  const key = getGeminiApiKey();
  if (!key) {
    return res.status(400).json({
      ok: false,
      requiresApiKey: true,
      message: 'Configure a chave do Gemini no Admin API da WiseMagic ou no .env do servidor para gerar via IA.',
    });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    // Extrai dados e mimeType da imagem base (Primeira Imagem: Foto da peça original)
    const baseMatch = typeof baseImage === 'string' ? baseImage.match(/^data:([^;]+);base64,(.+)$/) : null;
    const baseMime = baseMatch ? baseMatch[1] : 'image/jpeg';
    const baseData = baseMatch ? baseMatch[2] : baseImage;

    // Extrai dados e mimeType da estampa (Segunda Imagem: Estampa a ser aplicada)
    const patternMatch = typeof patternImage === 'string' ? patternImage.match(/^data:([^;]+);base64,(.+)$/) : null;
    const patternMime = patternMatch ? patternMatch[1] : 'image/jpeg';
    const patternData = patternMatch ? patternMatch[2] : patternImage;

    const zipperDesc = zipperColorName ? `${zipperColorName} (${zipperColor})` : zipperColor || 'Preto (#000000)';
    const handleDesc = strapColorName ? `${strapColorName} (${strapColor})` : strapColor || 'Preto (#000000)';

    // Dynamic prompt specified in the prompt requirements
    const dynamicPrompt = `Edite a fotografia original do produto fornecido.

Esta é uma tarefa de edição de produto, não de criação de um produto novo.

Mantenha a mesma peça da fotografia original, preservando rigorosamente seu modelo, geometria, dimensões aparentes, volume, estrutura, perspectiva, posição, costuras, acabamento e iluminação.

APLICAÇÃO DO TECIDO:

Utilize a segunda imagem fornecida como referência exata da estampa.

Aplique essa estampa diretamente nas superfícies de tecido da peça.

A distribuição deve ser uniforme, contínua e natural, cobrindo todas as áreas de tecido que precisam ser personalizadas.

Respeite o tamanho dos desenhos, a proporção dos elementos, as cores e a identidade visual da estampa original.

A estampa deve acompanhar a perspectiva tridimensional, as curvas, as dobras, as costuras e o volume da peça.

O resultado deve parecer tecido realmente estampado e confeccionado, nunca uma imagem colada sobre a fotografia.

PRESERVAÇÃO DOS COMPONENTES:

Não aplique a estampa nas alças, zíperes, ferragens, botões, etiquetas ou outros componentes que não sejam tecido estampável.

PERSONALIZAÇÃO:

Cor do zíper: ${zipperDesc}.

Cor da alça: ${handleDesc}.

Altere exclusivamente os componentes correspondentes às cores escolhidas.

Preserve o material, a textura, o brilho e os detalhes originais desses componentes.

FIDELIDADE:

Não invente outro produto.
Não altere o modelo.
Não modifique o formato.
Não estique a peça.
Não reduza nem aumente suas dimensões.
Não elimine costuras.
Não altere a posição das alças.
Não modifique o fundo original.

RESULTADO:

Produza uma fotografia comercial fotorrealista do mesmo produto original, agora personalizado com a estampa e as cores selecionadas.

A prioridade máxima é a fidelidade ao produto original.`;

    const parts = [
      {
        inlineData: {
          data: baseData,
          mimeType: baseMime,
        },
      },
      {
        inlineData: {
          data: patternData,
          mimeType: patternMime,
        },
      },
      {
        text: dynamicPrompt,
      },
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-nano-banana-2.1',
      contents: { parts },
      config: {
        imageConfig: {
          aspectRatio: '1:1',
          imageSize: '1K',
        },
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const base64EncodeString: string = part.inlineData.data;
        const mime = part.inlineData.mimeType ?? 'image/png';
        const imageUrl = `data:${mime};base64,${base64EncodeString}`;
        return res.json({ ok: true, imageUrl });
      }
    }

    return res.status(400).json({
      ok: false,
      message: 'A IA não retornou a imagem processada. Tente novamente.',
    });
  } catch (err: any) {
    console.error('Erro na API de mockup necessaire:', sanitizeGeminiError(err));
    const msg = sanitizeGeminiError(err);
    if (
      msg.includes('RESOURCE_EXHAUSTED') ||
      msg.includes('quota') ||
      msg.includes('Quota') ||
      msg.includes('limit: 0') ||
      msg.includes('Free Tier') ||
      msg.includes('429')
    ) {
      return res.status(429).json({
        ok: false,
        requiresApiKey: true,
        message: 'A geração de mockup fotorrealista via IA com o Prompt Mestre requer uma chave de API com cota ativa (que você informou que colocará ao finalizar).',
      });
    }
    return res.status(500).json({
      ok: false,
      message: 'Falha ao processar com a IA. Tente novamente.',
    });
  }
});

// -------------------------------------------------------------
// PROXY IMAGE (PARA CARREGAR IMAGENS PELA URL SEM CORS)
// -------------------------------------------------------------
apiRouter.get('/proxy-image', async (req: Request, res: Response) => {
  const imageUrl = req.query.url as string;
  if (!imageUrl) {
    return res.status(400).json({ error: 'URL da imagem não informada' });
  }

  try {
    const parsed = new URL(imageUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return res.status(400).json({ error: 'Protocolo inválido' });
    }

    const response = await fetch(imageUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(18_000),
    });

    if (!response.ok) {
      return res.status(response.status).json({ error: `Falha ao buscar imagem externa: ${response.statusText}` });
    }

    const contentType = response.headers.get('content-type') || 'image/png';
    const buffer = await response.arrayBuffer();
    const base64 = Buffer.from(buffer).toString('base64');
    const dataUrl = `data:${contentType};base64,${base64}`;

    return res.json({ ok: true, dataUrl, contentType });
  } catch (err: any) {
    console.error('Erro no proxy de imagem:', err);
    return res.status(500).json({ error: err.message || 'Não foi possível carregar a imagem da URL informada' });
  }
});

// -------------------------------------------------------------
// REMOVER FUNDO IA (GEMINI BACKEND FALLBACK)
// -------------------------------------------------------------
apiRouter.post('/remove-bg', geminiPayloadLimit('image'), geminiRateLimit('image'), async (req: Request, res: Response) => {
  const { image } = req.body || {};
  if (!image) {
    return res.status(400).json({ ok: false, message: 'Nenhuma imagem enviada para recorte.' });
  }

  const key = getGeminiApiKey();
  if (!key) {
    return res.status(400).json({
      ok: false,
      requiresApiKey: true,
      message: 'Chave do Gemini não configurada. O processador nativo de alta precisão no navegador cuidará do recorte.',
    });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const match = typeof image === 'string' ? image.match(/^data:([^;]+);base64,(.+)$/) : null;
    const mimeType = match ? match[1] : 'image/png';
    const data = match ? match[2] : image;

    const prompt = `Segment and isolate the main foreground subject from this image.
Remove completely the background so that the subject is on an absolute solid pure green chromakey background (#00FF00).
Preserve sharp, accurate edges, fine details and all foreground colors. Do not crop or alter the subject.`;

    const response = await ai.models.generateContent({
      model: 'gemini-nano-banana-2.1',
      contents: {
        parts: [
          { inlineData: { data, mimeType } },
          { text: prompt },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: '1:1',
          imageSize: '1K',
        },
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? 'image/png';
        const resultUrl = `data:${mime};base64,${part.inlineData.data}`;
        return res.json({ ok: true, imageUrl: resultUrl });
      }
    }

    return res.status(400).json({ ok: false, message: 'A IA não retornou o recorte.' });
  } catch (err: any) {
    console.error('Erro na remoção de fundo com IA:', sanitizeGeminiError(err));
    return res.status(500).json({ ok: false, message: 'Falha ao processar com IA.' });
  }
});

// -------------------------------------------------------------
// CENTRALIZED SERVER-SIDE GEMINI API ENDPOINTS
// -------------------------------------------------------------
apiRouter.post('/gemini/generate-content', geminiPayloadLimit('image'), geminiRateLimit('text'), handleGenerateContent);
apiRouter.post('/gemini/generate-image', geminiPayloadLimit('image'), geminiRateLimit('image'), handleGenerateImage);
apiRouter.post('/gemini/stream', geminiPayloadLimit('text'), geminiRateLimit('text'), handleStreamContent);
apiRouter.post('/gemini/proxy', geminiPayloadLimit('image'), geminiRateLimit('text'), handleGenerateContent);
// Vídeo do PostMagic AI (Omni Flash): o corpo do start traz a foto do produto em
// base64, por isso usa o mesmo teto de envio das imagens. O limite de
// 10 vídeos por usuário por mês vive no próprio handler de vídeo.
apiRouter.post('/gemini/video/start', geminiPayloadLimit('image'), handleVideoStart);
apiRouter.get('/gemini/video/status', handleVideoStatus);
apiRouter.get('/gemini/video/usage', handleVideoUsage);




