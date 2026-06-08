/**
 * js/kbf.js
 * Fase 3 - Knowledge-Based Filtering (KBF).
 */

// Helper: Dapatkan musim tetangga (adjacent seasons) untuk relaksasi lebih smart
// Jangan berikan semua musim, tapi hanya musim yang mirip
function getAdjacentSeasons(season) {
  if (!season) {
    // Jika tidak ada season preference, user netral ke semua musim
    return ['Summer', 'Winter', 'Spring', 'Autumn'];
  }

  const seasonMap = {
    'Summer': ['Summer', 'Spring', 'Autumn'],    // Summer mirip Spring & Autumn
    'Winter': ['Winter', 'Autumn', 'Spring'],    // Winter mirip Autumn & Spring
    'Spring': ['Spring', 'Summer', 'Winter'],    // Spring mirip kedua
    'Autumn': ['Autumn', 'Summer', 'Winter']     // Autumn mirip kedua
  };

  return seasonMap[season] || [season];
}

function filterDestinasi(d, season, continent, cekSeason, limitBudget) {
  // Cek budget
  const lolosBudget = d['Avg Cost (USD/day)'] <= limitBudget;

  // Filter musim: support both string dan array
  // Jika array: check apakah destinasi musim ada di list musim yang dibolehkan
  let lolosSeason;
  if (!cekSeason || !season || season.length === 0) {
    lolosSeason = true; 
  } else if (Array.isArray(season)) {
    lolosSeason = season.includes(d['Best Season']); // Cek array
  } else {
    lolosSeason = d['Best Season'] === season; // Cek string
  }

  // Cek benua
  const lolosContinent = !continent || d['Continent'] === continent;

  return lolosBudget && lolosSeason && lolosContinent;
}

function jalankanKBF(kriteria) {
  let { season, continent, budget } = kriteria;

  // PENANGANAN DEFAULT: Jika user sama sekali tidak menulis angka budget, beri default $200 di sini
  if (budget === 0) {
    budget = 200;
    console.log('[KBF] Budget 0 -> Diarahkan ke default $200/hari');
  }

  // 1. Coba Mode Normal
  let hasil = AppState.datasetProses.filter(d =>
    filterDestinasi(d, season, continent, true, budget)
  );

  if (hasil.length > 0) {
    AppState.modeFilter = 'Normal';
    console.log(`[KBF] Mode Normal: ${hasil.length} data cocok.`);
    return hasil;
  }

  // 2. Relaksasi 1: Soften filter musim (gunakan adjacent seasons, bukan semua)
  console.log('[KBF] Mode Normal kosong -> Masuk Relaksasi 1 (Musim Adjacent)');
  const musimAdjacent = getAdjacentSeasons(season);
  hasil = AppState.datasetProses.filter(d =>
    filterDestinasi(d, musimAdjacent, continent, true, budget)
  );

  if (hasil.length > 0) {
    AppState.modeFilter = 'Relaksasi 1';
    console.log(`[KBF] Relaksasi 1: ${hasil.length} data cocok (musim: ${musimAdjacent.join(', ')}).`);
    return hasil;
  }

  // 3. Relaksasi 2: Soften musim lebih lagi + Toleransi budget naik 20% (bukan 10%)
  const budgetRelaks = budget * 1.2;
  console.log(`[KBF] Relaksasi 1 kosong -> Masuk Relaksasi 2 (Musim All + Budget +20%: $${budgetRelaks.toFixed(0)})`);
  hasil = AppState.datasetProses.filter(d =>
    filterDestinasi(d, undefined, continent, false, budgetRelaks)  // undefined = semua musim
  );

  AppState.modeFilter = 'Relaksasi 2';
  console.log(`[KBF] Relaksasi 2: ${hasil.length} data cocok.`);
  return hasil;
}