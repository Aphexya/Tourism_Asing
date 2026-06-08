/**
 * js/cbf.js
 * Fase 4 - Content-Based Filtering (CBF).
 * 
 */

function bangunVektorUser(type, unesco) {
  // Jika kueri type kosong, setel semua menjadi 1 (user netral terhadap semua tipe)
  const oheTypeUser = AppState.daftarType.map(t =>
    (type ? (type === t ? 1 : 0) : 1) * TYPE_WEIGHT
  );

  // Kecocokan untuk status UNESCO Site: Yes, No, atau kosong (netral)
  let oheUnescoUser;
  if (unesco === 'Yes')     oheUnescoUser = [1, 0];
  else if (unesco === 'No') oheUnescoUser = [0, 1];
  else                      oheUnescoUser = [1, 1]; //Netral
  
  oheUnescoUser = oheUnescoUser.map(v => v * UNESCO_WEIGHT);

  // Vektor user dengan same weighting seperti preprocessing → fair cosine similarity
  return [...oheTypeUser, ...oheUnescoUser];
}

function hitungCosineSimilarity(vektorA, vektorB) {
  const panjang = Math.min(vektorA.length, vektorB.length);

  let dotProduct = 0;
  for (let i = 0; i < panjang; i++) {
    dotProduct += vektorA[i] * vektorB[i];
  }

  let normA = 0;
  for (let i = 0; i < panjang; i++) {
    normA += vektorA[i] * vektorA[i];
  }
  normA = Math.sqrt(normA);

  let normB = 0;
  for (let i = 0; i < panjang; i++) {
    normB += vektorB[i] * vektorB[i];
  }
  normB = Math.sqrt(normB);

  if (normA === 0 || normB === 0) return 0;

  return dotProduct / (normA * normB);
}

function jalankanCBF(hasilKBF, vektorUser) {
  console.log(`[CBF] Menghitung Cosine Similarity untuk ${hasilKBF.length} destinasi...`);

  const hasil = hasilKBF.map(destinasi => {
    const skorCBF = hitungCosineSimilarity(vektorUser, destinasi._vektorFitur);
    return {
      ...destinasi,
      _skorCBF: skorCBF
    };
  });

  console.log('[CBF] Perhitungan selesai.');
  return hasil;
}