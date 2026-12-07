<p align="center"><a href="https://laravel.com" target="_blank"><img src="https://raw.githubusercontent.com/laravel/art/master/logo-lockup/5%20SVG/2%20CMYK/1%20Full%20Color/laravel-logolockup-cmyk-red.svg" width="400" alt="Laravel Logo"></a></p>

<p align="center">
<img src="https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white" alt="Laravel 13">
<img src="https://img.shields.io/badge/PHP-8.3%2B-777BB4?logo=php&logoColor=white" alt="PHP 8.3+">
<img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19">
<img src="https://img.shields.io/badge/Inertia.js-3-9553E9" alt="Inertia.js 3">
<img src="https://img.shields.io/badge/License-MIT-green" alt="License MIT">
</p>

# SPK Prioritas Wilayah Mitigasi Banjir Sulawesi Selatan

Sistem Pendukung Keputusan (SPK) berbasis web untuk menentukan **prioritas wilayah mitigasi risiko banjir** pada kabupaten/kota di Provinsi Sulawesi Selatan menggunakan metode **hybrid AHP-TOPSIS berbasis data terbuka**.

Aplikasi ini adalah implementasi dari artikel:

> **Sistem Pendukung Keputusan Prioritas Wilayah untuk Mitigasi Risiko Banjir Menggunakan Metode AHP-TOPSIS Berbasis Data Terbuka**
> Muhammad Riyadhy Al-Haadiy, Shaquille Rashaun Sahl Tamrin, Yunita Muthmainnah Ibrahim
> Teknik Komputer, Fakultas Teknik, Universitas Negeri Makassar

🌐 **Demo:** [https://spkmitigasibanjirsulsel.fun](https://spkmitigasibanjirsulsel.fun)

## Tentang Proyek

Belum tersedia mekanisme yang sistematis dan terukur untuk menentukan kabupaten/kota prioritas mitigasi banjir, padahal anggaran dan sumber daya pemerintah daerah terbatas. DIBI BNPB mencatat **349 kejadian banjir** di Sulawesi Selatan sejak Januari 2021 hingga Juni 2026. Pada tahun 2025 saja tercatat **53 kejadian di 16 kabupaten/kota** dengan **16.198 rumah terendam**.

SPK ini menggabungkan dua metode:

- **AHP (Analytical Hierarchy Process)**: menentukan bobot lima kriteria melalui matriks perbandingan berpasangan (skala Saaty 1–9) dan menguji konsistensinya dengan *Consistency Ratio* (CR).
- **TOPSIS (Technique for Order Preference by Similarity to Ideal Solution)**: memeringkat alternatif berdasarkan kedekatan terhadap solusi ideal positif dan negatif.

Bobot AHP yang teruji konsistensinya mencegah satu kriteria yang nilainya timpang mendominasi hasil TOPSIS.

## Fitur

- **Halaman pembuka**: ringkasan proyek, metode, sumber data, dan hasil analisis.
- **Dashboard peta dan peringkat**: peta tematik (Leaflet) dan daftar peringkat prioritas per tahun, lengkap dengan nilai C1–C5 dan alasan prioritas setiap wilayah.
- **Halaman data**: unggah CSV DIBI BNPB (digabung dengan data lama), input kejadian manual, pengambilan curah hujan otomatis dari API NASA POWER, dan pengisian jumlah penduduk dari data BPS.
- **Rincian perhitungan bertahap**: seluruh tahap AHP (Tahap 1–8) dan TOPSIS (Tahap 1–13) dapat dibuka satu per satu atau dihitung sekaligus, lengkap dengan rumus dan contoh perhitungan.
- **Perbandingan berpasangan interaktif**: pengguna dapat mengubah nilai perbandingan untuk melihat pengaruhnya terhadap bobot, CR, dan peringkat. Matriks dengan **CR > 0,1 ditolak** dan harus diperbaiki sebelum lanjut ke TOPSIS.

## Sumber Data

| Data | Sumber |
| --- | --- |
| Kejadian dan dampak banjir | [Geoportal DIBI BNPB](https://gis.bnpb.go.id/databencana/tabel/pencarian.php) |
| Curah hujan harian saat kejadian | [NASA POWER](https://power.larc.nasa.gov/) |
| Jumlah penduduk 2025 | [BPS Provinsi Sulawesi Selatan](https://sulsel.bps.go.id/id/statistics-table/2/ODMjMg==/jumlah-penduduk-menurut-kabupaten-kota) |

Dataset bawaan tersimpan di `database/data/banjir_sulawesi_selatan_event.csv`.

## Kriteria

Seluruh kriteria bersifat **benefit** (semakin besar nilainya, semakin tinggi kebutuhan prioritas mitigasi).

| Kode | Kriteria | Sumber | Agregasi | Bobot AHP |
| --- | --- | --- | --- | --- |
| C1 | Frekuensi kejadian banjir | DIBI BNPB | Jumlah kejadian | 0,4641 |
| C2 | Rumah terendam (unit) | DIBI BNPB | Jumlah | 0,2017 |
| C3 | Fasilitas umum rusak (unit) | DIBI BNPB | Jumlah | 0,0436 |
| C4 | Rata-rata curah hujan (mm/hari) | NASA POWER | Rata-rata | 0,0888 |
| C5 | Jumlah penduduk 2025 (ribu jiwa) | BPS | Nilai wilayah | 0,2017 |

Urutan kepentingan **C1 > C2 = C5 > C4 > C3** ditetapkan peneliti dengan mengacu pada Peraturan Kepala BNPB No. 2 Tahun 2012 tentang Pedoman Umum Pengkajian Risiko Bencana.

## Metode

### AHP

1. Susun matriks perbandingan berpasangan 5 × 5 dengan skala Saaty.
2. Normalisasi matriks: bagi setiap elemen dengan jumlah kolomnya.
3. Bobot prioritas `wᵢ` = rata-rata baris matriks ternormalisasi.
4. Hitung `λmaks` = rata-rata dari `(A·w)ᵢ / wᵢ`.
5. `CI = (λmaks − n) / (n − 1)`.
6. `CR = CI / RI`, dengan `RI = 1,12` untuk `n = 5`. Bobot valid jika **CR ≤ 0,1**.

Hasil: `λmaks = 5,1283`, `CI = 0,0321`, **`CR = 0,0286`** (konsisten).

### TOPSIS

1. Normalisasi matriks keputusan: `rᵢⱼ = xᵢⱼ / √Σxᵢⱼ²`.
2. Matriks ternormalisasi terbobot: `yᵢⱼ = wⱼ · rᵢⱼ`.
3. Solusi ideal positif `A⁺` (maksimum tiap kolom) dan negatif `A⁻` (minimum tiap kolom).
4. Jarak Euclidean ke solusi ideal: `Dᵢ⁺` dan `Dᵢ⁻`.
5. Nilai preferensi: `Vᵢ = Dᵢ⁻ / (Dᵢ⁻ + Dᵢ⁺)`. Semakin besar `Vᵢ`, semakin tinggi prioritasnya.

### Kategori Prioritas

| Kategori | Nilai Preferensi |
| --- | --- |
| Tinggi | Vᵢ ≥ 0,67 |
| Sedang | 0,34 ≤ Vᵢ < 0,67 |
| Rendah | Vᵢ < 0,34 |

## Hasil (Data 2025)

| Peringkat | Kabupaten/Kota | Vᵢ | Kategori |
| --- | --- | --- | --- |
| 1 | Kabupaten Luwu | 0,7654 | Tinggi |
| 2 | Kabupaten Luwu Utara | 0,5086 | Sedang |
| 3 | Kabupaten Luwu Timur | 0,3447 | Sedang |
| 4 | Kota Makassar | 0,2708 | Rendah |
| 5 | Kabupaten Bone | 0,2287 | Rendah |
| … | … | … | … |
| 16 | Kabupaten Kepulauan Selayar | 0,0018 | Rendah |

Tiga peringkat teratas berada di kawasan Luwu Raya dan menyumbang **7 dari 15 kejadian banjir** pada Januari–Juni 2026 (data yang tidak dipakai dalam perhitungan).

## Teknologi

- **Backend:** PHP 8.3+, Laravel 13
- **Frontend:** React 19 + TypeScript, Inertia.js, Tailwind CSS v4
- **Peta:** Leaflet
- **Basis data:** MySQL (SQLite juga didukung untuk pengembangan)
- **Pengujian:** Pest/PHPUnit, PHPStan (Larastan), Pint

## Instalasi

Prasyarat: PHP 8.3+, Composer, Node.js, dan MySQL (atau SQLite).

```bash
git clone https://github.com/MathQnADEV/TubesSPKWeb.git
cd TubesSPKWeb
composer install
npm install
cp .env.example .env
php artisan key:generate
```

Atur koneksi basis data di `.env`, misalnya untuk MySQL:

```env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=spk_banjir
DB_USERNAME=root
DB_PASSWORD=
```

Jalankan migrasi dan seeder (mengimpor dataset banjir bawaan), lalu build aset:

```bash
php artisan migrate --seed
npm run build
```

Jalankan aplikasi dalam mode pengembangan:

```bash
composer run dev
```

## Struktur Utama

| Lokasi | Isi |
| --- | --- |
| `config/spk.php` | Kriteria, matriks perbandingan bawaan, RI, ambang CR, kategori prioritas |
| `app/Services/Spk/AhpCalculator.php` | Perhitungan bobot AHP dan uji konsistensi |
| `app/Services/Spk/TopsisCalculator.php` | Perhitungan TOPSIS |
| `app/Services/Spk/DecisionMatrixBuilder.php` | Agregasi kejadian banjir menjadi matriks keputusan |
| `app/Services/Spk/NasaPowerClient.php` | Pengambilan curah hujan dari API NASA POWER |
| `app/Services/Spk/FloodEventCsvImporter.php` | Impor CSV DIBI BNPB |
| `resources/js/pages/spk/` | Halaman pembuka, dashboard, data, dan perhitungan |

## Pengujian

Hasil perhitungan sistem diuji terhadap perhitungan manual (bobot AHP, CR, matriks keputusan, nilai preferensi, dan peringkat TOPSIS):

```bash
php artisan test
```

Pemeriksaan lengkap (lint, analisis statis, tipe TypeScript, dan tes):

```bash
composer ci:check
```

## Keterbatasan

- Nilai perbandingan berpasangan AHP ditetapkan peneliti secara **simulatif**, bukan hasil penilaian pakar BPBD atau kebencanaan.
- Cakupan data satu tahun (2025) dan alternatif terbatas pada wilayah yang terdampak banjir pada tahun tersebut.
- Sistem ini adalah **purwarupa** untuk menguji penerapan metode, bukan sistem operasional yang telah divalidasi oleh pemerintah daerah.

## Tim Penulis

- Muhammad Riyadhy Al-Haadiy
- Shaquille Rashaun Sahl Tamrin
- Yunita Muthmainnah Ibrahim

Teknik Komputer, Fakultas Teknik, Universitas Negeri Makassar.

## Lisensi

Proyek ini dibangun di atas framework Laravel yang merupakan perangkat lunak sumber terbuka berlisensi [MIT](https://opensource.org/licenses/MIT).
