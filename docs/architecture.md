# Arsitektur Coffee Rush

Proyek TypeScript ESM tunggal memakai Canvas 2D dan Planck. Main menghubungkan boot, lifecycle, aksi UI, clock dan penyimpanan. Pembagian modul memisahkan keputusan permainan yang dapat diuji di Node dari rendering dan API browser. Tidak ada service backend yang diperlukan.

|Modul|Peran|
|---|---|
|src/config.ts, defaults.ts|Baca public/config.json secara relatif lalu validasi setiap nilai terhadap profil pemulihan lokal.|
|src/game/terrain.ts|Profil tanjakan lama, interpolasi permukaan dan jalur per rute. Planck dan gambar membaca titik yang sama.|
|src/game/vehicle.ts|World, bodi, dua roda, motor dan WheelJoint. Langkah tetap 60 Hz, dua substep per langkah, maksimal empat langkah per render.|
|src/game/run.ts|Kepemilikan state satu percobaan. Tick menerima gas dan rem, menghitung jarak, putaran, BBM, pickup, kamera serta hasil.|
|src/game/render.ts, sprites.ts|Satu canvas 1280 × 592 digambar langsung lewat requestAnimationFrame. Governor frame menurunkan resolusi (80%, 64%) dan detail bila frame lambat di perangkat low-end. Renderer menghasilkan medan, parallax, waktu, gedung dan cahaya. Atlas Garage diambil melalui clipping saat render, dengan posisi bodi dan roda terpisah.|
|src/ui/input.ts|Pointer capture per jari, pelepasan, pembatalan dan keyboard. Semua input dibersihkan saat berpindah layar.|
|src/ui/screens.ts, hud.ts, style.css|Tampilan DOM, dial SVG, meter dan dialog di atas canvas. Render ulang ketika pindah layar, perubahan HUD per frame. Basis 844 × 390 dengan skala seragam dan inset area aman.|
|src/player.ts|Pemulihan save, pembelian, saldo, ownership, kemajuan dan settlement. StorageAdapter dapat diganti saat SDK tersedia.|
|src/audio.ts|Musik dan bunyi sintetis Web Audio tanpa file atau layanan pihak ketiga.|
|src/main.ts|Memuat aset, mengatur scene dan menu. Hanya layar drive menjalankan tick. Saat selesai, settle lalu simpan sebelum menampilkan hasil.|
|tests/browser.html|Fixture khusus dev. Tombol Awal, Uji beli, BBM tipis, Terbalik, Rute 40 mengganti profil QA saja. Refresh mempertahankan profil QA, bukan memuat ulang halaman induk.|
|tests/routes.mjs, tools|Uji deterministik, smoke test fisika dan validasi Ajv tanpa ketergantungan pada artifacts.|

## State dan integrasi
Save v1 memuat level dan tahap internal yang dihitung ulang dari prefix rute selesai indeks nol, kendaraan, saldo, percobaan, pengiriman berhasil/gagal, rekor waktu, skor terbaik, jarak terjauh satu rute, akumulasi koin, pengaturan dan waktu terakhir. Attempt dicatat saat mulai. Restart atau keluar tidak membayar reward. Hasil yang sudah diproses ditandai settled. Save tidak valid dipulihkan per field atau direset aman. Ketika storage ditolak, sesi berjalan di memori dengan peringatan. Tidak ada sinkronisasi antartab, otoritas server atau jaminan antikecurangan.

public/game.json dan contracts/game-manifest.schema.json tetap snapshot integrasi dari fondasi Coffee Delivery. Jangan menganggap metrik, ID atau SDK dalam snapshot sebagai kontrak produksi yang telah disetujui. Tidak ada manifest.json baru, integrasi Flutter, atau transaksi membership. Untuk WebView, sediakan origin stabil yang melayani seluruh file relatif dan mengizinkan JavaScript, Canvas, fetch lokal serta penyimpanan DOM.
