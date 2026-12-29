# Kalkulator Banyaknya Jalur Antar Simpul (Graf II)

Web app interaktif berbasis **React + Vite + TypeScript** untuk menghitung banyaknya jalur antar simpul pada graf, disusun sesuai materi **Matematika Diskrit (Graf I & Graf II)** serta **Struktur Data**.

## Fitur Utama

- **Perpangkatan Matriks Ketetanggaan (`A^r`)**: Menghitung secara eksak banyaknya jalur panjang `r` dari simpul `v_i` ke `v_j` menggunakan rumus `(A^r)_{ij}` (termasuk elemen diagonal untuk sirkuit).
- **Kanvas Graf Interaktif (SVG)**: Geser simpul, tambah simpul, tambah sisi (mendukung graf **tak berarah**, **berarah**, **sisi ganda**, dan **loop**), serta hapus elemen langsung di kanvas.
- **Editor Matriks Langsung**: Klik **Edit A** pada tab Matriks untuk mengisi matriks ketetanggaan secara manual dan graf akan diperbarui otomatis.
- **Daftar & Sorotan Jalur**: Klik salah satu rute pada tab **Daftar Jalur** untuk menyorot urutannya langsung di kanvas.
- **3 Mode Definisi Jalur**:
  - **Walk / Path (`A^r`)** — definisi *Matdisk Graf II* (simpul dan sisi boleh berulang).
  - **Simple Path (Trail)** — tanpa sisi berulang.
  - **Path (Struktur Data)** — tanpa simpul berulang.
- **Representasi & Derajat**: *Adjacency List*, *Edge List*, tabel derajat (`deg` atau `deg⁻ / deg⁺`), serta verifikasi **Teorema Handshaking**.
- **Preset dari Slide Materi**: Graf II hal. 36, Graf II hal. 37, Latihan 4 hal. 39, dan Graf I hal. 36 (pseudograf).

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Build produksi:

```bash
npm run build
npm run preview
```

## Deploy ke Vercel

1. Push folder ini ke repositori GitHub.
2. Impor repositori di dashboard Vercel.
3. Framework preset akan terdeteksi otomatis sebagai **Vite** (`npm run build`, output `dist`), lalu klik **Deploy**.
