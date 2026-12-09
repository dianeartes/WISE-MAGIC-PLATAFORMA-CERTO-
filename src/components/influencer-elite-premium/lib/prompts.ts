export const RATIOS = [
  { id: "1:1", label: "Feed 1:1" },
  { id: "4:5", label: "Retrato 4:5" },
  { id: "9:16", label: "Story 9:16" },
  { id: "16:9", label: "Wide 16:9" },
] as const;

const ANGLES = [
  "plano médio, câmera na altura dos olhos",
  "corpo inteiro, leve contra-plongée",
  "close editorial, foco no rosto e no produto",
  "plano americano, composição assimétrica",
];

export function getModelInstruction(
  scene: string,
  variation: string,
  index: number,
  hasProduct: boolean,
  isTextOnly: boolean,
  ratio: string,
  hasScene = false,
) {
  const angle = ANGLES[index % ANGLES.length];

  return [
    "FOTOGRAFIA EDITORIAL DE MODA ULTRA-REALISTA, qualidade 8K, luz natural cinematográfica, pele com textura real, sem aparência de IA.",
    isTextOnly
      ? "Crie uma influenciadora digital fictícia, carismática e fotogênica."
      : [
          "REGRA ABSOLUTA: use a PRIMEIRA imagem como referência EXCLUSIVA da pessoa.",
          "MANTENHA IDÊNTICOS: rosto, traços, olhos, óculos, sorriso, tom de pele, cabelo (mesmo corte, cor e volume),",
          "corpo e proporções, E A MESMA ROUPA da foto (mesma peça, mesma cor, mesma estampa, mesmo tecido, mesmos detalhes),",
          "além de acessórios, maquiagem e cenário.",
          "PROIBIDO: trocar ou redesenhar a roupa, mudar cor de peça, mudar penteado, emagrecer/engordar, rejuvenescer ou alterar o rosto.",
        ].join(" "),
    hasProduct
      ? [
          "A SEGUNDA imagem é o PRODUTO e deve ser REPRODUZIDA PIXEL A PIXEL nas mãos da modelo:",
          "mesmo formato, mesmas cores, mesma estampa, mesmo logotipo e textos, mesmos zíperes, ferragens, costuras e alças.",
          "PROIBIDO inventar, adicionar ou remover alças, fivelas, bolsos, etiquetas ou qualquer detalhe que não exista na foto do produto.",
          "PROIBIDO mudar o tamanho, a proporção ou o ângulo do desenho da estampa.",
          "A ÚNICA alteração permitida na cena é a modelo segurar/apresentar esse produto de forma natural.",
        ].join(" ")
      : "",
    hasScene
      ? "A ÚLTIMA imagem enviada é a REFERÊNCIA DE CENÁRIO: reproduza o mesmo ambiente, mobiliário, cores, textura de parede/piso, iluminação e clima dessa foto, apenas inserindo a modelo naturalmente na cena."
      : "",
    `CENÁRIO / BRIEFING: ${scene}.`,

    variation ? `DIREÇÃO EXTRA: ${variation}.` : "",
    `ENQUADRAMENTO: ${angle}. Proporção da imagem ${ratio}.`,
    "Sem marcas d'água, sem texto sobreposto, sem distorções nas mãos e nos dedos.",
  ]
    .filter(Boolean)
    .join(" ");
}

export function getEditInstruction(editPrompt: string) {
  return `Edite a imagem enviada aplicando OBRIGATORIAMENTE esta alteração solicitada: "${editPrompt}".

REGRAS:
1. A alteração pedida DEVE aparecer claramente no resultado. Se o pedido for trocar a roupa, troque de fato a roupa (corte, cor, tecido) mantendo o corpo e a pose.
2. NÃO altere o rosto, o cabelo nem a identidade da modelo.
3. NÃO altere o produto que ela segura (formato, cor, estampa, ferragens) — mantenha idêntico.
4. Mantenha o resto da cena, iluminação e enquadramento.
5. Resultado fotorrealista, alta resolução, sem texto ou marca d'água.

Retorne a imagem editada com a mudança visível.`;
}
