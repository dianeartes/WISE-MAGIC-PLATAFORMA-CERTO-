// A arte envolve a caneca inteira, como uma caneca sublimada de
// verdade: frente e verso, sem lado branco quando gira. A única
// folga é na área da alça, onde a arte passa atrás da alça — a alça
// cobre uma faixinha da arte onde prende no corpo. No cilindro do
// Three.js a alça (+X) está em UV u=0.25; a faixa da arte começa
// logo depois da folga da alça e dá a volta toda, e a emenda (onde
// a borda esquerda da arte encontra a direita) fica no meio da
// folga, atrás da alça — nunca no meio da frente nem do verso.
export function porcelainWrapLayout(printWidthCm: number, diameterCm: number, minClearanceCm = 2) {
  const circumferenceCm = Math.PI * Math.max(.1, diameterCm);
  const handleGapCm = Math.max(0, minClearanceCm);
  const fullWrapCm = Math.max(.1, circumferenceCm - handleGapCm);
  const wrappedWidthCm = Math.min(Math.max(.1, printWidthCm), fullWrapCm);
  const coverage = wrappedWidthCm / circumferenceCm;
  const gapU = handleGapCm / circumferenceCm;
  // Volta inteira: a faixa começa logo depois da folga da alça e
  // termina logo antes dela, então a emenda fica atrás da alça.
  // Arte menor que a volta inteira: fica centrada na frente, como
  // antes — é uma estampa de frente, não uma volta.
  const startU = wrappedWidthCm >= fullWrapCm - 0.01
    ? (0.25 + gapU / 2) % 1
    : 1 - coverage / 2;
  return {
    coverage,
    startU,
    whitePerSideCm: (circumferenceCm - wrappedWidthCm) / 2,
  };
}
