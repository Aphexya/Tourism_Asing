/**
 * js/nli.js
 * Fase 2 - Natural Language Input (NLI) Parsing.
 */

function parseInputNLI(teksKueri) {
  const teks = teksKueri.toLowerCase();

  // 1. Ekstraksi Kategori Wisata (Type)
  let type = '';
  if      (teks.includes('beach')      || teks.includes('pantai'))      type = 'Beach';
  else if (teks.includes('adventure') || teks.includes('petualangan')) type = 'Adventure';
  else if (teks.includes('nature')    || teks.includes('alam'))          type = 'Nature';
  else if (teks.includes('historical') || teks.includes('sejarah'))    type = 'Historical';
  else if (teks.includes('religious')  || teks.includes('religi'))     type = 'Religious';
  else if (teks.includes('city')       || teks.includes('kota'))        type = 'City';

  // Bug 2 FIX: Biarkan kosong jika tidak disebutkan (Jangan paksa Summer di sini)
  let season = '';
  if      (teks.includes('summer'))                         season = 'Summer';
  else if (teks.includes('winter'))                         season = 'Winter';
  else if (teks.includes('spring'))                         season = 'Spring';
  else if (teks.includes('autumn') || teks.includes('fall')) season = 'Autumn';

  // 3. Ekstraksi Wilayah Benua (Continent)
  let continent = '';
  if      (teks.includes('north america')) continent = 'North America';
  else if (teks.includes('south america')) continent = 'South America';
  else if (teks.includes('africa'))        continent = 'Africa';
  else if (teks.includes('asia'))          continent = 'Asia';
  else if (teks.includes('europe'))        continent = 'Europe';
  else if (teks.includes('oceania'))       continent = 'Oceania';

  // Bug 1 FIX: Regex kontekstual agar angka usia (misal "i am 22") tidak dikira budget
  const budgetMatch = teks.match(
    /(?:budget|cost|max|maksimal|under|up to|around|\$)\s*(?:of|is|:)?\s*\$?\s*(\d+)/i
  );
  let budget = budgetMatch ? parseInt(budgetMatch[1], 10) : 0;

  // Fallback: Ambil angka terbesar jika tidak ada kata kunci kontekstual
  if (!budget || budget < 10) {
    const semuaAngka = [...teks.matchAll(/\d+/g)].map(m => parseInt(m[0], 10));
    budget = semuaAngka.length > 0 ? Math.max(...semuaAngka) : 0;
  }

  // Jika benar-benar tidak ada angka sama sekali di ketikan user
  if (!budget || budget < 10) {
    console.warn('[NLI] Budget tidak ditemukan dalam teks.');
    budget = 0; // Biarkan 0, penanganan angka default dipindah ke KBF
  }

  // Bug 3 FIX: UNESCO sekarang punya 3 nilai ('Yes', 'No', atau '' untuk netral)
  let unesco = '';
  if (teks.includes('non-unesco') || teks.includes('not unesco') || teks.includes('no unesco')) {
    unesco = 'No';
  } else if (teks.includes('unesco')) {
    unesco = 'Yes';
  }

  console.log('[NLI] Hasil ekstraksi kriteria:', { type, season, continent, budget, unesco });
  return { type, season, continent, budget, unesco };
}