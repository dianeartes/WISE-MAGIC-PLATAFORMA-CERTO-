// A arte vai só na frente da caneca de porcelana, como uma caneca
// sublimada de verdade — nunca enrolando tudo e sumindo com a alça.
// No cilindro do Three.js a alça (+X) está em UV u=0.25; a arte fica
// centrada na frente, na costura u=0/1 (+Z), a 90° da alça: com a
// caneca de frente a arte aparece e a alça fica do lado, à direita,
// como na foto de referência — sem precisar virar a caneca de lado.
// A largura é no máximo metade da circunferência, então sempre sobra
// porcelana branca limpa atrás e ao redor da alça.
export function porcelainWrapLayout(printWidthCm: number, diameterCm: number, minClearanceCm = 2) {
  const circumferenceCm = Math.PI * Math.max(.1, diameterCm);
  const widestPrintableCm = Math.max(.1, Math.min(circumferenceCm / 2, circumferenceCm - Math.max(0, minClearanceCm) * 2));
  const wrappedWidthCm = Math.min(Math.max(.1, printWidthCm), widestPrintableCm);
  const coverage = wrappedWidthCm / circumferenceCm;
  return {
    coverage,
    startU: 1 - coverage / 2,
    whitePerSideCm: (circumferenceCm - wrappedWidthCm) / 2,
  };
}
