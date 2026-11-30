import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '@/components/precifique-bordado/components/ui/button';
import { Download, X, BookOpen, CheckCircle2, Lightbulb, Wrench, TrendingUp, Scissors, Percent, DollarSign, Package, FileText, Share2 } from 'lucide-react';
import { generateTutorialPDF } from '@/components/precifique-bordado/lib/manualPdf';
import { toast } from 'sonner';

interface ManualModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ManualModal({ isOpen, onClose }: ManualModalProps) {
  if (!isOpen) return null;

  const handleDownload = () => {
    try {
      generateTutorialPDF();
      toast.success('Baixando Manual Passo a Passo em PDF (6 Páginas)!');
    } catch (err) {
      console.error(err);
      toast.error('Não foi possível gerar o download. Você pode ler todo o manual detalhado aqui na tela!');
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-[#FBF9F5] rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl border-2 border-brand-sand my-4 flex flex-col max-h-[92vh]"
        >
          {/* Header */}
          <div className="p-4 sm:p-6 bg-brand-olive text-white flex items-center justify-between shrink-0 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2.5 sm:p-3 bg-white/15 rounded-2xl shrink-0">
                <BookOpen size={26} className="text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase font-black tracking-widest text-emerald-200 bg-white/15 px-2 py-0.5 rounded-md">
                    Manual Completo
                  </span>
                  <span className="text-[10px] uppercase font-black tracking-widest text-brand-sand/80">
                    6 Páginas Detalhadas
                  </span>
                </div>
                <h2 className="text-lg sm:text-2xl font-serif font-bold text-white mt-0.5">Guia Definitivo de Precificação</h2>
                <p className="text-xs text-brand-sand/90 font-medium">Bordado Computadorizado Profissional • Diane Arts</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                onClick={handleDownload}
                size="sm"
                className="bg-[#2E7D32] hover:bg-[#1B5E20] text-white text-xs font-black uppercase tracking-wider gap-1.5 rounded-xl shadow-md cursor-pointer px-4 h-10"
              >
                <Download size={16} /> Baixar PDF
              </Button>
              <button
                onClick={onClose}
                className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Fechar"
              >
                <X size={22} />
              </button>
            </div>
          </div>

          {/* Scrollable Content */}
          <div className="p-4 sm:p-8 overflow-y-auto space-y-6 text-brand-dark">
            {/* Introdução: O Segredo da Precificação */}
            <div className="bg-gradient-to-r from-amber-50 to-orange-50/50 p-5 rounded-2xl border border-amber-200/80 shadow-2xs">
              <h3 className="font-serif font-bold text-amber-950 text-base sm:text-lg mb-1 flex items-center gap-2">
                <Lightbulb size={20} className="text-amber-700 shrink-0" />
                Por que Muitas Bordadeiras Trabalham Muito e Não Veem o Lucro?
              </h3>
              <p className="text-xs sm:text-sm text-stone-700 leading-relaxed font-medium mt-1">
                Cobrar pelo "olhômetro" ou pelo preço da vizinha é o erro número um no artesanato. Quem calcula apenas o tecido e a linha esquece da luz acesa, da faca de corte gasta, da revisão anual de R$ 400 da máquina, do tempo limpando fiapos na tesourinha e dos 4% que a maquininha do cartão desconta. Esta calculadora foi desenvolvida para calcular <strong>cada centavo real sem duplicar custos</strong>, transformando sua oficina em um negócio lucrativo e seguro.
              </p>
            </div>

            {/* SEÇÃO 1: PROJETO E QUANTIDADE */}
            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-widest text-brand-olive border-b border-brand-sand pb-1">
                1. Informações do Projeto e Quantidade de Peças
              </h4>

              <div className="bg-white p-5 rounded-2xl border border-brand-sand shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-brand-olive font-bold text-sm">
                  <CheckCircle2 size={18} className="text-brand-caramel shrink-0" />
                  <span>Passo 1: Nome do Projeto e do Cliente</span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed pl-6">
                  • <strong>Nome do Projeto:</strong> Identifique a encomenda com clareza (ex: <em>"Toalha Batizado Marina"</em> ou <em>"Kit 10 Fraldas Safari"</em>).<br />
                  • <strong>Nome do Cliente:</strong> Personaliza automaticamente os 3 relatórios em PDF com o nome de quem encomendou.<br />
                  • <strong>Organização:</strong> Ao salvar, você cria um histórico para quando a cliente voltar 6 meses depois pedindo peças iguais!
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-brand-sand shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-brand-olive font-bold text-sm">
                  <Package size={18} className="text-brand-caramel shrink-0" />
                  <span>Passo 2: Quantidade de Peças Iguais (Unitário vs Lote)</span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed pl-6">
                  • <strong>1 Peça Individual:</strong> Deixe quantidade 1 para peças avulsas. Todos os custos serão calculados para aquela peça única.<br />
                  • <strong>Lote de Peças Iguais (ex: 5, 10, 20 ou 50 unidades):</strong> Digite a quantidade total quando for bordar a mesma matriz repetidas vezes (como uniformes, lembrancinhas ou enxovais).<br />
                  • <strong>A mágica do cálculo automático:</strong> A planilha descobre o <strong>custo de 1 peça</strong> e o <strong>custo total do lote</strong>, além do <strong>preço de venda unitário</strong> e <strong>preço total da encomenda</strong>.<br />
                  • <strong>Vantagem competitiva:</strong> Permite que você dê descontos seguros para encomendas grandes sem nunca tomar prejuízo, porque custos fixos (como a matriz) são rateados entre as peças!
                </p>
              </div>
            </div>

            {/* SEÇÃO 2: FORNECIMENTO E MATRIZ */}
            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-widest text-brand-olive border-b border-brand-sand pb-1">
                2. Fornecimento da Peça e Custos da Matriz
              </h4>

              <div className="bg-white p-5 rounded-2xl border border-brand-sand shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-brand-olive font-bold text-sm">
                  <Scissors size={18} className="text-brand-caramel shrink-0" />
                  <span>Passo 3: Quem Fornece a Peça Base? (Artesã Fornece vs Cliente Traz)</span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed pl-6">
                  • <strong>🧵 Artesã Fornece:</strong> Use quando você comprou a toalha Dohler, fralda Cremer, body ou camisa. O custo da peça entra na planilha e é somado à produção.<br />
                  • <strong>👤 Cliente Traz:</strong> Use quando a cliente trouxe as próprias toalhas ou roupas para você bordar. O sistema <strong>zera automaticamente o custo de tecido base (R$ 0,00)</strong>.<br />
                  • <strong>Fim da insegurança:</strong> Você cobra estritamente pelo SERVIÇO DE BORDADO (pontos da matriz, entretela, linha, energia, desgaste da máquina e seu lucro limpo), mostrando para a cliente uma memória de cálculo transparente e justa.
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-brand-sand shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-brand-olive font-bold text-sm">
                  <Scissors size={18} className="text-brand-caramel shrink-0" />
                  <span>Passo 4: Custo da Matriz de Bordado e Rateio Justo</span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed pl-6">
                  • <strong>Matriz Gratuita ou do Acervo:</strong> Deixe o valor em <strong>R$ 0,00</strong>.<br />
                  • <strong>Matriz Comprada ou Programada (ex: R$ 35,00 pagos ao programador):</strong> Digite o valor pago.<br />
                  • <strong>Opção "Ratear entre as peças":</strong><br />
                  &nbsp;&nbsp;- Se for 1 peça única: os R$ 35 entram integralmente nela.<br />
                  &nbsp;&nbsp;- Se for um lote de 10 peças e você marcar rateio: cada peça paga apenas R$ 3,50 pela matriz!<br />
                  &nbsp;&nbsp;- Sem o rateio, se você cobrasse R$ 35 em cada peça, o orçamento ficaria caríssimo e a cliente desistiria; se você não cobrasse nada, pagaria a matriz do próprio bolso!
                </p>
              </div>
            </div>

            {/* SEÇÃO 3: TEMPOS E MÃO DE OBRA */}
            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-widest text-brand-olive border-b border-brand-sand pb-1">
                3. Tempos de Produção, Mão de Obra e Custos da Máquina
              </h4>

              <div className="bg-white p-5 rounded-2xl border border-brand-sand shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-brand-olive font-bold text-sm">
                  <CheckCircle2 size={18} className="text-brand-caramel shrink-0" />
                  <span>Passo 5: Tempo de Máquina vs Preparação e Acabamento (Fórmula Sem Duplicação)</span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed pl-6">
                  A calculadora divide os tempos em duas categorias essenciais:<br />
                  1. <strong>Minutos na Máquina (Bordando):</strong> É o tempo em que a agulha está batendo. APENAS esse tempo gasta energia elétrica, desgaste mecânico, manutenção e depreciação.<br />
                  2. <strong>Preparação e Acabamento (Tempo Humano da Artesã):</strong> É o tempo em que a artesã corta entretela, estica no bastidor, troca linhas, corta fiapos de salto com tesourinha, rasga a entretela, passa a ferro e embala.<br />
                  • <strong>Como a Mão de Obra é calculada:</strong> A sua hora remunera o <strong>TEMPO TOTAL</strong> (Máquina + Acabamento). Mas a energia e a máquina só cobram pelos minutos em que a máquina esteve ligada!
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-brand-sand shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-brand-olive font-bold text-sm">
                  <DollarSign size={18} className="text-brand-caramel shrink-0" />
                  <span>Passo 6: Sua Mão de Obra por Hora (Como Definir seu Salário)</span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed pl-6">
                  • <strong>Nunca mais cobre R$ 10 a hora:</strong> Você é uma profissional técnica de precisão!<br />
                  • <strong>Assistente interativo:</strong> Clique em "Ajudar a calcular", coloque seu salário desejado (ex: R$ 2.000,00) e as horas que trabalha no mês (ex: 4h/dia, 22 dias = 88 horas).<br />
                  • <strong>Cálculo:</strong> R$ 2.000 / 88h = <strong>R$ 22,73 por hora</strong> (base padrão sugerida: R$ 25,00/h).
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-amber-200 bg-amber-50/40 shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-amber-950 font-bold text-sm">
                  <Wrench size={18} className="text-amber-700 shrink-0" />
                  <span>Passo 7: Reserva Conserto da Máquina (A Caixinha da Máquina)</span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed pl-6">
                  • <strong>Para que serve?</strong> Pagar agulhas quebradas, óleo lubrificante branco, troca da caixa da bobina, faca de corte cega e a revisão anual (de R$ 350 a R$ 600) sem tirar um centavo do orçamento da sua casa.<br />
                  • <strong>Como a planilha calcula:</strong> Estima o gasto anual (ex: R$ 360) dividido pelas horas de máquina no ano = <strong>R$ 3,00 por hora</strong>.<br />
                  • <strong>Exemplo:</strong> Em um bordado de 20 minutos, são guardados R$ 1,00 para a caixinha da máquina. Ao receber o pagamento, separe esse valor em uma conta poupança dedicada!
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-brand-sand shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-brand-olive font-bold text-sm">
                  <TrendingUp size={18} className="text-brand-caramel shrink-0" />
                  <span>Passo 8: Depreciação da Máquina (Reserva de Renovação)</span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed pl-6">
                  • <strong>O que é?</strong> Toda máquina se desgasta e perde valor com os anos. A depreciação reserva dinheiro para que, ao fim da vida útil da máquina, você tenha capital para comprar um modelo novo sem contrair dívidas.<br />
                  • <strong>Fórmula Contábil:</strong> <code>(Valor de Compra - Valor Residual) / (Vida Útil em Anos * Horas no Mês * 12)</code>.<br />
                  • <strong>Exemplo com números reais:</strong><br />
                  &nbsp;&nbsp;- Máquina comprada por R$ 6.000 | Revenda usada após 5 anos: R$ 1.500<br />
                  &nbsp;&nbsp;- Valor a depreciar: R$ 4.500 em 5 anos (50h/mês = 3.000 horas)<br />
                  &nbsp;&nbsp;- R$ 4.500 / 3.000 horas = <strong>R$ 1,50 por hora</strong>!
                </p>
              </div>
            </div>

            {/* SEÇÃO 4: INSUMOS, BASTIDOR E LINHAS */}
            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-widest text-brand-olive border-b border-brand-sand pb-1">
                4. Insumos do Bordado: Linhas, Tecidos e Entretela
              </h4>

              <div className="bg-white p-5 rounded-2xl border border-brand-sand shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-brand-olive font-bold text-sm">
                  <CheckCircle2 size={18} className="text-brand-caramel shrink-0" />
                  <span>Passo 9: Consumo de Linha e Bobina (Automático vs Manual)</span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed pl-6">
                  • <strong>Modo Automático:</strong> Calcula o consumo de linha superior e bobina proporcionalmente aos pontos da matriz (base de R$ 0,08 por cada 1.000 pontos).<br />
                  &nbsp;&nbsp;- Matriz de 5.000 pontos = R$ 0,40 | Matriz de 20.000 pontos = R$ 1,60.<br />
                  • <strong>Modo Manual:</strong> Use quando bordar com fios especiais mais caros (como linha metalizada ouro/prata, fios que brilham no escuro ou bordado 3D com EVA). Basta digitar o valor diretamente em reais.
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-brand-sand shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-brand-olive font-bold text-sm">
                  <CheckCircle2 size={18} className="text-brand-caramel shrink-0" />
                  <span>Passo 10: Entretela e Tecido (A Régua por Tamanho de Bastidor)</span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed pl-6">
                  • <strong>Cálculo exato por cm²:</strong> Na aba Entretela ou Tecidos, informe a Altura e Largura do seu bastidor (ex: 13x18cm ou 20x20cm), o preço que pagou no metro e a largura do rolo.<br />
                  • <strong>Resultado:</strong> A calculadora descobre automaticamente os centavos exatos daquele corte (ex: R$ 0,35 de entretela). Se usar duas folhas no bastidor, mude a quantidade para 2.
                </p>
              </div>
            </div>

            {/* SEÇÃO 5: PRECIFICAÇÃO, TAXAS E MARGEM REAL */}
            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-widest text-brand-olive border-b border-brand-sand pb-1">
                5. Estratégia de Precificação: Markup vs Margem Real e Taxas
              </h4>

              <div className="bg-white p-5 rounded-2xl border border-brand-sand shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-brand-olive font-bold text-sm">
                  <Percent size={18} className="text-brand-caramel shrink-0" />
                  <span>Passo 11: Acréscimo sobre o Custo (Markup) vs Margem Real sobre a Venda</span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed pl-6">
                  • <strong>Markup (Acréscimo sobre o Custo):</strong> É o método simples: Custo + Lucro%.<br />
                  &nbsp;&nbsp;<em>Exemplo:</em> Custo total de R$ 50 + 40% de acréscimo = <strong>R$ 70,00 de venda</strong> (Lucro de R$ 20,00).<br />
                  • <strong>Margem Real (% sobre a Venda Comercial):</strong> É a fórmula do comércio, garantindo que a porcentagem escolhida seja sua fatia líquida real de tudo o que entra.<br />
                  &nbsp;&nbsp;<em>Exemplo:</em> Custo de R$ 50 com Margem Real de 40% = <strong>R$ 83,33 de venda</strong> (Lucro líquido de R$ 33,33, que equivale a exatamente 40% dos R$ 83,33 pagos pelo cliente!).
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-brand-sand shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-brand-olive font-bold text-sm">
                  <DollarSign size={18} className="text-brand-caramel shrink-0" />
                  <span>Passo 12: Taxas da Maquininha e Despesas de Venda (Embalagem)</span>
                </div>
                <p className="text-xs text-stone-700 leading-relaxed pl-6">
                  • <strong>Taxa da Maquininha (%):</strong> Digite a taxa que a maquininha desconta (ex: 3.5% ou 4.5%). O sistema embutirá essa taxa no preço final para que, após a operadora descontar, você receba seu lucro intacto.<br />
                  • <strong>Embalagem e Despesas por Peça (R$):</strong> Caixa, sacola, papel de seda, adesivo, fita de cetim e cheirinho (ex: R$ 3,50). Se você não colocar no cálculo, a embalagem sai do seu bolso!
                </p>
              </div>
            </div>

            {/* SEÇÃO 6: OS 3 PDFs */}
            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-widest text-brand-olive border-b border-brand-sand pb-1">
                6. Como Usar os 3 Modelos de PDF
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-white p-4 rounded-2xl border border-brand-sand shadow-2xs space-y-1.5">
                  <div className="flex items-center gap-1.5 text-brand-olive font-bold text-xs uppercase">
                    <FileText size={16} /> 1. Ficha Técnica (PDF)
                  </div>
                  <p className="text-[11px] text-stone-600 leading-relaxed">
                    Para uso interno na oficina. Registra pontos, tempos, custos detalhados, entretelas e caixinha da máquina para você consultar sempre que a encomenda se repetir.
                  </p>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-brand-sand shadow-2xs space-y-1.5">
                  <div className="flex items-center gap-1.5 text-brand-caramel font-bold text-xs uppercase">
                    <Share2 size={16} /> 2. Cliente (PDF)
                  </div>
                  <p className="text-[11px] text-stone-600 leading-relaxed">
                    Elegante e profissional para enviar pelo WhatsApp. Contém foto da peça, termos de validade de 7 dias e destaque claro do valor unitário e total do lote.
                  </p>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-brand-sand shadow-2xs space-y-1.5">
                  <div className="flex items-center gap-1.5 text-emerald-800 font-bold text-xs uppercase">
                    <CheckCircle2 size={16} /> 3. Recibo (PDF)
                  </div>
                  <p className="text-[11px] text-stone-600 leading-relaxed">
                    Comprovante formal de entrega e quitação com linha para assinatura do responsável. Evita reclamações e formaliza seu ateliê como uma empresa séria.
                  </p>
                </div>
              </div>
            </div>

            {/* Checklist Rápido de 2 Minutos */}
            <div className="bg-emerald-50/80 p-5 rounded-2xl border border-emerald-300 space-y-2">
              <h4 className="text-xs font-black uppercase tracking-widest text-emerald-950 flex items-center gap-2">
                ⚡ Checklist Rápido de 2 Minutos para Precificar no Dia a Dia:
              </h4>
              <ol className="text-xs text-emerald-900 space-y-1 pl-4 list-decimal font-medium">
                <li>Preencha o nome do projeto e quantidade de peças (se for lote, coloque a quantidade total).</li>
                <li>Escolha se o cliente traz o tecido ou você fornece.</li>
                <li>Informe os pontos da matriz, minutos na máquina e tempo de acabamento da artesã.</li>
                <li>Se comprou a matriz, digite o valor e marque para ratear no lote.</li>
                <li>Na aba Entretela/Tecido, calcule pelo tamanho do bastidor com um clique.</li>
                <li>Escolha sua margem de lucro (Markup ou Margem Real), clique em <strong>"Calcular Orçamento"</strong> e salve!</li>
              </ol>
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 bg-brand-sand/30 border-t border-brand-sand flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
            <span className="text-xs font-bold text-stone-600">
              Diane Arts • Precifique Bordado Pro &copy; 2026
            </span>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button
                variant="outline"
                onClick={onClose}
                className="flex-1 sm:flex-none border-brand-sand text-brand-dark rounded-xl h-11 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Fechar
              </Button>
              <Button
                onClick={handleDownload}
                className="flex-1 sm:flex-none bg-[#2E7D32] hover:bg-[#1B5E20] text-white rounded-xl h-11 text-xs font-black uppercase tracking-wider gap-2 shadow-md cursor-pointer px-6"
              >
                <Download size={18} /> Baixar Manual em PDF (6 Páginas)
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
