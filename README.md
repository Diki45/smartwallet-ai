# SmartWallet AI

Chatbot asisten pencatat keuangan pribadi berbasis web statis (HTML, CSS, dan JavaScript murni) tanpa framework, build tool, backend, maupun database. Semua antarmuka menggunakan bahasa Indonesia dan terhubung langsung ke model AI gratis melalui OpenRouter.

**Identitas Pengembang:** Nur Muhammad Asshidiq - 24121015

---

## Deskripsi

**SmartWallet AI** memudahkan pencatatan pemasukan dan pengeluaran harian cukup lewat percakapan santai seperti chatting biasa. Kamu tidak perlu mengisi formulir panjang atau memasang server tambahan—cukup buka di browser, masukkan API key OpenRouter, dan mulai mencatat.

Data transaksi disimpan sementara di memori browser (`array` JavaScript) dan ditampilkan secara real-time pada panel **Riwayat Transaksi** beserta ringkasan total pemasukan, total pengeluaran, dan saldo akhir.

---

## Fitur Utama

- **Chatbot Pencatat Keuangan (Bahasa Indonesia)**
  - Mencatat pemasukan dan pengeluaran dari bahasa sehari-hari (misal: *"Gaji 100rb hari ini"*, *"Beli makan siang 25rb"*).
  - Mengingat konteks jika informasi diberikan bertahap (tanggal, jenis, catatan/keperluan, nominal) dan hanya menanyakan bagian yang kurang.
  - Menentukan kategori secara otomatis (`Gaji`, `Makan`, `Minuman`, `Transport`, dan lain-lain).
  - Mengecek riwayat transaksi langsung dari data terbaru di memori.
  - Menghapus transaksi yang salah dengan alur konfirmasi (*"Yakin hapus transaksi ini?"*) agar aman dari salah hapus.
  - Menolak topik di luar pencatatan keuangan SmartWallet secara sopan.
- **Panel Riwayat Transaksi Real-Time**
  - Tabel responsif berisi kolom **Tanggal**, **Jenis**, **Kategori**, **Catatan**, dan **Nominal**.
  - Kartu ringkasan **Total Pemasukan**, **Total Pengeluaran**, dan **Saldo** yang terhitung otomatis.
- **Kartu Konfirmasi Aksi di Chat**
  - Menampilkan kartu **Transaksi tersimpan** atau **Transaksi dihapus** lengkap dengan rincian dan format Rupiah.
- **Widget Chat Mengambang & Responsif**
  - Tombol bulat hijau **SmartWallet** di pojok kanan bawah (`±380×520px` di desktop, *fullscreen* di bawah `720px`).
  - Sidebar kiri otomatis berubah menjadi bilah atas ringkas di layar di bawah `720px`.
  - Tombol contoh cepat: `"Gaji 100rb hari ini"` dan `"Cek riwayat"`.
  - Dukungan `Enter` untuk kirim, `Shift+Enter` untuk baris baru, tombol **Reset**, dan indikator `"SmartWallet sedang mengetik..."`.
- **Tema Terang & Gelap Tanpa Reload**
  - Menggunakan CSS variables (default: tema terang).
- **Fallback Model Gratis OpenRouter (`:free`)**
  - Mencoba model gratis secara berurutan dan otomatis berpindah model jika terkena status `429` atau `503`.
- **Pengelolaan API Key Aman**
  - Mendukung `config.js` lokal (otomatis menyembunyikan kolom input key jika valid).
  - Jika `config.js` belum dibuat atau masih berisi placeholder, kolom input API key muncul di jendela chat.
  - Tidak menggunakan `localStorage`, `sessionStorage`, maupun `cookie`.

---

## Manfaat

1. **Cepat & Praktis** — Mencatat transaksi cukup lewat satu kalimat santai tanpa ribet memilih dropdown kategori atau tanggal.
2. **Ringan & Mudah Dijalankan** — Hanya file statis HTML/CSS/JS tanpa instalasi Node.js, database, atau deployment backend.
3. **Privasi Lokal di Sesi Browser** — Tidak ada akun pengguna, tidak ada penyimpanan permanen di browser, dan tidak ada server perantara yang menyimpan catatanmu.
4. **Hemat Biaya** — Memanfaatkan daftar model gratis (`:free`) OpenRouter dengan mekanisme fallback otomatis.

---

## Alur Kerja

```text
+--------------------+
|   Pengguna (Chat)  |
|  "Gaji 100rb hari  |
|        ini"        |
+---------+----------+
          |
          v
+--------------------+     API Key valid?     +-------------------------+
|       app.js       +----- Tidak ----------->| Tampilkan peringatan    |
|  Susun system      |                        | (tidak kirim request)   |
|  prompt + tanggal  |                        +-------------------------+
|  hari ini + daftar |
|  transaksi + chat  |
+---------+----------+
          | Ya (fetch POST)
          v
+--------------------------------------+
|  OpenRouter API (:free fallback)     |
|  1. nvidia/nemotron-3.5-lightning    |
|  2. google/gemma-4-26b-a4b-it        |
|  3. google/gemma-4-31b-it            |
|  4. nvidia/nemotron-3-ultra-550b...  |
|  5. z-ai/glm-5.3                     |
|  (pindah model jika 429 / 503)       |
+---------+----------------------------+
          |
          v
+--------------------------------------+
|  Parse Balasan AI                    |
|  - Pisahkan teks biasa & baris JSON  |
|    {"action":"create", ...}          |
|    {"action":"delete", "id": "..."}  |
+---------+----------------------------+
          |
          v
+--------------------------------------+
|  Perbarui State Memori & UI          |
|  - Array transactions[] berubah      |
|  - Tabel Riwayat & Saldo update      |
|  - Tampilkan kartu konfirmasi Rp     |
+--------------------------------------+
```

---

## Cara Menjalankan

Karena aplikasi menggunakan `fetch` dan pemuatan script lokal, jalankan melalui server HTTP lokal sederhana:

### Opsi 1: Python `http.server`
```bash
# Masuk ke folder proyek
cd "nama-folder-proyek"

# Jalankan server lokal di port 8000
python -m http.server 8000
```
Lalu buka browser ke alamat: `http://localhost:8000`

### Opsi 2: VS Code Live Server
1. Buka folder proyek ini di **Visual Studio Code**.
2. Pastikan ekstensi **Live Server** sudah terpasang.
3. Klik kanan pada `index.html`, lalu pilih **Open with Live Server**.

---

## Cara Memakai

### 1. Menyiapkan API Key OpenRouter (Opsional via `config.js`)
1. Daftar atau masuk ke [OpenRouter](https://openrouter.ai/) dan buat API key baru.
2. Salin file `config.example.js` menjadi `config.js`:
   - **Windows PowerShell:**
     ```powershell
     Copy-Item config.example.js config.js
     ```
   - **macOS / Linux / Git Bash:**
     ```bash
     cp config.example.js config.js
     ```
3. Buka `config.js` lalu ganti `"ISI_KEY_KAMU"` dengan API key kamu:
   ```js
   const CONFIG = { OPENROUTER_API_KEY: "sk-or-v1-xxxxxxxxxxxxxxxx" };
   ```
4. Muat ulang browser. Kolom input API key di jendela chat akan otomatis tersembunyi.

> **Alternatif:** Jika tidak membuat `config.js`, kamu tetap bisa langsung menempelkan API key pada kolom **OpenRouter API Key** di bagian atas jendela chat (key hanya dipakai di memori selama tab terbuka).

### 2. Menggunakan SmartWallet AI
1. Klik tombol **Buka Chat** di sidebar/hero atau tombol bulat hijau **SmartWallet** di pojok kanan bawah.
2. Coba klik contoh cepat **`Gaji 100rb hari ini`** atau ketik transaksi seperti:
   - `"Beli kopi susu 18rb hari ini"`
   - `"Bayar ojek online 15000 kemarin"`
   - `"Cek riwayat"`
   - `"Hapus transaksi kopi susu"` *(AI akan meminta konfirmasi sebelum menghapus)*
3. Lihat hasil pencatatan secara otomatis di kartu konfirmasi chat serta di panel **Riwayat Transaksi** halaman utama.
4. Klik ikon tema (bulan/matahari) untuk berganti mode **Terang / Gelap**, atau ikon **Reset** untuk memulai ulang percakapan.

---

## Alasan Tidak Ada Login

SmartWallet AI dirancang sebagai aplikasi web statis yang berfokus pada **kemudahan penggunaan dan edukasi/demonstrasi**:
- Tidak memerlukan **backend** maupun **database** untuk menyimpan akun, password, atau token sesi.
- Pengguna bisa langsung mencoba fitur chatbot dan tabel transaksi tanpa proses registrasi.
- Seluruh data transaksi hanya hidup di memori browser (`RAM`) selama halaman terbuka sehingga cocok untuk demo cepat dan tidak meninggalkan jejak data di perangkat bersama.

---

## Screenshot & Video Demo

### Screenshot Aplikasi

1. **Halaman Utama (Mode Terang)**  
   Tampilan awal SmartWallet AI dengan mode terang, kartu ringkasan saldo (`Rp0`), tabel Riwayat Transaksi kosong, dan tombol chat mengambang **SmartWallet**.  
   ![Halaman Utama Mode Terang](screenshot-1.png)

2. **Halaman Utama (Mode Gelap)**  
   Tampilan halaman utama setelah beralih ke mode gelap tanpa memuat ulang halaman.  
   ![Halaman Utama Mode Gelap](screenshot-2.png)

3. **Widget Chat & Perkenalan Chatbot**  
   Pengguna menyapa `"halo"` dan asisten menjelaskan cara mencatat (4 info wajib: tanggal, jenis, catatan/keperluan, nominal), cek riwayat, serta hapus transaksi dengan konfirmasi.  
   ![Widget Chat & Perkenalan](screenshot-3.png)

4. **Mencatat Pemasukan & Kartu Konfirmasi**  
   Pengguna melengkapi catatan `"parttime"`, asisten menyimpan pemasukan **Gaji** `Rp100.000` dengan kartu **Transaksi tersimpan**, dan panel Total Pemasukan serta Riwayat Transaksi langsung terbarui.  
   ![Mencatat Pemasukan](screenshot-4.png)

5. **Penolakan Topik di Luar Keuangan**  
   Pengguna mengirim pesan di luar topik (`"indonesia hari ini"`) dan asisten menolaknya secara sopan.  
   ![Penolakan Topik di Luar Keuangan](screenshot-5.png)

6. **Mencatat Banyak Transaksi Sekaligus**  
   Satu pesan (`"beli makan 20k minum 10k"`) langsung dipisah dan dicatat menjadi dua pengeluaran (**Makan** `Rp20.000` dan **Minuman** `Rp10.000`).  
   ![Mencatat Banyak Transaksi Sekaligus](screenshot-6.png)

7. **Dashboard Ringkasan & Riwayat Transaksi (3 Transaksi)**  
   Ringkasan otomatis menampilkan Total Pemasukan `Rp100.000`, Total Pengeluaran `Rp30.000`, Saldo `Rp70.000`, dan tabel lengkap berisi 3 transaksi.  
   ![Dashboard Ringkasan & Riwayat Transaksi](screenshot-7.png)

8. **Menghapus Transaksi dengan Konfirmasi**  
   Setelah pengguna mengonfirmasi penghapusan (`"ya"`), transaksi `"minum"` `Rp10.000` dihapus dengan kartu **Transaksi dihapus** dan Total Pengeluaran otomatis berubah menjadi `Rp20.000`.  
   ![Menghapus Transaksi dengan Konfirmasi](screenshot-8.png)

9. **Cek Riwayat Transaksi via Chat**  
   Pengguna menekan tombol cepat **`Cek riwayat`** dan asisten menampilkan 2 transaksi yang masih aktif serta mencatat bahwa transaksi `"minum"` sudah dihapus.  
   ![Cek Riwayat Transaksi](screenshot-9.png)

### Video Demo

- **[Tonton Video Demo SmartWallet AI (`video-demo.mp4`)](video-demo.mp4)**

<video src="video-demo.mp4" controls width="100%"></video>

---

## Catatan Keamanan

- **Jangan pernah menaruh API key di `index.html`, `app.js`, `style.css`, atau `README.md`.**
- File `config.js` dan `.env` sudah dimasukkan ke `.gitignore` agar tidak ikut ter-commit ke repositori Git/GitHub.
- Aplikasi ini **tidak** menggunakan `localStorage`, `sessionStorage`, atau `cookie`.
- API key OpenRouter dikirim langsung dari browser ke `https://openrouter.ai/api/v1/chat/completions` melalui HTTPS. Untuk penggunaan produksi publik, disarankan memakai backend proxy agar API key tidak terlihat di sisi klien.
- Jika API key tidak sengaja terekspos ke publik, segera hapus/revoke dan buat key baru di dashboard OpenRouter.

---

## Identitas

- **Nama:** Nur Muhammad Asshidiq
- **NIM:** 24121015
