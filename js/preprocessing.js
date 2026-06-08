/**
 * js/preprocessing.js
 * Fase 1 - Inisialisasi & Preprocessing Dataset.
 */

// Konstanta untuk balanced weighting vector dimensions
const TYPE_WEIGHT = 0.80;    // Bobot untuk Type (6-bit)
const UNESCO_WEIGHT = 0.20;  // Bobot untuk UNESCO (2-bit)

function minMaxScale(nilai, min, max) {
  if (max === min) return 0;
  return (nilai - min) / (max - min);
}

function inisialisasiDataset() {
  console.log('[Preprocessing] Memulai scaling dan encoding dataset...');

  const setType = new Set(TOURIST_DATASET.map(d => d['Type']));
  AppState.daftarType = Array.from(setType).sort();

  const nilaiCost    = TOURIST_DATASET.map(d => d['Avg Cost (USD/day)']);
  const nilaiRating  = TOURIST_DATASET.map(d => d['Avg Rating']);
  const nilaiVisitor = TOURIST_DATASET.map(d => d['Annual Visitors (M)']);

  const minCost    = Math.min(...nilaiCost);
  const maxCost    = Math.max(...nilaiCost);
  const minRating  = Math.min(...nilaiRating);
  const maxRating  = Math.max(...nilaiRating);
  const minVisitor = Math.min(...nilaiVisitor);
  const maxVisitor = Math.max(...nilaiVisitor);

  AppState.datasetProses = TOURIST_DATASET.map(destinasi => {
    const costNorm    = minMaxScale(destinasi['Avg Cost (USD/day)'], minCost, maxCost);
    const ratingNorm  = minMaxScale(destinasi['Avg Rating'], minRating, maxRating);
    const visitorNorm = minMaxScale(destinasi['Annual Visitors (M)'], minVisitor, maxVisitor);

    // One-Hot Encoding Tipe Wisata (6-bit) dengan weighted boost
    const oheType = AppState.daftarType.map(t => (destinasi['Type'] === t ? 1 : 0) * TYPE_WEIGHT);

    // UNESCO 2-bit encoding dengan weighted boost
    const oheUnesco = (destinasi['UNESCO Site'] === 'Yes' ? [1, 0] : [0, 1])
      .map(v => v * UNESCO_WEIGHT);

    // Total panjang Vektor Fitur: 8 indeks (6 tipe weighted + 2 unesco weighted)
    // Sekarang lebih balanced: Type dominan tapi UNESCO preference tetap terdeteksi
    const vektorFitur = [...oheType, ...oheUnesco];

    return {
      ...destinasi,
      _costNorm: costNorm,
      _ratingNorm: ratingNorm,
      _visitorNorm: visitorNorm,
      _vektorFitur: vektorFitur
    };
  });

  console.log(`[Preprocessing] Selesai. ${AppState.datasetProses.length} data siap digunakan.`);
}