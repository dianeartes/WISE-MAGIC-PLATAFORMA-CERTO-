import React, { useState, useRef } from 'react';
import {
  BookOpen,
  Download,
  Printer,
  X,
  CheckCircle2,
  Sparkles,
  Store,
  Palette,
  ImageIcon,
  ShoppingBag,
  MessageCircle,
  CalendarDays,
  FileSpreadsheet,
  ChevronRight,
  ChevronLeft,
  Share2,
  Lightbulb,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import jsPDF from 'jspdf';
import { ArtisanProfile } from '../types';

interface TutorialPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: ArtisanProfile | null;
}

interface StepGuide {
  number: number;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  summary: string;
  details: string[];
  tips: string[];
}

export const TUTORIAL_STEPS: StepGuide[] = [
  {
    number: 1,
    title: 'Identidade & Dados do seu Ateliê',
    subtitle: 'Cadastre suas informações comerciais e redes sociais',
    icon: <Store className="w-6 h-6 text-[#E615A8]" />,
    summary:
      'Configure o nome comercial do seu ateliê, sua frase de apresentação e seus canais de contato oficiais para que suas clientes conheçam seu trabalho.',
    details: [
      'Acesse "Loja e Catálogo" e clique em "Personalizar Minha Loja" (ou vá em Configurações).',
      'Na aba 1 (Identidade da Loja), preencha o Nome Comercial do Ateliê (ex: Diane Artes) e o Nome da Artesã.',
      'Cadastre o WhatsApp Comercial com DDD (ex: 11 98765-4321). É por este número que você receberá as notificações de pedidos.',
      'Defina seu Link Curto personalizado (ex: diane-artes). Ele formará o endereço exclusivo da sua vitrine.',
      'Insira sua Frase de Apresentação e uma breve descrição sobre seu negócio e técnicas artesanais.',
      'Preencha suas Redes Sociais: Instagram (@dianearts.atelie), Canal do YouTube, Facebook, TikTok e Pinterest para suas clientes acompanharem seus vídeos e fotos.',
      'Informe suas regras de Entrega e Retirada (ex: Retirada no ateliê ou envio pelos Correios).',
    ],
    tips: [
      'Mantenha seu WhatsApp sempre atualizado com DDD para garantir que o botão de finalização de compras abra a conversa certa.',
      'Um slogan acolhedor e carinhoso transmite afeto e aumenta a confiança de quem compra peças artesanais.',
    ],
  },
  {
    number: 2,
    title: 'Carrossel de Banners & Logomarca',
    subtitle: 'Até 5 banners deslizantes adaptados para computador e celular',
    icon: <ImageIcon className="w-6 h-6 text-[#7219B6]" />,
    summary:
      'Envie a logomarca do seu ateliê e até 5 banners que passam para os lados na vitrine das clientes.',
    details: [
      'Logomarca do Ateliê (Medida recomendada: 500 × 500 pixels): Envie imagens em PNG com fundo transparente, JPG ou WebP. A sua logo aparecerá no topo da loja, no rodapé e nos orçamentos e recibos em PDF.',
      'Carrossel de até 5 Banners: Adicione até 5 fotos das suas peças favoritas. Os banners passam para os lados na vitrine das clientes tanto no computador quanto no celular!',
      'Adaptação Automática para Celular e Computador: O sistema redimensiona e enquadra tudo sozinho para qualquer tamanho de tela sem distorções.',
      'Personalização Total: Remova capas que não quiser, ordene os banners como preferir e adicione títulos ou frases em cada slide.',
    ],
    tips: [
      'Mantenha textos e rostos centralizados nas fotos para evitar cortes nas laterais em telas menores.',
      'Prefira logomarcas em formato quadrado com boa iluminação e nitidez.',
    ],
  },
  {
    number: 3,
    title: 'Cadastrando Peças & Produtos',
    subtitle: 'Até 5 fotos por peça, múltiplas variações e categorias limpas',
    icon: <ShoppingBag className="w-6 h-6 text-[#E615A8]" />,
    summary:
      'Cadastre seus produtos uma única vez! Eles ficam salvos de forma permanente no seu ateliê e sincronizados automaticamente na sua vitrine online, orçamentos e pedidos.',
    details: [
      'Você NÃO precisa lançar os produtos novamente se já tiver cadastrado: tudo fica guardado de forma segura e perpétua no banco de dados do seu ateliê.',
      'No menu "Loja e Catálogo", clique no botão rosa "+ Novo Produto" para cadastrar novas peças.',
      'Nome da Peça: Dê um título claro e atrativo (ex: Toalha de Banho com Bordado Inglês).',
      'Categorias Dinâmicas & Limpas: O catálogo e a vitrine das clientes mostram apenas as abas das categorias que realmente possuem produtos, ocultando seções vazias para deixar a loja profissional.',
      'Múltiplas Variações na Mesma Peça: Agora você pode cadastrar as 4 variações juntas (Cor, Tamanho, Modelo e Tema) usando o botão "+ Outra Variação"! A cliente pode escolher cada uma das opções diretamente na vitrine.',
      'Fotografias (Medida recomendada: 1200 × 1200 pixels): Você pode adicionar até 5 fotografias por produto com zoom em alta resolução.',
      'Preço de Venda e Preço Promocional: Defina o valor da peça. Ao preencher o valor promocional, a loja mostra o selo "OFERTA" com o desconto.',
      'Tempo de Confecção e Personalização: Defina o prazo em dias úteis e se aceita nome bordado ou personalizações especiais.',
      'Botão Duplicar Peça: Se for criar um produto parecido com um que já cadastrou, use o botão de duplicar (ícone de cópia) para clonar tudo com 1 clique!',
      'Botão Excluir Peça (Lixeira): Conta com janela segura de confirmação ("Sim, Excluir Peça") para apagar peças antigas com total facilidade e segurança.',
    ],
    tips: [
      'Cadastre as opções de cores e tamanhos separadas por vírgula (ex: Branco, Rosa, Bege) para que virem botões interativos na vitrine.',
      'Seus produtos cadastrados nunca somem: ficam salvos mesmo ao fechar a janela ou desligar o computador.',
      'Produtos marcados com a Estrela de Destaque aparecem no topo da loja em posição privilegiada.',
    ],
  },
  {
    number: 4,
    title: 'Personalização das Cores da Vitrine',
    subtitle: 'Paletas prontas com 1 clique e ajuste por ícones',
    icon: <Palette className="w-6 h-6 text-[#7219B6]" />,
    summary:
      'Deixe a vitrine virtual com a paleta de cores do seu ateliê sem modificar a identidade interna da Wise Magic.',
    details: [
      'Na aba "2. Cores & Aparência", escolha uma das 6 Paletas Prontas Recomendadas:',
      '• Rosa & Lilás Encanto: Delicado, afetuoso e romântico.',
      '• Verde & Creme Botânico: Natural, fresco e acolhedor.',
      '• Laranja & Branco Sol: Alegre, vibrante e criativo.',
      '• Tons Terrosos & Creme: Rústico, orgânico e artesanal.',
      '• Azul & Branco Neve: Sereno, profissional e confiável.',
      '• Preto & Dourado Nobre: Luxo e sofisticação.',
      'Cores por Elementos com Ícones: Se preferir ajustar individualmente, toque no círculo colorido de cada ícone (Cor Principal, Cor Secundária, Botões, Destaque, Fundo da Loja, Títulos, Textos).',
      'A qualquer momento você pode clicar em "Restaurar cores padrão" para voltar à configuração original.',
    ],
    tips: [
      'As paletas prontas já foram testadas para garantir contraste perfeito entre o texto e o fundo creme.',
      'As alterações de cores afetam exclusivamente a loja pública da cliente, mantendo o painel interno preservado.',
    ],
  },
  {
    number: 5,
    title: 'Divulgando seu Link Curto & QR Code',
    subtitle: 'Compartilhe sua vitrine profissional no WhatsApp e Instagram',
    icon: <Share2 className="w-6 h-6 text-[#E615A8]" />,
    summary:
      'Gere seu link exclusivo e QR Code para que clientes acessem diretamente sua vitrine personalizada.',
    details: [
      'Clique no botão "QR Code e Link" no cabeçalho de Loja e Catálogo ou no rodapé do menu lateral.',
      'O link curto da sua loja é gerado automaticamente com o nome do seu ateliê (ex: ?loja=diane-artes).',
      'Clique em "Copiar" para colar na bio do seu Instagram, no status do WhatsApp ou nas mensagens para clientes.',
      'Utilize o QR Code gerado para imprimir em tags, etiquetas, adesivos de embalagem ou cartões de visita físicos.',
      'O link é 100% blindado e exclusivo do seu ateliê: a cliente verá apenas suas peças, seus preços e falará exclusivamente com você.',
    ],
    tips: [
      'Coloque o link da sua vitrine na bio do Instagram com uma chamada: "Faça sua encomenda online no nosso ateliê exclusivo!".',
      'Ao enviar orçamentos no WhatsApp, mande o link da loja para a cliente ver as fotos em alta resolução.',
    ],
  },
  {
    number: 6,
    title: 'Como os Pedidos Chegam pelo WhatsApp',
    subtitle: 'Fluxo automático de encomendas sem retrabalho',
    icon: <MessageCircle className="w-6 h-6 text-emerald-600" />,
    summary:
      'A cliente navega, escolhe as peças, digita os dados de entrega e envia o pedido pronto para o seu WhatsApp.',
    details: [
      '1. A cliente acessa sua loja pelo celular ou computador através do link curto.',
      '2. Ela escolhe os produtos, seleciona cores/tamanhos e digita a personalização (ex: nome da criança).',
      '3. Ela clica em "Carrinho" e depois em "Avançar para Enviar Pedido".',
      '4. Ela informa o nome completo, WhatsApp com DDD, endereço para entrega e observações.',
      '5. Ao clicar em "Concluir & Abrir no WhatsApp", o sistema registra o pedido no Meu Ateliê e abre a conversa no WhatsApp comercial da artesã com a mensagem detalhada.',
      '6. No Meu Ateliê, o pedido entra automaticamente na aba Encomendas com o status "Aguardando confirmação".',
      '7. Após combinar os detalhes e receber o sinal com a cliente, você clica em "Confirmar Encomenda". Não é necessário cadastrar o pedido novamente!',
    ],
    tips: [
      'Você recebe um aviso sonoro e visual de pedidos aguardando confirmação no seu painel.',
      'O código do pedido permite rastrear facilmente pagamentos e histórico da cliente.',
    ],
  },
  {
    number: 7,
    title: 'Fotos da Encomenda & Gestão Completa',
    subtitle: 'Foto automática ao puxar do catálogo, envio direto de fotos (celular/PC), letras ampliadas e orçamentos',
    icon: <CalendarDays className="w-6 h-6 text-[#7219B6]" />,
    summary:
      'Puxe a foto da peça direto do catálogo ou envie uma foto personalizada com 1 toque, gerencie a linha de produção com letras ampliadas e emita fichas de produção e recibos com imagens reais.',
    details: [
      '1. Foto Automática ao "Puxar do Catálogo": Ao selecionar uma peça no seletor ou no botão "Ver com Fotos", a foto cadastrada do produto (ex: Pano de Prato) é carregada instantaneamente no formulário com miniatura e gravada na encomenda. Pedidos já criados que contenham itens do catálogo (como ENC-1001) reconhecem o produto automaticamente e exibem a foto real em vez da imagem padrão de sacola!',
      '2. Campo "Foto da Encomenda" & Envio Direto: Ao criar ou editar pedidos, use o botão "📷 Enviar Foto da Peça" para carregar uma imagem direto da câmera do celular, da galeria ou do computador. Ideal para encomendas especiais quando a cliente envia uma referência de tecido, modelo ou bordado pelo WhatsApp e a peça não está no catálogo.',
      '3. Compressão Automática & 1 Clique: Toda foto enviada passa por compressão inteligente automática no navegador, garantindo carregamento ultrarrápido com nitidez impecável. Você pode "Trocar Foto" ou "Remover Foto" a qualquer momento com apenas 1 clique.',
      '4. Onde a Foto Aparece: No Cartão da Encomenda (painel de produção), no Olho de Visualização de Detalhes, na Ficha de Produção para Impressão e na aba Orçamentos e Recibos (permitindo puxar do catálogo ou enviar fotos da proposta).',
      '5. Ampliador Real de Letras Internas (A, A+, A++): No cabeçalho superior e nas Configurações, alterne com 1 clique entre Normal (A), Grande (A+) e Máximo (A++). Ele amplia os textos de todos os cards, formulários, tabelas e etiquetas no PC e celular sem deformar o layout.',
      '6. Histórico de Compras das Clientes: Abra o cadastro de qualquer cliente para ver todos os pedidos realizados, datas, status e o valor total acumulado.',
      '7. Orçamentos & Recibos Perpétuos: Ao converter um orçamento em pedido, o documento original e o recibo em PDF continuam guardados com segurança mesmo se você apagar a encomenda da linha de produção.',
    ],
    tips: [
      'Envie a foto de referência enviada pela cliente no WhatsApp diretamente no campo "Foto da Encomenda" para que ela saia impressa na Ficha de Produção!',
      'Ao usar o seletor "Puxar do Catálogo", o sistema preenche na hora a foto, nome, variações e preço em menos de 10 segundos.',
      'Toque no botão "A+" ou "A++" no topo da tela para aumentar as letras de todo o painel, facilitando a visualização no celular durante a confecção no ateliê.',
    ],
  },
];

export const TutorialPdfModal: React.FC<TutorialPdfModalProps> = ({
  isOpen,
  onClose,
  profile,
}) => {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfErrorMsg, setPdfErrorMsg] = useState('');
  const contentRef = useRef<HTMLDivElement | null>(null);

  if (!isOpen) return null;

  const currentStep = TUTORIAL_STEPS[activeStepIndex];

  // Helper to generate clean, high-quality printable PDF using jsPDF
  const handleDownloadPdf = () => {
    try {
      setIsGeneratingPdf(true);
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      // Helper to strip any emoji or unsupported 4-byte unicode chars that cause jsPDF to render mojibake (like Ø=ÜË or Ø=ÝÑþ)
      const sanitizeForPdf = (text: string) => {
        if (!text) return '';
        return text
          .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
          .replace(/[^\x20-\x7E\xA0-\xFF\n\r]/g, '')
          .replace(/\s+/g, ' ')
          .trim();
      };

      const atelierName = sanitizeForPdf(profile?.name || 'Meu Ateliê');
      const artisanName = sanitizeForPdf(profile?.artisanName || 'Artesã');
      const atelierPhone = sanitizeForPdf(profile?.phone || '');

      // Page Margins & Setup
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      let y = 18;

      // Header Banner (Plum/Wine tone)
      doc.setFillColor(49, 11, 72);
      doc.rect(0, 0, pageWidth, 28, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.text('GUIA PASSO A PASSO & MANUAL DE USO', pageWidth / 2, 12, { align: 'center' });

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(
        `${atelierName}  •  Por ${artisanName}  •  WhatsApp: ${atelierPhone}`,
        pageWidth / 2,
        20,
        { align: 'center' }
      );

      y = 36;

      // Introduction
      doc.setTextColor(33, 7, 47);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('COMO PREENCHER E USAR O APLICATIVO MEU ATELIÊ', 14, y);
      y += 6;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(80, 80, 80);
      const introText =
        'Este manual foi desenvolvido para que você configure sua loja virtual, cadastre seus produtos e receba pedidos organizados no seu WhatsApp com total facilidade e segurança.';
      const splitIntro = doc.splitTextToSize(introText, pageWidth - 28);
      doc.text(splitIntro, 14, y);
      y += splitIntro.length * 4.5 + 4;

      // Iterate through all 7 steps
      TUTORIAL_STEPS.forEach((step, sIdx) => {
        // Check if page break is needed
        if (y > pageHeight - 45) {
          doc.addPage();
          y = 18;
        }

        // Step Header Bar
        doc.setFillColor(242, 229, 255);
        doc.roundedRect(14, y, pageWidth - 28, 8, 2, 2, 'F');

        doc.setTextColor(114, 25, 182);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.text(`PASSO ${step.number}: ${sanitizeForPdf(step.title).toUpperCase()}`, 17, y + 5.5);
        y += 12;

        // Step Summary
        doc.setTextColor(60, 60, 60);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.5);
        const cleanSummary = sanitizeForPdf(step.summary);
        const splitSummary = doc.splitTextToSize(cleanSummary, pageWidth - 32);
        doc.text(splitSummary, 16, y);
        y += splitSummary.length * 4 + 3;

        // Step Details Bullet List
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(40, 40, 40);

        step.details.forEach((detail) => {
          if (y > pageHeight - 20) {
            doc.addPage();
            y = 18;
          }
          const bullet = '• ' + sanitizeForPdf(detail);
          const splitDetail = doc.splitTextToSize(bullet, pageWidth - 36);
          doc.text(splitDetail, 18, y);
          y += splitDetail.length * 4 + 1.5;
        });

        // Step Tips Box
        if (step.tips.length > 0) {
          if (y > pageHeight - 25) {
            doc.addPage();
            y = 18;
          }
          doc.setFillColor(254, 249, 235);
          const cleanTips = step.tips.map(sanitizeForPdf).join(' ');
          const tipText = 'DICA IMPORTANTE: ' + cleanTips;
          const splitTip = doc.splitTextToSize(tipText, pageWidth - 38);
          const tipBoxHeight = splitTip.length * 4 + 5;

          doc.roundedRect(16, y, pageWidth - 32, tipBoxHeight, 2, 2, 'F');
          doc.setTextColor(161, 98, 7);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.text(splitTip, 19, y + 4.5);
          y += tipBoxHeight + 5;
        }

        y += 3;
      });

      // Footer Page Numbering
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(120, 120, 120);
        doc.text(
          `Manual Meu Ateliê  •  Página ${i} de ${totalPages}  •  ${new Date().toLocaleDateString('pt-BR')}`,
          pageWidth / 2,
          pageHeight - 8,
          { align: 'center' }
        );
      }

      // Attempt direct doc.save first
      try {
        doc.save('Manual_Passo_a_Passo_Meu_Atelie.pdf');
      } catch (saveErr) {
        console.warn('Direct doc.save deferred to manual link:', saveErr);
      }

      // Safe Blob-based download for iframe and mobile browsers
      const blob = doc.output('blob');
      const blobUrl = URL.createObjectURL(blob);

      try {
        const downloadLink = document.createElement('a');
        downloadLink.href = blobUrl;
        downloadLink.download = 'Manual_Passo_a_Passo_Meu_Atelie.pdf';
        downloadLink.target = '_blank';
        downloadLink.rel = 'noopener noreferrer';
        document.body.appendChild(downloadLink);
        downloadLink.click();
        setTimeout(() => {
          if (document.body.contains(downloadLink)) {
            document.body.removeChild(downloadLink);
          }
        }, 800);
      } catch (linkErr) {
        console.warn('Link click blocked by browser/iframe policy:', linkErr);
      }

      setPdfBlobUrl(blobUrl);
      setDownloadSuccess(true);
    } catch (error) {
      console.error('Error generating PDF:', error);
      setPdfErrorMsg('Ocorreu uma instabilidade momentânea ao gerar o PDF. Você pode clicar em Imprimir ou usar o botão do topo.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="bg-[#FAF7F2] rounded-3xl max-w-5xl w-full max-h-[94vh] flex flex-col shadow-2xl border border-[#E8DEC8] overflow-hidden animate-in fade-in zoom-in-95 text-stone-800">
        {/* Header Modal */}
        <div className="px-6 py-4.5 bg-[#21072F] text-white flex items-center justify-between border-b border-[#7219B6]/40 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#7219B6] to-[#E615A8] flex items-center justify-center shadow-md">
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="font-serif font-black text-xl sm:text-2xl text-white tracking-tight flex items-center gap-2.5">
                Manual Passo a Passo do Meu Ateliê
                <span className="text-xs bg-[#E615A8] px-3 py-0.5 rounded-full font-bold shadow-xs">
                  Guia Oficial
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-[#BA66F2] mt-0.5 font-medium">
                Aprenda a preencher e usar todas as ferramentas da sua vitrine e encomendas.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] hover:opacity-95 text-white text-xs sm:text-sm font-bold shadow-md transition cursor-pointer disabled:opacity-50"
              title="Baixar Manual Completo em PDF"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">
                {isGeneratingPdf ? 'Gerando...' : 'Baixar em PDF'}
              </span>
              <span className="sm:hidden">PDF</span>
            </button>

            <button
              onClick={handlePrint}
              className="p-2.5 rounded-xl bg-[#310B48] hover:bg-[#451065] text-[#BA66F2] hover:text-white border border-[#7219B6]/40 transition cursor-pointer"
              title="Imprimir / Salvar em PDF pelo Navegador"
              aria-label="Imprimir"
            >
              <Printer className="w-4.5 h-4.5" />
            </button>

            <button
              onClick={onClose}
              className="p-2.5 rounded-full text-stone-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Success Alert Banner when PDF downloaded with Direct Link */}
        {downloadSuccess && (
          <div className="bg-emerald-700 text-white px-6 py-4 text-xs sm:text-sm font-bold flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-md border-b border-emerald-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-emerald-500/50 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-white font-extrabold text-sm sm:text-base">
                  Seu Manual em PDF está pronto!
                </div>
                <div className="text-emerald-100 text-xs font-normal">
                  Se o download automático não iniciou sozinho, use os botões abaixo:
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {pdfBlobUrl && (
                <>
                  <a
                    href={pdfBlobUrl}
                    download="Manual_Passo_a_Passo_Meu_Atelie.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-white text-emerald-950 hover:bg-emerald-50 px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm inline-flex items-center gap-2 shadow-md transition transform active:scale-95"
                  >
                    <Download className="w-4 h-4 text-emerald-700" />
                    <span>📥 Baixar Arquivo PDF</span>
                  </a>

                  <a
                    href={pdfBlobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-emerald-800 hover:bg-emerald-900 text-white px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-2 border border-emerald-500 transition"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>👁️ Abrir no Navegador</span>
                  </a>
                </>
              )}

              <button
                type="button"
                onClick={() => setDownloadSuccess(false)}
                className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer transition"
                title="Fechar aviso"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Error Alert Banner */}
        {pdfErrorMsg && (
          <div className="bg-rose-600 text-white px-6 py-3 text-xs sm:text-sm font-bold flex items-center justify-between shrink-0 shadow-xs">
            <span>{pdfErrorMsg}</span>
            <button
              onClick={() => setPdfErrorMsg('')}
              className="text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Content Layout: Left Steps Sidebar + Right Active Step Reader */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* Left Step Navigator */}
          <div className="w-full md:w-80 bg-[#FAF7F2] border-r border-[#E8DEC8] p-4 overflow-y-auto space-y-2 shrink-0">
            <span className="text-xs font-black uppercase tracking-wider text-stone-500 block px-2 mb-2">
              Índice de Passos (7 Etapas)
            </span>

            {TUTORIAL_STEPS.map((step, idx) => {
              const isCurrent = activeStepIndex === idx;
              return (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => setActiveStepIndex(idx)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                    isCurrent
                      ? 'bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white border-transparent shadow-md ring-1 ring-white/30'
                      : 'bg-[#FFFDF9] border-[#E8DEC8] text-stone-800 hover:bg-[#EFE8D8]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${
                        isCurrent ? 'bg-white/20 text-white' : 'bg-[#F2E5FF] text-[#7219B6]'
                      }`}
                    >
                      {step.number}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-xs sm:text-sm truncate">{step.title}</div>
                      <div
                        className={`text-[11px] truncate ${
                          isCurrent ? 'text-white/80' : 'text-stone-500'
                        }`}
                      >
                        {step.subtitle}
                      </div>
                    </div>
                  </div>

                  <ChevronRight
                    className={`w-4 h-4 shrink-0 ${isCurrent ? 'text-white' : 'text-stone-400'}`}
                  />
                </button>
              );
            })}

            {/* Quick Action to Download Complete PDF */}
            <div className="pt-3 border-t border-[#E8DEC8]">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isGeneratingPdf}
                className="w-full py-3 px-4 rounded-2xl bg-[#310B48] hover:bg-[#21072F] text-white text-xs sm:text-sm font-bold shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#BA66F2]" />
                <span>{isGeneratingPdf ? 'Gerando PDF...' : 'Baixar Todo o Manual em PDF'}</span>
              </button>
            </div>
          </div>

          {/* Right Reader Area: Active Step Content with Big Comfortable Typography */}
          <div
            ref={contentRef}
            className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 bg-[#FAF7F2]"
          >
            {/* Step Header Card */}
            <div className="bg-[#FFFDF9] p-6 sm:p-7 rounded-3xl border border-[#E8DEC8] shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-bold bg-[#F2E5FF] text-[#7219B6] px-3.5 py-1 rounded-full border border-[#BA66F2]/30 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#E615A8]" />
                  Passo {currentStep.number} de 7
                </span>

                <div className="flex items-center gap-2">
                  <button
                    disabled={activeStepIndex === 0}
                    onClick={() => setActiveStepIndex((prev) => Math.max(0, prev - 1))}
                    className="p-2 rounded-xl border border-[#D5C7B0] hover:bg-[#FAF7F2] text-stone-700 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition"
                    title="Passo Anterior"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    disabled={activeStepIndex === TUTORIAL_STEPS.length - 1}
                    onClick={() =>
                      setActiveStepIndex((prev) => Math.min(TUTORIAL_STEPS.length - 1, prev + 1))
                    }
                    className="p-2 rounded-xl border border-[#D5C7B0] hover:bg-[#FAF7F2] text-stone-700 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition"
                    title="Próximo Passo"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-4 pt-2">
                <div className="w-12 h-12 rounded-2xl bg-[#F2E5FF] flex items-center justify-center shrink-0 shadow-xs">
                  {currentStep.icon}
                </div>
                <div>
                  <h3 className="font-serif font-black text-xl sm:text-2xl text-[#310B48]">
                    {currentStep.title}
                  </h3>
                  <p className="text-sm sm:text-base text-stone-600 mt-1 font-medium">
                    {currentStep.subtitle}
                  </p>
                </div>
              </div>

              <p className="text-sm sm:text-base text-stone-700 leading-relaxed bg-[#FAF7F2] p-4 rounded-2xl border border-[#E8DEC8]">
                {currentStep.summary}
              </p>
            </div>

            {/* Step Instructions Details */}
            <div className="bg-[#FFFDF9] p-6 sm:p-7 rounded-3xl border border-[#E8DEC8] shadow-xs space-y-4">
              <h4 className="font-serif font-black text-lg sm:text-xl text-[#310B48] border-b border-[#E8DEC8] pb-3 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>Instruções Passo a Passo:</span>
              </h4>

              <div className="space-y-3.5">
                {currentStep.details.map((detail, dIdx) => (
                  <div
                    key={dIdx}
                    className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E8DEC8]/80 text-stone-800"
                  >
                    <span className="w-6 h-6 rounded-full bg-[#7219B6] text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      {dIdx + 1}
                    </span>
                    <p className="text-sm sm:text-base leading-relaxed font-medium">{detail}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Pro Tips Box */}
            {currentStep.tips.length > 0 && (
              <div className="p-5 sm:p-6 rounded-3xl bg-[#FEF9EB] border border-amber-300 shadow-xs space-y-2.5">
                <div className="flex items-center gap-2 text-amber-900 font-black text-base sm:text-lg">
                  <Lightbulb className="w-5 h-5 text-amber-600" />
                  <span>Dicas Especiais da Artesã:</span>
                </div>
                <ul className="space-y-2">
                  {currentStep.tips.map((tip, tIdx) => (
                    <li
                      key={tIdx}
                      className="text-xs sm:text-sm text-amber-950 font-medium leading-relaxed flex items-start gap-2"
                    >
                      <span className="text-amber-600 font-bold">•</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Bottom Step Navigation Bar */}
            <div className="flex items-center justify-between pt-2">
              <button
                disabled={activeStepIndex === 0}
                onClick={() => setActiveStepIndex((prev) => Math.max(0, prev - 1))}
                className="flex items-center gap-2 px-5 py-3 rounded-2xl border border-[#D5C7B0] bg-[#FFFDF9] hover:bg-[#FAF7F2] text-stone-800 text-sm font-bold transition cursor-pointer disabled:opacity-30 disabled:hover:bg-[#FFFDF9]"
              >
                <ChevronLeft className="w-4.5 h-4.5" />
                <span>Passo Anterior</span>
              </button>

              {activeStepIndex < TUTORIAL_STEPS.length - 1 ? (
                <button
                  onClick={() => setActiveStepIndex((prev) => prev + 1)}
                  className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] hover:opacity-95 text-white text-sm font-black shadow-md transition cursor-pointer"
                >
                  <span>Próximo Passo ({activeStepIndex + 2}/7)</span>
                  <ChevronRight className="w-4.5 h-4.5" />
                </button>
              ) : (
                <button
                  onClick={handleDownloadPdf}
                  className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-black shadow-md transition cursor-pointer"
                >
                  <Download className="w-4.5 h-4.5" />
                  <span>Baixar Manual Completo em PDF</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="px-6 py-4 bg-[#FAF7F2] border-t border-[#E8DEC8] flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-stone-600">
            <ShieldCheck className="w-4.5 h-4.5 text-emerald-600" />
            <span>Guia exclusivo e adaptado ao seu aplicativo <strong>{profile?.name || 'Meu Ateliê'}</strong>.</span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D5C7B0] hover:bg-[#FFFDF9] text-stone-700 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] hover:opacity-95 text-white text-xs sm:text-sm font-black shadow-md transition cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{isGeneratingPdf ? 'Gerando...' : 'Baixar PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-[#EFE8D8] hover:bg-[#E2D8C0] text-stone-800 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
