/**
 * js/scoring.js
 * Fase 5 - Weighted Scoring & Sorting.
 * Tugas: Gabungkan skor CBF + Popularitas, lalu urutkan dari yang tertinggi.
 */

// Fungsi utama Fase 5 untuk menghitung nilai akhir hibrida
function hitungWeightedScoring(hasilCBF) {
  console.log(`[Scoring] Menghitung Final Score untuk ${hasilCBF.length} destinasi...`);

  // 1. Hitung Final Score tiap data dengan rumus: 100% CBF (Pure Content-Based)
  // Perubahan: Menghilangkan bobot popularitas 30% untuk mengeliminasi bias ke destinasi populer
  const denganFinalScore = hasilCBF.map(destinasi => {
    const finalScore = destinasi._skorCBF; // ← Pure personalization, no bias

    return {
      ...destinasi,
      _finalScore: finalScore
    };
  });

  // 2. Urutkan data secara Descending (skor tertinggi otomatis jadi Rank 1)
  denganFinalScore.sort((a, b) => {
    if (b._finalScore === a._finalScore) {
      return b._visitorNorm - a._visitorNorm; // visitorNorm terpakai secara elegan!
    }
    return b._finalScore - a._finalScore;
  });

  // Log 3 besar ke konsol untuk cek cepat saat debugging
  console.log('[Scoring] Top 3 Final Score:',
    denganFinalScore.slice(0, 3).map(d => ({
      nama: d['Destination Name'],
      cbf: d._skorCBF.toFixed(4),
      final: d._finalScore.toFixed(4)
    }))
  );

  return denganFinalScore;
}