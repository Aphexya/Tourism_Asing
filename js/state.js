/**
 * js/state.js
 * State Global - Tempat simpan data bersama antar-file.
 */

// Membuat objek kosong AppState di memori global
const AppState = {
  // Menampung dataset yang sudah di-scaling & one-hot encoding
  datasetProses: [],

  // Menyimpan list tipe wisata
  daftarType: [],

  // Status KBF terakhir: 'Normal', 'Relaksasi 1', atau 'Relaksasi 2'
  modeFilter: ''
};

/** 
  daftarType: [
    "Adventure",
    "Beach",
    "City",
    "Historical",
    "Nature",
    "Religious"
  ]
*/