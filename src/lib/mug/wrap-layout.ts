// A sublimation print covers the cylindrical area opposite the mug handle.
// In Three.js CylinderGeometry, the handle at +X sits at UV u=0.25.
// Center the paper opposite it, at u=0.75, leaving a clean porcelain strip.
export function porcelainWrapLayout(printWidthCm: number, diameterCm: number, minClearanceCm = 2) {
  const circumferenceCm = Math.PI * Math.max(.1, diameterCm);
  const widestPrintableCm = Math.max(.1, circumferenceCm - Math.max(0, minClearanceCm) * 2);
  const wrappedWidthCm = Math.min(Math.max(.1, printWidthCm), widestPrintableCm);
  const coverage = wrappedWidthCm / circumferenceCm;
  return {
    coverage,
    startU: .75 - coverage / 2,
    whitePerSideCm: (circumferenceCm - wrappedWidthCm) / 2,
  };
}
