/**
 * js/evaluation.js
 * Fase 7 — Automatic Evaluation (Precision@K, Recall@K, F1@K)
 *
 * ── Konsep Evaluasi ──────────────────────────────────────────────────────
 * Evaluasi hanya berbasis Top-K result (10 data) yang ditampilkan kepada user.
 * Tidak ada referensi ke ground truth yang lebih besar dari dataset.
 *
 * Sebuah destinasi di Top-K dianggap RELEVAN jika memenuhi SEMUA kriteria
 * yang DISEBUTKAN user:
 *   - Budget     : biaya/hari destinasi ≤ budget user (hard constraint)
 *   - Type       : tipe wisata harus cocok persis
 *   - Continent  : benua harus cocok persis
 *   - UNESCO     : hanya dicek jika user menyebut 'Yes' atau 'No'
 *   - Season     : TIDAK dipakai — KBF sudah menangani relaksasi musim
 *
 * ── Rumus ────────────────────────────────────────────────────────────────
 *   Evaluasi hanya berbasis Top-K result (10 data) yang ditampilkan.
 *   
 *   TP (True Positive)  = hasil relevan di Top-K
 *   FP (False Positive) = hasil NOT relevan di Top-K
 *   FN (False Negative) = 0 (karena hanya evaluasi Top-K saja)
 *
 *   Precision@K = TP / K
 *   Recall@K    = TP / K  (sama dengan Precision)
 *   F1@K        = 2 × Precision × Recall / (Precision + Recall)
 *
 * ── Alur pemanggilan (dari main.js) ─────────────────────────────────────
 *   const top10  = hasilFinal.slice(0, 10);
 *   const metrik = hitungEvaluasi(top10, params);
 *   tampilkanEvaluasi(metrik, AppState.modeFilter);
 *
 * ── Elemen HTML yang dibutuhkan di index.html ───────────────────────────
 *   <section id="evaluation-results" hidden></section>
 *   (Taruh setelah #hasil-rekomendasi, sebelum </main>)
 */


/* ============================================================================
   [1] GROUND TRUTH
   ============================================================================ */

/**
 * Memeriksa apakah sebuah destinasi termasuk ground truth
 * berdasarkan kriteria yang DISEBUTKAN user saja.
 *
 * @param {Object} dest   - Satu item dari AppState.datasetProses
 * @param {Object} params - Hasil parseInputNLI(): { type, season, continent, budget, unesco }
 * @returns {boolean}
 */
function adalahRelevan(dest, params) {
  // 1. Budget — hard constraint, wajib terpenuhi jika disebutkan
  if (params.budget && params.budget > 0) {
    if (dest['Avg Cost (USD/day)'] > params.budget) return false;
  }

  // 2. Tipe wisata
  if (params.type) {
    if (dest['Type'] !== params.type) return false;
  }

  // 3. Benua
  if (params.continent) {
    if (dest['Continent'] !== params.continent) return false;
  }

  // 4. UNESCO — HARD constraint (sesuai kriteria user)
  // Hanya dicek jika user menyebut 'Yes' atau 'No'; jika tidak disebut, abaikan
  if (params.unesco === 'Yes') {
    if (dest['UNESCO Site'] !== 'Yes') return false;
  } else if (params.unesco === 'No') {
    if (dest['UNESCO Site'] !== 'No') return false;
  }

  // Lolos semua kriteria yang relevan → destinasi ini termasuk ground truth
  return true;
}

/**
 * Membangun Set ID unik untuk semua destinasi di Ground Truth.
 * ID unik = "Destination Name||Country" — menghindari ambiguitas nama yang sama.
 *
 * @param {Object} params - Hasil parseInputNLI()
 * @returns {Set<string>} - Set ID unik destinasi relevan
 */
function bangunGroundTruth(params) {
  const gt = new Set();

  AppState.datasetProses.forEach(dest => {
    if (adalahRelevan(dest, params)) {
      const id = `${dest['Destination Name']}||${dest['Country']}`;
      gt.add(id);
    }
  });

  console.log(`[Evaluasi] Ground truth dibangun: ${gt.size} destinasi relevan dari ${AppState.datasetProses.length} total.`);
  return gt;
}


/* ============================================================================
   [1.5] FILTER HASIL DENGAN GROUND TRUTH
   ============================================================================ */

/**
 * Memfilter hasil rekomendasi (Top-K) hanya dengan destinasi yang ada di Ground Truth.
 * Digunakan untuk menampilkan hasil yang "truly relevant" dan evaluasi yang konsisten.
 *
 * @param {Array}  hasilFinal - Array destinasi hasil scoring (semua)
 * @param {Object} params     - Hasil parseInputNLI()
 * @returns {Array} - Array destinasi yang ada di Ground Truth (sudah tersort)
 */
function filterHasilDenganGroundTruth(hasilFinal, params) {
  const groundTruth = bangunGroundTruth(params);
  
  const hasilFiltered = hasilFinal.filter(dest => {
    const id = `${dest['Destination Name']}||${dest['Country']}`;
    return groundTruth.has(id);
  });
  
  console.log(`[Evaluasi] Hasil di-filter dengan GT: ${hasilFiltered.length} dari ${hasilFinal.length} destinasi yang relevan.`);
  return hasilFiltered;
}


/* ============================================================================
   [2] HITUNG METRIK
   ============================================================================ */

/**
 * Fungsi utama evaluasi.
 * Menghitung Precision@K, Recall, dan F1@K dari Top-K rekomendasi.
 *
 * ── Formula yang benar ──────────────────────────────────────────────
 * Precision@K = TP / K                              (dari Top-K saja)
 * Recall      = TP / (TP + FN)                      (dari SEMUA hasil rekomendasi)
 * F1@K        = 2 × Precision × Recall / (P + R)    (Harmonic mean)
 *
 * Keterangan:
 *   K = jumlah Top-K yang ditampilkan (biasanya 10)
 *   TP = destinasi di Top-K yang relevan (ada di Ground Truth)
 *   FP = destinasi di Top-K yang NOT relevan
 *   FN = destinasi yang relevan tapi ada di posisi > K (dihitung dari hasilFinal)
 *
 * @param {Array}  top10       - Array destinasi Top-10 hasil pipeline (sudah ada _finalScore)
 * @param {Array}  hasilFinal  - Array SEMUA destinasi rekomendasi (untuk hitung FN)
 * @param {Object} params      - Hasil parseInputNLI()
 * @returns {Object} Objek metrik lengkap:
 *   {
 *     precision, recall, f1,           // nilai 0.0 – 1.0
 *     precisionPersen, recallPersen,   // string "70.0"
 *     f1Persen,                        // string "53.8"
 *     tp, fp, fn, k, totalGroundTruth, // angka mentah untuk label UI
 *     detailTP                         // array nama destinasi yang TP (untuk debug)
 *   }
 */
function hitungEvaluasi(top10, hasilFinal, params) {
  const groundTruth = bangunGroundTruth(params);
  const k           = top10.length;  // biasanya 10

  // ── Hitung TP (True Positive) ──
  // Item di Top-K yang ada di ground truth
  const detailTP = [];
  const topKIds = new Set();
  top10.forEach(dest => {
    const id = `${dest['Destination Name']}||${dest['Country']}`;
    topKIds.add(id);
    if (groundTruth.has(id)) {
      detailTP.push(dest['Destination Name']);
    }
  });
  const tp = detailTP.length;

  // ── Definisi dasar ──
  // totalRelevant = semua destinasi relevan HARD MATCH di dataset (Ground Truth size)
  // tp = relevan yang masuk Top-K
  // fn = relevan yang TIDAK masuk Top-K
  const totalGroundTruth = groundTruth.size;  // semua relevan di dataset
  const fn = totalGroundTruth - tp;          // FN = GT - TP
  const fp = k - tp;                         // False Positive: hasil NOT relevan di Top-K

  // ── Hitung Metrik ──
  // Precision@K = TP / K
  const precision = k > 0 ? tp / k : 0;

  // Recall = TP / totalRelevant
  const recall = totalGroundTruth > 0 ? tp / totalGroundTruth : 0;

  // F1 = 2 × P × R / (P + R)
  const f1 = (precision + recall) > 0
    ? (2 * precision * recall) / (precision + recall)
    : 0;

  const metrik = {
    precision,
    recall,
    f1,
    precisionPersen: (precision * 100).toFixed(1),
    recallPersen:    (recall    * 100).toFixed(1),
    f1Persen:        (f1        * 100).toFixed(1),
    tp,
    fp,
    fn,
    k,
    totalGroundTruth,
    detailTP
  };

  console.log(
    `[Evaluasi] totalGroundTruth=${totalGroundTruth} | tp=${tp} | fn=${fn} | k=${k} | ` +
    `precision=${(precision*100).toFixed(1)}% | recall=${(recall*100).toFixed(1)}% | f1=${(f1*100).toFixed(1)}% | ` +
    `TP names: ${detailTP.slice(0, 5).join(', ')}${detailTP.length > 5 ? '...' : ''}`
  );

  return metrik;
}


/* ============================================================================
   [3] RENDER KE DOM
   ============================================================================ */

/**
 * Menentukan kelas warna CSS berdasarkan nilai skor (0–1).
 * Dipakai untuk mewarnai angka dan progress bar secara konsisten.
 *
 * @param {number} nilai - Skor 0.0–1.0
 * @returns {string} - Nama class CSS ('eval--baik' / 'eval--sedang' / 'eval--kurang')
 */
function kelasWarna(nilai) {
  if (nilai >= 0.8) return 'eval--baik';
  if (nilai >= 0.5) return 'eval--sedang';
  return 'eval--kurang';
}

/**
 * Membuat HTML untuk satu blok metrik (Precision / Recall / F1).
 *
 * @param {string} namaMetrik - Label tampilan, misal "Precision@10"
 * @param {number} nilai      - Nilai 0.0–1.0
 * @param {string} persen     - String persen, misal "70.0"
 * @param {string} rumus      - String rumus untuk tooltip, misal "TP ÷ K"
 * @param {string} deskripsi  - Kalimat penjelasan singkat
 * @returns {string} - HTML string blok metrik
 */
function buatBlokMetrik(namaMetrik, nilai, persen, rumus, deskripsi) {
  const kelas    = kelasWarna(nilai);
  const lebarBar = Math.min(parseFloat(persen), 100).toFixed(1);

  return `
    <div class="eval-metric-item ${namaMetrik.includes('F1') ? 'eval-metric-item--f1' : ''}">

      <div class="eval-metric-header">
        <span class="eval-metric-label">${namaMetrik}</span>
      </div>

      <div class="eval-metric-value">${persen}%</div>

      <div class="eval-metric-bar"
           role="progressbar"
           aria-valuenow="${lebarBar}"
           aria-valuemin="0"
           aria-valuemax="100"
           aria-label="${namaMetrik}: ${persen}%">
        <div class="eval-metric-fill" style="width: ${lebarBar}%"></div>
      </div>

    </div>
  `;
}

/**
 * Merender panel evaluasi ke dalam elemen #evaluation-results.
 * Dipanggil dari main.js setelah tampilkanHasil().
 *
 * @param {Object} metrik     - Hasil hitungEvaluasi()
 * @param {string} modeFilter - 'Normal' / 'Relaksasi 1' / 'Relaksasi 2' dari AppState.modeFilter
 * @param {Object} params     - Hasil parseInputNLI() (untuk debug info)
 */
function tampilkanEvaluasi(metrik, modeFilter, params = {}) {
  const el = document.getElementById('evaluation-results');
  if (!el) {
    console.warn('[Evaluasi] Elemen #evaluation-results tidak ditemukan di HTML.');
    return;
  }

  // Label ringkas mode filter untuk ditampilkan di header panel
  const labelMode = {
    'Normal':      '✓ KBF Normal',
    'Relaksasi 1': '⚠ KBF Relaksasi 1',
    'Relaksasi 2': 'ℹ KBF Relaksasi 2',
  }[modeFilter] || modeFilter;

  // Teks keterangan breakdown TP/FP/FN
  const teksBreakdown = `
    <strong>${metrik.tp}</strong> relevan (TP) + 
    <strong>${metrik.fp}</strong> tidak relevan (FP) dari 
    <strong>${metrik.k}</strong> Top-${metrik.k} | 
    <strong>${metrik.fn}</strong> relevan tapi di posisi > ${metrik.k} (FN)
  `;

  // Teks keterangan di bawah headline evaluasi
  const teksRingkas = metrik.totalGroundTruth === 0
    ? 'Tidak ada destinasi relevan di dataset yang cocok dengan kriteria Anda.'
    : `Dari <strong>${metrik.totalGroundTruth}</strong> destinasi relevan di dataset, ` +
      `sistem menemukan <strong>${metrik.tp}</strong> di antara Top-${metrik.k} rekomendasi.`;

  // Bangun blok tiga metrik
  const blokPrecision = buatBlokMetrik(
    `Precision@${metrik.k}`,
    metrik.precision,
    metrik.precisionPersen,
    `TP ÷ ${metrik.k}`,
    `${metrik.tp} dari ${metrik.k} rekomendasi cocok dengan Ground Truth.`
  );

  const blokRecall = buatBlokMetrik(
    `Recall`,
    metrik.recall,
    metrik.recallPersen,
    `TP ÷ TotalGroundTruth`,
    `${metrik.tp} dari ${metrik.totalGroundTruth} destinasi relevan di dataset berhasil ditemukan (${metrik.fn} tidak masuk Top-${metrik.k}).`
  );

  const blokF1 = buatBlokMetrik(
    `F1-Score`,
    metrik.f1,
    metrik.f1Persen,
    `2×P×R ÷ (P+R)`,
    `Harmonic mean Precision &amp; Recall — keseimbangan antara ketepatan dan kelengkapan.`
  );

  // ── DEBUG: Jelaskan criteria relevan yang digunakan ──
  let debugCriteria = [];
  if (params.type)      debugCriteria.push(`Type="${params.type}"`);
  if (params.continent) debugCriteria.push(`Continent="${params.continent}"`);
  if (params.budget)    debugCriteria.push(`Budget ≤ ${params.budget} USD/hari`);
  if (params.unesco === 'Yes') {
    debugCriteria.push(`UNESCO="Yes" (HARD match)`);
  } else if (params.unesco === 'No') {
    debugCriteria.push(`UNESCO="No" (HARD match)`);
  }
  const criteriaText = debugCriteria.length > 0 ? debugCriteria.join(' AND ') : '(tidak ada criteria)';

  // Render ke DOM
  el.innerHTML = `
    <div class="evaluation-header">
      <h3 class="evaluation-title">Evaluasi Sistem</h3>
      <span class="eval-mode-badge">${labelMode}</span>
    </div>

    <p class="evaluation-desc">${teksRingkas}</p>

    <div class="eval-metrics">
      ${blokPrecision}
      ${blokRecall}
      ${blokF1}
    </div>
  `;

  el.hidden = false;
}

/**
 * Menyembunyikan dan mengosongkan panel evaluasi.
 * Dipanggil dari tampilkanLoading() di main.js saat pencarian baru dimulai.
 */
function resetEvaluasi() {
  const el = document.getElementById('evaluation-results');
  if (el) {
    el.hidden    = true;
    el.innerHTML = '';
  }
}