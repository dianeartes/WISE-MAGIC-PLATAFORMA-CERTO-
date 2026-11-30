import { jsPDF } from 'jspdf';
import fs from 'fs';

const doc = new jsPDF({
  orientation: 'portrait',
  unit: 'mm',
  format: 'a4',
});

const pageWidth = doc.internal.pageSize.getWidth();
const pageHeight = doc.internal.pageSize.getHeight();
const margin = 16;
const contentWidth = pageWidth - margin * 2;
let y = 20;

const drawPageHeader = (pageNum) => {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(140, 130, 120);
  doc.text('MANUAL DE PRECIFICAÇÃO DE BORDADO COMPUTADORIZADO • DIANE ARTS', margin, 12);
  doc.text(`Pagina ${pageNum}`, pageWidth - margin, 12, { align: 'right' });
  doc.setDrawColor(210, 200, 185);
  doc.setLineWidth(0.3);
  doc.line(margin, 14, pageWidth - margin, 14);
};

let currentPage = 1;

const checkPage = (requiredSpace) => {
  if (y + requiredSpace > pageHeight - 18) {
    doc.addPage();
    currentPage++;
    y = 22;
    drawPageHeader(currentPage);
  }
};

const drawSectionTitle = (title, subtitle) => {
  checkPage(16);
  doc.setFillColor(74, 74, 48);
  doc.roundedRect(margin, y, contentWidth, 9, 1.5, 1.5, 'F');
  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(title.toUpperCase(), margin + 4, y + 6.2);
  y += 12;

  if (subtitle) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 95, 90);
    doc.text(subtitle, margin, y);
    y += 5;
  }
};

const drawStepBox = (stepNum, title, content, highlight) => {
  let boxHeight = 12 + content.length * 4.5 + (highlight ? 9 : 0);
  checkPage(boxHeight);

  doc.setFillColor(252, 250, 246);
  doc.setDrawColor(218, 208, 192);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, contentWidth, boxHeight, 2, 2, 'FD');

  doc.setFillColor(194, 137, 87);
  doc.roundedRect(margin + 3, y + 3, 20, 5, 1, 1, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text(stepNum.toUpperCase(), margin + 13, y + 6.7, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(74, 74, 48);
  doc.text(title, margin + 26, y + 7);

  let textY = y + 13;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(50, 48, 44);

  content.forEach((line) => {
    const splitLines = doc.splitTextToSize(line, contentWidth - 8);
    doc.text(splitLines, margin + 4, textY);
    textY += splitLines.length * 4.2;
  });

  if (highlight) {
    doc.setFillColor(242, 247, 240);
    doc.setDrawColor(180, 215, 175);
    doc.roundedRect(margin + 3, textY, contentWidth - 6, 7, 1, 1, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(46, 125, 50);
    doc.text(highlight, margin + 5, textY + 4.8);
    textY += 8;
  }

  y = textY + 4;
};

// ==================== PÁGINA 1: CAPA E INTRODUÇÃO ====================
doc.setFillColor(74, 74, 48);
doc.roundedRect(margin, y, contentWidth, 38, 3, 3, 'F');

doc.setFont('times', 'bold');
doc.setFontSize(21);
doc.setTextColor(255, 255, 255);
doc.text('GUIA DEFINITIVO DE PRECIFICAÇÃO', margin + 6, y + 14);

doc.setFont('helvetica', 'normal');
doc.setFontSize(11);
doc.setTextColor(232, 226, 217);
doc.text('Manual Detalhado Passo a Passo para Bordadeiras de Sucesso', margin + 6, y + 23);

doc.setFontSize(8.5);
doc.setTextColor(215, 200, 180);
doc.text('Diane Arts • Precifique Bordado Pro • Edicao Aprofundada 2026', margin + 6, y + 31);

y += 44;

doc.setFillColor(254, 248, 240);
doc.setDrawColor(230, 200, 160);
doc.setLineWidth(0.4);
doc.roundedRect(margin, y, contentWidth, 32, 2, 2, 'FD');

doc.setFont('times', 'bold');
doc.setFontSize(11);
doc.setTextColor(180, 100, 40);
doc.text('O Segredo da Verdadeira Precificacao no Bordado:', margin + 4, y + 7);

doc.setFont('helvetica', 'normal');
doc.setFontSize(8);
doc.setTextColor(60, 50, 40);
const secretText = 'Cobrar apenas pelo "chute" ou pelo preco da concorrencia e o motivo nº 1 de atelies fecharem as portas. Quem so calcula o tecido e a linha esquece da lampada acesa, da faca de corte cega, da revisao anual da maquina de R$ 500, do tempo gasto limpando fiapos e da taxa de 4% da maquininha do cartao. Este sistema foi criado para que cada segundo do seu esforco e cada centavo gasto se transformem em lucro limpo no seu bolso.';
const secretSplit = doc.splitTextToSize(secretText, contentWidth - 8);
doc.text(secretSplit, margin + 4, y + 13);

y += 38;

drawSectionTitle('1. Estrutura Basica do Projeto e Quantidade de Pecas', 'Como iniciar o orcamento com o pe direito');

drawStepBox(
  'Passo 1',
  'Nome do Projeto e Nome do Cliente',
  [
    '• Nome do Projeto: De um nome claro para organizar sua lista (ex: "Toalha Batizado Marina", "Kit 10 Fraldas Safari").',
    '• Nome do Cliente: Essencial para personalizar o PDF de Orcamento e Recibo com o nome de quem esta pagando.',
    '• Dica: Ao preencher o cliente, o recibo e o orcamento ja saem prontos para enviar pelo WhatsApp com ar de empresa profissional.'
  ],
  'Dica de ouro: Use nomes que facilitem a busca futura no painel quando a cliente pedir para repetir a encomenda.'
);

drawStepBox(
  'Passo 2',
  'Quantidade de Pecas Iguais (Calculo Unitario vs Lote)',
  [
    '• 1 Peca Individual: Se voce for bordar apenas 1 peca avulsa, deixe a quantidade em 1. Todos os calculos serao para aquela peca unica.',
    '• Lote de Pecas Iguais (ex: 5, 10, 20, 50 unidades): Quando bordar uniformes da mesma empresa ou kits com a mesma matriz, digite a quantidade total.',
    '• A magica do calculo automatico em Lote:',
    '  - A calculadora gera o Custo de 1 Peca e o Custo Total do Lote.',
    '  - Gera o Preco de Venda Unitario sugerido e o Preco Total da Encomenda.',
    '  - Se voce comprou a matriz por R$ 30,00 e marcar rateio, cada camisa pagara apenas R$ 3,00 pela matriz, tornando seu preco muito mais competitivo para fechar negocios grandes!'
  ],
  'Vantagem: Voce mostra para a cliente o preco unitario e o desconto do lote com base matematica solida, sem perder margem!'
);

// ==================== PÁGINA 2: QUEM FORNECE A PEÇA E MATRIZ ====================
doc.addPage();
currentPage++;
y = 22;
drawPageHeader(currentPage);

drawSectionTitle('2. Fornecimento da Peca e Custos da Matriz', 'Evite prejuizos comuns no bordado');

drawStepBox(
  'Passo 3',
  'Quem Fornece a Peca Base? (Artesa Fornece vs Cliente Traz)',
  [
    '• Botao "Artesa Fornece":',
    '  - Use quando voce comprou a toalha Dohler, a fralda Cremer, o body de bebe ou a camisa.',
    '  - O custo da peca entra na planilha (na aba Tecidos) e e somado aos custos de producao antes do lucro.',
    '• Botao "Cliente Traz":',
    '  - Use quando a cliente trouxer as proprias roupas ou toalhas para voce apenas bordar.',
    '  - O sistema automaticamente ZERA o custo de tecido base (R$ 0,00).',
    '  - Voce cobra estritamente pelo SERVICO: seus pontos de bordado, sua entretela, sua linha, sua energia, desgaste de maquina e seu lucro!',
    '• Por que isso e vital? Muitas bordadeiras tem vergonha de cobrar servico de bordado em pecas trazidas por clientes. Com este calculo, voce apresenta uma memoria de calculo incontestavel que valoriza a sua tecnica.'
  ],
  'Resultado: Fim da duvida de "quanto cobrar se ela trouxer a toalha pronta". A calculadora zera o tecido e precifica seu servico com precisao!'
);

drawStepBox(
  'Passo 4',
  'Custo de Criacao ou Compra da Matriz de Bordado',
  [
    '• Matriz do Acervo ou Enviada pelo Cliente: Deixe o valor em R$ 0,00.',
    '• Matriz Comprada ou Programada por Terceiros:',
    '  - Se voce pagou R$ 25,00, R$ 35,00 ou R$ 50,00 para um programador digitalizar o logotipo ou comprou o arquivo na internet, digite esse valor.',
    '• Caixa de Selecao "Ratear entre as pecas":',
    '  - Se voce estiver bordando apenas 1 peca, os R$ 35 entram integralmente nela.',
    '  - Se estiver bordando 10 pecas com a mesma matriz e marcar "Ratear", o sistema divide: R$ 35 / 10 = R$ 3,50 por peca.',
    '  - Sem o rateio, se voce colocasse R$ 35 em cada camisa, o valor final ficaria alto demais e a cliente desistiria; se voce nao colocasse nada, voce pagaria a matriz do proprio bolso.'
  ],
  'Regra pratica: Sempre que comprar uma matriz exclusiva para um cliente, inclua o custo e rateie entre o numero de pecas encomendadas.'
);

drawSectionTitle('3. Tempos de Producao e Mao de Obra Sem Duplicacao', 'Separando tempo de maquina e tempo humano');

drawStepBox(
  'Passo 5',
  'Minutos na Maquina vs Preparacao e Acabamento',
  [
    'A maioria das planilhas erra feio aqui: misturam o tempo que a artesa trabalha com o tempo da maquina.',
    'No Precifique Bordado Pro, os tempos sao rigorosamente separados:',
    '1. Minutos na Maquina (Tempo Bordando):',
    '   - E o tempo que o cronometro da sua maquina marca (ex: 22 minutos).',
    '   - APENAS este tempo consome: Energia eletrica da maquina, Desgaste de pecas da maquina e Depreciacao.',
    '2. Tempo de Preparacao e Acabamento (Tempo Humano da Artesa):',
    '   - E o tempo que voce gasta fora da maquina (ex: 10 a 15 minutos):',
    '     a) Cortar a entretela e estruturar o tecido no bastidor;',
    '     b) Trocar carreteis de linha e passar a linha nas guias;',
    '     c) Retirar do bastidor, cortar fios de salto e arrematar com tesourinha;',
    '     d) Remover entretela soluvel ou rasgar a entretela resinada, passar a ferro e dobrar.',
    '3. Como a Mao de Obra e Calculada:',
    '   - Sua Mao de Obra remunera o TEMPO TOTAL (Maquina + Preparacao).',
    '   - Mas os custos de energia e maquina incidem apenas no tempo em que ela esteve ligada!'
  ],
  'Beneficio: Custo 100% justo! Voce nao cobra energia fantasma pelo tempo que passou limpando fios, e nao trabalha de graca no acabamento.'
);

// ==================== PÁGINA 3: MÃO DE OBRA E CUSTOS DE MÁQUINA ====================
doc.addPage();
currentPage++;
y = 22;
drawPageHeader(currentPage);

drawSectionTitle('4. Valor da sua Hora e Custos Operacionais', 'Calculando seus ganhos mensais reais');

drawStepBox(
  'Passo 6',
  'Sua Mao de Obra por Hora (Como definir seu salario)',
  [
    '• O erro comum: Cobrar R$ 10 a hora porque "e artesanato". Voce e uma profissional tecnica de precisao!',
    '• Usando o botao "Ajudar a calcular":',
    '  - Salario Mensal Pretendido: Digite quanto voce quer tirar de pro-labore limpo (ex: R$ 2.000,00 ou R$ 3.000,00).',
    '  - Horas Trabalhadas no Mes: Se voce trabalha 4 horas por dia, 22 dias no mes = 88 horas mensais.',
    '  - Calculo automatico: R$ 2.000 / 88h = R$ 22,73 por hora.',
    '• Valor Sugerido Padrao: R$ 25,00 por hora (cerca de R$ 0,42 por minuto de trabalho dedicado).'
  ],
  'Exemplo: Se voce levou 20 min na maquina + 10 min no acabamento = 30 min. Sua mao de obra nessa peca sera de R$ 12,50.'
);

drawStepBox(
  'Passo 7',
  'Energia Eletrica por Hora (R$)',
  [
    '• As maquinas de bordar modernas consomem entre 50W e 150W, mas a iluminacao do atelie, ferro de passar e computador tambem contam.',
    '• Usando o botao "Ajudar a calcular":',
    '  - Valor da conta de luz (ex: R$ 400).',
    '  - Media de horas de uso por dia e dias no mes.',
    '• Valor Sugerido Padrao: R$ 18,75 por hora de uso industrial/artesanal.',
    '• Para um bordado de 20 minutos, o custo de energia fica em aproximadamente R$ 6,25.'
  ],
  'Importante: Se o bordado levar 10 minutos, a planilha cobrara proporcionalmente apenas os 10 minutos de energia.'
);

drawStepBox(
  'Passo 8',
  'Reserva Conserto da Maquina (A Caixinha da Maquina)',
  [
    '• O que e? Toda maquina de bordar precisa de:',
    '  - Agulhas novas a cada 8-10 horas de bordado;',
    '  - Limpeza e lubrificacao tecnica com oleo branco;',
    '  - Troca da faca de corte inferior e caixa da bobina desgastada;',
    '  - Visita tecnica ou revisao preventiva anual (de R$ 300 a R$ 600).',
    '• Como a calculadora calcula:',
    '  - Gasto estimado anual (ex: R$ 360) dividido pelas horas de bordado do ano (ex: 10h/mes * 12 = 120h) = R$ 3,00 por hora.',
    '  - Se um bordado dura 20 minutos, a calculadora separa R$ 1,00 para a caixinha.',
    '• Como agir na pratica: Ao receber do cliente, transfira essa quantia para uma caixinha/poupanca. Quando a maquina der qualquer defeito, voce tem dinheiro pronto sem mexer no dinheiro da sua familia!'
  ],
  'Tranquilidade: Sua maquina nunca mais vai te deixar na mao sem dinheiro para consertar!'
);

drawStepBox(
  'Passo 9',
  'Depreciacao da Maquina (Reserva de Renovacao)',
  [
    '• O que e? Maquinas se desgastam com o tempo. A depreciacao e a quantia que voce guarda por hora para ter dinheiro em caixa para comprar uma maquina nova quando a atual ficar velha.',
    '• A Formula Oficial da Contabilidade:',
    '  - (Valor de Compra da Maquina - Valor Residual de Venda) / (Anos de Vida Util * Horas no Mes * 12).',
    '• Exemplo Pratico com os Numeros do Assistente:',
    '  - Maquina comprada por: R$ 6.000,00',
    '  - Valor residual apos 5 anos (venda como usada): R$ 1.500,00',
    '  - Valor que sera depreciado: R$ 4.500,00',
    '  - Vida util: 5 anos | Uso: 50 horas/mes (3.000 horas totais)',
    '  - R$ 4.500 / 3.000 horas = R$ 1,50 por hora de bordado!',
    '• Neste bordado: Em 20 minutos de maquina, sao guardados R$ 0,50 para o fundo de uma nova maquina.'
  ],
  'Seguranca futura: O seu negocio financia suas proprias ferramentas de trabalho ao longo do tempo.'
);

// ==================== PÁGINA 4: LINHAS, TECIDOS E ENTRETELA ====================
doc.addPage();
currentPage++;
y = 22;
drawPageHeader(currentPage);

drawSectionTitle('5. Insumos do Bordado: Linhas, Tecidos e Entretela', 'Calculando centavos com precisao milimetrica');

drawStepBox(
  'Passo 10',
  'Consumo de Linha e Bobina (Automatico vs Manual)',
  [
    '• Modo Automatico (Recomendado):',
    '  - O gasto de linha e diretamente proporcional ao numero de pontos da matriz.',
    '  - Base padrao: R$ 0,08 por cada 1.000 pontos (engloba linha de poliester 120 e linha de bobina fina).',
    '  - Exemplo 1: Matriz de 5.000 pontos -> (5 * R$ 0,08) = R$ 0,40 de linha.',
    '  - Exemplo 2: Matriz grande de 25.000 pontos -> (25 * R$ 0,08) = R$ 2,00 de linha.',
    '• Modo Manual:',
    '  - Use quando bordar com linhas especiais mais caras (ex: linha metalizada ouro/prata, linha que brilha no escuro, linha de seda ou bordados em alto relevo com EVA).',
    '  - Basta clicar em "Manual" e digitar o valor que voce gastou em reais (ex: R$ 3,50).'
  ],
  'Exibicao: No relatorio e nos PDFs, o custo da linha aparece separado da energia para voce e sua cliente verem tudo com clareza.'
);

drawStepBox(
  'Passo 11',
  'Entretela (Calculadora Automatica por Tamanho de Bastidor)',
  [
    '• Pare de chutar o preco da entretela! A calculadora descobre o valor exato do corte em centimetros:',
    '• Como preencher a regua do bastidor:',
    '  - Altura do Bastidor (cm): ex: 18 cm (para bastidor 13x18cm).',
    '  - Largura do Bastidor (cm): ex: 13 cm.',
    '  - Preco do Metro da Entretela (R$): ex: R$ 15,00 o metro.',
    '  - Largura do Rolo da Entretela (cm): ex: 100 cm (ou 90 cm conforme o fabricante).',
    '• Clique em "Adicionar Corte de Entretela": A planilha faz o calculo de area em cm² e adiciona o custo exato (ex: R$ 0,35 por folha de entretela).',
    '• Se usar duas folhas de entretela (ex: malha ou toalha felpuda), basta alterar a quantidade para 2.'
  ],
  'Economia e Exatidao: Voce cobra os centavos certos da entretela e sabe exatamente quanto rende o seu rolo.'
);

drawStepBox(
  'Passo 12',
  'Tecidos e Pecas Prontas (Calculadora por Corte ou Peca Unitaria)',
  [
    '• Se voce for cortar um pedaco de tecido (ex: tricoline, piquet, linho ou veludo para aplique/toalha):',
    '  - Preencha o Tipo (ex: Tricoline), Altura (cm), Largura (cm), Preco do Metro e Largura do Rolo.',
    '  - O sistema calcula o custo exato do corte (ex: corte de 20x20cm de tecido de R$ 25/m custa cerca de R$ 0,71).',
    '• Se voce comprou a peca pronta para bordar (ex: Toalha Karsten, Body de Bebe, Fralda de Boca):',
    '  - Use o botao "+ Adicionar Tecido ou Peca Pronta".',
    '  - Digite o nome: "Toalha Lavabo Karsten"',
    '  - Digite o custo pago: "R$ 18,50" e a quantidade: "1".',
    '• Lembrete: Se a cliente forneceu a toalha, deixe selecionado "Cliente Traz" e o tecido ficara R$ 0,00.'
  ],
  'Flexibilidade total: Serve tanto para quem produz a peca do zero quanto para quem compra itens prontos e so borda.'
);

drawStepBox(
  'Passo 13',
  'Insumos Extras Opcionais (Aba Outros)',
  [
    '• Use apenas se voce utilizar itens especiais no bordado:',
    '  - Plastico hidrossoluvel (essencial para bordar toalhas felpudas sem afundar os pontos);',
    '  - Termocolante definitivo para apliques de patchwork;',
    '  - Cola temporaria em spray 505 ou fita crepe de fixacao;',
    '  - Espuma EVA 2mm para bordado 3D em bones.',
    '• Se o seu bordado for tradicional, basta deixar em branco!'
  ],
  'Foco no bordado: Eliminamos botoes e ziperes desnecessarios para focar 100% na realidade do bordado computadorizado.'
);

// ==================== PÁGINA 5: MARGEM REAL, TAXAS E RELATÓRIO ====================
doc.addPage();
currentPage++;
y = 22;
drawPageHeader(currentPage);

drawSectionTitle('6. Estrategia de Precificacao, Taxas e Margem Real', 'Aprenda a nunca mais perder dinheiro');

drawStepBox(
  'Passo 14',
  'Acrescimo sobre o Custo (Markup) vs Margem Real sobre a Venda',
  [
    'Este e o divisor de aguas da sua vida financeira. A calculadora oferece dois metodos:',
    '1. Acrescimo sobre o Custo (Markup):',
    '   - E o metodo tradicional: Custo + Lucro%.',
    '   - Exemplo: Seu custo total foi R$ 50,00. Voce quer 40% de acrescimo.',
    '   - Calculo: R$ 50 + (40% de 50 = R$ 20) = Preco de Venda de R$ 70,00.',
    '   - Simples e direto, ideal para pedidos rapidos e artesanato.',
    '2. Margem de Lucro Real (% sobre a Venda Comercial):',
    '   - E o metodo usado por grandes empresas e pelo comercio.',
    '   - Garante que a porcentagem escolhida seja a fatia liquida real do dinheiro que o cliente entrega na sua mao.',
    '   - Exemplo: Seu custo foi R$ 50,00 e voce quer 40% de margem real.',
    '   - Formula: R$ 50 / (1 - 0,40) = Preco de Venda de R$ 83,33.',
    '   - Quando a cliente paga R$ 83,33, exatamente 40% (R$ 33,33) e seu lucro limpo e 60% (R$ 50,00) cobre os custos!'
  ],
  'Recomendacao: Se voce quer margem comercial segura para cobrir eventuais descontos ou despesas invisiveis, use Margem Real!'
);

drawStepBox(
  'Passo 15',
  'Taxa da Maquininha de Cartao e Despesas de Venda',
  [
    '• Taxa da Maquininha (%):',
    '  - Voce vende uma toalha por R$ 100 no cartao de credito em 2x, e a maquininha desconta 4,5%. Voce so recebe R$ 95,50!',
    '  - Para evitar esse prejuizo, digite a taxa da sua maquina no campo (ex: 3.5% ou 4.5%).',
    '  - O sistema calcula o preco final ja embutindo a taxa para que, apos o desconto da maquininha, caia na sua conta o valor exato do seu lucro.',
    '• Embalagem e Despesas de Venda por Peca (R$):',
    '  - Digite o valor que voce gasta para entregar o produto bonito:',
    '  - Caixa craft ou sacola personalizada (R$ 2,50), papel de seda (R$ 0,50), adesivo com logo (R$ 0,30), fita de cetim (R$ 0,40) e cheirinho para tecido (R$ 0,30).',
    '  - Total: R$ 4,00 por peca. Se voce nao cobrar isso, a embalagem sai do seu almoco!'
  ],
  'Lucro blindado: Todas as despesas de fechamento da venda participam matematicamente do preco final.'
);

drawSectionTitle('7. Como Interpretar os Resultados e Gerar os 3 PDFs', 'Apresentacao profissional que fecha vendas');

drawStepBox(
  'Passo 16',
  'Memoria de Calculo e Analise do Resultado',
  [
    'Ao clicar no grande botao verde "Calcular Orcamento", a janela de resultados exibe:',
    '• Resumo da Encomenda: Indica se e Peca Unica ou Lote de X Pecas, e se o tecido e da cliente ou da artesa.',
    '• Tabela Completa de Custos:',
    '  - Pontos da Matriz | Mao de Obra do Artesao (tempo total) | Energia Eletrica (separada) | Linha e Bobina (separada) | Reserva da Maquina (Caixinha) | Depreciacao | Matriz (com rateio se houver) | Tecidos e Entretela | Taxas da Maquininha.',
    '• Comparativo Unitario vs Lote (se quantidade > 1):',
    '  - Custo de 1 Peca e Custo Total do Lote | Preco Unitario sugerido e Valor Total Fechado.',
    '• Botao SALVAR: Grava no seu banco de dados para voce consultar, editar ou reabrir quando quiser.'
  ],
  'Transparencia: Voce enxerga para onde vai cada moeda antes de dar o preco final para a cliente.'
);

// ==================== PÁGINA 6: OS 3 PDFs E CHECKLIST RÁPIDO ====================
doc.addPage();
currentPage++;
y = 22;
drawPageHeader(currentPage);

drawSectionTitle('8. Como Usar os 3 Modelos de PDF na Pratica', 'Qual PDF enviar para quem?');

drawStepBox(
  'PDF 1',
  'FICHA TECNICA DE PRODUCAO (Uso Interno do Atelie)',
  [
    '• Para quem serve? Para voce, sua ajudante ou para guardar no fichario de encomendas.',
    '• O que contem:',
    '  - Total de pontos da matriz (unitario e lote);',
    '  - Tempo exato de maquina e tempo de preparacao/acabamento;',
    '  - Foto ampliada da peca e do bordado;',
    '  - Todos os custos de bastidor, entretela, linhas, energia, depreciacao e caixinha da maquina;',
    '  - Lucro estimado e margem aplicada.',
    '• Dica: Guarde as fichas tecnicas impressas ou em pasta digital. Quando o cliente pedir a mesma toalha 6 meses depois, voce sabe exatamente quanto tempo levou e quais linhas utilizou!'
  ],
  'Organizacao industrial: O coracao da gestao da sua oficina de bordado.'
);

drawStepBox(
  'PDF 2',
  'ORCAMENTO PARA CLIENTE (Envio pelo WhatsApp)',
  [
    '• Para quem serve? Para enviar diretamente para a cliente aprovar o pedido.',
    '• O que contem:',
    '  - Logotipo profissional da Diane Arts ou da sua marca;',
    '  - Foto da matriz/peca para a cliente visualizar o que vai receber;',
    '  - Descricao tecnica elegante sem expor seus custos operacionais de segredo de negocio;',
    '  - Quantidade, tempo estimado de producao e discriminacao de quem fornece o tecido;',
    '  - Destaque em moldura especial com o VALOR UNITARIO e VALOR TOTAL DO LOTE;',
    '  - Termos de validade do orcamento (valido por 7 dias).'
  ],
  'Poder de fechamento: Passa uma imagem tao profissional que a cliente nao pede desconto!'
);

drawStepBox(
  'PDF 3',
  'RECIBO DE SERVICO (Comprovante de Pagamento e Entrega)',
  [
    '• Para quem serve? Para entregar impresso ou enviar assinado na retirada da encomenda.',
    '• O que contem:',
    '  - Identificacao completa do servico de bordado computadorizado;',
    '  - Nome do cliente, data de emissao e quantidade de pecas entregues;',
    '  - Valor total pago com destaque;',
    '  - Linha oficial de assinatura do responsavel pela entrega.',
    '• Evita dores de cabeca: Comprova formalmente a entrega do produto e quitacao do pagamento.'
  ],
  'Seguranca juridica: Formaliza seu atelie como uma empresa seria e respeitada.'
);

checkPage(35);
doc.setFillColor(242, 247, 240);
doc.setDrawColor(180, 215, 175);
doc.setLineWidth(0.4);
doc.roundedRect(margin, y, contentWidth, 32, 2, 2, 'FD');

doc.setFont('times', 'bold');
doc.setFontSize(11);
doc.setTextColor(46, 125, 50);
doc.text('CHECKLIST RAPIDO PARA O DIA A DIA (PRECISE EM 2 MINUTOS):', margin + 4, y + 6.5);

doc.setFont('helvetica', 'normal');
doc.setFontSize(8);
doc.setTextColor(35, 75, 40);
const checklistLines = [
  '1. Digite a quantidade de pecas e escolha se o cliente traz o tecido ou voce fornece.',
  '2. Insira os pontos da matriz e o tempo de maquina + seu tempo de preparacao/acabamento.',
  '3. Se a matriz foi comprada, coloque o custo e marque para ratear se for lote.',
  '4. Na aba Entretela/Tecido, calcule pelo tamanho do bastidor com 1 clique.',
  '5. Escolha sua margem (Markup ou Margem Real), clique em "Calcular Orcamento" e salve!',
];
let checkY = y + 11.5;
checklistLines.forEach((cl) => {
  doc.text(cl, margin + 4, checkY);
  checkY += 4.2;
});

y += 37;

checkPage(12);
doc.setFont('times', 'italic');
doc.setFontSize(11);
doc.setTextColor(74, 74, 48);
doc.text('"Artesanato feito com alma, precificado com inteligencia."', pageWidth / 2, y + 4, { align: 'center' });

const pdfBuffer = Buffer.from(doc.output('arraybuffer'));
fs.writeFileSync('public/Manual-Passo-a-Passo-Calculadora-Bordado.pdf', pdfBuffer);
fs.writeFileSync('public/manual-passo-a-passo.pdf', pdfBuffer);
console.log('6-page in-depth PDFs generated successfully in public/');
