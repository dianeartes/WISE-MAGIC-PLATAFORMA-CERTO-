import { jsPDF } from 'jspdf';

export function generateTutorialPDF() {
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

  const drawPageHeader = (pageNum: number, totalPagesStr: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(140, 130, 120);
    doc.text('MANUAL DE PRECIFICAÇÃO DE BORDADO COMPUTADORIZADO • DIANE ARTS', margin, 12);
    doc.text(`Página ${pageNum}`, pageWidth - margin, 12, { align: 'right' });
    doc.setDrawColor(210, 200, 185);
    doc.setLineWidth(0.3);
    doc.line(margin, 14, pageWidth - margin, 14);
  };

  let currentPage = 1;

  const checkPage = (requiredSpace: number) => {
    if (y + requiredSpace > pageHeight - 18) {
      doc.addPage();
      currentPage++;
      y = 22;
      drawPageHeader(currentPage, '6');
    }
  };

  const drawSectionTitle = (title: string, subtitle?: string) => {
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

  const drawStepBox = (stepNum: string, title: string, content: string[], highlight?: string) => {
    // Estimativa de altura
    let boxHeight = 12 + content.length * 4.5 + (highlight ? 9 : 0);
    checkPage(boxHeight);

    doc.setFillColor(252, 250, 246);
    doc.setDrawColor(218, 208, 192);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, y, contentWidth, boxHeight, 2, 2, 'FD');

    // Tag do Passo
    doc.setFillColor(194, 137, 87);
    doc.roundedRect(margin + 3, y + 3, 20, 5, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    doc.text(stepNum.toUpperCase(), margin + 13, y + 6.7, { align: 'center' });

    // Título do Passo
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
  // Header banner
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
  doc.text('Diane Arts • Precifique Bordado Pro • Edição Aprofundada 2026', margin + 6, y + 31);

  y += 44;

  // Box: Por que muitas bordadeiras têm prejuízo sem saber?
  doc.setFillColor(254, 248, 240);
  doc.setDrawColor(230, 200, 160);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, contentWidth, 32, 2, 2, 'FD');

  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(180, 100, 40);
  doc.text('O Segredo da Verdadeira Precificação no Bordado:', margin + 4, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(60, 50, 40);
  const secretText = 'Cobrar apenas pelo "chute" ou pelo preço da concorrência é o motivo nº 1 de ateliês fecharem as portas. Quem só calcula o tecido e a linha esquece da lâmpada acesa, da faca de corte cega, da revisão anual da máquina de R$ 500, do tempo gasto limpando fiapos e da taxa de 4% da maquininha do cartão. Este sistema foi criado para que cada segundo do seu esforço e cada centavo gasto se transformem em lucro limpo no seu bolso.';
  const secretSplit = doc.splitTextToSize(secretText, contentWidth - 8);
  doc.text(secretSplit, margin + 4, y + 13);

  y += 38;

  drawSectionTitle('1. Estrutura Básica do Projeto e Quantidade de Peças', 'Como iniciar o orçamento com o pé direito');

  drawStepBox(
    'Passo 1',
    'Nome do Projeto e Nome do Cliente',
    [
      '• Nome do Projeto: Dê um nome claro para organizar sua lista (ex: "Toalha Batizado Marina", "Kit 10 Fraldas Safari").',
      '• Nome do Cliente: Essencial para personalizar o PDF de Orçamento e Recibo com o nome de quem está pagando.',
      '• Dica: Ao preencher o cliente, o recibo e o orçamento já saem prontos para enviar pelo WhatsApp com ar de empresa profissional.'
    ],
    'Dica de ouro: Use nomes que facilitem a busca futura no painel quando a cliente pedir para repetir a encomenda.'
  );

  drawStepBox(
    'Passo 2',
    'Quantidade de Peças Iguais (Cálculo Unitário vs Lote)',
    [
      '• 1 Peça Individual: Se você for bordar apenas 1 peça avulsa, deixe a quantidade em 1. Todos os cálculos serão para aquela peça única.',
      '• Lote de Peças Iguais (ex: 5, 10, 20, 50 unidades): Quando bordar uniformes da mesma empresa ou kits com a mesma matriz, digite a quantidade total.',
      '• A mágica do cálculo automático em Lote:',
      '  - A calculadora gera o Custo de 1 Peça e o Custo Total do Lote.',
      '  - Gera o Preço de Venda Unitário sugerido e o Preço Total da Encomenda.',
      '  - Se você comprou a matriz por R$ 30,00 e marcar rateio, cada camisa pagará apenas R$ 3,00 pela matriz, tornando seu preço muito mais competitivo para fechar negócios grandes!'
    ],
    'Vantagem: Você mostra para a cliente o preço unitário e o desconto do lote com base matemática sólida, sem perder margem!'
  );

  // ==================== PÁGINA 2: QUEM FORNECE A PEÇA E MATRIZ ====================
  doc.addPage();
  currentPage++;
  y = 22;
  drawPageHeader(currentPage, '6');

  drawSectionTitle('2. Fornecimento da Peça e Custos da Matriz', 'Evite prejuízos comuns no bordado');

  drawStepBox(
    'Passo 3',
    'Quem Fornece a Peça Base? (Artesã Fornece vs Cliente Traz)',
    [
      '• Botão "🧵 Artesã Fornece":',
      '  - Use quando você comprou a toalha Dohler, a fralda Cremer, o body de bebê ou a camisa.',
      '  - O custo da peça entra na planilha (na aba Tecidos) e é somado aos custos de produção antes do lucro.',
      '• Botão "👤 Cliente Traz":',
      '  - Use quando a cliente trouxer as próprias roupas ou toalhas para você apenas bordar.',
      '  - O sistema automaticamente ZERA o custo de tecido base (R$ 0,00).',
      '  - Você cobra estritamente pelo SERVIÇO: seus pontos de bordado, sua entretela, sua linha, sua energia, desgaste de máquina e seu lucro!',
      '• Por que isso é vital? Muitas bordadeiras têm vergonha de cobrar serviço de bordado em peças trazidas por clientes. Com este cálculo, você apresenta uma memória de cálculo incontestável que valoriza a sua técnica.'
    ],
    'Resultado: Fim da dúvida de "quanto cobrar se ela trouxer a toalha pronta". A calculadora zera o tecido e precifica seu serviço com precisão!'
  );

  drawStepBox(
    'Passo 4',
    'Custo de Criação ou Compra da Matriz de Bordado',
    [
      '• Matriz do Acervo ou Enviada pelo Cliente: Deixe o valor em R$ 0,00.',
      '• Matriz Comprada ou Programada por Terceiros:',
      '  - Se você pagou R$ 25,00, R$ 35,00 ou R$ 50,00 para um programador digitalizar o logotipo ou comprou o arquivo na internet, digite esse valor.',
      '• Caixa de Seleção "Ratear entre as peças":',
      '  - Se você estiver bordando apenas 1 peça, os R$ 35 entram integralmente nela.',
      '  - Se estiver bordando 10 peças com a mesma matriz e marcar "Ratear", o sistema divide: R$ 35 / 10 = R$ 3,50 por peça.',
      '  - Sem o rateio, se você colocasse R$ 35 em cada camisa, o valor final ficaria alto demais e a cliente desistiria; se você não colocasse nada, você pagaria a matriz do próprio bolso.'
    ],
    'Regra prática: Sempre que comprar uma matriz exclusiva para um cliente, inclua o custo e rateie entre o número de peças encomendadas.'
  );

  drawSectionTitle('3. Tempos de Produção e Mão de Obra Sem Duplicação', 'Separando tempo de máquina e tempo humano');

  drawStepBox(
    'Passo 5',
    'Minutos na Máquina vs Preparação e Acabamento',
    [
      'A maioria das planilhas erra feio aqui: misturam o tempo que a artesã trabalha com o tempo da máquina.',
      'No Precifique Bordado Pro, os tempos são rigorosamente separados:',
      '1. Minutos na Máquina (Tempo Bordando):',
      '   - É o tempo que o cronômetro da sua máquina marca (ex: 22 minutos).',
      '   - APENAS este tempo consome: Energia elétrica da máquina, Desgaste de peças da máquina e Depreciação.',
      '2. Tempo de Preparação e Acabamento (Tempo Humano da Artesã):',
      '   - É o tempo que você gasta fora da máquina (ex: 10 a 15 minutos):',
      '     a) Cortar a entretela e estruturar o tecido no bastidor;',
      '     b) Trocar carretéis de linha e passar a linha nas guias;',
      '     c) Retirar do bastidor, cortar fios de salto e arrematar com tesourinha;',
      '     d) Remover entretela solúvel ou rasgar a entretela resinada, passar a ferro e dobrar.',
      '3. Como a Mão de Obra é Calculada:',
      '   - Sua Mão de Obra remunera o TEMPO TOTAL (Máquina + Preparação).',
      '   - Mas os custos de energia e máquina incidem apenas no tempo em que ela esteve ligada!'
    ],
    'Benefício: Custo 100% justo! Você não cobra energia fantasma pelo tempo que passou limpando fios, e não trabalha de graça no acabamento.'
  );

  // ==================== PÁGINA 3: MÃO DE OBRA E CUSTOS DE MÁQUINA ====================
  doc.addPage();
  currentPage++;
  y = 22;
  drawPageHeader(currentPage, '6');

  drawSectionTitle('4. Valor da sua Hora e Custos Operacionais', 'Calculando seus ganhos mensais reais');

  drawStepBox(
    'Passo 6',
    'Sua Mão de Obra por Hora (Como definir seu salário)',
    [
      '• O erro comum: Cobrar R$ 10 a hora porque "é artesanato". Você é uma profissional técnica de precisão!',
      '• Usando o botão "Ajudar a calcular":',
      '  - Salário Mensal Pretendido: Digite quanto você quer tirar de pró-labore limpo (ex: R$ 2.000,00 ou R$ 3.000,00).',
      '  - Horas Trabalhadas no Mês: Se você trabalha 4 horas por dia, 22 dias no mês = 88 horas mensais.',
      '  - Cálculo automático: R$ 2.000 / 88h = R$ 22,73 por hora.',
      '• Valor Sugerido Padrão: R$ 25,00 por hora (cerca de R$ 0,42 por minuto de trabalho dedicado).'
    ],
    'Exemplo: Se você levou 20 min na máquina + 10 min no acabamento = 30 min. Sua mão de obra nessa peça será de R$ 12,50.'
  );

  drawStepBox(
    'Passo 7',
    'Energia Elétrica por Hora (R$)',
    [
      '• As máquinas de bordar modernas consomem entre 50W e 150W, mas a iluminação do ateliê, ferro de passar e computador também contam.',
      '• Usando o botão "Ajudar a calcular":',
      '  - Valor da conta de luz (ex: R$ 400).',
      '  - Média de horas de uso por dia e dias no mês.',
      '• Valor Sugerido Padrão: R$ 18,75 por hora de uso industrial/artesanal.',
      '• Para um bordado de 20 minutos, o custo de energia fica em aproximadamente R$ 6,25.'
    ],
    'Importante: Se o bordado levar 10 minutos, a planilha cobrará proporcionalmente apenas os 10 minutos de energia.'
  );

  drawStepBox(
    'Passo 8',
    'Reserva Conserto da Máquina (A Caixinha da Máquina)',
    [
      '• O que é? Toda máquina de bordar precisa de:',
      '  - Agulhas novas a cada 8-10 horas de bordado;',
      '  - Limpeza e lubrificação técnica com óleo branco;',
      '  - Troca da faca de corte inferior e caixa da bobina desgastada;',
      '  - Visita técnica ou revisão preventiva anual (de R$ 300 a R$ 600).',
      '• Como a calculadora calcula:',
      '  - Gasto estimado anual (ex: R$ 360) dividido pelas horas de bordado do ano (ex: 10h/mês * 12 = 120h) = R$ 3,00 por hora.',
      '  - Se um bordado dura 20 minutos, a calculadora separa R$ 1,00 para a caixinha.',
      '• Como agir na prática: Ao receber do cliente, transfira essa quantia para uma caixinha/poupança. Quando a máquina der qualquer defeito, você tem dinheiro pronto sem mexer no dinheiro da sua família!'
    ],
    'Tranquilidade: Sua máquina nunca mais vai te deixar na mão sem dinheiro para consertar!'
  );

  drawStepBox(
    'Passo 9',
    'Depreciação da Máquina (Reserva de Renovação)',
    [
      '• O que é? Máquinas se desgastam com o tempo. A depreciação é a quantia que você guarda por hora para ter dinheiro em caixa para comprar uma máquina nova quando a atual ficar velha.',
      '• A Fórmula Oficial da Contabilidade:',
      '  - (Valor de Compra da Máquina - Valor Residual de Venda) / (Anos de Vida Útil * Horas no Mês * 12).',
      '• Exemplo Prático com os Números do Assistente:',
      '  - Máquina comprada por: R$ 6.000,00',
      '  - Valor residual após 5 anos (venda como usada): R$ 1.500,00',
      '  - Valor que será depreciado: R$ 4.500,00',
      '  - Vida útil: 5 anos | Uso: 50 horas/mês (3.000 horas totais)',
      '  - R$ 4.500 / 3.000 horas = R$ 1,50 por hora de bordado!',
      '• Neste bordado: Em 20 minutos de máquina, são guardados R$ 0,50 para o fundo de uma nova máquina.'
    ],
    'Segurança futura: O seu negócio financia suas próprias ferramentas de trabalho ao longo do tempo.'
  );

  // ==================== PÁGINA 4: LINHAS, TECIDOS E ENTRETELA ====================
  doc.addPage();
  currentPage++;
  y = 22;
  drawPageHeader(currentPage, '6');

  drawSectionTitle('5. Insumos do Bordado: Linhas, Tecidos e Entretela', 'Calculando centavos com precisão milimétrica');

  drawStepBox(
    'Passo 10',
    'Consumo de Linha e Bobina (Automático vs Manual)',
    [
      '• Modo Automático (Recomendado):',
      '  - O gasto de linha é diretamente proporcional ao número de pontos da matriz.',
      '  - Base padrão: R$ 0,08 por cada 1.000 pontos (engloba linha de poliéster 120 e linha de bobina fina).',
      '  - Exemplo 1: Matriz de 5.000 pontos -> (5 * R$ 0,08) = R$ 0,40 de linha.',
      '  - Exemplo 2: Matriz grande de 25.000 pontos -> (25 * R$ 0,08) = R$ 2,00 de linha.',
      '• Modo Manual:',
      '  - Use quando bordar com linhas especiais mais caras (ex: linha metalizada ouro/prata, linha que brilha no escuro, linha de seda ou bordados em alto relevo com EVA).',
      '  - Basta clicar em "Manual" e digitar o valor que você gastou em reais (ex: R$ 3,50).'
    ],
    'Exibição: No relatório e nos PDFs, o custo da linha aparece separado da energia para você e sua cliente verem tudo com clareza.'
  );

  drawStepBox(
    'Passo 11',
    'Entretela (Calculadora Automática por Tamanho de Bastidor)',
    [
      '• Pare de chutar o preço da entretela! A calculadora descobre o valor exato do corte em centímetros:',
      '• Como preencher a régua do bastidor:',
      '  - Altura do Bastidor (cm): ex: 18 cm (para bastidor 13x18cm).',
      '  - Largura do Bastidor (cm): ex: 13 cm.',
      '  - Preço do Metro da Entretela (R$): ex: R$ 15,00 o metro.',
      '  - Largura do Rolo da Entretela (cm): ex: 100 cm (ou 90 cm conforme o fabricante).',
      '• Clique em "Adicionar Corte de Entretela": A planilha faz o cálculo de área em cm² e adiciona o custo exato (ex: R$ 0,35 por folha de entretela).',
      '• Se usar duas folhas de entretela (ex: malha ou toalha felpuda), basta alterar a quantidade para 2.'
    ],
    'Economia e Exatidão: Você cobra os centavos certos da entretela e sabe exatamente quanto rende o seu rolo.'
  );

  drawStepBox(
    'Passo 12',
    'Tecidos e Peças Prontas (Calculadora por Corte ou Peça Unitária)',
    [
      '• Se você for cortar um pedaço de tecido (ex: tricoline, piquet, linho ou veludo para aplique/toalha):',
      '  - Preencha o Tipo (ex: Tricoline), Altura (cm), Largura (cm), Preço do Metro e Largura do Rolo.',
      '  - O sistema calcula o custo exato do corte (ex: corte de 20x20cm de tecido de R$ 25/m custa cerca de R$ 0,71).',
      '• Se você comprou a peça pronta para bordar (ex: Toalha Karsten, Body de Bebê, Fralda de Boca):',
      '  - Use o botão "+ Adicionar Tecido ou Peça Pronta".',
      '  - Digite o nome: "Toalha Lavabo Karsten"',
      '  - Digite o custo pago: "R$ 18,50" e a quantidade: "1".',
      '• Lembrete: Se a cliente forneceu a toalha, deixe selecionado "Cliente Traz" e o tecido ficará R$ 0,00.'
    ],
    'Flexibilidade total: Serve tanto para quem produz a peça do zero quanto para quem compra itens prontos e só borda.'
  );

  drawStepBox(
    'Passo 13',
    'Insumos Extras Opcionais (Aba Outros)',
    [
      '• Use apenas se você utilizar itens especiais no bordado:',
      '  - Plástico hidrossolúvel (essencial para bordar toalhas felpudas sem afundar os pontos);',
      '  - Termocolante definitivo para apliques de patchwork;',
      '  - Cola temporária em spray 505 ou fita crepe de fixação;',
      '  - Espuma EVA 2mm para bordado 3D em bonés.',
      '• Se o seu bordado for tradicional, basta deixar em branco!'
    ],
    'Foco no bordado: Eliminamos botões e zíperes desnecessários para focar 100% na realidade do bordado computadorizado.'
  );

  // ==================== PÁGINA 5: MARGEM REAL, TAXAS E RELATÓRIO ====================
  doc.addPage();
  currentPage++;
  y = 22;
  drawPageHeader(currentPage, '6');

  drawSectionTitle('6. Estratégia de Precificação, Taxas e Margem Real', 'Aprenda a nunca mais perder dinheiro');

  drawStepBox(
    'Passo 14',
    'Acréscimo sobre o Custo (Markup) vs Margem Real sobre a Venda',
    [
      'Este é o divisor de águas da sua vida financeira. A calculadora oferece dois métodos:',
      '1. Acréscimo sobre o Custo (Markup):',
      '   - É o método tradicional: Custo + Lucro%.',
      '   - Exemplo: Seu custo total foi R$ 50,00. Você quer 40% de acréscimo.',
      '   - Cálculo: R$ 50 + (40% de 50 = R$ 20) = Preço de Venda de R$ 70,00.',
      '   - Simples e direto, ideal para pedidos rápidos e artesanato.',
      '2. Margem de Lucro Real (% sobre a Venda Comercial):',
      '   - É o método usado por grandes empresas e pelo comércio.',
      '   - Garante que a porcentagem escolhida seja a fatia líquida real do dinheiro que o cliente entrega na sua mão.',
      '   - Exemplo: Seu custo foi R$ 50,00 e você quer 40% de margem real.',
      '   - Fórmula: R$ 50 / (1 - 0,40) = Preço de Venda de R$ 83,33.',
      '   - Quando a cliente paga R$ 83,33, exatamente 40% (R$ 33,33) é seu lucro limpo e 60% (R$ 50,00) cobre os custos!'
    ],
    'Recomendação: Se você quer margem comercial segura para cobrir eventuais descontos ou despesas invisíveis, use Margem Real!'
  );

  drawStepBox(
    'Passo 15',
    'Taxa da Maquininha de Cartão e Despesas de Venda',
    [
      '• Taxa da Maquininha (%):',
      '  - Você vende uma toalha por R$ 100 no cartão de crédito em 2x, e a maquininha desconta 4,5%. Você só recebe R$ 95,50!',
      '  - Para evitar esse prejuízo, digite a taxa da sua máquina no campo (ex: 3.5% ou 4.5%).',
      '  - O sistema calcula o preço final já embutindo a taxa para que, após o desconto da maquininha, caia na sua conta o valor exato do seu lucro.',
      '• Embalagem e Despesas de Venda por Peça (R$):',
      '  - Digite o valor que você gasta para entregar o produto bonito:',
      '  - Caixa craft ou sacola personalizada (R$ 2,50), papel de seda (R$ 0,50), adesivo com logo (R$ 0,30), fita de cetim (R$ 0,40) e cheirinho para tecido (R$ 0,30).',
      '  - Total: R$ 4,00 por peça. Se você não cobrar isso, a embalagem sai do seu almoço!'
    ],
    'Lucro blindado: Todas as despesas de fechamento da venda participam matematicamente do preço final.'
  );

  drawSectionTitle('7. Como Interpretar os Resultados e Gerar os 3 PDFs', 'Apresentação profissional que fecha vendas');

  drawStepBox(
    'Passo 16',
    'Memória de Cálculo e Análise do Resultado',
    [
      'Ao clicar no grande botão verde "Calcular Orçamento", a janela de resultados exibe:',
      '• Resumo da Encomenda: Indica se é Peça Única ou Lote de X Peças, e se o tecido é da cliente ou da artesã.',
      '• Tabela Completa de Custos:',
      '  - Pontos da Matriz | Mão de Obra do Artesão (tempo total) | Energia Elétrica (separada) | Linha e Bobina (separada) | Reserva da Máquina (Caixinha) | Depreciação | Matriz (com rateio se houver) | Tecidos e Entretela | Taxas da Maquininha.',
      '• Comparativo Unitário vs Lote (se quantidade > 1):',
      '  - Custo de 1 Peça e Custo Total do Lote | Preço Unitário sugerido e Valor Total Fechado.',
      '• Botão SALVAR: Grava no seu banco de dados para você consultar, editar ou reabrir quando quiser.'
    ],
    'Transparência: Você enxerga para onde vai cada moeda antes de dar o preço final para a cliente.'
  );

  // ==================== PÁGINA 6: OS 3 PDFs E CHECKLIST RÁPIDO ====================
  doc.addPage();
  currentPage++;
  y = 22;
  drawPageHeader(currentPage, '6');

  drawSectionTitle('8. Como Usar os 3 Modelos de PDF na Prática', 'Qual PDF enviar para quem?');

  drawStepBox(
    'PDF 1',
    'FICHA TÉCNICA DE PRODUÇÃO (Uso Interno do Ateliê)',
    [
      '• Para quem serve? Para você, sua ajudante ou para guardar no fichário de encomendas.',
      '• O que contém:',
      '  - Total de pontos da matriz (unitário e lote);',
      '  - Tempo exato de máquina e tempo de preparação/acabamento;',
      '  - Foto ampliada da peça e do bordado;',
      '  - Todos os custos de bastidor, entretela, linhas, energia, depreciação e caixinha da máquina;',
      '  - Lucro estimado e margem aplicada.',
      '• Dica: Guarde as fichas técnicas impressas ou em pasta digital. Quando o cliente pedir a mesma toalha 6 meses depois, você sabe exatamente quanto tempo levou e quais linhas utilizou!'
    ],
    'Organização industrial: O coração da gestão da sua oficina de bordado.'
  );

  drawStepBox(
    'PDF 2',
    'ORÇAMENTO PARA CLIENTE (Envio pelo WhatsApp)',
    [
      '• Para quem serve? Para enviar diretamente para a cliente aprovar o pedido.',
      '• O que contém:',
      '  - Logotipo profissional da Diane Arts ou da sua marca;',
      '  - Foto da matriz/peça para a cliente visualizar o que vai receber;',
      '  - Descrição técnica elegante sem expor seus custos operacionais de segredo de negócio;',
      '  - Quantidade, tempo estimado de produção e discriminação de quem fornece o tecido;',
      '  - Destaque em moldura especial com o VALOR UNITÁRIO e VALOR TOTAL DO LOTE;',
      '  - Termos de validade do orçamento (válido por 7 dias).'
    ],
    'Poder de fechamento: Passa uma imagem tão profissional que a cliente não pede desconto!'
  );

  drawStepBox(
    'PDF 3',
    'RECIBO DE SERVIÇO (Comprovante de Pagamento e Entrega)',
    [
      '• Para quem serve? Para entregar impresso ou enviar assinado na retirada da encomenda.',
      '• O que contém:',
      '  - Identificação completa do serviço de bordado computadorizado;',
      '  - Nome do cliente, data de emissão e quantidade de peças entregues;',
      '  - Valor total pago com destaque;',
      '  - Linha oficial de assinatura do responsável pela entrega.',
      '• Evita dores de cabeça: Comprova formalmente a entrega do produto e quitação do pagamento.'
    ],
    'Segurança jurídica: Formaliza seu ateliê como uma empresa séria e respeitada.'
  );

  // Checklist Rápido
  checkPage(35);
  doc.setFillColor(242, 247, 240);
  doc.setDrawColor(180, 215, 175);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, contentWidth, 32, 2, 2, 'FD');

  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(46, 125, 50);
  doc.text('⚡ CHECKLIST RÁPIDO PARA O DIA A DIA (PRECISE EM 2 MINUTOS):', margin + 4, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(35, 75, 40);
  const checklistLines = [
    '1. Digite a quantidade de peças e escolha se o cliente traz o tecido ou você fornece.',
    '2. Insira os pontos da matriz e o tempo de máquina + seu tempo de preparação/acabamento.',
    '3. Se a matriz foi comprada, coloque o custo e marque para ratear se for lote.',
    '4. Na aba Entretela/Tecido, calcule pelo tamanho do bastidor com 1 clique.',
    '5. Escolha sua margem (Markup ou Margem Real), clique em "Calcular Orçamento" e salve!',
  ];
  let checkY = y + 11.5;
  checklistLines.forEach((cl) => {
    doc.text(cl, margin + 4, checkY);
    checkY += 4.2;
  });

  y += 37;

  // Assinatura final
  checkPage(12);
  doc.setFont('times', 'italic');
  doc.setFontSize(11);
  doc.setTextColor(74, 74, 48);
  doc.text('"Artesanato feito com alma, precificado com inteligência."', pageWidth / 2, y + 4, { align: 'center' });

  // Download logic with blob fallback
  try {
    const blob = doc.output('blob');
    const blobUrl = URL.createObjectURL(blob);
    const downloadLink = document.createElement('a');
    downloadLink.href = blobUrl;
    downloadLink.download = 'Manual-Passo-a-Passo-Calculadora-Bordado.pdf';
    document.body.appendChild(downloadLink);
    downloadLink.click();
    setTimeout(() => {
      document.body.removeChild(downloadLink);
      URL.revokeObjectURL(blobUrl);
    }, 1500);
  } catch (e) {
    console.warn('Fallback to doc.save:', e);
    doc.save('Manual-Passo-a-Passo-Calculadora-Bordado.pdf');
  }
}
