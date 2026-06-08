/**
 * js/renderer.js
 * Fase 6 - Output Rendering (DOM Manipulation).
 * Tugas: Gambar banner status KBF dan render kartu Top-10 ke layar HTML.
 */

// Fungsi untuk nampilin banner info status filter KBF (Normal / Relaksasi)
function tampilkanInfoFilter(mode, params) {
  const elInfoFilter = document.getElementById('info-filter');
  const elInfoText   = document.getElementById('info-filter-text');

  let kelasMode = '';
  let teksInfo  = '';

  if (mode === 'Normal') {
    kelasMode = 'mode-normal';
    teksInfo  = `✓ KBF Mode Normal — Destinasi dengan budget ≤ $${params.budget}/hari`
              + ` pada musim ${params.season}`
              + `${params.continent ? ' di ' + params.continent : ''}.`;

  } else if (mode === 'Relaksasi 1') {
    kelasMode = 'mode-relax1';
    teksInfo  = `⚠ KBF Relaksasi 1 — Tidak cukup data untuk musim "${params.season}".`
              + ` Filter musim dinonaktifkan; budget ≤ $${params.budget}/hari`
              + `${params.continent ? ' di ' + params.continent : ''}.`;

  } else {
    kelasMode = 'mode-relax2';
    teksInfo  = `ℹ KBF Relaksasi 2 — Data terbatas. Filter musim dinonaktifkan`
              + ` & budget dilonggarkan menjadi ≤ $${Math.round(params.budget * 1.1)}/hari (+10%)`
              + `${params.continent ? ' di ' + params.continent : ''}.`;
  }

  // Masukkan kelas CSS, teks panduan, lalu munculkan bannya
  elInfoFilter.className    = `filter-info-bar ${kelasMode}`;
  elInfoText.textContent    = teksInfo;
  elInfoFilter.hidden       = false;
}

// Fungsi pembantu untuk generate struktur HTML per kartu tempat wisata
function renderKartuDestinasi(destinasi, ranking) {
  // Konversi skor akhir hibrida (0-1) menjadi persentase kecocokan (0% - 100%)
  const persenCocok = (destinasi._finalScore * 100).toFixed(1);
  const biayaFormatted = `$${destinasi['Avg Cost (USD/day)'].toFixed(2)}`;
  const pengunjung = `${destinasi['Annual Visitors (M)'].toFixed(2)}M`;

  // Tag UNESCO cuma dibikin kalau statusnya memang 'Yes'
  const labelUnesco = destinasi['UNESCO Site'] === 'Yes'
    ? '<span class="ctag ctag--unesco">🏛 UNESCO</span>'
    : '';

  const lebarBar = Math.min(parseFloat(persenCocok), 100);

  return `
    <div class="destinasi-card" role="article" aria-label="Destinasi ${ranking}: ${destinasi['Destination Name']}">
      
      <span class="card-rank" aria-hidden="true">${String(ranking).padStart(2, '0')}</span>

      <div class="card-header">
        <h3 class="card-name">${destinasi['Destination Name']}</h3>
        <div class="card-location">
          <span>${destinasi['Country']}</span>
          <span class="card-location-sep">·</span>
          <span>${destinasi['Continent']}</span>
        </div>
      </div>

      <div class="card-tags">
        <span class="ctag ctag--type">${destinasi['Type']}</span>
        <span class="ctag ctag--season">🌤 ${destinasi['Best Season']}</span>
        ${labelUnesco}
      </div>

      <div class="card-divider"></div>

      <div class="card-stats">
        <div class="stat-item">
          <span class="stat-label">Biaya/Hari</span>
          <span class="stat-value stat-value--cost">${biayaFormatted}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">Rating</span>
          <span class="stat-value stat-value--rating">⭐ ${destinasi['Avg Rating'].toFixed(1)}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">Pengunjung/Tahun</span>
          <span class="stat-value">${pengunjung}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">Situs UNESCO</span>
          <span class="stat-value">${destinasi['UNESCO Site']}</span>
        </div>
      </div>

      <div class="card-match">
        <div class="match-header">
          <span class="match-label">Kecocokan Profil</span>
          <span class="match-percent">${persenCocok}%</span>
        </div>
        <div class="match-bar-track" role="progressbar" aria-valuenow="${lebarBar}" aria-valuemin="0" aria-valuemax="100">
          <div class="match-bar-fill" style="width: ${lebarBar}%"></div>
        </div>
      </div>

    </div>
  `;
}

// Fungsi utama Fase 6 untuk memotong data tampilkan Top-N atau Semua ke grid HTML
function tampilkanHasil(hasilTerurut, params, gtSize, limitMode = 'top10') {
  const elGrid   = document.getElementById('hasil-rekomendasi');
  const elHeader = document.getElementById('results-header');
  const elEmpty  = document.getElementById('empty-state');
  const elCount  = document.getElementById('results-count-text');

  // limitMode:
  // - 'top10' → tampil 10
  // - 'all'   → tampil semua
  const topN = limitMode === 'all' ? hasilTerurut : hasilTerurut.slice(0, 10);


  // Jika data kosong total (sangat jarang terjadi)
  if (topN.length === 0) {
    elEmpty.hidden  = false;
    elHeader.hidden = true;
    elGrid.innerHTML = '';
    return;
  }


  elEmpty.hidden  = true;
  elHeader.hidden = false;

  const typeLabel = params.type || 'semua tipe';
  // Jika gtSize disediakan, gunakan itu; otherwise gunakan hasilTerurut.length (backward compat)
  const totalRelevant = gtSize !== undefined ? gtSize : hasilTerurut.length;

  const labelLimit = limitMode === 'all' ? 'semua' : 'Top 10';
  elCount.textContent = `Menampilkan ${topN.length} (${labelLimit}) dari ${totalRelevant} destinasi relevan — ${typeLabel}`;

  // Menggabungkan seluruh markup string html kartu jadi satu lalu dimasukkan ke DOM grid
  elGrid.innerHTML = topN
    .map((dest, idx) => renderKartuDestinasi(dest, idx + 1))
    .join('');

  console.log(`[Renderer] ${topN.length} kartu berhasil dirender ke layar (mode=${limitMode}).`);
}

