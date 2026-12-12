import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Sparkles,
  Wand2,
  Download,
  Check,
  Loader2,
  Upload,
  Image as ImageIcon,
  Monitor,
  Smartphone,
  LayoutGrid,
  Store,
  Trash2,
  Save,
  User,
  BookOpen,
  ArrowLeft,
} from 'lucide-react';
import { ArtisanProfile, Product, SavedBannerFoto, StoreBanner, StoreTheme } from '../types';
import { sessionTokenHeaders } from '../../lib/space-client';
import { PRESET_THEMES } from './StoreCustomizerModal';

// ---------------------------------------------------------------------------
// CRIAR BANNER E FOTOS (dentro de Loja e Catálogo do Meu Ateliê)
//
// A cliente escolhe o tipo de banner, o tema (promoção, Natal, Dia das
// Mães...), escreve a frase ou pede sugestões de IA, e a IA gera o banner
// da loja já nos tamanhos certos (computador 1920×600, celular 750×900)
// com as cores escolhidas. No tipo "Produto em destaque" (o estilo do
// prompt mestre da Artes), a peça dela aparece grande e bem visível de um
// lado e os textos com letras bonitas e decoradas ficam do outro. Também
// faz a foto do produto bonita pra postar (1200×1200) a partir da foto dela.
//
// Geração pelo servidor (POST /api/gemini/generate-image e
// /api/gemini/generate-content), com a chave do Gemini salva no Admin API —
// nunca no navegador — e os mesmos limites diários dos outros aplicativos
// de IA. Erro real da IA aparece em português, sem imagem falsa.
//
// A foto de produto gerada também vai para o CATÁLOGO: botão "Usar no
// catálogo" coloca a foto no produto que ela escolher (como foto principal
// ou junto das outras fotos). Aí a foto aparece na vitrine e sai no PDF do
// catálogo, viva e nítida (1200×1200 em JPEG de alta qualidade, sem filtro
// que mude a cor real da peça).
// ---------------------------------------------------------------------------

interface CriarBannerFotosModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: ArtisanProfile | null;
  onUpdateProfile: (profile: Partial<ArtisanProfile>) => Promise<void>;
  products: Product[];
  onUpdateProduct: (id: string, product: Partial<Product>) => Promise<void>;
}

interface Tema {
  id: string;
  label: string;
  visual: string;
}

// Campanhas do prompt mestre da Artes primeiro (Lançamento, Promoção,
// Black Friday, Oferta do dia, Novidades, Queima de estoque, Coleção
// especial, Data comemorativa, Destaque da loja e Frete grátis), depois
// as datas comemorativas específicas que a ferramenta já tinha.
const TEMAS: Tema[] = [
  { id: 'lancamento', label: 'Lançamento', visual: 'brilho de estreia, estrelas delicadas e clima premium de novidade chegando' },
  { id: 'promocao', label: 'Promoção', visual: 'clima alegre de oportunidade, brilhos elegantes e cores vivas sem parecer panfleto' },
  { id: 'black-friday', label: 'Black Friday', visual: 'fundo escuro elegante com dourado e brilho premium' },
  { id: 'oferta-do-dia', label: 'Oferta do dia', visual: 'luz quente de oportunidade do dia, brilhos dourados discretos e urgência elegante' },
  { id: 'novidades', label: 'Novidades', visual: 'brilhos de lançamento, estrelas e sensação de novidade chegando' },
  { id: 'queima-de-estoque', label: 'Queima de estoque', visual: 'energia comercial elegante, contraste refinado e presença forte sem parecer panfleto' },
  { id: 'colecao-especial', label: 'Coleção especial', visual: 'composição editorial refinada, ornamentos delicados e clima de coleção autoral' },
  { id: 'data-comemorativa', label: 'Data comemorativa', visual: 'ornamentos festivos elegantes combinando com o produto e com a data celebrada' },
  { id: 'destaque-da-loja', label: 'Destaque da loja', visual: 'vitrine elegante, luz de destaque suave e clima premium de produto protagonista' },
  { id: 'frete-gratis', label: 'Frete grátis', visual: 'clima leve e alegre de entrega, caminho delicado e brilhos suaves' },
  { id: 'ofertas', label: 'Ofertas', visual: 'clima vibrante e elegante de oportunidade, com brilhos refinados' },
  { id: 'natal', label: 'Natal', visual: 'pinheiro, bolinhas vermelhas e douradas, neve suave e luzes de Natal' },
  { id: 'ano-novo', label: 'Ano Novo', visual: 'fogos dourados, taças, brilhos e clima de recomeço' },
  { id: 'dia-das-maes', label: 'Dia das Mães', visual: 'flores delicadas, corações e clima carinhoso de mãe' },
  { id: 'dia-dos-pais', label: 'Dia dos Pais', visual: 'tons elegantes, gravata e clima de homenagem ao pai' },
  { id: 'dia-dos-namorados', label: 'Dia dos Namorados', visual: 'corações, flores vermelhas e clima romântico' },
  { id: 'pascoa', label: 'Páscoa', visual: 'ovos de Páscoa coloridos, coelhinho fofo e flores da estação' },
  { id: 'dia-das-criancas', label: 'Dia das Crianças', visual: 'balões coloridos, brinquedos e clima alegre e divertido' },
  { id: 'volta-as-aulas', label: 'Volta às Aulas', visual: 'cadernos, lápis coloridos, mochila e clima escolar alegre' },
  { id: 'festa-junina', label: 'Festa Junina', visual: 'bandeirinhas coloridas, fogueira e clima de arraiá' },
  { id: 'dia-da-mulher', label: 'Dia da Mulher', visual: 'flores, força e delicadeza em homenagem às mulheres' },
  { id: 'aniversario', label: 'Aniversário da Loja', visual: 'bolo de aniversário, balões, confetes e clima de festa da loja' },
];

type FormatoId = 'computador' | 'celular' | 'os-dois';

// Tipos de banner que a pessoa escolhe antes de gerar. O padrão é o
// "Produto em destaque", no estilo do prompt mestre da Artes: peça grande
// e bem visível de um lado, textos com letras bonitas do outro. O outro
// tipo é o banner que já existia, nas cores escolhidas e com a frase.
type TipoBanner = 'produto-destaque' | 'cores-frase';

const TIPOS_BANNER: Array<{ id: TipoBanner; label: string; descricao: string }> = [
  {
    id: 'produto-destaque',
    label: 'Produto em destaque',
    descricao: 'Sua peça grande e bem visível de um lado, com letras bonitas e decoradas do outro.',
  },
  {
    id: 'cores-frase',
    label: 'Cores e frase',
    descricao: 'Banner nas cores escolhidas, com a sua frase em destaque.',
  },
];

const FORMATOS: Record<'computador' | 'celular', { label: string; width: number; height: number; aspectRatio: string }> = {
  computador: { label: 'Banner do computador', width: 1920, height: 600, aspectRatio: '21:9' },
  celular: { label: 'Banner do celular', width: 750, height: 900, aspectRatio: '4:5' },
};

type Pessoa = 'nenhuma' | 'mulher' | 'homem' | 'crianca';

const PESSOAS: Array<{ id: Pessoa; label: string; sujeito: string }> = [
  { id: 'nenhuma', label: 'Sem pessoa', sujeito: '' },
  { id: 'mulher', label: 'Com mulher', sujeito: 'uma mulher brasileira' },
  { id: 'homem', label: 'Com homem', sujeito: 'um homem brasileiro' },
  { id: 'crianca', label: 'Com criança', sujeito: 'uma criança brasileira' },
];

// Pedido da Artes em 2026-12-12: escolhendo foto com pessoa (mulher,
// homem ou criança), NÃO são todas as 5 fotos com a pessoa — só 1 ou 2,
// em poses e cenários diferentes; as outras são sem pessoa, só o
// produto no cenário com os elementos do uso ao redor.
const POSES_COM_PESSOA = [
  (sujeito: string) =>
    `Nesta foto aparece ${sujeito} sorrindo, de frente para a câmera, segurando o produto pelas bordas, sem cobrir a estampa nem os detalhes, e mostrando a mesma face visível da foto enviada bem para a câmera, num cenário bonito e organizado que combine com o produto, com elementos do uso dele ao redor. O produto continua grande, nítido e em destaque.`,
  (sujeito: string) =>
    `Nesta foto aparece ${sujeito} sorrindo, em pose bem diferente da outra foto com pessoa, usando o produto com naturalidade no dia a dia (carregando, vestindo no ombro ou usando do jeito certo para esse produto), num OUTRO cenário bonito e organizado, diferente do cenário da outra foto com pessoa, com elementos do uso do produto ao redor, mostrando como ele é útil. Mesmo em uso, mostre só a face visível na foto enviada: não vire a peça para inventar lateral, verso ou interior que não aparecem na referência. O produto continua grande, nítido e em destaque.`,
];

const SEM_PESSOA = 'Nesta foto NÃO aparece nenhuma pessoa e nenhuma mão: só o produto no cenário, com os elementos do uso dele ao redor.';

// As 5 fotos do produto: ângulos e cenários variados a partir do nome
// do produto, com elementos do USO do produto ao redor dele, tudo
// arrumadinho e o produto como estrela (ex.: necessaire com maquiagens,
// pente, óculos e revistas; bolsa/mochila com caderno, carteira, chaves
// e óculos — as coisas que vão dentro dela). Nada de cenário de ateliê
// de costura com carretéis, tesouras e tecidos (a Artes não gostou).
// Cada foto pronta já entra salva sozinha em "Minhas imagens salvas",
// para nenhuma se perder; ela escolhe depois quais usar.
// comPessoa: índice da pose em POSES_COM_PESSOA. Só 2 das 5 fotos levam
// a pessoa escolhida (a de três quartos e a peça em uso, em poses e
// cenários diferentes); as outras 3 são sem pessoa. Sem pessoa
// escolhida, nenhuma foto leva pessoa.
const VARIACOES_PRODUTO: Array<{ texto: string; comPessoa?: number }> = [
  { texto: 'Foto de frente, peça inteira, grande e bem destacada no centro, fiel à foto original, cenário bonito que combine com o produto, com elementos do uso dele arrumadinhos ao redor, luz e sombra realistas.' },
  { texto: 'Outro enquadramento comercial da mesma face visível da peça, um pouco mais perto, em outro cenário que combine com o produto, com elementos do uso dele ao redor, luz e sombra realistas. Não invente lateral, verso ou interior que não aparecem na foto enviada.', comPessoa: 0 },
  { texto: 'Apresentação deitada (flat lay) da mesma face visível da peça sobre uma superfície bonita, com os elementos do uso dela arrumadinhos ao redor, tudo organizado e bonito, luz e sombra realistas. Não mostre face oculta nem abra a peça.' },
  { texto: 'Close somente nos detalhes visíveis na foto enviada: aproxime para mostrar a qualidade da estampa, da costura e do acabamento, com o cenário e os elementos do uso desfocados ao fundo. Não invente detalhe novo.' },
  { texto: 'Peça no cenário de uso dela, em enquadramento mais aberto, mostrando o benefício e a utilidade no dia a dia, com os elementos do uso ao redor, tudo arrumadinho e sem inventar faces ocultas.', comPessoa: 1 },
];

// Preservação do produto (pedido da Artes em 2026-12-12): a IA estava
// modificando a peça — numa carteirinha de mão, a alça aparecia de um
// lado numa foto e do outro lado na outra. O produto tem que sair
// EXATAMENTE como na foto enviada; só o cenário e os elementos do uso
// ao redor podem mudar.
const PRESERVAR_PRODUTO =
  'REGRA MAIS IMPORTANTE — FIDELIDADE ABSOLUTA AO PRODUTO: a fotografia enviada é a verdade. Recorte e reutilize o produto da foto original sem redesenhá-lo; componha cenário, luz, sombra e texto ao redor. O produto tem que aparecer EXATAMENTE como na foto enviada, a mesma peça, sem nenhuma alteração: mesma quantidade, formato, proporção, material, transparência, estampa, cores, frases, ilustrações, personagens, bordados, viés, acabamento e todos os detalhes visíveis. A alça (ou asa) continua presa DO MESMO LADO da peça, do mesmo jeito que está na foto enviada — nunca troque a alça de lado. Zíperes, cursores, bolsos, botões, fechos e costuras nos mesmos lugares. NUNCA espelhe a imagem, nunca vire o produto do avesso, nunca abra uma peça fechada, nunca crie outra versão, nunca troque a arte aplicada e nunca invente faces ocultas, lateral, verso ou interior que não aparecem na referência. Se já houver uma pessoa na foto enviada, não altere essa pessoa; não acrescente modelos ou mãos automaticamente — pessoa ou mãos só quando a cliente escolheu essa opção na ferramenta. Só o cenário, a luz e os elementos do uso ao redor podem mudar; o produto em si fica igualzinho à foto enviada.';

// Regras do prompt mestre da Artes: termos como "moldes e artes",
// "kit digital" e "PNG" são descrições do que ela vende, não ordem para
// ilustrar esses itens. Ornamentos só ao redor, nunca sobre a estampa.
const NAO_ILUSTRAR_DESCRICOES =
  'Termos como "moldes e artes", "kit digital" e "PNG" são apenas descrições, não ordem para ilustrar: é proibido inventar moldes, desenhos técnicos, cartelas, estampas soltas, mockups, outras peças, arquivos ou listas de conteúdos. Não crie peças extras nem outra versão do produto.';

const ORNAMENTOS_AO_REDOR =
  'Flores, laços, estrelas, folhas e brilhos só ao redor da peça ou das letras, nunca sobre a estampa, sobre os detalhes do produto ou escondendo a peça.';

// Três famílias de lettering do prompt mestre. A família é escolhida
// automaticamente a cada geração (variando, nunca repetindo a mesma
// arte); a cliente não escolhe nem precisa pedir estilo de fonte —
// lettering profissional é o padrão automático.
const FAMILIAS_LETTERING = [
  'FAMÍLIA A — LETTERING ELEGANTE E PREMIUM: letras desenhadas com sofisticação, serifas especiais ou caligrafia refinada, composição editorial, luz suave e acabamentos delicados.',
  'FAMÍLIA B — LETTERING ARTÍSTICO E ENCANTADOR: letras personalizadas, curvas bonitas, camadas e ornamentos do tema, com volume, contorno e detalhes equilibrados, visual de campanha comemorativa feita por designer.',
  'FAMÍLIA C — LETTERING COMERCIAL IMPACTANTE: título marcante com tipografia personalizada, profundidade sutil, contraste refinado e forte presença visual, sem parecer panfleto.',
];

const REGRAS_LETTERING = (familia: string) =>
  `DIREÇÃO DE ARTE OBRIGATÓRIA: acabamento de campanha autoral feita por designer, com lettering elaborado desenhado à mão, foto integrada ao cenário e ornamentos elegantes do tema. Use nesta geração ${familia} Lettering profissional é padrão automático, a cliente não precisa pedir. As letras têm que ser bonitas de verdade: caligrafia refinada ou serifas decorativas desenhadas, curvas bonitas, floreios delicados, volume e brilho suaves, contorno fino e acabamento dourado ou colorido combinando com o tema, como nas campanhas profissionais de e-commerce. Título em no máximo duas linhas, bem legível, com hierarquia clara e respiro ao redor. No máximo dois estilos tipográficos coordenados. Varie composição, letras e ornamentos: nunca replique uma arte anterior nem copie um modelo. PROIBIDO: fonte comum de computador, letra simples digitada, sans-serif comum, cursiva genérica com sombra preta, texto comum sobre retângulos, faixa, faixinha comprida, tarja, selo com texto longo, texto em caixa alta comprido, gradiente pobre, letras deformadas, textos longos, círculos informativos, colagens e grades. Poucas palavras: uma chamada principal curta em lettering artístico, o nome curtinho da peça ou coleção quando couber e no máximo uma frase curta. Acentos certos, sem cortar nenhuma letra.`;

// Área segura: o banner do computador é gerado bem largo (21:9) e
// recortado para 1920×600, então o recorte tira um pedaço de cima e de
// baixo. Todo o texto e a peça inteira têm que nascer dentro da faixa
// central, longe das bordas, para nenhuma letra ser cortada. No
// celular o recorte é leve nas laterais; a margem vale igual.
const AREA_SEGURA = (kind: 'computador' | 'celular') =>
  kind === 'computador'
    ? 'ÁREA SEGURA OBRIGATÓRIA: a arte final será recortada para o formato bem largo de 1920×600 e esse recorte tira um pedaço de cima e de baixo da imagem gerada. Por isso, TODO o texto e a peça INTEIRA têm que ficar dentro da faixa central da imagem, ocupando no máximo os 60% do meio da altura, com margem livre generosa de pelo menos 20% da altura em cima e 20% embaixo, onde só pode haver cenário e fundo continuando, sem nenhuma letra e sem nenhuma parte da peça. Nas laterais, deixe pelo menos 6% de margem livre. Nenhuma letra pode encostar nas bordas nem ficar perto delas. Antes de entregar, confira: se qualquer letra ou pedaço da peça estiver fora da faixa central, refaça a composição menor e centralizada.'
    : 'ÁREA SEGURA OBRIGATÓRIA: a arte final será recortada para 750×900. TODO o texto e a peça INTEIRA têm que ficar bem longe das bordas, com margem livre generosa de pelo menos 8% em cima, embaixo e nas laterais, onde só pode haver cenário e fundo continuando, sem nenhuma letra e sem nenhuma parte da peça. Nenhuma letra pode encostar nas bordas. Antes de entregar, confira se está tudo inteiro e centralizado.';

// Cenário de verdade (reclamação da Artes em 2026-12-12: o banner saiu
// com fundo liso, parede branca e formas chapadas atrás do texto, sem
// cenário nenhum). O cenário rico ocupa o banner inteiro, atrás da
// peça e das letras, como no banner de exemplo dela.
const CENARIO_RICO =
  'CENÁRIO DE VERDADE, RICO E BONITO, ocupando o banner inteiro, atrás da peça e também atrás das letras: um ambiente real e aconchegante que combine com o produto e com o tema da campanha, com profundidade, luz bonita, sombras suaves e elementos do tema arrumadinhos ao redor (ex.: pano de prato de Natal numa cozinha natalina aconchegante com guirlanda, luzinhas e enfeites; bolsa casinha infantil num quartinho de criança encantador com pelúcia, livrinhos e luzinhas; necessaire numa penteadeira elegante com maquiagens e flores; bolsa de praia na praia com mar e areia ao fundo). O texto entra integrado a esse cenário, como campanha feita por designer, com ornamentos do tema ao redor das letras e contraste suficiente para ler tudo com facilidade, sem precisar de retângulo, faixa ou fundo chapado atrás do texto. PROIBIDO: fundo liso, parede branca vazia, metade do banner chapada de uma cor só, formas geométricas chapadas atrás do texto, fundo de estúdio vazio e cenário pobre ou esquisito.';

// Poucas palavras de verdade: a descrição que a pessoa escreve na
// caixinha do produto serve SÓ para montar o cenário. Imprimir a
// descrição inteira no banner (como saiu: faixa comprida em caixa alta
// com a descrição toda) é proibido pelo prompt mestre da Artes.
const DESCRICAO_SO_CENARIO =
  'A descrição do produto escrita pela cliente serve SOMENTE para você montar o cenário certo: é proibido imprimir essa descrição no banner, proibido transformar a descrição em texto, lista ou faixa comprida, e proibido escrever qualquer palavra além dos textos listados neste pedido.';

// Nome curtinho da peça para imprimir no banner: só o começo da
// descrição, poucas palavras. A descrição longa inteira nunca vai
// impressa (prompt mestre: poucas palavras).
const nomeCurtoPeca = (descricao: string): string => {
  const primeiraParte = descricao.split(/[,;|•\n]/)[0].split(/\s+-\s+/)[0].trim();
  const semArtigo = primeiraParte.replace(/^(um|uma|uns|umas|o|a|os|as)\s+/i, '');
  const palavras = semArtigo.split(/\s+/).filter(Boolean).slice(0, 4);
  let nome = '';
  for (const palavra of palavras) {
    if (nome && nome.length + 1 + palavra.length > 34) break;
    nome = nome ? `${nome} ${palavra}` : palavra;
  }
  return nome ? nome.charAt(0).toUpperCase() + nome.slice(1) : '';
};

// Frase curta de verdade: no máximo 6 palavras. Texto longo (ex.: a
// frase de apresentação da loja inteira) entra só com a primeira parte
// curtinha, para não virar textão cortado no banner.
const fraseCurtaBanner = (texto: string): string => {
  const limpo = texto.trim();
  if (!limpo) return '';
  const palavras = limpo.split(/\s+/).filter(Boolean);
  if (palavras.length <= 6 && limpo.length <= 48) return limpo;
  const primeiraParte = limpo.split(/[,;|•\n]/)[0].split(/\s+&\s+/)[0].trim();
  const partePalavras = primeiraParte.split(/\s+/).filter(Boolean);
  if (partePalavras.length >= 2 && partePalavras.length <= 6 && primeiraParte.length <= 48) {
    return primeiraParte;
  }
  return palavras.slice(0, 6).join(' ');
};

// Título curto: chamada principal com poucas palavras, para caber
// grande e inteira na área segura, sem cortar.
const tituloCurtoBanner = (texto: string): string => {
  const palavras = texto.trim().split(/\s+/).filter(Boolean);
  let titulo = '';
  for (const palavra of palavras.slice(0, 6)) {
    if (titulo && titulo.length + 1 + palavra.length > 42) break;
    titulo = titulo ? `${titulo} ${palavra}` : palavra;
  }
  return titulo;
};

const FALLBACK_THEME: StoreTheme = {
  primaryColor: '#7219B6',
  secondaryColor: '#E615A8',
  buttonColor: '#E615A8',
  accentColor: '#BA66F2',
  backgroundColor: '#FFF7FB',
  titleColor: '#310B48',
  textColor: '#33243E',
};

interface Resultado {
  id: string;
  kind: 'computador' | 'celular' | 'produto';
  label: string;
  width: number;
  height: number;
  png: string; // imagem exata no tamanho certo, para baixar
}

// Lê a mensagem de erro do servidor em português.
const readServerError = async (response: Response): Promise<string> => {
  let message = response.statusText || `Erro ${response.status}`;
  try {
    const data = await response.json();
    if (typeof data.error === 'string' && data.error) message = data.error;
    else if (data.error && data.error.message) message = data.error.message;
    else if (data.message) message = data.message;
  } catch {
    /* mantém a mensagem padrão */
  }
  return message;
};

// Reduz a foto enviada para no máximo 1024 px em JPEG (formato que o
// servidor/Google aceita nesse campo).
const photoToJpegBase64 = (dataUrl: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const max = 1024;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Não foi possível preparar a foto.'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.9).split(',')[1]);
    };
    img.onerror = () => reject(new Error('Não foi possível ler a foto enviada.'));
    img.src = dataUrl;
  });

// Recorta/redimensiona a imagem gerada para o tamanho exato pedido
// (1920×600, 750×900 ou 1200×1200), cobrindo o quadro sem distorcer.
const fitExactSize = (
  dataUrl: string,
  width: number,
  height: number,
  type: 'image/png' | 'image/jpeg',
  jpegQuality = 0.85
): Promise<string> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Não foi possível ajustar o tamanho da imagem.'));
        return;
      }
      const scale = Math.max(width / img.width, height / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
      resolve(type === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', jpegQuality));
    };
    img.onerror = () => reject(new Error('Não foi possível ler a imagem gerada.'));
    img.src = dataUrl;
  });

const generateImageViaServer = async (
  prompt: string,
  aspectRatio: string,
  photoDataUrl?: string
): Promise<string> => {
  const payload: Record<string, unknown> = { prompt, aspectRatio };
  if (photoDataUrl) {
    const jpeg = await photoToJpegBase64(photoDataUrl);
    payload.imageParts = [{ inlineData: { mimeType: 'image/jpeg', data: jpeg } }];
  }
  const response = await fetch('/api/gemini/generate-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(await readServerError(response));
  const result = await response.json();
  if (result.imageUrl) return result.imageUrl;
  const imagePart = result?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
  if (imagePart) return `data:${imagePart.inlineData.mimeType || 'image/png'};base64,${imagePart.inlineData.data}`;
  throw new Error('A IA não retornou a imagem. Tente gerar novamente.');
};

export const CriarBannerFotosModal: React.FC<CriarBannerFotosModalProps> = ({
  isOpen,
  onClose,
  profile,
  onUpdateProfile,
  products,
  onUpdateProduct,
}) => {
  const [mode, setMode] = useState<'banner' | 'produto'>('banner');
  const [tipoBanner, setTipoBanner] = useState<TipoBanner>('produto-destaque');
  const [temaId, setTemaId] = useState('promocao');
  const [frase, setFrase] = useState('');
  const [textoMenor, setTextoMenor] = useState('');
  const [formato, setFormato] = useState<FormatoId>('os-dois');
  const [photo, setPhoto] = useState('');
  const [sugestoes, setSugestoes] = useState<string[]>([]);
  const [loadingSugestoes, setLoadingSugestoes] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [resultados, setResultados] = useState<Resultado[]>([]);
  const [error, setError] = useState('');
  const [pessoa, setPessoa] = useState<Pessoa>('nenhuma');
  // Nome do produto: a IA monta cenários variados a partir dele, com
  // elementos do uso do produto ao redor (ex.: necessaire com maquiagens
  // e pente; bolsa com caderno, carteira e chaves). Editável; ela pode
  // escolher um produto do catálogo para preencher sozinho.
  const [nomeProduto, setNomeProduto] = useState('');
  const [progresso, setProgresso] = useState('');
  const [salvas, setSalvas] = useState<SavedBannerFoto[]>([]);
  // Espelho da lista salva para salvar uma imagem de cada vez durante a
  // geração sem uma salvar por cima da outra (o estado sozinho estaria
  // desatualizado dentro do laço das 5 fotos).
  const salvasRef = useRef<SavedBannerFoto[]>([]);
  // Família de lettering desta geração de banner: escolhida sozinha a
  // cada geração, diferente da anterior, para nunca repetir a mesma arte.
  const familiaLetteringRef = useRef(FAMILIAS_LETTERING[0]);
  const ultimaFamiliaLetteringRef = useRef(-1);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState('');
  // Lixeirinha das imagens salvas: como toda imagem gerada salva
  // sozinha, ela apaga as que não quiser para não encher. Apagar daqui
  // mexe SÓ nesta lista — não apaga o produto do catálogo nem o banner
  // já colocado na loja.
  const [selecionadas, setSelecionadas] = useState<Record<string, boolean>>({});
  const [confirmandoExclusao, setConfirmandoExclusao] = useState<string[] | null>(null);
  const [excluindo, setExcluindo] = useState(false);
  // Foto escolhida para ir ao catálogo (resultado novo ou imagem salva) e
  // produto escolhido para receber a foto.
  const [catalogoFoto, setCatalogoFoto] = useState<{ image: string; precisaConverter: boolean } | null>(null);
  const [catalogoProduto, setCatalogoProduto] = useState<Product | null>(null);
  const [aplicandoCatalogo, setAplicandoCatalogo] = useState(false);
  const [catalogoOk, setCatalogoOk] = useState('');
  // Cores do banner/foto: por padrão as cores da loja dela, mas ela pode
  // escolher uma das paletas prontas ou montar as cores dela nas
  // caixinhas de cor. A cor escolhida entra no pedido de geração.
  const [corEscolha, setCorEscolha] = useState<string>('loja');
  const [coresManuais, setCoresManuais] = useState<string[]>(() => {
    const valida = (c: string | undefined, padrao: string) =>
      c && /^#[0-9a-fA-F]{6}$/.test(c) ? c : padrao;
    return [
      valida(profile?.storeTheme?.primaryColor, FALLBACK_THEME.primaryColor),
      valida(profile?.storeTheme?.secondaryColor, FALLBACK_THEME.secondaryColor),
      valida(profile?.storeTheme?.accentColor, FALLBACK_THEME.accentColor),
    ];
  });

  // Galeria salva na conta dela (separada por cliente, no perfil do ateliê).
  useEffect(() => {
    if (isOpen) {
      setSalvas(profile?.savedBannerFotos || []);
      salvasRef.current = profile?.savedBannerFotos || [];
      setCatalogoFoto(null);
      setCatalogoProduto(null);
      setCatalogoOk('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  const fileRef = useRef<HTMLInputElement>(null);
  const catalogoRef = useRef<HTMLDivElement>(null);

  // Quando ela aperta "Usar no catálogo", rola até a escolha do produto.
  useEffect(() => {
    if (catalogoFoto) catalogoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [catalogoFoto]);

  if (!isOpen) return null;

  const tema = TEMAS.find((t) => t.id === temaId) || TEMAS[0];
  const theme = profile?.storeTheme || FALLBACK_THEME;
  const palette = [theme.primaryColor, theme.secondaryColor, theme.accentColor, theme.buttonColor].filter(
    (c, i, arr) => c && arr.indexOf(c) === i
  );
  const storeName = profile?.name || 'minha loja';
  const presetEscolhido = PRESET_THEMES.find((t) => t.id === corEscolha);
  const paletteEscolhida =
    corEscolha === 'minhas'
      ? coresManuais.filter((c, i, arr) => c && arr.indexOf(c) === i)
      : presetEscolhido
        ? [
            presetEscolhido.theme.primaryColor,
            presetEscolhido.theme.secondaryColor,
            presetEscolhido.theme.accentColor,
            presetEscolhido.theme.backgroundColor,
          ].filter((c, i, arr) => c && arr.indexOf(c) === i)
        : palette;
  const descricaoCores =
    corEscolha === 'loja'
      ? 'as cores da paleta da loja dela'
      : presetEscolhido
        ? `as cores da paleta ${presetEscolhido.name}, escolhidas por ela`
        : 'as cores escolhidas por ela nas caixinhas de cor';

  const handlePhotoFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => setPhoto((e.target?.result as string) || '');
    reader.readAsDataURL(file);
  };

  const pedirSugestoes = async () => {
    setError('');
    setLoadingSugestoes(true);
    try {
      const produto = nomeProduto.trim();
      const prompt = [
        tipoBanner === 'produto-destaque'
          ? `Crie 6 títulos grandes, curtos e chamativos, em português brasileiro, para um banner de produto em destaque da loja de artesanato "${storeName}", tema ${tema.label}${produto ? `, produto "${produto}"` : ''}.`
          : `Crie 6 frases de impacto curtas e chamativas, em português brasileiro, para o banner da loja de artesanato "${storeName}" com o tema ${tema.label}${produto ? ` e o produto "${produto}"` : ''}.`,
        tipoBanner === 'produto-destaque'
          ? 'Cada título com no máximo 4 palavras, alegre e vendedor, no estilo "Novo Lançamento", para artesãs de sublimação e costura criativa.'
          : 'Cada frase com no máximo 6 palavras, alegre e vendedora, para artesãs de sublimação e costura criativa.',
        'Poucas palavras, acentos certos e nenhuma lista. Não invente preço, porcentagem de desconto, prazo nem condição de oferta.',
        'Responda somente com as 6 frases, uma por linha, sem números, sem aspas e sem explicações.',
      ].join(' ');
      const response = await fetch('/api/gemini/generate-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      });
      if (!response.ok) throw new Error(await readServerError(response));
      const result = await response.json();
      const raw =
        result.text ||
        result.candidates?.[0]?.content?.parts?.map((part: any) => part.text || '').join('') ||
        '';
      const lines = String(raw)
        .split('\n')
        .map((l: string) => l.replace(/^\s*[-•\d.)]+\s*/, '').replace(/^["“]+|["”]+$/g, '').trim())
        .filter((l: string) => l.length > 2)
        .slice(0, 6);
      if (!lines.length) throw new Error('A IA não retornou sugestões agora. Tente de novo.');
      setSugestoes(lines);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível pedir sugestões agora. Tente novamente.');
    } finally {
      setLoadingSugestoes(false);
    }
  };

  const bannerPrompt = (kind: 'computador' | 'celular') => {
    const fraseFinal = tituloCurtoBanner(frase.trim() || tema.label);
    const produto = nomeProduto.trim();
    // Só o nome curtinho da peça pode ser impresso; a descrição longa
    // da caixinha serve só para montar o cenário (prompt mestre:
    // poucas palavras, nada de faixa comprida com a descrição inteira).
    const nomePeca = nomeCurtoPeca(produto);
    const fraseCurta = fraseCurtaBanner(textoMenor);

    // Tipo "Produto em destaque": o estilo do prompt mestre da Artes.
    // A peça dela fica grande, inteira e bem visível de um lado, num
    // cenário rico que ocupa o banner inteiro; do outro lado vão só
    // poucas palavras com lettering bonito. O produto continua
    // igualzinho ao da foto enviada.
    if (tipoBanner === 'produto-destaque') {
      const nomeLoja = profile?.name?.trim();
      const rodapeLoja = fraseCurtaBanner(profile?.tagline || profile?.bannerTagline || '');
      // No máximo três textos: chamada principal, nome curtinho da
      // peça e UMA frase curta (a dela ou a apresentação curtinha da
      // loja). Sem frase, entra o nome da loja como assinatura. Nunca
      // os quatro juntos: textão é o que sai cortado e feio.
      const fraseOuAssinatura = fraseCurta || (rodapeLoja !== fraseFinal ? rodapeLoja : '');
      const textos = [
        `1) chamada principal curta e bem grande em lettering artístico desenhado, escrita exatamente assim, sem erro de ortografia: "${fraseFinal}"`,
        nomePeca
          ? `2) logo abaixo da chamada, só o nome curtinho da peça em letras menores e elegantes, integrado ao lettering e ao cenário, sem faixa, sem faixinha, sem selo, sem tarja e sem retângulo atrás, escrito exatamente assim: "${nomePeca}"`
          : '',
        fraseOuAssinatura
          ? `3) uma única frase curta menor, escrita exatamente assim: "${fraseOuAssinatura}"`
          : nomeLoja
            ? `3) o nome da loja pequeno, como assinatura elegante, escrito exatamente assim: "${nomeLoja}"`
            : '',
      ].filter(Boolean);
      return [
        `Você é diretor de arte de e-commerce. Crie UM banner profissional de campanha "${tema.label}" para uma loja virtual de artesanato, formato ${kind === 'computador' ? 'bem largo e horizontal, faixa larga de banner (1920x600)' : 'vertical de celular (750x900)'}, com criatividade alta no design e fidelidade total ao produto. Sem montagem em celular, computador ou moldura.`,
        CENARIO_RICO,
        kind === 'computador'
          ? 'COMPOSIÇÃO: o produto enviado fica GRANDE do lado direito do banner, inteiro, bem visível, nítido e em destaque, como a estrela do banner, dentro do cenário e sem encostar em nenhuma borda. Os textos ficam do lado esquerdo, integrados ao mesmo cenário. Nada de texto por cima do produto e nada escondendo a peça.'
          : 'COMPOSIÇÃO: o produto enviado fica GRANDE na parte de cima do banner, inteiro, bem visível, nítido e em destaque, como a estrela do banner, dentro do cenário e sem encostar em nenhuma borda. Os textos ficam na parte de baixo, integrados ao mesmo cenário. Nada de texto por cima do produto e nada escondendo a peça.',
        PRESERVAR_PRODUTO,
        produto
          ? `Descrição do produto, só para montar o cenário: "${produto}". Ao redor da peça, monte o cenário coerente com esse produto e com o tema ${tema.label}, com elementos do uso do produto arrumadinhos (ex.: necessaire com maquiagens, pente, óculos e revistas, com elegância; bolsa de praia na praia; mochila com caderno, carteira, chaves e óculos; caneca com café e um livro; pano de prato numa cozinha bonita e temática; peça de maternidade num quarto delicado), sem esconder nem cobrir a peça.`
          : `Ao redor da peça, monte o cenário coerente com o produto da foto e com o tema ${tema.label}, com elementos do uso do produto arrumadinhos, sem esconder nem cobrir a peça.`,
        DESCRICAO_SO_CENARIO,
        `Visual da campanha: ${tema.visual}. Cenário bonito e organizado, sem bagunça: nada de carretéis de linha, tesouras, novelos, tecidos empilhados nem objetos de costura. Nenhuma roupa. Não acrescente pessoa, modelo ou mãos.`,
        NAO_ILUSTRAR_DESCRICOES,
        ORNAMENTOS_AO_REDOR,
        `Respeite ${descricaoCores}: ${paletteEscolhida.join(', ')} nas letras, nos enfeites e nos detalhes do cenário, combinando com o tema — sem mudar as cores do produto e sem pintar metade do banner de uma cor chapada.`,
        REGRAS_LETTERING(familiaLetteringRef.current),
        `TEXTOS DO BANNER, somente estes ${textos.length}, poucas palavras, todos do lado dos textos, com hierarquia clara de tamanho e enfeites delicados do tema ao redor das letras: ${textos.join('; ')}.`,
        AREA_SEGURA(kind),
        'Nenhum outro texto além dos pedidos, nenhuma letra inventada, nenhum nome de loja além do pedido e nenhuma marca d’água. Confira cada texto antes de entregar: tem que estar escrito exatamente como foi pedido, inteiro, sem cortar nenhuma letra.',
      ].join(' ');
    }

    const partes = [
      `Você é diretor de arte de e-commerce. Crie UM banner profissional de campanha "${tema.label}" para uma loja virtual de artesanato, formato ${kind === 'computador' ? 'bem largo e horizontal, faixa larga de banner (1920x600)' : 'vertical de celular (750x900)'}, com criatividade alta no design e fidelidade total ao produto. Sem montagem em celular, computador ou moldura.`,
      CENARIO_RICO,
      REGRAS_LETTERING(familiaLetteringRef.current),
      `TEXTOS DO BANNER, somente os pedidos abaixo, poucas palavras. Chamada principal curta e grande em lettering artístico desenhado, escrita exatamente assim, sem erro de ortografia: "${fraseFinal}".`,
    ];
    if (nomePeca) {
      partes.push(
        `Logo abaixo da chamada, só o nome curtinho da peça em letras menores e elegantes, integrado ao lettering e ao cenário, sem faixa, sem faixinha, sem selo, sem tarja e sem retângulo atrás, escrito exatamente assim: "${nomePeca}".`
      );
    }
    if (fraseCurta) {
      partes.push(`Uma única frase curta menor, escrita exatamente assim: "${fraseCurta}".`);
    }
    if (produto) {
      partes.push(
        `Descrição do produto, só para montar o cenário: "${produto}". Monte o cenário coerente com esse produto e com o tema ${tema.label}, mostrando a utilidade dele com elementos do uso do produto arrumadinhos ao redor (ex.: necessaire com maquiagens, pente, óculos e revistas, com elegância; bolsa de praia na praia; mochila com caderno, carteira, chaves e óculos; caneca com café e um livro; pano de prato numa cozinha bonita e temática; peça de maternidade num quarto delicado).`,
        DESCRICAO_SO_CENARIO
      );
    }
    partes.push(
      `Respeite ${descricaoCores}: ${paletteEscolhida.join(', ')} nas letras, nos enfeites e nos detalhes do cenário, combinando com o tema — sem mudar as cores do produto e sem pintar o fundo de uma cor chapada.`,
      `Visual da campanha: ${tema.visual}. Composição autoral e organizada, foto integrada ao cenário quando houver foto, ornamentos elegantes e brilhos refinados, sem bagunça: nada de carretéis de linha, tesouras, novelos, tecidos empilhados nem objetos de costura. Nenhuma roupa. Não acrescente pessoa, modelo ou mãos.`,
      NAO_ILUSTRAR_DESCRICOES,
      ORNAMENTOS_AO_REDOR,
      photo
        ? `Use o produto da foto enviada como protagonista, grande, inteiro e bem visível de um lado do banner, dentro do cenário, sem encostar em nenhuma borda, com os textos do outro lado e sem cobrir detalhes da peça. ${PRESERVAR_PRODUTO}`
        : 'Como não foi enviada foto de produto, não invente nenhuma peça nem produto: faça a arte só com o cenário rico da campanha, os ornamentos elegantes e o lettering.',
      AREA_SEGURA(kind),
      'Somente os textos pedidos, nenhum outro texto, nenhuma letra inventada, nenhum nome de loja e nenhuma marca d’água. Confira cada texto antes de entregar: tem que estar escrito exatamente como foi pedido, inteiro, sem cortar nenhuma letra.'
    );
    return partes.join(' ');
  };

  const produtoPrompt = (variacao: (typeof VARIACOES_PRODUTO)[number]) => {
    const nome = nomeProduto.trim();
    const sujeito = (PESSOAS.find((p) => p.id === pessoa) || PESSOAS[0]).sujeito;
    // Só 1 ou 2 das 5 fotos com a pessoa escolhida (poses e cenários
    // diferentes); as outras sem pessoa. Sem pessoa escolhida, nenhuma.
    const pessoaNaFoto =
      sujeito && variacao.comPessoa !== undefined ? POSES_COM_PESSOA[variacao.comPessoa](sujeito) : SEM_PESSOA;
    return [
      'Você é diretor de arte de e-commerce. Crie UMA foto profissional de produto para a loja, em formato quadrado (1200x1200), compondo cenário, luz e sombra ao redor do produto original enviado. Imagem individual, nunca colagem nem grade.',
      'O produto é o protagonista da foto: grande, inteiro, nítido, bem iluminado, com cores vivas e fiéis, ocupando a maior parte da imagem, sem texto cobrindo detalhes.',
      PRESERVAR_PRODUTO,
      nome
        ? `O produto é: "${nome}". Monte um cenário coerente com esse produto, com elementos do uso dele arrumadinhos ao redor, mostrando a utilidade dele (ex.: necessaire com maquiagens, pente, óculos e revistas ao redor, com elegância; bolsa de praia na praia; bolsa ou mochila com caderno, carteira, chaves, óculos e celular — as coisas que vão dentro dela; caneca com café e um livro; pano de prato numa cozinha bonita; peça de maternidade num quarto delicado).`
        : 'Monte um cenário coerente com o tipo do produto, com elementos do uso dele arrumadinhos ao redor, mostrando a utilidade dele (as coisas que vão dentro dele ou que combinam com o uso dele).',
      variacao.texto,
      `Cenário natural, profissional e organizado, diferente dos cenários das outras fotos, sem fundo branco liso por padrão, com iluminação e sombras realistas, em cores que combinem com ${descricaoCores} (${paletteEscolhida.join(', ')}) — sem mudar as cores do produto.`,
      'Os elementos ao redor são só do uso do produto, arrumadinhos e sem bagunça. Nada de elementos de costura: sem carretéis de linha, sem tesouras, sem novelos, sem tecidos empilhados, sem fitas métricas e sem cenário de ateliê de costura. Nenhuma roupa.',
      NAO_ILUSTRAR_DESCRICOES,
      ORNAMENTOS_AO_REDOR,
      pessoaNaFoto,
      'Lembrete final: confira a peça gerada com a foto enviada — tem que ser o mesmo produto, igualzinho, com a alça do mesmo lado e sem face oculta inventada. Se algo da peça mudou, corrija antes de entregar.',
      'Sem texto, sem preço e sem marca d’água.',
    ].join(' ');
  };

  // Salva imagens na conta dela (galeria da ferramenta, separada por
  // cliente). Para a conta salva em JPEG leve no mesmo tamanho; o PNG
  // exato continua no botão Baixar. Toda imagem gerada entra aqui assim
  // que fica pronta (foto de produto e banner), para nenhuma se perder
  // se a tela fechar antes de ela apertar qualquer botão.
  const salvarNaConta = async (itens: Resultado[]): Promise<boolean> => {
    const pendentes = itens.filter((r) => !salvasRef.current.some((x) => x.id === r.id));
    if (!pendentes.length) return true;
    const novas: SavedBannerFoto[] = [];
    for (const r of pendentes) {
      // Foto de produto salva em qualidade alta (0.92) para ficar viva e
      // nítida no catálogo e no PDF, sem apagar a cor da peça.
      const jpeg = await fitExactSize(r.png, r.width, r.height, 'image/jpeg', r.kind === 'produto' ? 0.92 : 0.85);
      novas.push({
        id: r.id,
        kind: r.kind,
        label: r.label,
        image: jpeg,
        subtitle: r.kind === 'produto' ? undefined : frase.trim() || tema.label,
        createdAt: new Date().toISOString(),
      });
    }
    const lista = [...novas, ...salvasRef.current].slice(0, 30);
    await onUpdateProfile({ savedBannerFotos: lista });
    salvasRef.current = lista;
    setSalvas(lista);
    setSavedIds((prev) => {
      const next = { ...prev };
      itens.forEach((r) => (next[r.id] = true));
      return next;
    });
    return true;
  };

  const gerar = async () => {
    setError('');
    setApplied(false);
    if (mode === 'produto' && !photo) {
      setError('Envie a foto do seu produto primeiro, aí a IA remodela ela todinha.');
      return;
    }
    if (mode === 'banner' && tipoBanner === 'produto-destaque' && !photo) {
      setError('No tipo "Produto em destaque", envie a foto do seu produto primeiro: é a sua peça que aparece grande no banner.');
      return;
    }
    if (mode === 'banner' && tipoBanner === 'produto-destaque' && !nomeProduto.trim()) {
      setError('Escreva o que é o seu produto: só o nome curtinho dele vai no banner e a descrição ajuda a montar o cenário.');
      return;
    }
    setGenerating(true);
    setResultados([]);
    try {
      const novos: Resultado[] = [];
      let falhas = 0;
      let ultimoErro = '';
      let naoSalvas = 0;
      if (mode === 'produto') {
        // 5 fotos em ângulos e cenários diferentes, com elementos do
        // uso do produto ao redor (cada uma conta no limite diário de
        // imagens que já existe na plataforma). Cada foto pronta já
        // entra salva sozinha na conta dela, para nenhuma se perder se
        // a tela fechar no meio — ela escolhe depois quais usar no
        // catálogo, baixar ou excluir na lixeirinha.
        for (let i = 0; i < VARIACOES_PRODUTO.length; i++) {
          setProgresso(`Criando a foto ${i + 1} de ${VARIACOES_PRODUTO.length}...`);
          try {
            const raw = await generateImageViaServer(produtoPrompt(VARIACOES_PRODUTO[i]), '1:1', photo);
            const png = await fitExactSize(raw, 1200, 1200, 'image/png');
            const r: Resultado = {
              id: `produto-${Date.now()}-${i}`,
              kind: 'produto',
              label: nomeProduto.trim()
                ? `Foto ${i + 1} — ${nomeProduto.trim()} — 1200 × 1200`
                : `Foto ${i + 1} do produto — 1200 × 1200`,
              width: 1200,
              height: 1200,
              png,
            };
            novos.push(r);
            setResultados([...novos]);
            try {
              await salvarNaConta([r]);
            } catch {
              naoSalvas++;
            }
          } catch (err: any) {
            falhas++;
            ultimoErro = err?.message || '';
            if (/limite|429/i.test(ultimoErro)) break;
          }
        }
        if (!novos.length) throw new Error(ultimoErro || 'Não foi possível gerar agora. Tente novamente.');
        const avisos: string[] = [];
        if (falhas > 0) {
          avisos.push(`Ficaram prontas ${novos.length} de ${VARIACOES_PRODUTO.length} fotos. ${ultimoErro}`.trim());
        }
        if (naoSalvas > 0) {
          avisos.push(
            naoSalvas === 1
              ? 'Uma foto não conseguiu salvar sozinha na sua conta. Aperte "Salvar na minha conta" nela ou baixe a imagem aqui.'
              : `${naoSalvas} fotos não conseguiram salvar sozinhas na sua conta. Aperte "Salvar na minha conta" nelas ou baixe as imagens aqui.`
          );
        }
        if (avisos.length) setError(avisos.join(' '));
      } else {
        // Família de lettering automática desta geração, diferente da
        // geração anterior, para nunca replicar a mesma arte. Quando são
        // os dois tamanhos, computador e celular usam a mesma família.
        const familiasPossiveis = FAMILIAS_LETTERING.map((_, i) => i).filter(
          (i) => i !== ultimaFamiliaLetteringRef.current
        );
        const familiaEscolhida =
          familiasPossiveis[Math.floor(Math.random() * familiasPossiveis.length)];
        ultimaFamiliaLetteringRef.current = familiaEscolhida;
        familiaLetteringRef.current = FAMILIAS_LETTERING[familiaEscolhida];
        const kinds: Array<'computador' | 'celular'> =
          formato === 'os-dois' ? ['computador', 'celular'] : [formato];
        for (const kind of kinds) {
          const f = FORMATOS[kind];
          setProgresso(`Criando o ${f.label.toLowerCase()}...`);
          const raw = await generateImageViaServer(bannerPrompt(kind), f.aspectRatio, photo || undefined);
          const png = await fitExactSize(raw, f.width, f.height, 'image/png');
          const r: Resultado = {
            id: `${kind}-${Date.now()}`,
            kind,
            label:
              tipoBanner === 'produto-destaque'
                ? `${f.label} — produto em destaque — ${f.width} × ${f.height}`
                : `${f.label} — ${f.width} × ${f.height}`,
            width: f.width,
            height: f.height,
            png,
          };
          novos.push(r);
          setResultados([...novos]);
          // Banner pronto já fica SALVO direto na conta dela, sem
          // baixar e subir de novo. Depois é só apertar "Usar na
          // minha loja".
          try {
            await salvarNaConta([r]);
          } catch {
            naoSalvas++;
          }
        }
        if (naoSalvas > 0) {
          setError('O banner ficou pronto, mas não consegui salvar na sua conta agora. Baixe a imagem aqui.');
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Não foi possível gerar agora. Tente novamente.');
    } finally {
      setGenerating(false);
      setProgresso('');
    }
  };

  const salvarResultado = async (r: Resultado) => {
    setError('');
    setSavingId(r.id);
    try {
      await salvarNaConta([r]);
    } catch {
      setError('Não foi possível salvar agora. Baixe a imagem e tente de novo.');
    } finally {
      setSavingId('');
    }
  };

  // Apaga imagens da lista "Minhas imagens salvas" (uma ou várias de
  // uma vez, sempre com confirmação antes). Mexe SÓ nesta lista: o
  // produto do catálogo continua com as fotos dele e o banner já
  // colocado na loja continua na loja.
  const excluirSalvas = async (ids: string[]) => {
    if (!ids.length) return;
    const anteriores = salvasRef.current;
    const lista = anteriores.filter((x) => !ids.includes(x.id));
    setExcluindo(true);
    salvasRef.current = lista;
    setSalvas(lista);
    try {
      await onUpdateProfile({ savedBannerFotos: lista });
      setSavedIds((prev) => {
        const next = { ...prev };
        ids.forEach((id) => delete next[id]);
        return next;
      });
      setSelecionadas((prev) => {
        const next = { ...prev };
        ids.forEach((id) => delete next[id]);
        return next;
      });
      setConfirmandoExclusao(null);
    } catch {
      salvasRef.current = anteriores;
      setSalvas(anteriores);
      setError('Não foi possível excluir agora. Tente novamente.');
    } finally {
      setExcluindo(false);
    }
  };

  const baixar = (r: Resultado) => {
    const a = document.createElement('a');
    a.href = r.png;
    a.download =
      r.kind === 'produto'
        ? 'foto-produto-1200x1200.png'
        : r.kind === 'computador'
          ? 'banner-computador-1920x600.png'
          : 'banner-celular-750x900.png';
    a.click();
  };

  // Aplica direto como banner da loja (carrossel), sem baixar e subir.
  const aplicarBanner = async (
    desktopImg: string | undefined,
    mobileImg: string | undefined,
    subtitle: string
  ) => {
    if (!desktopImg && !mobileImg) return;
    const atuais = profile?.banners || [];
    if (atuais.length >= 5) {
      setError(
        'O carrossel da sua loja já tem 5 banners. Apague um em "Personalizar Minha Loja" para colocar este, ou baixe a imagem aqui.'
      );
      return;
    }
    setError('');
    setApplying(true);
    try {
      const novo: StoreBanner = {
        id: `banner-ia-${Date.now()}`,
        desktop: desktopImg || mobileImg!,
        mobile: mobileImg,
        title: tema.label,
        subtitle,
      };
      const banners = [...atuais, novo];
      await onUpdateProfile({
        banners,
        ...(atuais.length === 0
          ? { banner: novo.desktop, mobileBanner: mobileImg || novo.desktop, bannerTagline: subtitle }
          : {}),
      });
      setApplied(true);
    } catch {
      setError('Não foi possível colocar o banner na loja agora. Baixe a imagem e tente de novo.');
    } finally {
      setApplying(false);
    }
  };

  const usarNaLoja = async () => {
    const desktop = resultados.find((r) => r.kind === 'computador');
    const mobile = resultados.find((r) => r.kind === 'celular');
    const desktopJpeg = desktop
      ? await fitExactSize(desktop.png, desktop.width, desktop.height, 'image/jpeg')
      : undefined;
    const mobileJpeg = mobile
      ? await fitExactSize(mobile.png, mobile.width, mobile.height, 'image/jpeg')
      : undefined;
    await aplicarBanner(desktopJpeg, mobileJpeg, frase.trim() || tema.label);
  };

  const usarSalvaNaLoja = async (item: SavedBannerFoto) => {
    if (item.kind === 'computador') {
      await aplicarBanner(item.image, undefined, item.subtitle || item.label);
    } else if (item.kind === 'celular') {
      await aplicarBanner(undefined, item.image, item.subtitle || item.label);
    }
  };

  // Coloca a foto gerada no produto do catálogo: como foto principal
  // (capa) ou junto das outras fotos. A foto entra em 1200×1200 JPEG de
  // alta qualidade (viva, sem filtro), aparece na vitrine e sai no PDF do
  // catálogo. Respeita o limite de 5 fotos por produto que já existe.
  const aplicarNoCatalogo = async (comoCapa: boolean) => {
    if (!catalogoFoto || !catalogoProduto) return;
    setError('');
    setCatalogoOk('');
    const atuais =
      catalogoProduto.photos && catalogoProduto.photos.length > 0
        ? [...catalogoProduto.photos]
        : catalogoProduto.photo
          ? [catalogoProduto.photo]
          : [];
    if (!comoCapa && atuais.length >= 5) {
      setError(
        `O produto "${catalogoProduto.name}" já tem 5 fotos, que é o limite. Coloque como foto principal ou apague uma foto dele em Loja e Catálogo.`
      );
      return;
    }
    setAplicandoCatalogo(true);
    try {
      const fotoCatalogo = catalogoFoto.precisaConverter
        ? await fitExactSize(catalogoFoto.image, 1200, 1200, 'image/jpeg', 0.92)
        : catalogoFoto.image;
      if (atuais.includes(fotoCatalogo)) {
        setError('Essa foto já está nesse produto do catálogo.');
        return;
      }
      const novasFotos = comoCapa
        ? atuais.length >= 5
          ? [fotoCatalogo, ...atuais.slice(1)]
          : [fotoCatalogo, ...atuais]
        : [...atuais, fotoCatalogo];
      await onUpdateProduct(catalogoProduto.id, { photo: novasFotos[0], photos: novasFotos });
      setCatalogoOk(
        comoCapa
          ? `Pronto! A foto virou a foto principal de "${catalogoProduto.name}" no catálogo. Ela já aparece na vitrine e sai no PDF do catálogo.`
          : `Pronto! A foto entrou nas fotos de "${catalogoProduto.name}" no catálogo. Ela já aparece na vitrine e sai no PDF do catálogo.`
      );
      setCatalogoFoto(null);
      setCatalogoProduto(null);
    } catch {
      setError('Não foi possível colocar a foto no catálogo agora. Baixe a imagem e tente de novo.');
    } finally {
      setAplicandoCatalogo(false);
    }
  };

  const chipClass = (active: boolean) =>
    `px-4 py-2.5 rounded-2xl font-bold border transition cursor-pointer text-sm lg:text-[18px] ${
      active
        ? 'bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white border-transparent shadow-md'
        : 'bg-white text-[#310B48] border-[#BA66F2]/40 hover:bg-[#F2E5FF]'
    }`;

  // Campinho compartilhado entre as abas: o que é o produto dela. A IA usa
  // esse texto para montar cenários com elementos do uso do produto ao
  // redor, tanto na foto de produto quanto no banner da loja.
  const campoNomeProduto = (
    <>
      <p className="text-stone-600 mb-2.5 text-sm lg:text-[18px]">
        {mode === 'banner' && tipoBanner === 'produto-destaque'
          ? 'Escreva o que é o seu produto: só o nome curtinho dele vai no banner, e a descrição serve para a IA montar o cenário combinando com ele. Ex.: pano de prato, necessaire de maquiagem, bolsa de praia.'
          : 'Escreva o que é o seu produto que a IA monta cenários com as coisinhas do uso dele ao redor. Ex.: necessaire de maquiagem, mochila escolar, bolsa de praia.'}
      </p>
      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          value={nomeProduto}
          onChange={(e) => setNomeProduto(e.target.value)}
          placeholder="Ex.: Bolsa de praia"
          maxLength={80}
          className="flex-1 px-4 py-3 rounded-2xl border border-[#BA66F2]/40 bg-white text-base lg:text-[20px] focus:outline-none focus:ring-2 focus:ring-[#E615A8]/40"
        />
        {products.length > 0 && (
          <select
            value=""
            onChange={(e) => {
              const escolhido = products.find((p) => p.id === e.target.value);
              if (escolhido) setNomeProduto(escolhido.name);
            }}
            className="px-4 py-3 rounded-2xl border border-[#BA66F2]/40 bg-white text-base lg:text-[20px] text-[#7219B6] font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#E615A8]/40"
            aria-label="Escolher um produto do catálogo"
          >
            <option value="">Escolher do catálogo</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </div>
    </>
  );

  return (
    <div className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-6xl bg-[#FFF9FD] rounded-3xl shadow-2xl border border-[#BA66F2]/30 my-auto">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-4 p-5 sm:p-7 pb-0">
          <div>
            <h2 className="font-serif font-black text-[#310B48] text-2xl lg:text-[34px] leading-tight flex items-center gap-2">
              <Sparkles className="w-7 h-7 text-[#E615A8] shrink-0" />
              Criar Banner e Fotos
            </h2>
            <p className="text-stone-600 mt-1 text-sm lg:text-[18px]">
              A IA faz o banner da sua loja e a foto do produto bonita pra postar, já no tamanho certo e com as cores que você escolher.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer shrink-0"
            aria-label="Fechar"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-5 sm:p-7 space-y-6">
          {/* O que criar */}
          <div className="flex flex-wrap gap-2.5">
            <button onClick={() => setMode('banner')} className={chipClass(mode === 'banner')}>
              <span className="inline-flex items-center gap-2">
                <LayoutGrid className="w-5 h-5" /> Banner da loja
              </span>
            </button>
            <button onClick={() => setMode('produto')} className={chipClass(mode === 'produto')}>
              <span className="inline-flex items-center gap-2">
                <ImageIcon className="w-5 h-5" /> Foto de produto bonita
              </span>
            </button>
            <span className="inline-flex items-center gap-2 ml-auto text-sm lg:text-[18px] text-stone-600">
              Cores escolhidas:
              {paletteEscolhida.map((c) => (
                <span
                  key={c}
                  className="w-6 h-6 rounded-full border border-stone-300 inline-block"
                  style={{ backgroundColor: c }}
                  title={c}
                />
              ))}
            </span>
          </div>

          {/* Cores: da loja (padrão), paleta pronta ou cores dela */}
          <div>
            <h3 className="font-bold text-[#310B48] text-lg lg:text-[28px] mb-2.5">Cores</h3>
            <p className="text-stone-600 mb-2.5 text-sm lg:text-[18px]">
              O banner e a foto saem nas cores da sua loja. Se quiser outras cores, escolha uma paleta pronta ou
              monte as suas nas caixinhas.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button onClick={() => setCorEscolha('loja')} className={chipClass(corEscolha === 'loja')}>
                <span className="inline-flex items-center gap-2">
                  Cores da minha loja
                  <span className="inline-flex gap-1">
                    {palette.slice(0, 3).map((c) => (
                      <span key={c} className="w-4 h-4 rounded-full border border-stone-300 inline-block" style={{ backgroundColor: c }} />
                    ))}
                  </span>
                </span>
              </button>
              {PRESET_THEMES.map((t) => (
                <button key={t.id} onClick={() => setCorEscolha(t.id)} className={chipClass(corEscolha === t.id)}>
                  <span className="inline-flex items-center gap-2">
                    {t.name}
                    <span className="inline-flex gap-1">
                      {[t.theme.primaryColor, t.theme.secondaryColor, t.theme.accentColor].map((c) => (
                        <span key={c} className="w-4 h-4 rounded-full border border-stone-300 inline-block" style={{ backgroundColor: c }} />
                      ))}
                    </span>
                  </span>
                </button>
              ))}
              <button onClick={() => setCorEscolha('minhas')} className={chipClass(corEscolha === 'minhas')}>
                Escolher minhas cores
              </button>
            </div>
            {corEscolha === 'minhas' && (
              <div className="flex flex-wrap gap-4 mt-4">
                {coresManuais.map((c, i) => (
                  <label key={i} className="flex flex-col items-center gap-1.5 cursor-pointer">
                    <input
                      type="color"
                      value={c}
                      onChange={(e) =>
                        setCoresManuais((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))
                      }
                      className="w-16 h-14 rounded-2xl border border-[#BA66F2]/40 bg-white cursor-pointer p-1"
                      aria-label={`Cor ${i + 1}`}
                    />
                    <span className="font-bold text-[#310B48] text-sm lg:text-[18px]">Cor {i + 1}</span>
                    <span className="text-stone-600 text-sm lg:text-[18px]">{c.toUpperCase()}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {mode === 'banner' && (
            <>
              {/* Tipo de banner */}
              <div>
                <h3 className="font-bold text-[#310B48] text-lg lg:text-[28px] mb-2.5">1. Escolha o tipo de banner</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {TIPOS_BANNER.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setTipoBanner(t.id)}
                      className={`${chipClass(tipoBanner === t.id)} text-left`}
                    >
                      <span className="block font-black text-base lg:text-[20px]">{t.label}</span>
                      <span
                        className={`block mt-1 font-semibold text-sm lg:text-[18px] ${
                          tipoBanner === t.id ? 'text-white/90' : 'text-stone-600'
                        }`}
                      >
                        {t.descricao}
                      </span>
                    </button>
                  ))}
                </div>
                {tipoBanner === 'produto-destaque' && (
                  <p className="text-stone-600 mt-2.5 text-sm lg:text-[18px]">
                    Nesse tipo, envie a foto do seu produto no passo 6: a sua peça aparece grande e bem visível no
                    banner, sem mudar nadinha, e as letras bonitas ficam do outro lado.
                  </p>
                )}
              </div>

              {/* Temas */}
              <div>
                <h3 className="font-bold text-[#310B48] text-lg lg:text-[28px] mb-2.5">2. Escolha o tema</h3>
                <div className="flex flex-wrap gap-2.5">
                  {TEMAS.map((t) => (
                    <button key={t.id} onClick={() => setTemaId(t.id)} className={chipClass(temaId === t.id)}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Frase */}
              <div>
                <h3 className="font-bold text-[#310B48] text-lg lg:text-[28px] mb-2.5">
                  {tipoBanner === 'produto-destaque' ? '3. Escreva o título grande do banner' : '3. Escreva a frase do banner'}
                </h3>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    value={frase}
                    onChange={(e) => setFrase(e.target.value)}
                    placeholder={
                      tipoBanner === 'produto-destaque' ? 'Ex.: Novo Lançamento' : `Ex.: ${tema.label} imperdível!`
                    }
                    maxLength={60}
                    className="flex-1 px-4 py-3 rounded-2xl border border-[#BA66F2]/40 bg-white text-base lg:text-[20px] focus:outline-none focus:ring-2 focus:ring-[#E615A8]/40"
                  />
                  <button
                    onClick={pedirSugestoes}
                    disabled={loadingSugestoes || generating}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#310B48] hover:bg-[#21072F] text-white font-bold text-sm lg:text-[18px] cursor-pointer disabled:opacity-50"
                  >
                    {loadingSugestoes ? <Loader2 className="w-5 h-5 animate-spin" /> : <Wand2 className="w-5 h-5 text-[#BA66F2]" />}
                    Sugestões de IA
                  </button>
                </div>
                {sugestoes.length > 0 && (
                  <div className="flex flex-wrap gap-2.5 mt-3">
                    {sugestoes.map((s) => (
                      <button
                        key={s}
                        onClick={() => setFrase(s)}
                        className="px-4 py-2.5 rounded-2xl bg-[#F2E5FF] hover:bg-[#EBD6FF] text-[#7219B6] font-bold border border-[#BA66F2]/30 cursor-pointer text-sm lg:text-[18px]"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
                <input
                  value={textoMenor}
                  onChange={(e) => setTextoMenor(e.target.value)}
                  placeholder={
                    tipoBanner === 'produto-destaque'
                      ? 'Frasezinha menor embaixo (opcional). Ex.: Deixe sua cozinha ainda mais especial!'
                      : 'Texto menor embaixo (opcional). Ex.: Peças feitas à mão com carinho'
                  }
                  maxLength={80}
                  className="w-full mt-2.5 px-4 py-3 rounded-2xl border border-stone-200 bg-white text-base lg:text-[20px] focus:outline-none focus:ring-2 focus:ring-[#E615A8]/40"
                />
              </div>

              {/* O que ela vende: o banner sai de acordo com o produto */}
              <div>
                <h3 className="font-bold text-[#310B48] text-lg lg:text-[28px] mb-2.5">
                  {tipoBanner === 'produto-destaque' ? '4. Qual é o produto do banner?' : '4. O que você vende?'}
                </h3>
                {campoNomeProduto}
              </div>

              {/* Formato */}
              <div>
                <h3 className="font-bold text-[#310B48] text-lg lg:text-[28px] mb-2.5">5. Qual tamanho?</h3>
                <div className="flex flex-wrap gap-2.5">
                  <button onClick={() => setFormato('computador')} className={chipClass(formato === 'computador')}>
                    <span className="inline-flex items-center gap-2">
                      <Monitor className="w-5 h-5" /> Computador 1920 × 600
                    </span>
                  </button>
                  <button onClick={() => setFormato('celular')} className={chipClass(formato === 'celular')}>
                    <span className="inline-flex items-center gap-2">
                      <Smartphone className="w-5 h-5" /> Celular 750 × 900
                    </span>
                  </button>
                  <button onClick={() => setFormato('os-dois')} className={chipClass(formato === 'os-dois')}>
                    Os dois
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Foto do produto (obrigatória no modo produto, opcional no banner) */}
          <div>
            <h3 className="font-bold text-[#310B48] text-lg lg:text-[28px] mb-2.5">
              {mode === 'produto'
                ? 'Envie a foto do seu produto'
                : tipoBanner === 'produto-destaque'
                  ? '6. Envie a foto do seu produto'
                  : '6. Foto do seu produto no banner (opcional)'}
            </h3>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handlePhotoFile(e.target.files?.[0])}
            />
            {photo ? (
              <div className="flex items-center gap-4">
                <img src={photo} alt="Foto do produto" className="w-24 h-24 object-cover rounded-2xl border border-stone-200" />
                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-[#BA66F2]/40 text-[#7219B6] font-bold cursor-pointer text-sm lg:text-[18px]"
                  >
                    <Upload className="w-5 h-5" /> Trocar foto
                  </button>
                  <button
                    onClick={() => setPhoto('')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-stone-200 text-stone-600 font-bold cursor-pointer text-sm lg:text-[18px]"
                  >
                    <Trash2 className="w-5 h-5" /> Tirar foto
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white border-2 border-dashed border-[#BA66F2]/50 text-[#7219B6] font-bold cursor-pointer hover:bg-[#F2E5FF] text-sm lg:text-[18px]"
              >
                <Upload className="w-5 h-5" />
                {mode === 'produto' || tipoBanner === 'produto-destaque'
                  ? 'Enviar foto do produto'
                  : 'Enviar foto do produto (se quiser)'}
              </button>
            )}
            {mode === 'banner' && tipoBanner === 'produto-destaque' && (
              <p className="text-stone-600 mt-2 text-sm lg:text-[18px]">
                A sua peça aparece grande e bem visível de um lado do banner, igualzinha à foto enviada, e os textos
                com letras bonitas ficam do outro lado. O banner já fica salvo sozinho em "Minhas imagens salvas".
              </p>
            )}
            {mode === 'produto' && (
              <>
                <p className="text-stone-600 mt-2 text-sm lg:text-[18px]">
                  A IA remodela a foto todinha: o produto em destaque num cenário bonito, com as coisinhas do uso
                  dele arrumadinhas ao redor e luz bonita, sem mudar a peça. Saem 5 fotos em ângulos e cenários
                  variados, em 1200 × 1200 pra postar. As fotos já ficam salvas sozinhas na sua conta, em "Minhas
                  imagens salvas", pra nenhuma se perder: depois você escolhe quais colocar no catálogo (a foto sai
                  também no PDF do catálogo), baixar ou apagar na lixeirinha.
                </p>
                <h3 className="font-bold text-[#310B48] text-lg lg:text-[28px] mt-5 mb-2.5">Nome do produto</h3>
                {campoNomeProduto}
                <h3 className="font-bold text-[#310B48] text-lg lg:text-[28px] mt-5 mb-2.5">Foto com pessoa?</h3>
                <div className="flex flex-wrap gap-2.5">
                  {PESSOAS.map((p) => (
                    <button key={p.id} onClick={() => setPessoa(p.id)} className={chipClass(pessoa === p.id)}>
                      <span className="inline-flex items-center gap-2">
                        <User className="w-5 h-5" /> {p.label}
                      </span>
                    </button>
                  ))}
                </div>
                {pessoa !== 'nenhuma' && (
                  <p className="text-stone-600 mt-2 text-sm lg:text-[18px]">
                    Só 2 das 5 fotos saem com a pessoa, em poses e cenários diferentes. As outras 3 saem sem
                    pessoa, só o produto no cenário.
                  </p>
                )}
              </>
            )}
          </div>

          {error && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 font-semibold text-sm lg:text-[18px]">
              {error}
            </div>
          )}

          <button
            onClick={gerar}
            disabled={generating}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#7219B6] via-[#BA137A] to-[#E615A8] hover:opacity-95 text-white font-black shadow-lg cursor-pointer disabled:opacity-60 text-base lg:text-[20px] inline-flex items-center justify-center gap-2"
          >
            {generating ? <Loader2 className="w-6 h-6 animate-spin" /> : <Sparkles className="w-6 h-6" />}
            {generating
              ? progresso || 'A IA está criando... pode demorar um pouquinho'
              : mode === 'produto'
                ? 'Criar 5 fotos bonitas do produto'
                : 'Criar meu banner'}
          </button>

          {/* Foto colocada no catálogo: confirmação */}
          {catalogoOk && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold inline-flex items-center gap-2 text-sm lg:text-[18px]">
              <Check className="w-6 h-6 shrink-0" /> {catalogoOk}
            </div>
          )}

          {/* Usar no catálogo: escolher o produto que recebe a foto */}
          {catalogoFoto && (
            <div ref={catalogoRef} className="bg-white rounded-3xl border-2 border-emerald-300 p-4 sm:p-5 shadow-sm space-y-4">
              <h3 className="font-bold text-[#310B48] text-lg lg:text-[28px] flex items-center gap-2">
                <BookOpen className="w-6 h-6 text-emerald-600 shrink-0" />
                Colocar essa foto no catálogo
              </h3>
              <div className="flex flex-col sm:flex-row gap-4">
                <img
                  src={catalogoFoto.image}
                  alt="Foto escolhida para o catálogo"
                  className="w-36 h-36 object-cover rounded-2xl border border-stone-200 shrink-0"
                />
                <div className="flex-1 space-y-3">
                  {!catalogoProduto ? (
                    <>
                      <p className="text-stone-600 text-sm lg:text-[18px]">
                        Escolha de qual produto essa foto é. Ela entra no catálogo, aparece na vitrine e sai no PDF do catálogo.
                      </p>
                      {products.length === 0 ? (
                        <p className="text-stone-600 font-semibold text-sm lg:text-[18px]">
                          Você ainda não tem produtos cadastrados. Feche aqui, cadastre o produto em Loja e Catálogo e depois coloque a foto nele.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
                          {products.map((p) => (
                            <button
                              key={p.id}
                              onClick={() => setCatalogoProduto(p)}
                              className="flex items-center gap-3 p-2.5 rounded-2xl bg-white border border-[#BA66F2]/40 hover:bg-[#F2E5FF] text-left cursor-pointer"
                            >
                              <img
                                src={p.photo}
                                alt={p.name}
                                className="w-14 h-14 object-cover rounded-xl border border-stone-200 shrink-0"
                              />
                              <span className="min-w-0">
                                <span className="block font-bold text-[#310B48] truncate text-sm lg:text-[18px]">{p.name}</span>
                                <span className="block text-stone-600 text-sm lg:text-[18px]">
                                  R$ {Number(p.promoPrice ?? p.price).toFixed(2).replace('.', ',')}
                                </span>
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="text-stone-600 text-sm lg:text-[18px]">
                        Produto escolhido: <strong className="text-[#310B48]">{catalogoProduto.name}</strong>. Como quer colocar a foto?
                      </p>
                      <div className="flex flex-col gap-2.5">
                        <button
                          onClick={() => aplicarNoCatalogo(true)}
                          disabled={aplicandoCatalogo}
                          className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50 text-sm lg:text-[18px]"
                        >
                          {aplicandoCatalogo ? <Loader2 className="w-5 h-5 animate-spin" /> : <BookOpen className="w-5 h-5" />}
                          Foto principal do produto (capa do catálogo)
                        </button>
                        <button
                          onClick={() => aplicarNoCatalogo(false)}
                          disabled={aplicandoCatalogo}
                          className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-white border border-emerald-500 text-emerald-700 font-bold cursor-pointer disabled:opacity-50 text-sm lg:text-[18px]"
                        >
                          {aplicandoCatalogo ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImageIcon className="w-5 h-5" />}
                          Adicionar junto das outras fotos do produto
                        </button>
                        <button
                          onClick={() => setCatalogoProduto(null)}
                          disabled={aplicandoCatalogo}
                          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold cursor-pointer disabled:opacity-50 text-sm lg:text-[18px]"
                        >
                          <ArrowLeft className="w-5 h-5" /> Escolher outro produto
                        </button>
                      </div>
                    </>
                  )}
                  <button
                    onClick={() => {
                      setCatalogoFoto(null);
                      setCatalogoProduto(null);
                    }}
                    disabled={aplicandoCatalogo}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-stone-200 text-stone-600 font-bold cursor-pointer disabled:opacity-50 text-sm lg:text-[18px]"
                  >
                    <X className="w-5 h-5" /> Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Resultados */}
          {resultados.length > 0 && (
            <div className="space-y-5">
              {resultados.map((r) => (
                <div key={r.id} className="bg-white rounded-3xl border border-stone-200 p-4 sm:p-5 shadow-sm">
                  <p className="font-bold text-[#310B48] mb-3 text-base lg:text-[20px]">{r.label}</p>
                  <img
                    src={r.png}
                    alt={r.label}
                    className={`w-full rounded-2xl border border-stone-100 object-cover ${
                      r.kind === 'celular' ? 'max-w-sm mx-auto aspect-[750/900]' : r.kind === 'produto' ? 'max-w-md mx-auto aspect-square' : 'aspect-[1920/600]'
                    }`}
                  />
                  <div className="flex flex-wrap gap-2.5 mt-4">
                    {r.kind === 'produto' && (
                      <button
                        onClick={() => {
                          setError('');
                          setCatalogoOk('');
                          setCatalogoProduto(null);
                          setCatalogoFoto({ image: r.png, precisaConverter: true });
                        }}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer text-sm lg:text-[18px]"
                      >
                        <BookOpen className="w-5 h-5" /> Usar no catálogo
                      </button>
                    )}
                    <button
                      onClick={() => baixar(r)}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#310B48] hover:bg-[#21072F] text-white font-bold cursor-pointer text-sm lg:text-[18px]"
                    >
                      <Download className="w-5 h-5" /> Baixar imagem
                    </button>
                    {savedIds[r.id] ? (
                      <span className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-sm lg:text-[18px]">
                        <Check className="w-5 h-5" /> Salva na sua conta
                      </span>
                    ) : (
                      <button
                        onClick={() => salvarResultado(r)}
                        disabled={savingId === r.id}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white border border-[#BA66F2]/50 text-[#7219B6] font-bold cursor-pointer disabled:opacity-50 text-sm lg:text-[18px]"
                      >
                        {savingId === r.id ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                        Salvar na minha conta
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {mode === 'banner' &&
                (applied ? (
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold inline-flex items-center gap-2 text-sm lg:text-[18px]">
                    <Check className="w-6 h-6" /> Banner colocado na sua loja! Veja em "Ver Vitrine da Cliente".
                  </div>
                ) : (
                  <button
                    onClick={usarNaLoja}
                    disabled={applying}
                    className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-md cursor-pointer disabled:opacity-60 text-base lg:text-[20px] inline-flex items-center justify-center gap-2"
                  >
                    {applying ? <Loader2 className="w-6 h-6 animate-spin" /> : <Store className="w-6 h-6" />}
                    Usar na minha loja
                  </button>
                ))}
            </div>
          )}

          {/* Minhas imagens salvas na conta */}
          {salvas.length > 0 && (
            <div>
              <h3 className="font-bold text-[#310B48] text-lg lg:text-[28px] mb-2.5">Minhas imagens salvas</h3>
              <p className="text-stone-600 mb-3 text-sm lg:text-[18px]">
                Ficam guardadas na sua conta. Banner salvo dá pra colocar na loja com um botão, e foto de produto salva
                dá pra colocar no catálogo (e no PDF do catálogo), sem baixar e subir de novo. Pra não encher, apague
                as que não quiser na lixeirinha — apagar daqui não apaga o produto do catálogo nem o banner já
                colocado na loja.
              </p>
              <div className="flex flex-wrap gap-2.5 mb-4">
                <button
                  onClick={() => {
                    const todas = salvas.every((x) => selecionadas[x.id]);
                    setSelecionadas(todas ? {} : Object.fromEntries(salvas.map((x) => [x.id, true])));
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-[#BA66F2]/50 text-[#7219B6] font-bold cursor-pointer text-sm lg:text-[18px]"
                >
                  <Check className="w-5 h-5" />
                  {salvas.every((x) => selecionadas[x.id]) ? 'Desmarcar todas' : 'Selecionar todas'}
                </button>
                <button
                  onClick={() => setConfirmandoExclusao(salvas.filter((x) => selecionadas[x.id]).map((x) => x.id))}
                  disabled={!salvas.some((x) => selecionadas[x.id]) || excluindo}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer disabled:opacity-40 text-sm lg:text-[18px]"
                >
                  <Trash2 className="w-5 h-5" />
                  Apagar selecionadas ({salvas.filter((x) => selecionadas[x.id]).length})
                </button>
              </div>
              {confirmandoExclusao && confirmandoExclusao.length > 0 && (
                <div className="p-4 sm:p-5 rounded-3xl bg-red-50 border-2 border-red-300 mb-4 space-y-3">
                  <p className="font-bold text-red-900 text-base lg:text-[20px]">
                    {confirmandoExclusao.length === 1
                      ? 'Apagar essa imagem das suas imagens salvas?'
                      : `Apagar ${confirmandoExclusao.length} imagens das suas imagens salvas?`}
                  </p>
                  <p className="text-red-800 text-sm lg:text-[18px]">
                    Isso apaga só daqui, desta lista. O produto do catálogo continua com as fotos dele e o banner já
                    colocado na loja continua na loja.
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      onClick={() => excluirSalvas(confirmandoExclusao)}
                      disabled={excluindo}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer disabled:opacity-50 text-sm lg:text-[18px]"
                    >
                      {excluindo ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5" />}
                      Sim, apagar
                    </button>
                    <button
                      onClick={() => setConfirmandoExclusao(null)}
                      disabled={excluindo}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white border border-stone-300 text-stone-700 font-bold cursor-pointer disabled:opacity-50 text-sm lg:text-[18px]"
                    >
                      <X className="w-5 h-5" /> Cancelar
                    </button>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {salvas.map((item) => (
                  <div
                    key={item.id}
                    className={`bg-white rounded-3xl border p-3 shadow-sm ${
                      selecionadas[item.id] ? 'border-red-400 ring-2 ring-red-200' : 'border-stone-200'
                    }`}
                  >
                    <label className="flex items-center gap-2.5 mb-2.5 cursor-pointer font-bold text-[#310B48] text-sm lg:text-[18px]">
                      <input
                        type="checkbox"
                        checked={!!selecionadas[item.id]}
                        onChange={(e) =>
                          setSelecionadas((prev) => ({ ...prev, [item.id]: e.target.checked }))
                        }
                        className="w-6 h-6 accent-[#E615A8] cursor-pointer"
                      />
                      Selecionar para apagar
                    </label>
                    <img
                      src={item.image}
                      alt={item.label}
                      className={`w-full rounded-2xl object-cover ${
                        item.kind === 'celular' ? 'aspect-[750/900]' : item.kind === 'produto' ? 'aspect-square' : 'aspect-[1920/600]'
                      }`}
                    />
                    <p className="font-bold text-[#310B48] mt-2.5 text-sm lg:text-[18px]">{item.label}</p>
                    <div className="flex flex-wrap gap-2 mt-2.5">
                      {item.kind !== 'produto' ? (
                        <button
                          onClick={() => usarSalvaNaLoja(item)}
                          disabled={applying}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50 text-sm lg:text-[18px]"
                        >
                          <Store className="w-5 h-5" /> Usar na loja
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setError('');
                            setCatalogoOk('');
                            setCatalogoProduto(null);
                            setCatalogoFoto({ image: item.image, precisaConverter: false });
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer text-sm lg:text-[18px]"
                        >
                          <BookOpen className="w-5 h-5" /> Usar no catálogo
                        </button>
                      )}
                      <a
                        href={item.image}
                        download={item.kind === 'produto' ? 'foto-produto.jpg' : 'banner-loja.jpg'}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#310B48] hover:bg-[#21072F] text-white font-bold cursor-pointer text-sm lg:text-[18px]"
                      >
                        <Download className="w-5 h-5" /> Baixar
                      </a>
                      <button
                        onClick={() => setConfirmandoExclusao([item.id])}
                        disabled={excluindo}
                        aria-label="Apagar essa imagem salva"
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-red-50 border-2 border-red-400 text-red-700 hover:bg-red-100 font-bold cursor-pointer disabled:opacity-50 text-sm lg:text-[18px]"
                      >
                        <Trash2 className="w-6 h-6" /> Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {applied && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold inline-flex items-center gap-2 mt-4 text-sm lg:text-[18px]">
                  <Check className="w-6 h-6" /> Banner colocado na sua loja! Veja em "Ver Vitrine da Cliente".
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
