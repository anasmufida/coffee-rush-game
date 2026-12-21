# Coffee Rush · First Playable

Gunakan Node 24 dan npm dari direktori coffee-delivery. Dependensi sudah terpasang. Tidak perlu Flutter, Game Center, atau login.

- `npm run dev` membuka server lokal di http://127.0.0.1:5173/
- `npm test` memeriksa kontrak, suspensi dan 160 perjalanan.
- `npm run build` melakukan type-check dan menghasilkan paket statis di dist.
- `npm run preview` menyajikan dist di http://127.0.0.1:4173/ setelah build.

Buka lewat HTTP. Jangan membuka index.html langsung lewat file manager. Untuk paket ZIP, arsipkan isi dist dengan index.html di akar. Vite mengganti isi dist saat build. Jangan menyimpan berkas manual di dalamnya.

## Bermain
Pilih Lanjutkan. Tahan GAS atau D/→ untuk maju dan REM atau A/← untuk memperlambat. Rem menang bila kedua pedal aktif. Esc atau tombol jeda membuka menu. Berpindah tab menjeda permainan. Koin dan pengisian BBM masuk ketika melewati penanda. Pengaturan audio berlaku setelah interaksi pertama. Buka garasi dan gunakan panah untuk membeli atau memilih kendaraan. Main lagi tersedia setelah 40 rute.

Save tersimpan di localStorage origin aktif, kunci cw.coffee-rush.v1. Gunakan host, port dan profil browser yang sama untuk melanjutkan. Reload tidak melanjutkan posisi kendaraan di tengah perjalanan. Untuk playtest baru gunakan profil browser lain. Uji terisolasi di dev tersedia lewat /tests/browser.html dengan kunci berbeda. Hindari memainkan dua tab pada origin yang sama secara bersamaan.

[Arsitektur](docs/architecture.md) · [Konfigurasi](docs/configuration.md) · [Laporan](../artifacts/coffee-rush-phase4/REPORT.md)
