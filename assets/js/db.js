/* =====================================================================
   MEDICARE CONSULT — DATA LAYER (localStorage)
   Semua data disimpan di perangkat pengguna (offline / static demo).
   ===================================================================== */

const MC = (window.MC = window.MC || {});

const STORAGE_KEY = 'medicare_consult_db_v1';
const DB_VERSION = 1;

/* ------------------------------------------------------------------ utils */
MC.uid = function (prefix = 'id') {
    return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
};

MC.escape = function (value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};

MC.clone = function (obj) {
    return JSON.parse(JSON.stringify(obj));
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_LONG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

MC.fmtDate = function (iso, opts) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d)) return '—';
    if (opts === 'long') return `${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
    return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

MC.fmtTime = function (iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d)) return '—';
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};

MC.fmtDateTime = function (iso) {
    if (!iso) return '—';
    return `${MC.fmtDate(iso)} • ${MC.fmtTime(iso)}`;
};

MC.relTime = function (iso) {
    if (!iso) return '—';
    const diff = Date.now() - new Date(iso).getTime();
    const min = Math.round(diff / 60000);
    if (min < 1) return 'baru saja';
    if (min < 60) return `${min} menit lalu`;
    const hour = Math.round(min / 60);
    if (hour < 24) return `${hour} jam lalu`;
    const day = Math.round(hour / 24);
    if (day < 30) return `${day} hari lalu`;
    return MC.fmtDate(iso);
};

MC.rupiah = function (n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
};

MC.age = function (dob) {
    if (!dob) return null;
    const b = new Date(dob);
    if (isNaN(b)) return null;
    const now = new Date();
    let age = now.getFullYear() - b.getFullYear();
    const m = now.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
    return age >= 0 ? age : null;
};

MC.bmi = function (weight, heightCm) {
    const w = parseFloat(weight);
    const h = parseFloat(heightCm) / 100;
    if (!w || !h) return null;
    const v = w / (h * h);
    return { value: +v.toFixed(1), label: v < 18.5 ? 'Kurang' : v < 25 ? 'Ideal' : v < 30 ? 'Berlebih' : 'Obesitas' };
};

/* Label peran — dipakai lintas halaman (termasuk login.html yang tidak
   memuat shell.js), jadi harus berada di lapisan data. */
MC.roleLabel = { patient: 'Pasien', doctor: 'Dokter', admin: 'Administrator' };

MC.initials = function (name) {
    return String(name || '?')
        .replace(/^(dr\.|drg\.)\s*/i, '')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase();
};

MC.daysFromNow = function (n) {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return d.toISOString();
};

/* Very light, non-cryptographic hash. Demo/static only (no backend). */
MC.hash = function (text) {
    let h = 5381;
    const salt = 'medicare-consult-static';
    const input = salt + String(text);
    for (let i = 0; i < input.length; i++) {
        h = ((h << 5) + h + input.charCodeAt(i)) | 0;
    }
    return 'h' + Math.abs(h).toString(36);
};

/* ------------------------------------------------------------------ seed */
function seed() {
    const now = new Date().toISOString();

    const specializations = [
        { id: 'sp-umum', code: 'SP-GEN-MED', name: 'Dokter Umum', short: 'Umum', desc: 'Keluhan harian sistemik: flu, demam, pusing, nyeri otot.' },
        { id: 'sp-pulmo', code: 'SP-PULMO', name: 'Spesialis Pulmonologi & Respirasi', short: 'Paru', desc: 'Paru-paru, saluran napas, batuk kronis, sesak, asma ringan.' },
        { id: 'sp-gi', code: 'SP-INTERNIST-GI', name: 'Spesialis Penyakit Dalam (Gastroenterologi)', short: 'Lambung', desc: 'Lambung, usus, GERD, maag, diare, mual, pencernaan.' },
        { id: 'sp-derma', code: 'SP-DERMA', name: 'Spesialis Dermatologi & Venereologi', short: 'Kulit', desc: 'Kulit, ruam, gatal alergi, biduran, jerawat meradang.' },
        { id: 'sp-jantung', code: 'SP-JP', name: 'Spesialis Jantung & Pembuluh Darah', short: 'Jantung', desc: 'Jantung berdebar, nyeri dada ringan, kardiovaskular.' },
        { id: 'sp-anak', code: 'SP-A', name: 'Spesialis Anak', short: 'Anak', desc: 'Keluhan pada pasien usia di bawah 12 tahun.' },
    ];

    const symptomCategories = [
        {
            id: 'cat-general',
            code: 'CAT-GENERAL',
            name: 'Gejala Umum',
            type: 'GENERAL',
            icon: 'activity',
            description: 'Keluhan ringan sehari-hari yang biasanya ditangani dokter umum: batuk, pilek, demam, pusing, nyeri otot.',
        },
        {
            id: 'cat-organ',
            code: 'CAT-ORGAN',
            name: 'Gejala Organ Dalam',
            type: 'ORGAN_SPECIFIC',
            icon: 'shield-alert',
            description: 'Keluhan berfokus pada organ tertentu: pernapasan, pencernaan, jantung, kulit, hingga saraf.',
        },
    ];

    const symptoms = [
        { id: 'sym-batuk', categoryId: 'cat-general', name: 'Batuk & Pilek', keywords: ['batuk', 'pilek', 'bersin', 'hidung tersumbat', 'flu'], targetSpec: 'sp-umum', redFlag: false },
        { id: 'sym-demam', categoryId: 'cat-general', name: 'Demam & Meriang', keywords: ['demam', 'panas', 'menggigil', 'meriang', 'dingin'], targetSpec: 'sp-umum', redFlag: false },
        { id: 'sym-kepala', categoryId: 'cat-general', name: 'Sakit Kepala & Migrain', keywords: ['sakit kepala', 'pusing', 'migrain', 'kleyengan'], targetSpec: 'sp-umum', redFlag: false },
        { id: 'sym-otot', categoryId: 'cat-general', name: 'Nyeri Otot & Pegal Linu', keywords: ['pegal', 'nyeri otot', 'linu', 'kaku'], targetSpec: 'sp-umum', redFlag: false },
        { id: 'sym-tht', categoryId: 'cat-general', name: 'Mata & THT Ringan', keywords: ['tenggorokan', 'serak', 'mata berair', 'radang tenggorokan'], targetSpec: 'sp-umum', redFlag: false },
        { id: 'sym-lelah', categoryId: 'cat-general', name: 'Kelelahan & Lemas', keywords: ['lelah', 'lemas', 'ngantuk', 'tidak bertenaga'], targetSpec: 'sp-umum', redFlag: false },
        { id: 'sym-sesak', categoryId: 'cat-organ', name: 'Sesak Napas & Mengi', keywords: ['sesak', 'napas', 'mengi', 'wheezing', 'dyspnea'], targetSpec: 'sp-pulmo', redFlag: false },
        { id: 'sym-batukkronis', categoryId: 'cat-organ', name: 'Batuk Kronis > 2 Minggu', keywords: ['batuk kronis', 'batuk lama', 'berdahak kental', 'batuk 2 minggu'], targetSpec: 'sp-pulmo', redFlag: false },
        { id: 'sym-gerd', categoryId: 'cat-organ', name: 'Nyeri Ulu Hati & GERD', keywords: ['ulu hati', 'gerd', 'heartburn', 'perih', 'asam lambung', 'maag'], targetSpec: 'sp-gi', redFlag: false },
        { id: 'sym-cerna', categoryId: 'cat-organ', name: 'Mual, Muntah & Diare', keywords: ['mual', 'muntah', 'diare', 'mencret', 'kembung', 'perut melilit'], targetSpec: 'sp-gi', redFlag: false },
        { id: 'sym-jantung', categoryId: 'cat-organ', name: 'Jantung Berdebar', keywords: ['berdebar', 'palpitasi', 'dada', 'jantung'], targetSpec: 'sp-jantung', redFlag: false },
        { id: 'sym-kulit', categoryId: 'cat-organ', name: 'Gatal, Ruam & Biduran', keywords: ['gatal', 'ruam', 'biduran', 'urtikaria', 'kemerahan', 'alergi kulit'], targetSpec: 'sp-derma', redFlag: false },
        { id: 'sym-saraf', categoryId: 'cat-organ', name: 'Kebas & Kesemutan', keywords: ['kebas', 'kesemutan', 'mati rasa', 'saraf', 'sendi'], targetSpec: 'sp-umum', redFlag: false },
    ];

    const medicines = [
        { id: 'med-pct', code: 'MED-PCT-500', name: 'Paracetamol 500 mg', generic: 'Paracetamol', form: 'TABLET', className: 'BEBAS_HIJAU', indications: 'Demam, nyeri ringan–sedang, sakit kepala.', contraindications: 'Gangguan fungsi hati berat.', dosage: '3 x 1 tablet sehari', allergyTags: [], active: true },
        { id: 'med-pct-sirup', code: 'MED-PCT-SYR', name: 'Paracetamol Sirup 120 mg/5 ml', generic: 'Paracetamol', form: 'SIRUP', className: 'BEBAS_HIJAU', indications: 'Demam pada anak sesuai berat badan.', contraindications: 'Gangguan fungsi hati berat.', dosage: '3 x 1 sendok takar (5 ml)', allergyTags: [], active: true },
        { id: 'med-ambroxol', code: 'MED-AMB-30', name: 'Ambroxol Sirup 30 mg/5 ml', generic: 'Ambroxol', form: 'SIRUP', className: 'BEBAS_TERBATAS_BIRU', indications: 'Pengencer dahak pada batuk berdahak.', contraindications: 'Hipersensitif terhadap ambroxol.', dosage: '3 x 1 sendok takar (5 ml)', allergyTags: [], active: true },
        { id: 'med-vitc', code: 'MED-VIT-C-500', name: 'Vitamin C 500 mg', generic: 'Ascorbic Acid', form: 'TABLET', className: 'SUPLEMEN', indications: 'Menjaga daya tahan tubuh.', contraindications: 'Batu ginjal oksalat berulang.', dosage: '1 x 1 tablet sehari', allergyTags: [], active: true },
        { id: 'med-antasida', code: 'MED-ANT-200', name: 'Antasida DOEN 200 mg', generic: 'Aluminium Hidroksida + Magnesium', form: 'TABLET', className: 'BEBAS_HIJAU', indications: 'Nyeri ulu hati, maag, refluks lambung.', contraindications: 'Gagal ginjal berat.', dosage: '3 x 1 tablet sehari', allergyTags: [], active: true },
        { id: 'med-omeprazole', code: 'MED-OME-20', name: 'Omeprazole 20 mg', generic: 'Omeprazole', form: 'KAPSUL', className: 'BEBAS_TERBATAS_BIRU', indications: 'GERD, tukak lambung, nyeri ulu hati persisten.', contraindications: 'Hipersensitif golongan PPI.', dosage: '1 x 1 kapsul sebelum makan', allergyTags: [], active: true },
        { id: 'med-ors', code: 'MED-ORS-200', name: 'Oralit 200 ml', generic: 'Oral Rehydration Salt', form: 'SIRUP', className: 'BEBAS_HIJAU', indications: 'Rehidrasi pada diare & muntah.', contraindications: 'Gagal jantung kongestif berat.', dosage: 'Sesuai kebutuhan setelah BAB cair', allergyTags: [], active: true },
        { id: 'med-cetirizine', code: 'MED-CTZ-10', name: 'Cetirizine 10 mg', generic: 'Cetirizine', form: 'TABLET', className: 'BEBAS_TERBATAS_BIRU', indications: 'Biduran, gatal alergi, rinitis alergi.', contraindications: 'Gagal ginjal berat, ibu hamil trimester pertama.', dosage: '1 x 1 tablet malam hari', allergyTags: [], active: true },
        { id: 'med-ibuprofen', code: 'MED-IBU-400', name: 'Ibuprofen 400 mg', generic: 'Ibuprofen', form: 'TABLET', className: 'BEBAS_TERBATAS_BIRU', indications: 'Nyeri otot, nyeri sendi, demam.', contraindications: 'Tukak lambung aktif, gangguan ginjal.', dosage: '3 x 1 tablet sesudah makan', allergyTags: ['nsaid', 'ibuprofen', 'aspirin'], active: true },
        { id: 'med-amoxicillin', code: 'MED-AMX-500', name: 'Amoxicillin 500 mg', generic: 'Amoxicillin', form: 'KAPSUL', className: 'BEBAS_TERBATAS_BIRU', indications: 'Infeksi bakteri saluran napas (dengan indikasi jelas).', contraindications: 'Riwayat alergi penisilin.', dosage: '3 x 1 kapsul sehari (habiskan)', allergyTags: ['penisilin', 'amoxicillin', 'ampisilin'], active: true },
        { id: 'med-salbutamol', code: 'MED-SLB-2', name: 'Salbutamol 2 mg', generic: 'Salbutamol', form: 'TABLET', className: 'BEBAS_TERBATAS_BIRU', indications: 'Mengi dan sesak akibat bronkospasme ringan.', contraindications: 'Takikardia berat, aritmia.', dosage: '3 x 1 tablet sehari', allergyTags: [], active: true },
        { id: 'med-loratadine', code: 'MED-LRT-10', name: 'Loratadine 10 mg', generic: 'Loratadine', form: 'TABLET', className: 'BEBAS_TERBATAS_BIRU', indications: 'Alergi kulit & bersin musiman.', contraindications: 'Hipersensitif loratadine.', dosage: '1 x 1 tablet sehari', allergyTags: [], active: true },
    ];

    const doctors = [
        { id: 'doc-farah', userId: 'usr-doc-farah', name: 'dr. Farah, Sp.P', title: 'Spesialis Pulmonologi & Respirasi', specId: 'sp-pulmo', sip: 'SIP.440/129/SP-P/2026', avatar: '', experience: 9, rating: 4.9, patients: 1240, about: 'Fokus pada penyakit paru obstruktif, infeksi saluran napas, dan edukasi berhenti merokok.', active: true, schedule: 'Senin–Jumat, 09:00–14:00' },
        { id: 'doc-ratna', userId: 'usr-doc-ratna', name: 'dr. Ratna Dewi, Sp.P', title: 'Spesialis Pulmonologi & Respirasi', specId: 'sp-pulmo', sip: 'SIP.440/150/SP-P/2026', avatar: '', experience: 11, rating: 4.9, patients: 1420, about: 'Konsultasi asma, batuk lama, infeksi saluran napas, dan rehabilitasi pernapasan.', active: true, schedule: 'Senin–Kamis, 13:00–18:00' },
        { id: 'doc-hendra', userId: 'usr-doc-hendra', name: 'dr. Hendra, Sp.PD', title: 'Spesialis Penyakit Dalam (Gastroenterologi)', specId: 'sp-gi', sip: 'SIP.440/131/SP-PD/2026', avatar: '', experience: 12, rating: 4.8, patients: 1685, about: 'Menangani GERD, gastritis, gangguan pencernaan fungsional, dan diare akut.', active: true, schedule: 'Senin–Sabtu, 10:00–16:00' },
        { id: 'doc-siti-sp', userId: 'usr-doc-siti-sp', name: 'dr. Siti Aminah, Sp.PD', title: 'Spesialis Penyakit Dalam (Gastroenterologi)', specId: 'sp-gi', sip: 'SIP.440/152/SP-PD/2026', avatar: '', experience: 8, rating: 4.8, patients: 1150, about: 'Penanganan dispepsia, GERD, nyeri lambung kronis, dan gangguan metabolisme.', active: true, schedule: 'Senin–Jumat, 08:00–14:00' },
        { id: 'doc-annisa', userId: 'usr-doc-annisa', name: 'dr. Annisa, Sp.DV', title: 'Spesialis Dermatologi & Venereologi', specId: 'sp-derma', sip: 'SIP.440/134/SP-DV/2026', avatar: '', experience: 7, rating: 4.9, patients: 980, about: 'Dermatitis alergi, urtikaria, infeksi kulit, dan perawatan jerawat meradang.', active: true, schedule: 'Selasa–Sabtu, 13:00–19:00' },
        { id: 'doc-reza', userId: 'usr-doc-reza', name: 'dr. Reza', title: 'Dokter Umum', specId: 'sp-umum', sip: 'SIP.440/140/DU/2026', avatar: '', experience: 5, rating: 4.7, patients: 2210, about: 'Keluhan umum harian, edukasi pola hidup, dan rujukan tepat waktu.', active: true, schedule: 'Setiap hari, 07:00–21:00' },
        { id: 'doc-dimas', userId: 'usr-doc-dimas', name: 'dr. Dimas', title: 'Dokter Umum (Telemedicine)', specId: 'sp-umum', sip: 'SIP.440/145/DU/2026', avatar: '', experience: 4, rating: 4.6, patients: 640, about: 'Konsultasi cepat keluhan ringan dan tindak lanjut obat.', active: true, schedule: 'Setiap hari, 08:00–16:00' },
        { id: 'doc-budi', userId: 'usr-doc-budi', name: 'dr. Budi, Sp.JP', title: 'Spesialis Jantung & Pembuluh Darah', specId: 'sp-jantung', sip: 'SIP.440/137/SP-JP/2026', avatar: '', experience: 15, rating: 4.9, patients: 760, about: 'Palpitasi, hipertensi, pencegahan risiko kardiovaskular.', active: true, schedule: 'Senin–Jumat, 08:00–13:00' },
        { id: 'doc-maya', userId: 'usr-doc-maya', name: 'dr. Maya, Sp.A', title: 'Spesialis Anak', specId: 'sp-anak', sip: 'SIP.440/142/SP-A/2026', avatar: '', experience: 10, rating: 4.9, patients: 1430, about: 'Kesehatan anak, demam, tumbuh kembang, dan imunisasi.', active: true, schedule: 'Senin–Sabtu, 09:00–15:00' },
    ];

    const users = [
        {
            id: 'usr-admin',
            email: 'admin@medicare.id',
            passwordHash: MC.hash('Admin2026!'),
            role: 'admin',
            fullName: 'Sultan Admin',
            phone: '081200000001',
            status: 'active',
            createdAt: MC.daysFromNow(-120),
        },
        {
            id: 'usr-patient-andi',
            email: 'andi.pratama@medicare.id',
            passwordHash: MC.hash('AndiMedicare2026!'),
            role: 'patient',
            fullName: 'Andi Pratama',
            phone: '081234567890',
            status: 'active',
            createdAt: MC.daysFromNow(-58),
            patient: {
                nik: '3201234567890001',
                dob: '1998-05-14',
                gender: 'MALE',
                bloodType: 'O',
                weight: 68.5,
                height: 172,
                allergies: 'Penisilin / Amoxicillin',
                chronic: 'Gastritis ringan (maag bila telat makan)',
                address: 'Jl. Melati No. 12, Bandung',
                profileCompleted: true,
            },
        },
        {
            id: 'usr-patient-siti',
            email: 'siti.rahma@medicare.id',
            passwordHash: MC.hash('SitiMedicare2026!'),
            role: 'patient',
            fullName: 'Siti Rahma',
            phone: '081298765432',
            status: 'active',
            createdAt: MC.daysFromNow(-31),
            patient: {
                nik: '3201234567890002',
                dob: '1994-11-02',
                gender: 'FEMALE',
                bloodType: 'B',
                weight: 54,
                height: 160,
                allergies: 'Tidak ada',
                chronic: 'Tidak ada',
                address: 'Jl. Kenanga No. 4, Jakarta',
                profileCompleted: true,
            },
        },
        {
            id: 'usr-patient-bagus',
            email: 'bagus.saputra@medicare.id',
            passwordHash: MC.hash('BagusMedicare2026!'),
            role: 'patient',
            fullName: 'Bagus Saputra',
            phone: '081377712345',
            status: 'active',
            createdAt: MC.daysFromNow(-9),
            patient: {
                nik: '',
                dob: '2001-02-20',
                gender: 'MALE',
                bloodType: 'UNKNOWN',
                weight: 0,
                height: 0,
                allergies: '',
                chronic: '',
                address: '',
                profileCompleted: false,
            },
        },
        {
            id: 'usr-patient-dewi',
            email: 'dewi.lestari@medicare.id',
            passwordHash: MC.hash('DewiMedicare2026!'),
            role: 'patient',
            fullName: 'Dewi Lestari',
            phone: '081355598765',
            status: 'inactive',
            createdAt: MC.daysFromNow(-76),
            patient: {
                nik: '3201234567890004',
                dob: '1989-08-09',
                gender: 'FEMALE',
                bloodType: 'A',
                weight: 61,
                height: 158,
                allergies: 'Tidak ada',
                chronic: 'Hipertensi terkontrol',
                address: 'Jl. Cempaka No. 9, Surabaya',
                profileCompleted: true,
            },
        },
    ];

    doctors.forEach((d) => {
        users.push({
            id: d.userId,
            email: d.name.replace(/^(dr\.|drg\.)\s*/i, '').split(',')[0].toLowerCase() + '@medicare.id',
            passwordHash: MC.hash('Dokter2026!'),
            role: 'doctor',
            fullName: d.name,
            phone: '0812000000' + Math.floor(10 + Math.random() * 89),
            status: d.active ? 'active' : 'inactive',
            createdAt: MC.daysFromNow(-90 + Math.floor(Math.random() * 40)),
            doctorId: d.id,
        });
    });

    /* ------------------------------ demo sessions & prescriptions */
    const sessions = [];
    const prescriptions = [];
    const diagnoses = [];
    const auditLogs = [];
    const notifications = [];

    function makeSession(opts) {
        const id = MC.uid('ses');
        const doctor = doctors.find((d) => d.id === opts.doctorId) || null;
        const patientUser = users.find((u) => u.id === opts.patientId);
        const session = {
            id,
            code: 'MC-' + opts.date.slice(0, 10).replace(/-/g, '') + '-' + String(1000 + sessions.length).slice(-4),
            patientId: opts.patientId,
            patientName: patientUser ? patientUser.fullName : 'Pasien',
            doctorId: doctor ? doctor.id : null,
            doctorName: doctor ? doctor.name : 'Bot Penengah',
            categoryId: opts.categoryId,
            symptomIds: opts.symptomIds || [],
            complaint: opts.complaint,
            triageSummary: opts.triageSummary || opts.complaint,
            status: opts.status,
            redFlag: !!opts.redFlag,
            messages: opts.messages || [],
            createdAt: opts.date,
            completedAt: opts.completedAt || null,
            assignedTo: opts.assignedTo || (doctor ? doctor.id : null),
        };
        sessions.push(session);
        return session;
    }

    function makePrescription(session, diag, items, date, status) {
        const rx = {
            id: MC.uid('rx'),
            rxNumber: 'RX-' + date.slice(0, 10).replace(/-/g, '') + '-' + String(100 + prescriptions.length).slice(-3),
            sessionId: session.id,
            sessionCode: session.code,
            patientId: session.patientId,
            patientName: session.patientName,
            doctorId: session.doctorId,
            doctorName: session.doctorName,
            diagnosis: diag.primary,
            icd10: diag.icd10,
            clinicalNotes: diag.notes,
            advice: diag.advice,
            items,
            issuedAt: date,
            expiryDate: new Date(new Date(date).getTime() + 7 * 864e5).toISOString(),
            status: status || 'ISSUED',
        };
        prescriptions.push(rx);
        return rx;
    }

    /* Completed consultation — Andi, Bronkitis akut */
    const s1 = makeSession({
        patientId: 'usr-patient-andi',
        doctorId: 'doc-farah',
        categoryId: 'cat-organ',
        symptomIds: ['sym-sesak', 'sym-batukkronis'],
        complaint: 'Sudah 3 hari dada terasa sesak saat bernapas dan batuk berdahak kental kekuningan.',
        triageSummary: 'Batuk berdahak kental kekuningan + sesak napas ringan sejak 3 hari, tanpa demam tinggi.',
        status: 'COMPLETED',
        date: MC.daysFromNow(-12),
        completedAt: MC.daysFromNow(-12),
        messages: [
            { id: MC.uid('msg'), sender: 'triage', text: 'Halo Andi, saya Asisten Triage Medicare. Saya menerima keluhan sesak napas dan batuk berdahak. Apakah Anda mengalami demam tinggi atau nyeri dada menjalar?', at: MC.daysFromNow(-12) },
            { id: MC.uid('msg'), sender: 'patient', text: 'Tidak demam tinggi dok, tapi tenggorokan sakit dan dahaknya kuning kental.', at: MC.daysFromNow(-12) },
            { id: MC.uid('msg'), sender: 'system', text: 'Keluhan Anda diteruskan ke dr. Farah, Sp.P (Spesialis Paru).', at: MC.daysFromNow(-12) },
            { id: MC.uid('msg'), sender: 'doctor', text: 'Halo Andi, saya dr. Farah. Berdasarkan anamnesis, keluhan mengarah ke bronkitis akut ringan. Saya sarankan istirahat 2 hari, hidrasi air hangat 2,5 L/hari, dan hindari asap rokok.', at: MC.daysFromNow(-12) },
        ],
    });
    const d1 = {
        primary: 'Bronkitis Akut Ringan',
        icd10: 'J20.9',
        notes: 'Batuk berdahak >3 hari, sesak ringan, tanpa demam tinggi. Alergi penisilin tercatat.',
        advice: 'Istirahat tirah baring minimal 2 hari, hidrasi air hangat 2,5 L/hari, hindari asap rokok dan pendingin ruangan berlebih.',
    };
    diagnoses.push({ id: MC.uid('dx'), sessionId: s1.id, ...d1, createdAt: s1.completedAt });
    makePrescription(s1, d1, [
        { medicineId: 'med-ambroxol', name: 'Ambroxol Sirup 30 mg/5 ml', quantity: 1, dosage: '3 x 1 sendok takar (5 ml) sehari', timing: 'Sesudah makan', notes: 'Pengencer dahak' },
        { medicineId: 'med-vitc', name: 'Vitamin C 500 mg', quantity: 10, dosage: '1 x 1 tablet sehari', timing: 'Pagi hari sesudah makan', notes: 'Menjaga daya tahan tubuh' },
    ], s1.completedAt, 'REDEEMED');

    /* Completed consultation — Siti, GERD */
    const s2 = makeSession({
        patientId: 'usr-patient-siti',
        doctorId: 'doc-hendra',
        categoryId: 'cat-organ',
        symptomIds: ['sym-gerd'],
        complaint: 'Perih ulu hati dan rasa terbakar di dada sejak 5 hari, makin parah saat telat makan.',
        triageSummary: 'Nyeri ulu hati + sensasi terbakar dada 5 hari, dipicu telat makan.',
        status: 'COMPLETED',
        date: MC.daysFromNow(-6),
        completedAt: MC.daysFromNow(-6),
        messages: [
            { id: MC.uid('msg'), sender: 'triage', text: 'Halo Siti, keluhan perih ulu hati dan sensasi terbakar di dada perlu saya klarifikasi. Apakah nyeri menjalar ke punggung atau lengan kiri?', at: MC.daysFromNow(-6) },
            { id: MC.uid('msg'), sender: 'patient', text: 'Tidak menjalar dok, hanya di ulu hati. Kalau telat makan makin perih.', at: MC.daysFromNow(-6) },
            { id: MC.uid('msg'), sender: 'system', text: 'Keluhan Anda diteruskan ke dr. Hendra, Sp.PD (Penyakit Dalam).', at: MC.daysFromNow(-6) },
            { id: MC.uid('msg'), sender: 'doctor', text: 'Halo Siti, pola keluhan Anda khas refluks lambung (GERD). Hindari makanan pedas, kopi, dan makan besar sebelum tidur. Saya siapkan resep pereda asam lambung.', at: MC.daysFromNow(-6) },
        ],
    });
    const d2 = {
        primary: 'Gastroesophageal Reflux Disease (GERD)',
        icd10: 'K21.9',
        notes: 'Nyeri ulu hati dan heartburn 5 hari, dipicu telat makan, tanpa nyeri menjalar.',
        advice: 'Makan porsi kecil tapi sering, hindari kopi/pedas/makan 3 jam sebelum tidur, elevasi kepala tempat tidur.',
    };
    diagnoses.push({ id: MC.uid('dx'), sessionId: s2.id, ...d2, createdAt: s2.completedAt });
    makePrescription(s2, d2, [
        { medicineId: 'med-omeprazole', name: 'Omeprazole 20 mg', quantity: 14, dosage: '1 x 1 kapsul sehari', timing: '30 menit sebelum makan pagi', notes: 'Penghambat pompa proton' },
        { medicineId: 'med-antasida', name: 'Antasida DOEN 200 mg', quantity: 10, dosage: '3 x 1 tablet sehari', timing: 'Sesudah makan / saat nyeri', notes: 'Netralisir asam lambung' },
    ], s2.completedAt, 'ISSUED');

    /* Active chat session — Bagus (profile incomplete but session exists in triage) */
    makeSession({
        patientId: 'usr-patient-bagus',
        doctorId: null,
        categoryId: 'cat-general',
        symptomIds: ['sym-demam', 'sym-kepala'],
        complaint: 'Demam sejak kemarin malam, kepala pusing dan badan pegal.',
        triageSummary: 'Demam 1 hari + sakit kepala + pegal, belum ada tanda bahaya.',
        status: 'IN_TRIAGE',
        date: new Date(Date.now() - 26 * 60000).toISOString(),
        messages: [
            { id: MC.uid('msg'), sender: 'triage', text: 'Halo Bagus, saya Asisten Triage Medicare. Sudah berapa lama demamnya dan berapa suhu terakhir yang diukur?', at: new Date(Date.now() - 26 * 60000).toISOString() },
        ],
    });

    /* Emergency referred session — Dewi */
    const s4 = makeSession({
        patientId: 'usr-patient-dewi',
        doctorId: null,
        categoryId: 'cat-organ',
        symptomIds: ['sym-jantung'],
        complaint: 'Dada terasa tertekan dan nyeri menjalar ke lengan kiri disertai keringat dingin.',
        triageSummary: 'Nyeri dada menjalar ke lengan kiri + keringat dingin — indikasi red flag.',
        status: 'EMERGENCY_REFERRED',
        redFlag: true,
        date: MC.daysFromNow(-3),
        messages: [
            { id: MC.uid('msg'), sender: 'triage', text: 'PERINGATAN MEDIS: keluhan nyeri dada menjalar disertai keringat dingin memerlukan penanganan darurat. Segera menuju IGD terdekat atau hubungi 119.', at: MC.daysFromNow(-3) },
        ],
    });
    auditLogs.push({ id: MC.uid('log'), at: s4.createdAt, actor: 'Sistem Triage', action: 'RED_FLAG_DETECTED', detail: 'Sesi ' + s4.code + ' dihentikan dan dirujuk ke IGD.', level: 'danger' });

    [
        ['usr-admin', 'LOGIN', 'Admin masuk ke portal.', 'info'],
        ['usr-doc-farah', 'LOGIN', 'dr. Farah membuka dasbor dokter.', 'info'],
        ['usr-admin', 'CREATE_USER', 'Akun pasien Bagus Saputra dibuat.', 'success'],
        ['usr-doc-hendra', 'PRESCRIPTION_ISSUED', 'E-resep diterbitkan untuk Siti Rahma.', 'success'],
        ['usr-admin', 'UPDATE_MEDICINE', 'Stok katalog obat diperbarui.', 'info'],
        ['usr-admin', 'DEACTIVATE_USER', 'Akun Dewi Lestari dinonaktifkan sementara.', 'warn'],
    ].forEach(([actorId, action, detail, level], i) => {
        const actor = users.find((u) => u.id === actorId);
        auditLogs.push({ id: MC.uid('log'), at: MC.daysFromNow(-i - 1), actor: actor ? actor.fullName : 'Sistem', action, detail, level });
    });

    notifications.push(
        { id: MC.uid('ntf'), forRole: 'doctor', forId: 'doc-farah', text: 'Sesi baru menunggu di antrean triage.', at: new Date(Date.now() - 26 * 60000).toISOString(), read: false },
        { id: MC.uid('ntf'), forRole: 'admin', forId: null, text: '1 sesi dirujuk darurat ke IGD dalam 7 hari terakhir.', at: MC.daysFromNow(-3), read: false },
        { id: MC.uid('ntf'), forRole: 'patient', forId: 'usr-patient-andi', text: 'E-resep RX terbaru Anda siap diunduh.', at: MC.daysFromNow(-12), read: true }
    );

    return {
        version: DB_VERSION,
        seededAt: now,
        users,
        doctors,
        specializations,
        symptomCategories,
        symptoms,
        medicines,
        sessions,
        diagnoses,
        prescriptions,
        auditLogs,
        notifications,
        settings: {
            appName: 'Medicare Consult',
            hotline: '1500-888',
            emergency: '119',
            rxValidityDays: 7,
            disclaimer:
                'Medicare Consult merupakan platform asesmen awal dan edukasi kesehatan. Hasil konsultasi tidak menggantikan pemeriksaan fisik langsung oleh tenaga medis di fasilitas kesehatan.',
        },
    };
}

/* ------------------------------------------------------------------ store */
MC.store = {
    _cache: null,
    _raw: null,

    read() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            if (this._cache && this._raw === raw) return this._cache;
            const data = JSON.parse(raw);
            if (!data || data.version !== DB_VERSION) return null;
            this._cache = data;
            this._raw = raw;
            return data;
        } catch (e) {
            return null;
        }
    },
    write(data) {
        const raw = JSON.stringify(data);
        localStorage.setItem(STORAGE_KEY, raw);
        /* Object yang baru ditulis menjadi cache aktif, sehingga pemanggilan
           MC.db.data berikutnya tidak perlu mem-parse ulang. */
        this._cache = data;
        this._raw = raw;
    },
    init() {
        let data = MC.store.read();
        if (!data) {
            data = seed();
            MC.store.write(data);
        } else {
            // Sinkronisasi dokter baru jika data lokal berasal dari seed versi sebelumnya
            const seeded = seed();
            let changed = false;
            seeded.doctors.forEach((sd) => {
                const existing = data.doctors.find((d) => d.id === sd.id);
                if (!existing) {
                    data.doctors.push(sd);
                    const su = seeded.users.find((u) => u.id === sd.userId);
                    if (su && !data.users.some((u) => u.id === su.id)) {
                        data.users.push(su);
                    }
                    changed = true;
                } else if (!existing.active && sd.active && sd.id === 'doc-dimas') {
                    existing.active = true;
                    changed = true;
                }
            });
            if (changed) MC.store.write(data);
        }
        return data;
    },
    reset() {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem('medicare_session');
        this._cache = null;
        this._raw = null;
        return MC.store.init();
    },
};

/* Sinkronkan cache bila tab lain mengubah data yang sama. */
if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('storage', (e) => {
        if (e.key === STORAGE_KEY) {
            MC.store._cache = null;
            MC.store._raw = null;
        }
    });
}

MC.db = {
    get data() {
        return MC.store.init();
    },
    save() {
        MC.store.write(this.data);
    },
    reload() {
        MC.store.write(this.data);
        return this.data;
    },
};

/* Convenience collections -------------------------------------------------- */
MC.db.users = () => MC.db.data.users;
MC.db.doctors = () => MC.db.data.doctors;
MC.db.sessions = () => MC.db.data.sessions;
MC.db.prescriptions = () => MC.db.data.prescriptions;
MC.db.medicines = () => MC.db.data.medicines;
MC.db.audit = () => MC.db.data.auditLogs;

MC.db.userById = function (id) {
    return MC.db.data.users.find((u) => u.id === id) || null;
};

MC.db.doctorById = function (id) {
    return MC.db.data.doctors.find((d) => d.id === id) || null;
};

MC.db.specById = function (id) {
    return MC.db.data.specializations.find((s) => s.id === id) || null;
};

MC.db.specName = function (id) {
    const s = MC.db.specById(id);
    return s ? s.name : 'Umum';
};

MC.db.medicineById = function (id) {
    return MC.db.data.medicines.find((m) => m.id === id) || null;
};

MC.db.sessionsByPatient = function (patientId) {
    return MC.db.data.sessions.filter((s) => s.patientId === patientId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
};

MC.db.sessionsByDoctor = function (doctorId) {
    return MC.db.data.sessions.filter((s) => s.doctorId === doctorId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
};

MC.db.prescriptionsByPatient = function (patientId) {
    return MC.db.data.prescriptions.filter((p) => p.patientId === patientId).sort((a, b) => new Date(b.issuedAt) - new Date(a.issuedAt));
};

MC.db.prescriptionsByDoctor = function (doctorId) {
    return MC.db.data.prescriptions.filter((p) => p.doctorId === doctorId).sort((a, b) => new Date(b.issuedAt) - new Date(a.issuedAt));
};

MC.db.diagnosisBySession = function (sessionId) {
    return MC.db.data.diagnoses.find((d) => d.sessionId === sessionId) || null;
};

MC.db.prescriptionBySession = function (sessionId) {
    return MC.db.data.prescriptions.find((p) => p.sessionId === sessionId) || null;
};

MC.db.sessionStats = function () {
    const sessions = MC.db.data.sessions;
    const byStatus = (s) => sessions.filter((x) => x.status === s).length;
    return {
        total: sessions.length,
        triage: byStatus('IN_TRIAGE'),
        chat: byStatus('IN_CHAT'),
        completed: byStatus('COMPLETED'),
        emergency: byStatus('EMERGENCY_REFERRED'),
        cancelled: byStatus('CANCELLED'),
        prescriptions: MC.db.data.prescriptions.length,
        patients: MC.db.data.users.filter((u) => u.role === 'patient').length,
        doctors: MC.db.data.doctors.length,
        medicines: MC.db.data.medicines.length,
        today: sessions.filter((s) => new Date(s.createdAt).toDateString() === new Date().toDateString()).length,
    };
};

MC.db.log = function (actor, action, detail, level) {
    const data = MC.db.data;
    data.auditLogs.unshift({
        id: MC.uid('log'),
        at: new Date().toISOString(),
        actor: actor || 'Sistem',
        action,
        detail,
        level: level || 'info',
    });
    if (data.auditLogs.length > 300) data.auditLogs.length = 300;
    MC.store.write(data);
};

MC.db.notify = function (forRole, forId, text) {
    const data = MC.db.data;
    data.notifications.unshift({ id: MC.uid('ntf'), forRole, forId: forId || null, text, at: new Date().toISOString(), read: false });
    MC.store.write(data);
};

MC.db.notificationsFor = function (role, id) {
    return MC.db.data.notifications
        .filter((n) => n.forRole === role && (!n.forId || n.forId === id))
        .sort((a, b) => new Date(b.at) - new Date(a.at));
};
