# 📐 Dokumentasi UML Diagram — Medicare Consult Telehealth Platform

Dokumentasi ini memuat seluruh diagram pemodelan sistem **Unified Modeling Language (UML 2.5)** untuk platform **Medicare Consult**. Seluruh berkas dibuat dalam format native Draw.io (`.drawio`) dengan standar palet visual resmi Medicare Consult (*Deep Forest Green* `#0D6E65`, *Mint* `#E8F4F2`, dan *Dark Slate* `#112320`).

---

## 📂 Struktur Berkas Diagram (`docs/UML/`)

| Berkas Diagram | Jenis Diagram | Status & Cakupan |
|---|---|---|
| [`use_case_diagram.drawio`](use_case_diagram.drawio) | **Use Case Diagram** | Contoh & Pemodelan Fungsionalitas Aktor (Pasien, Dokter Bot Gemini, Admin) |
| [`activity_diagram.drawio`](activity_diagram.drawio) | **Activity Diagram** | Alur Kerja End-to-End dengan 4 Swimlane (Pasien, Triage, Dokter AI, E-Resep) |
| [`sequence_diagram.drawio`](sequence_diagram.drawio) | **Sequence Diagram** | Interaksi Pesan Berurutan Waktu (Client, Gateway, Triage, WebSocket, Gemini, DB) |
| [`class_diagram.drawio`](class_diagram.drawio) | **Class Diagram** | **Real Production** (Struktur Domain Model, OOP Entities, Value Objects, & Services) |
| [`medicare_uml_complete.drawio`](medicare_uml_complete.drawio) | **Master Bundle (4 Tab)** | Berkas terpadu yang memuat keempat diagram di atas dalam satu dokumen Draw.io |

---

## 🌟 Ringkasan Setiap Diagram

### 1. 👥 Use Case Diagram (`use_case_diagram.drawio`)
Diagram ini memodelkan interaksi antara batas sistem (*System Boundary*) Medicare Consult dengan 3 aktor utama:
* **Pasien (*Patient Persona*):**
  * `UC-01`: Registrasi & Login Akun (JWT Bearer Token).
  * `UC-02`: Lengkapi Rekam Medis Wajib (*Profile Gatekeeping*).
  * `UC-03`: Pilih Kategori Gejala (*Umum vs Organ Dalam*).
  * `UC-05`: Konsultasi Chat Real-Time (*WebSocket & Anamnesis SOAP*).
  * `UC-08`: Terbitkan & Unduh E-Resep PDF Resmi (*Print-Ready A5/A4*).
* **Dokter Spesialis AI (*Gemini Engine Persona*):**
  * `UC-04`: Triage Keluhan Awal (*Bot Penengah Analisis Gejala*).
  * `UC-06`: Deteksi Red Flag Darurat (*Rujukan Cepat IGD / Ambulans 119*) — `<<extend>> UC-04`.
  * `UC-07`: Tetapkan Diagnosis Kerja & Anjuran Non-Farmakologis — `<<include>> UC-05`.
  * `UC-09`: Validasi Alergi & Kontraindikasi Obat — `<<include>> UC-08`.
* **Administrator Medis & Sistem:**
  * `UC-10`: Kelola Master Gejala & Spesialisasi.
  * `UC-11`: Kelola Katalog Obat & Batasan Dosis Maksimal.
  * `UC-12`: Monitoring Sesi & Audit Log Medis.

---

### 2. 🏃 Activity Diagram (`activity_diagram.drawio`)
Memodelkan aliran kerja dari awal pasien membuka website hingga mendapatkan resep fisik siap tebus, dibagi menjadi 4 jalur tanggung jawab (*Swimlanes*):
1. **Swimlane 1 — Pasien (User Interface):** Mulai aplikasi, isi formulir rekam medis, pilih keluhan, dialog chat anamnesis, dan unduh PDF.
2. **Swimlane 2 — Gatekeeper & Bot Penengah (Triage):**
   * *Decision Gatekeeper:* Jika profil `< 100%`, kunci akses konsultasi dan paksa pengisian biodata wajib (NIK, Alergi, BB/TB).
   * *Decision Red Flag:* Jika terdeteksi tanda bahaya (nyeri dada tembus, batuk darah, sesak berat), hentikan alur dan munculkan rujukan darurat IGD/119. Jika aman, petakan kode spesialisasi.
3. **Swimlane 3 — Dokter Spesialis AI (Gemini Engine):** Salam pembuka, tanya jawab anamnesis berstruktur, evaluasi kecukupan data klinis, formulasi diagnosis, dan perumusan draf resep obat bebas/terbatas.
4. **Swimlane 4 — Engine Resep & PDF Service:** Pencocokan silang kontraindikasi alergi pasien vs bahan obat, pembuatan QR Code Hash integritas data, kompilasi berkas PDF ber-Kop Surat resmi & nomor SIP dokter virtual, lalu transmisi tautan unduh ke ruang obrolan.

---

### 3. ⏱️ Sequence Diagram (`sequence_diagram.drawio`)
Diagram urutan waktu interaksi sinkron/asinkron antar-komponen teknis:
* **Komponen yang Terlibat:**
  `Pasien` $\rightarrow$ `Frontend UI (Carely App)` $\rightarrow$ `API Gateway (Auth Guard)` $\rightarrow$ `Triage Service` $\rightarrow$ `WebSocket Gateway` $\rightarrow$ `Gemini AI Engine` $\rightarrow$ `Prescription Service & PDF Generator` $\rightarrow$ `Database Server`.
* **Tahapan Utama:**
  1. Pengiriman keluhan awal via REST API `POST /api/v1/consultations/triage`.
  2. Pengecekan profil rekam medis dan deteksi kata kunci darurat pada database.
  3. Pembentukan sesi konsultasi dan handoff ke saluran real-time WebSocket.
  4. Komunikasi dua arah tanya jawab anamnesis berbasis LLM Gemini AI.
  5. Verifikasi keamanan alergi (*Allergy Safety Check*) sebelum resep diterbitkan.
  6. Pembuatan berkas PDF digital siap cetak ber-QR Code dan penyampaian tautan unduh langsung di jendela chat.

---

### 4. 🧱 Class Diagram — Real Production (`class_diagram.drawio`)
Berbeda dengan diagram contoh atau konseptual sederhana, **Class Diagram ini dirancang siap pakai untuk arsitektur produksi (*Production Grade Enterprise Architecture*)**:
* **Desain Berorientasi Objek Penuh (OOP):**
  * Setiap kelas memiliki atribut lengkap berspesifikasi visibilitas (`-` *private*, `+` *public*), tipe data (`UUID`, `string`, `DateTime`, `List<T>`, `Decimal`, `boolean`).
  * Setiap kelas memiliki metode (*methods*) fungsional dengan parameter dan tipe kembalian (*return type*).
  * Hubungan relasional baku UML: *Generalization* (Inheritance), *Composition* (Diamond Hitam), *Aggregation* (Diamond Putih), dan *Association* ber-multiplisitas (`1`, `1..*`, `0..1`).
* **Struktur Modul & Entitas:**
  1. **User & Identity Domain:**
     * `User`: Kelas induk akun (email, password hash, role, verifikasi).
     * `Patient`: Turunan `User` (*Generalization*) dengan kelengkapan rekam medis, NIK, tanggal lahir, golongan darah, riwayat alergi, BMI, dan metode evaluasi `isGatekeeperPassed()`.
  2. **Medical & Doctor Domain:**
     * `Specialization`: Master keahlian klinis (Pulmonologi, Gastro, Kulit, Umum).
     * `BotDoctor`: Model persona dokter virtual (nama, SIP virtual, system prompt, avatar, metode `signPrescription()`).
  3. **Triage & Symptom Domain:**
     * `SymptomCategory`: Kategori gejala (Umum vs Organ Dalam).
     * `Symptom`: Gejala spesifik, kata kunci NLP, pemetaan spesialisasi tujuan, dan penanda `isRedFlag`.
  4. **Consultation & Real-Time Communication Domain:**
     * `ConsultationSession`: Agregator sesi konsultasi (status, kode sesi, durasi, handover).
     * `ChatMessage`: Pesan obrolan dengan dukungan metadata kartu resep.
     * `Diagnosis`: Catatan kesimpulan klinis, kode ICD-10 resmi, dan terapi non-obat.
  5. **Pharmacy & Prescription Engine:**
     * `Medicine`: Katalog obat farmasi (golongan obat bebas/terbatas, sediaan, batasan dosis, kontraindikasi).
     * `Prescription`: Header resep resmi (nomor resep, tgl kadaluarsa, hash QR Code, verifikasi integritas).
     * `PrescriptionItem`: Baris obat (formula Latin, aturan pakai, kuantitas).
  6. **Enterprise Services & Utility Checkers:**
     * `GatekeeperService`: Validasi kelengkapan data rekam medis sebelum konsultasi dibuka.
     * `TriageService`: Analisis gejala dan routing otomatis ke spesialis yang tepat.
     * `GeminiConsultationService`: Orkesstrator prompt AI dan manajemen konteks percakapan klinis.
     * `AllergySafetyChecker`: Algoritma verifikasi silang keamanan alergi obat (mencegah syok anafilaksis obat seperti Penisilin/Amoxicillin).
     * `PdfRecipeRenderer`: Mesin kompilasi PDF siap cetak standar apotek Indonesia.
  7. **Typed Enumerations:**
     * `UserRole` (`PATIENT`, `DOCTOR_BOT`, `CLINICAL_ADMIN`, `SYSTEM_SUPERADMIN`)
     * `ConsultationStatus` (`IN_TRIAGE`, `IN_CHAT`, `COMPLETED`, `EMERGENCY_REFERRED`, `CANCELLED`)
     * `SenderType` (`PATIENT`, `TRIAGE_BOT`, `DOCTOR_BOT`, `SYSTEM_ALERT`)
     * `MedicineCategory` (`OBAT_BEBAS`, `BEBAS_TERBATAS`, `OBAT_KERAS`, `FITOFARMAKA`)

---

## 🛠️ Cara Membuka & Mengedit di Draw.io

Anda dapat membuka dan mengedit berkas diagram ini dengan tiga cara mudah:

### Cara 1: Menggunakan Peramban Web (Tanpa Instalasi)
1. Kunjungi [app.diagrams.net](https://app.diagrams.net/).
2. Pilih menu **File** $\rightarrow$ **Open From** $\rightarrow$ **Device...**
3. Pilih salah satu berkas `.drawio` dari folder `d:\Development\Carely\docs\UML\`:
   * Buka [`medicare_uml_complete.drawio`](medicare_uml_complete.drawio) untuk membuka sekaligus 4 tab diagram dalam satu tampilan!
   * Atau buka berkas satuan sesuai kebutuhan Anda.

### Cara 2: Menggunakan Ekstensi VS Code (Draw.io Integration)
1. Pasang ekstensi **Draw.io Integration** (oleh *Henning Dieterichs*) di VS Code.
2. Klik berkas `.drawio` langsung dari sidebar VS Code. Editor grafis interaktif akan terbuka secara otomatis.

### Cara 3: Menggunakan Aplikasi Desktop Draw.io
1. Unduh dan buka aplikasi **Draw.io Desktop**.
2. Klik **Open Existing Diagram** dan arahkan ke berkas `.drawio` di folder ini.
