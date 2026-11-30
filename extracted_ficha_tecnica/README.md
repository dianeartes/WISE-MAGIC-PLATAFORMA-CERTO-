# Modulo Completo: Ficha Tecnica do Produto & Producao Artesanal

Este pacote contem todo o codigo-fonte, tipos e rotas de backend do modulo exclusivo de **Ficha Tecnica Individual por Peca**.

## Conteudo do Pacote ZIP:
1. `TechSheetsView.tsx`: Componente React completo com:
   - Seletor de visualizacao: **Linhas Horizontais** (lista tecnica detalhada) e **Quadrinhos** (vitrine com fotos grandes).
   - Barra de busca rapida por texto com **seletor dropdown com setinha (ChevronDown)**.
   - Botao **+ Nova Peca** com modal para cadastrar qualquer produto com fotos, medidas (Comprimento, Largura, Profundidade em cm), Peso aproximado (g), Preco de venda, tecnicas artesanais e cuidados.
   - Botao **+ Novo Insumo** com menu para selecionar a peca vinculada e botao para **enviar foto do material/insumo**.
   - Gerador de **PDF Individual da Peca** usando jsPDF:
     - Totalmente centralizado, sem cortes de texto ou faixas.
     - Foto da peca pronta embutida em alta resolucao.
     - Tabela de insumos com 5 colunas perfeitamente alinhadas (Insumo, Categoria, Fornecedor, Contato, Gasto por peca).
     - Botao de contato rapido direto pelo WhatsApp do fornecedor para reposicao de estoque.
2. `types_ficha_tecnica.ts`: Todas as interfaces TypeScript (`TechSheetItem`, `Product`, `ArtisanProfile`).
3. `server_routes_ficha_tecnica.ts`: Rotas de API Node.js / Express para cadastro, edicao, exclusao e ajuste de estoque.

## Dependencias Necessarias:
- `react`: ^18.x
- `lucide-react`: ^0.300+
- `jspdf`: ^2.5+
- `tailwindcss`: ^3.x ou ^4.x

## Como Integrar:
```tsx
import { TechSheetsView } from './TechSheetsView';

<TechSheetsView
  techSheets={techSheets}
  products={products}
  profile={profile}
  onAddMaterial={handleAddMaterial}
  onUpdateMaterial={handleUpdateMaterial}
  onAdjustStock={handleAdjustStock}
  onDeleteMaterial={handleDeleteMaterial}
  onUpdateProduct={handleUpdateProduct}
  onAddProduct={handleAddProduct}
/>
```
