/**
 * js/main.js
 * Orkestrator Utama — Entry Point Aplikasi.
 * Tugas: Mengatur loading UI, tombol reset, dan menjalankan pipeline Fase 2 sampai 6.
 */

// Aktifkan tampilan loading dan kunci tombol biar tidak diklik dua kali
function tampilkanLoading() {
  document.getElementById('loading').hidden               = false;
  document.getElementById('info-filter').hidden           = true;
  document.getElementById('hasil-rekomendasi').innerHTML = '';
  document.getElementById('results-header').hidden        = true;
  document.getElementById('empty-state').hidden           = true;
  document.getElementById('evaluation-results').hidden    = true;
  document.getElementById('btn-cari').disabled            = true;
  document.getElementById('btn-reset').disabled           = true;
  
  // Reset evaluation state untuk pencarian baru
  resetEvaluasi();
}

// Sembunyikan loading dan buka kembali kunci tombol
function sembunyikanLoading() {
  document.getElementById('loading').hidden    = true;
  document.getElementById('btn-cari').disabled  = false;
  document.getElementById('btn-reset').disabled = false;
}

// Menampilkan pesan error di layar jika ada proses yang gagal
function tampilkanError(err) {
  document.getElementById('hasil-rekomendasi').innerHTML = `
    <div style="color: var(--clr-text-secondary); padding: 2rem; text-align: center; grid-column: 1 / -1;">
      <p style="margin-bottom: 0.5rem;">⚠ Terjadi kesalahan saat memproses rekomendasi. Silakan coba lagi.</p>
      <small style="color: var(--clr-text-muted); font-size: 0.8rem;">${err.message}</small>
    </div>
  `;
}

// FUNGSI UTAMA PIPELINE: Berjalan saat tombol Cari diklik atau Ctrl+Enter ditekan
function jalankanRekomendasi() {
  const elInput = document.getElementById('nli-input');
  const kueri   = elInput.value.trim();

  // Validasi: Input tidak boleh kosong
  if (!kueri) {
    elInput.focus();
    elInput.style.borderColor = 'rgba(232, 100, 80, 0.6)';
    setTimeout(() => { elInput.style.borderColor = ''; }, 2000);
    return;
  }

  tampilkanLoading();

  // Delay 100ms agar browser sempat menggambar efek animasi loading terlebih dahulu
  setTimeout(() => {
    try {
      // ===== FASE 2: Parsing Bahasa Alami (NLI / NLP) =====
      const params = parseInputNLI(kueri);

      // ===== FASE 3: Knowledge-Based Filtering (Hard Filter) =====
      const hasilKBF = jalankanKBF(params);

      // ===== FASE 4: Content-Based Filtering (Cosine Similarity) =====
      const vektorUser = bangunVektorUser(params.type, params.unesco); // <-- pastikan fungsi ini ada di cbf.js
      const hasilCBF   = jalankanCBF(hasilKBF, vektorUser);

      // ===== FASE 5: Weighted Scoring & Pengurutan Peringkat =====
      const hasilFinal = hitungWeightedScoring(hasilCBF);

      // Hitung GT size untuk counter UI (consistency dengan evaluasi)
      const gtSet = bangunGroundTruth(params);
      const gtSize = gtSet.size;

      // ===== FASE 6: Render Hasil Kartu ke Layar HTML =====
      tampilkanInfoFilter(AppState.modeFilter, params);

      // Baca opsi dropdown jumlah hasil yang ditampilkan
      const limitMode = document.getElementById('display-limit-select')?.value || 'top10';
      tampilkanHasil(hasilFinal, params, gtSize, limitMode);


      // ===== EVALUASI OTOMATIS: Hitung Precision, Recall, F1 Score =====
      const metrik = hitungEvaluasi(hasilFinal.slice(0, 10), hasilFinal, params);
      tampilkanEvaluasi(metrik, AppState.modeFilter, params);

      // Auto-scroll halus ke area hasil agar user tidak perlu scroll manual
      const elHeader = document.getElementById('results-header');
      if (!elHeader.hidden) {
        elHeader.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

    } catch (err) {
      console.error('[TourismAsing] Error pipeline:', err);
      tampilkanError(err);
    } finally {
      sembunyikanLoading();
    }
  }, 100);
}

// RESET APLIKASI: Mengembalikan UI ke kondisi awal sebelum pencarian
function resetAplikasi() {
  document.getElementById('nli-input').value = '';
  document.getElementById('hasil-rekomendasi').innerHTML = '';
  document.getElementById('info-filter').hidden           = true;
  document.getElementById('results-header').hidden        = true;
  document.getElementById('loading').hidden               = true;
  document.getElementById('empty-state').hidden           = false;
  document.getElementById('evaluation-results').hidden    = true;
  
  resetEvaluasi();
  
  AppState.modeFilter = '';
  document.getElementById('nli-input').focus();
  console.log('[TourismAsing] Aplikasi direset ke kondisi awal.');
}

// INITIAL LISTENERS: Berjalan otomatis saat halaman pertama kali selesai dimuat
document.addEventListener('DOMContentLoaded', () => {
  console.log('[TourismAsing] DOM siap. Memulai inisialisasi aplikasi...');

  // DIAGNOSTIK: Cek apakah semua fungsi sudah ter-load
  const requiredFunctions = ['inisialisasiDataset', 'parseInputNLI', 'jalankanKBF', 'bangunVektorUser', 'jalankanCBF', 'hitungWeightedScoring', 'tampilkanHasil', 'bangunGroundTruth', 'hitungEvaluasi', 'tampilkanEvaluasi', 'resetEvaluasi'];
  const missingFunctions = requiredFunctions.filter(f => typeof window[f] === 'undefined');
  
  if (missingFunctions.length > 0) {
    console.error('[TourismAsing] ⚠️ FATAL ERROR: Fungsi tidak ter-load:', missingFunctions);
    document.getElementById('hasil-rekomendasi').innerHTML = `
      <div style="color: var(--clr-text-secondary); padding: 2rem; text-align: center; grid-column: 1 / -1;">
        <p style="margin-bottom: 0.5rem;">⚠️ Gagal memuat aplikasi. File JavaScript mungkin rusak atau tidak ter-load.</p>
        <small style="color: var(--clr-text-muted);">Missing: ${missingFunctions.join(', ')}</small>
        <p style="margin-top: 1rem;"><button onclick="location.reload()" style="padding: 0.5rem 1rem; background: var(--clr-accent); color: white; border: none; border-radius: 4px; cursor: pointer;">Reload Halaman</button></p>
      </div>
    `;
    document.getElementById('empty-state').hidden = true;
    document.getElementById('btn-cari').disabled = true;
    return;
  }

  console.log('[TourismAsing] ✓ Semua fungsi ter-load dengan baik.');

  // ===== FASE 1: Preprocessing Dataset (Jalan sekali di awal) =====
  try {
    inisialisasiDataset();
    console.log('[TourismAsing] ✓ Dataset ter-inisialisasi.');
  } catch (err) {
    console.error('[TourismAsing] ⚠️ Error saat inisialisasi dataset:', err);
    document.getElementById('hasil-rekomendasi').innerHTML = `
      <div style="color: var(--clr-text-secondary); padding: 2rem; text-align: center; grid-column: 1 / -1;">
        <p>⚠️ Error: ${err.message}</p>
      </div>
    `;
    return;
  }

  // Listener tombol cari dan reset
  document.getElementById('btn-cari').addEventListener('click', jalankanRekomendasi);
  document.getElementById('btn-reset').addEventListener('click', resetAplikasi);

  // Shortcut keyboard: Ctrl + Enter di textarea langsung cari
  document.getElementById('nli-input').addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      jalankanRekomendasi();
    }
  });

  // Listener untuk tombol contoh pencarian cepat (Quick Examples)
  document.querySelectorAll('.quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const kueriContoh = btn.getAttribute('data-query');
      if (kueriContoh) {
        document.getElementById('nli-input').value = kueriContoh;
        jalankanRekomendasi();
      }
    });
  });

  console.log('[TourismAsing] ✅ Aplikasi siap digunakan.');
});