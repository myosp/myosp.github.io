# myOSP

Portal tools dan informasi untuk dosen dan tenaga kependidikan D3 Otomasi Sistem Permesinan, Politeknik ATI Makassar.

## Jalankan secara lokal

```sh
python3 -m http.server 8000
```

Buka `http://localhost:8000`. Situs ini statis dan tidak memerlukan instalasi atau proses build.

## Fitur

- Data dosen dan PLP: cari, salin, dan lihat Google Sheet.
- Surat cuti dan surat izin keluar: isi formulir, unduh PDF, atau cetak.
- QR Code Generator.
- Prompt AI: Pecut AI, asisten untuk folder kerja.
- Tautan Penting: pengajaran, penelitian, dan pengabdian.

Data formulir diproses di perangkat melalui browser.

## Pemeliharaan

- `app.js`: daftar dan kategori tools di beranda. Jika daftar berubah, sesuaikan juga jumlah pada filter dan daftar di dalam `<noscript>` di `index.html`.
- Data dosen dikelola di Google Sheet **Data Dosen OSP**, tab **Dosen**, dalam folder **Website MyOSP**. Kolom: Nama dan gelar, NIP, NIDN, Bidang keilmuan, Email. Pertahankan format Teks biasa pada kolom NIP dan NIDN, termasuk saat menempelkan data baru.
- Publikasikan tab Dosen melalui File → Bagikan → Publikasikan ke web → CSV, dengan publikasi ulang otomatis aktif. URL CSV publik dosen dan PLP tersimpan di `directory-data.js`. Perubahan Sheet akan muncul setelah Google memperbarui publikasi dan halaman dimuat ulang.
- Data PLP dikelola di Google Sheet **Data PLP OSP**, tab **PLP**, dalam folder **Website MyOSP**. Kolom: Nama dan gelar, NIP, Email. Pertahankan format Teks biasa pada NIP. Publikasikan tab PLP sebagai CSV dengan publikasi ulang otomatis aktif.
- Browser menyimpan data terakhir yang berhasil dimuat agar kunjungan berikutnya langsung tampil. Pembaruan Google Sheets diambil di latar belakang; jika jaringan gagal, data cache tetap tersedia. Kunjungan pertama mencoba dua kali, masing-masing maksimal 15 detik.
- Direktori dosen/PLP serta formulir surat cuti dan surat izin menggunakan sumber Google Sheets yang sama.
- `assets/vendor/`: pustaka lokal dan lisensinya.

GitHub Pages menyajikan situs dari branch `main` dan direktori root. Favorit tersimpan di browser pengguna.
