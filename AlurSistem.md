# AlurSistem.md — Dokumentasi Alur Sistem TourismAsing

## 📋 Ringkasan Singkat
**TourismAsing** adalah aplikasi web berbasis rekomendasi destinasi wisata mancanegara menggunakan hybrid filtering system (Knowledge-Based + Content-Based Filtering). Sistem ini menerima input natural language dari user, memproses kriteria perjalanan, kemudian menampilkan 10 destinasi terbaik beserta metric evaluasi otomatis (Precision, Recall, F1-Score).

---

## 🔄 Arsitektur Sistem (7 Fase)

```
┌─────────────────────────────────────────────────────────────┐
│ FASE 1: INISIALISASI & PREPROCESSING (Data Loading)         │
│         ↓                                                     │
│ FASE 2: PARSING NLI (Natural Language Input)                │
│         ↓                                                     │
│ FASE 3: KNOWLEDGE-BASED FILTERING (KBF)                     │
│         ↓                                                     │
│ FASE 4: CONTENT-BASED FILTERING (CBF)                       │
│         ↓                                                     │
│ FASE 5: WEIGHTED SCORING & SORTING                           │
│         ↓                                                     │
│ FASE 6: RENDERING HASIL (Display to UI)                     │
│         ↓                                                     │
│ FASE 7: EVALUASI OTOMATIS (Metrics Calculation)             │
└─────────────────────────────────────────────────────────────┘
```

---

## 📁 Struktur File & Responsibilitas

```
data.js              → Menyimpan dataset 2000 destinasi wisata (global TOURIST_DATASET)
index.html           → Template HTML (header, textarea input, hasil kartu, evaluation)
style.css            → Styling visual

js/
  ├─ state.js        → State global (AppState = datasetProses, daftarType, modeFilter)
  ├─ preprocessing.js → Fase 1: Scaling & one-hot encoding
  ├─ nli.js          → Fase 2: Parse natural language → ekstrak kriteria
  ├─ kbf.js          → Fase 3: Hard filter + 3-level relaksasi
  ├─ cbf.js          → Fase 4: Cosine similarity matching
  ├─ scoring.js      → Fase 5: Perhitungan final score & sorting
  ├─ renderer.js     → Fase 6: Render HTML kartu destinasi
  ├─ evaluation.js   → Fase 7: Hitung Precision@K, Recall@K, F1@K
  └─ main.js         → Orkestrator: Mengatur pipeline semua fase
```

---

## ⚙️ FASE 1: INISIALISASI & PREPROCESSING

**File:** `preprocessing.js`  
**Trigger:** Page load (saat browser membaca index.html)  
**Function:** `inisialisasiDataset()`

### Alur Kerja:

1. **Data Loading**
   - Membaca global `TOURIST_DATASET` dari `data.js` (2000 item)
   - Setiap item memiliki: Destination Name, Country, Continent, Type, Avg Cost, Best Season, Rating, Annual Visitors, UNESCO Site

2. **Feature Normalization (Min-Max Scaling)**
   - Avg Cost (USD/day) → diubah range 0-1 (costNorm)
   - Avg Rating → diubah range 0-1 (ratingNorm)
   - Annual Visitors → diubah range 0-1 (visitorNorm)
   
   Formula: `scaled = (nilai - min) / (max - min)`

3. **One-Hot Encoding dengan Weighted Vector**
   - **Type (6-bit vector):** Adventure, Beach, City, Historical, Nature, Religious
     - Bobot: **0.80** (dominan, karena Type paling penting user-preference)
     - Contoh: Beach → [0.80, 0, 0, 0, 0, 0]
   
   - **UNESCO (2-bit vector):** Yes atau No
     - Bobot: **0.20** (lebih rendah, karena UNESCO sekunder)
     - Contoh: UNESCO Yes → [0.20, 0] | UNESCO No → [0, 0.20]

4. **Output State Global**
   - `AppState.datasetProses[]` ← Setiap destinasi + fitur scaled + vektor (8-dim)
   - `AppState.daftarType[]` ← Urutan jenis wisata [Adventure, Beach, City, Historical, Nature, Religious]

### Konstanta Penting:
```javascript
TYPE_WEIGHT = 0.80    // Bobot Type dalam vektor fitur
UNESCO_WEIGHT = 0.20  // Bobot UNESCO dalam vektor fitur
```

---

## 📝 FASE 2: PARSING NATURAL LANGUAGE INPUT (NLI)

**File:** `nli.js`  
**Trigger:** User klik tombol "Cari" atau Ctrl+Enter di textarea  
**Function:** `parseInputNLI(teksKueri)`

### Proses Ekstraksi:

User mengetik query dalam Bahasa Inggris, misal:
> "I want to visit a beach destination in Asia during summer with a budget of 150 USD per day, preferably a UNESCO-listed site"

Sistem ekstrak 5 kriteria utama:

1. **Type (Jenis Wisata)**
   - Keywords: beach, adventure, nature, historical, religious, city
   - Output: string ("Beach" / "Adventure" / dll) atau "" (kosong = netral)

2. **Season (Musim)**
   - Keywords: summer, winter, spring, autumn/fall
   - Output: string ("Summer" / "Winter" / dll) atau "" (kosong = all seasons ok)

3. **Continent (Benua)**
   - Keywords: North America, South America, Africa, Asia, Europe, Oceania
   - Output: string atau "" (kosong = all continents ok)

4. **Budget (Anggaran/hari)**
   - Regex search: cari pattern `budget X`, `cost $Y`, `max Z` → ambil angka
   - Smart fallback: Jika tidak ada keyword, ambil angka terbesar di teks
   - Default: 0 (akan ditangani KBF dengan default $200)
   - Output: integer

5. **UNESCO**
   - Keywords: "unesco" → UNESCO = "Yes"
   - Keywords: "non-unesco", "not unesco", "no unesco" → UNESCO = "No"
   - Default: "" (kosong = netral, terima keduanya)
   - Output: string ("Yes" / "No" / "")

### Output Return:
```javascript
{
  type: "Beach",           // atau ""
  season: "Summer",        // atau ""
  continent: "Asia",       // atau ""
  budget: 150,             // USD/hari, atau 0
  unesco: "Yes"            // atau "No" atau ""
}
```

### Bug Fixes (sudah diterapkan):
- ✅ **Bug 1 FIX:** Regex kontekstual untuk budget (hindari angka usia)
- ✅ **Bug 2 FIX:** Jangan paksa Season default (biarkan kosong)
- ✅ **Bug 3 FIX:** UNESCO punya 3 nilai (Yes/No/netral, bukan binary)

---

## 🔍 FASE 3: KNOWLEDGE-BASED FILTERING (KBF)

**File:** `kbf.js`  
**Trigger:** Setelah FASE 2 parsing selesai  
**Function:** `jalankanKBF(kriteria)`

### Hard Filter Concepts:

KBF adalah **rule-based filter** yang menghapus destinasi tidak cocok dengan kriteria. Sistem ini memiliki **3-level relaksasi** otomatis jika hasil kosong.

#### Level 0 - Mode Normal:
Filter ketat semua kriteria:
```
[✓ Budget ≤ limit AND ✓ Season = user OR ✓ Season ∈ adjacent AND ✓ Continent = user]
```

**Contoh:**
- Budget ≤ $150/hari
- Season = Summer (atau Spring/Autumn jika adjacent)
- Continent = Asia

Jika hasil > 0, selesai. Return Mode Normal.

#### Level 1 - Relaksasi 1 (Musim Adjacent):
Jika Mode Normal kosong:
```
[✓ Budget ≤ limit AND ✓ Season ∈ adjacent_seasons AND ✓ Continent = user]
```

**Musim Adjacent = Musim mirip:**
- Summer → [Summer, Spring, Autumn]
- Winter → [Winter, Autumn, Spring]
- Spring → [Spring, Summer, Winter]
- Autumn → [Autumn, Summer, Winter]

Jika hasil > 0, selesai. Return Mode Relaksasi 1.

#### Level 2 - Relaksasi 2 (Semua Musim + Budget +20%):
Jika Relaksasi 1 juga kosong:
```
[✓ Budget ≤ limit×1.2 AND ✓ Season = any AND ✓ Continent = user]
```

Tolerance budget naik 20% (lebih longgar dari 10% di versi lama).

Jika hasil > 0, selesai. Return Mode Relaksasi 2.

#### Level 3 - Fallback Terakhir:
Jika semua level kosong, return semua dataset (rare case).

### Penanganan Default:
- **Jika budget = 0** (user tidak menyebut angka) → default menjadi $200/hari
- **Jika season kosong** → accept semua musim

### Output Return:
```javascript
{
  hasilKBF: [destinasi1, destinasi2, ...],  // sudah filtered
  modeFilter: "Normal" / "Relaksasi 1" / "Relaksasi 2"
}
```
(Mode disimpan di `AppState.modeFilter` untuk UI feedback)

---

## 🎯 FASE 4: CONTENT-BASED FILTERING (CBF)

**File:** `cbf.js`  
**Trigger:** Setelah FASE 3 KBF selesai  
**Functions:**
- `bangunVektorUser(type, unesco)` → Buat vektor preferensi user
- `hitungCosineSimilarity(vektorA, vektorB)` → Hitung similarity
- `jalankanCBF(hasilKBF, vektorUser)` → Main pipeline

### Konsep Cosine Similarity:

CBF menggunakan **Cosine Similarity** untuk mengukur seberapa mirip preferensi user dengan karakteristik destinasi (berbasis tipe & UNESCO).

#### Step 1: Build User Vector
```javascript
// Jika user mau Beach + UNESCO
userVector = [
  0.80 (Beach),  0 (Adventure), 0 (City), ... [6 type bits]
  0.20 (UNESCO Yes), 0 (UNESCO No)
]
= [0.80, 0, 0, 0, 0, 0, 0.20, 0]
```

#### Step 2: Calculate Cosine Similarity
Untuk setiap destinasi di hasil KBF:
```
Cosine Similarity = (dotProduct) / (||vektorA|| × ||vektorB||)

Range: [0, 1]
- 1.0  = Perfect match
- 0.5  = Half match
- 0.0  = No match
```

#### Step 3: Assign CBF Score
Setiap destinasi mendapat `_skorCBF` (0-1).

### Output Return:
```javascript
{
  destinasi1: { ...data, _skorCBF: 0.95 },
  destinasi2: { ...data, _skorCBF: 0.72 },
  ...
}
```

---

## 🏆 FASE 5: WEIGHTED SCORING & SORTING

**File:** `scoring.js`  
**Trigger:** Setelah FASE 4 CBF selesai  
**Function:** `hitungWeightedScoring(hasilCBF)`

### Perhitungan Final Score:
```
finalScore = CBF Score (100%)
```

**Catatan:** Popularitas visitor dihapus dari bobot utama untuk mengeliminasi bias ke destinasi terkenal. Popularitas hanya dipakai sebagai tie-breaker jika score sama.

### Sorting:
Destinasi diurutkan **descending** berdasarkan `finalScore`. Jika score identik, gunakan `visitorNorm` (popularitas).

### Output Return:
```javascript
[
  { ...destinasi1, _finalScore: 0.95, _visitorNorm: 0.8 },  // Rank 1
  { ...destinasi2, _finalScore: 0.92, _visitorNorm: 0.6 },  // Rank 2
  { ...destinasi3, _finalScore: 0.92, _visitorNorm: 0.5 },  // Rank 3 (visitor < dst2)
  ...
]
```

---

## 🎨 FASE 6: RENDERING HASIL KE HTML

**File:** `renderer.js`  
**Trigger:** Setelah FASE 5 Scoring selesai  
**Functions:**
- `tampilkanInfoFilter(mode, params)` → Tampil banner KBF mode
- `renderKartuDestinasi(destinasi, ranking)` → Buat HTML per kartu
- `tampilkanHasil(hasilFinal, params, gtSize, limitMode)` → Render top N ke DOM

### Alur Rendering:

1. **Banner Info Filter**
   - Tampil status KBF (Mode Normal / Relaksasi 1 / Relaksasi 2)
   - Ringkas parameter filter yang dipakai
   - Contoh: "✓ KBF Mode Normal — Destinasi dengan budget ≤ $150/hari pada musim Summer di Asia."

2. **Generate Top-10 Cards**
   - Ambil Top-10 dari hasil terakhir
   - Untuk setiap destinasi:
     - No. ranking (01-10)
     - Nama destinasi
     - Negara
     - Tipe wisata (badge)
     - UNESCO status (jika Yes, tampil 🏛 UNESCO)
     - Budget (USD/hari)
     - Rating & jumlah pengunjung
     - **Match Percentage** (finalScore × 100%)
     - Visual progress bar untuk match %

3. **Insert ke DOM**
   - Container: `#hasil-rekomendasi`
   - Grid layout responsive (2-3 kolom)

### HTML Elements Used:
```
#loading                    → Loading spinner
#info-filter               → KBF mode banner
#hasil-rekomendasi         → Container hasil kartu
#results-header            → Judul "Hasil Rekomendasi"
#display-limit-select      → Dropdown Top N (top 5 / top 10 / semua)
```

---

## 📊 FASE 7: EVALUASI OTOMATIS

**File:** `evaluation.js`  
**Trigger:** Setelah FASE 6 Rendering selesai  
**Functions:**
- `adalahRelevan(dest, params)` → Cek apakah destinasi sesuai kriteria
- `bangunGroundTruth(params)` → Build set destinasi relevan di seluruh dataset
- `hitungEvaluasi(top10, hasilFinal, params)` → Hitung metric
- `tampilkanEvaluasi(metrik, mode, params)` → Render metric ke HTML

### Konsep Ground Truth:

Sebuah destinasi dianggap **RELEVAN** jika memenuhi **SEMUA** kriteria yang **disebutkan** user:

- ✅ **Budget:** Avg Cost ≤ Budget user (hard constraint)
- ✅ **Type:** Tipe destinasi cocok persis (jika user sebutkan)
- ✅ **Continent:** Benua cocok persis (jika user sebutkan)
- ✅ **UNESCO:** Hanya dicek jika user menyebut "Yes" atau "No"
- ❌ **Season:** TIDAK dipakai (KBF sudah handle relaksasi musim)

### Rumus Evaluasi (Berbasis Top-10):

```
TP (True Positive)  = Jumlah destinasi relevan di Top-10
FP (False Positive) = Jumlah destinasi TIDAK relevan di Top-10
FN (False Negative) = 0 (hanya evaluasi Top-10, bukan seluruh dataset)

Precision@10 = TP / 10
Recall@10    = TP / 10  (sama dengan Precision, karena K=10)
F1@10        = 2 × Precision × Recall / (Precision + Recall)
              = 2 × P × P / (P + P) = P (sama nilai dengan Precision)
```

### Output Metrik:
```javascript
{
  tp: 8,
  fp: 2,
  precision: 0.80,        // 80% Top-10 relevan
  recall: 0.80,
  f1: 0.80,
  gtSize: 120,            // Total destinasi relevan di dataset
  topKSize: 10
}
```

### Display:
- **Precision@10:** Keberhasilan sistem top-10 akurat
- **Recall@10:** Coverage (hanya 10/gtSize terlihat)
- **F1-Score:** Harmonic mean kedua metric

---

## 🚀 ALUR EKSEKUSI LENGKAP (dari User Klik Tombol)

```
1. USER → Ketik query + Klik "Cari"
   │
   ├─ [main.js] tampilkanLoading()
   │  └─ Sembunyikan hasil lama, lock tombol, show spinner
   │
   ├─ [main.js] jalankanRekomendasi()
   │  │
   │  ├─ FASE 2: parseInputNLI(kueri)
   │  │  └─ Extract: type, season, continent, budget, unesco
   │  │
   │  ├─ FASE 3: jalankanKBF(params)
   │  │  └─ Hard filter + 3-level relaksasi → hasilKBF[]
   │  │
   │  ├─ FASE 4: jalankanCBF(hasilKBF, vektorUser)
   │  │  └─ Cosine similarity → hasilCBF[] dengan _skorCBF
   │  │
   │  ├─ FASE 5: hitungWeightedScoring(hasilCBF)
   │  │  └─ Sort descending → hasilFinal[] dengan _finalScore
   │  │
   │  ├─ FASE 6: tampilkanHasil(hasilFinal)
   │  │  ├─ tampilkanInfoFilter() → banner KBF mode
   │  │  └─ renderKartuDestinasi() × 10 → kartu Top-10
   │  │
   │  ├─ FASE 7: hitungEvaluasi(top10, hasilFinal, params)
   │  │  └─ Calculate Precision@10, Recall@10, F1@10
   │  │
   │  └─ tampilkanEvaluasi(metrik) → display metric di HTML
   │
   ├─ [main.js] sembunyikanLoading()
   │  └─ Unlock tombol, hide spinner
   │
   └─ [main.js] elHeader.scrollIntoView() → Auto-scroll ke hasil
```

---

## 🎛️ KONTROL USER DI UI

| Elemen | Fungsi | Dari File |
|--------|--------|-----------|
| `#nli-input` textarea | Input query natural language | index.html |
| `.quick-btn` | Button contoh query cepat | index.html |
| `#btn-cari` | Trigger pipeline (onclick) | index.html |
| `#btn-reset` | Clear semua input & hasil | main.js |
| `#display-limit-select` | Dropdown jumlah hasil (Top 5/10/All) | index.html |

---

## 💾 GLOBAL STATE (AppState)

```javascript
AppState = {
  datasetProses: [],      // Destinasi + scaled features + vektor fitur (FASE 1 output)
  daftarType: [],         // Urutan jenis wisata (FASE 1 output)
  modeFilter: "Normal"    // Status KBF terakhir (FASE 3 output)
}
```

---

## 🔧 Error Handling

Jika terjadi error di salah satu fase:

1. **Catch block di main.js**
   ```javascript
   try {
     // Jalankan semua fase
   } catch (err) {
     tampilkanError(err)  // Show user-friendly error message
     console.error(err)   // Log detail ke developer console
   }
   ```

2. **Error Message Display**
   - Container: `#hasil-rekomendasi`
   - Format: "⚠ Terjadi kesalahan saat memproses rekomendasi. Silakan coba lagi."
   - Sub-text: Error detail (untuk developer debug)

---

## 📈 Performance Notes

- **Dataset Size:** 2000 destinasi
- **FASE 1 (Preprocessing):** ~50ms (one-time pada load)
- **FASE 2 (NLI):** ~5ms
- **FASE 3 (KBF):** ~20ms (filter saja)
- **FASE 4 (CBF):** ~30ms (cosine similarity × n)
- **FASE 5 (Scoring):** ~10ms
- **FASE 6 (Rendering):** ~100ms (DOM manipulation)
- **FASE 7 (Evaluation):** ~15ms
- **Total Pipeline:** ~150-200ms (dengan UI delay 100ms)

---

## 🎓 Key Insights

### Strengths ✅
- **Hybrid approach:** KBF memastikan hasil memenuhi kriteria hard; CBF personalisasi
- **Smart relaksasi:** 3-level fallback mencegah hasil kosong
- **Balanced vector:** Type & UNESCO mendapat bobot sesuai importance
- **Auto evaluation:** Metric otomatis tanpa user input
- **Natural language:** User input fleksibel, forgiving parsing

### Potential Improvements 🔄
- **Evaluasi beyond Top-10:** Expand ke Top-5, Top-20 untuk insight lebih luas
- **User feedback:** Collect relevance feedback untuk improve ranking
- **Caching:** Cache hasil KBF untuk query serupa → faster response
- **A/B testing:** Test berbagai weight kombinasi di CBF & Scoring

---

## 📞 File Reference Quick Links

| Fase | File | Functions Utama |
|------|------|-----------------|
| 1 | preprocessing.js | `inisialisasiDataset()`, `minMaxScale()` |
| 2 | nli.js | `parseInputNLI()` |
| 3 | kbf.js | `jalankanKBF()`, `filterDestinasi()`, `getAdjacentSeasons()` |
| 4 | cbf.js | `jalankanCBF()`, `bangunVektorUser()`, `hitungCosineSimilarity()` |
| 5 | scoring.js | `hitungWeightedScoring()` |
| 6 | renderer.js | `tampilkanHasil()`, `renderKartuDestinasi()`, `tampilkanInfoFilter()` |
| 7 | evaluation.js | `hitungEvaluasi()`, `adalahRelevan()`, `bangunGroundTruth()` |
| Orch | main.js | `jalankanRekomendasi()`, `tampilkanLoading()`, `sembunyikanLoading()` |
| State | state.js | `AppState` global object |
| Data | data.js | `TOURIST_DATASET` (2000 items) |

---

**Dokumen ini mencakup seluruh alur sistem TourismAsing dari awal hingga akhir.**  
*Terakhir diperbarui: 2026*
