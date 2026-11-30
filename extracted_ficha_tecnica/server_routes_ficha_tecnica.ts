// Rotas do Backend (Express) para o Modulo de Ficha Tecnica
import { Router, Request, Response } from 'express';
import { TechSheetItem } from './types_ficha_tecnica';

export const techSheetsRouter = Router();

// GET /api/tech-sheets -> Retorna todos os insumos cadastrados
techSheetsRouter.get('/tech-sheets', (req: Request, res: Response) => {
  // Leitura do seu banco de dados
  res.json([]);
});

// POST /api/tech-sheets -> Cadastra um novo insumo de peca
techSheetsRouter.post('/tech-sheets', (req: Request, res: Response) => {
  const newItem: TechSheetItem = {
    id: 'mat-' + Date.now(),
    artisanId: req.body.artisanId || 'artisan-default',
    productId: req.body.productId || undefined,
    productName: req.body.productName || 'Geral / Multiuso',
    materialName: req.body.materialName,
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
  res.status(201).json(newItem);
});

// PUT /api/tech-sheets/:id -> Atualiza um insumo existente
techSheetsRouter.put('/tech-sheets/:id', (req: Request, res: Response) => {
  res.json({ id: req.params.id, ...req.body, updatedAt: new Date().toISOString() });
});

// POST /api/tech-sheets/:id/adjust-stock -> Ajuste rapido (+ / -) de estoque
techSheetsRouter.post('/tech-sheets/:id/adjust-stock', (req: Request, res: Response) => {
  res.json({ success: true });
});

// DELETE /api/tech-sheets/:id -> Exclui um insumo
techSheetsRouter.delete('/tech-sheets/:id', (req: Request, res: Response) => {
  res.json({ success: true });
});
