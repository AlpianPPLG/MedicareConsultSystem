/* =====================================================================
   MEDICARE CONSULT — CONSULTATION ENGINE (triage, bot dokter, resep)
   Aturan klinis disimulasikan lokal (tanpa backend / LLM).
   ===================================================================== */

MC.engine = (function () {
    /* ---------------------------------------------------------- red flags */
    const RED_FLAGS = [
        { re: /(nyeri|sakit|ngilu).{0,25}(dada).{0,40}(punggung|lengan kiri|menjalar)/i, text: 'nyeri dada menjalar ke punggung/lengan kiri' },
        { re: /(dada).{0,30}(tertekan|terhimpit|berat).{0,30}(keringat dingin|pucat)/i, text: 'nyeri dada tertekan dengan keringat dingin' },
        { re: /(batuk).{0,20}(darah)/i, text: 'batuk darah segar' },
        { re: /(muntah).{0,20}(darah)/i, text: 'muntah darah' },
        { re: /(bab|berak|buang air besar).{0,20}(hitam)/i, text: 'BAB berwarna hitam pekat' },
        { re: /(sesak).{0,25}(berat|parah|tidak bisa|nggak bisa).{0,25}(bicara|napas)/i, text: 'sesak napas berat hingga sulit berbicara' },
        { re: /(pingsan|tidak sadar|penurunan kesadaran|kejang)/i, text: 'penurunan kesadaran atau kejang' },
        { re: /(nyeri kepala).{0,20}(hebat|paling hebat|mendadak)/i, text: 'nyeri kepala hebat mendadak' },
    ];

    function detectRedFlags(text) {
        const t = String(text || '');
        const hits = RED_FLAGS.filter((f) => f.re.test(t)).map((f) => f.text);
        return { isRedFlag: hits.length > 0, hits };
    }

    /* ---------------------------------------------------------- routing */
    const SPEC_RULES = [
        { specId: 'sp-pulmo', re: /(sesak|napas|mengi|wheezing|batuk|dahak|paru|asma|bronk)/i, keywords: ['sym-sesak', 'sym-batukkronis'] },
        { specId: 'sp-gi', re: /(ulu hati|maag|gerd|asam lambung|mual|muntah|diare|mencret|perut|kembung|pencernaan|heartburn)/i, keywords: ['sym-gerd', 'sym-cerna'] },
        { specId: 'sp-derma', re: /(gatal|ruam|biduran|urtikaria|kulit|jerawat|kemerahan|alergi kulit)/i, keywords: ['sym-kulit'] },
        { specId: 'sp-jantung', re: /(berdebar|palpitasi|jantung|dada)/i, keywords: ['sym-jantung'] },
    ];

    function classify(text, symptomIds) {
        const ids = symptomIds || [];
        const t = String(text || '');

        // explicit symptom selections take priority
        const data = MC.db.data;
        for (const id of ids) {
            const s = data.symptoms.find((x) => x.id === id);
            if (s) return { specId: s.targetSpec, reason: `gejala terpilih: ${s.name}` };
        }
        for (const rule of SPEC_RULES) {
            if (rule.re.test(t)) return { specId: rule.specId, reason: 'kata kunci keluhan' };
        }
        return { specId: 'sp-umum', reason: 'keluhan umum' };
    }

    function doctorForSpec(specId) {
        const doctors = MC.db.data.doctors.filter((d) => d.specId === specId && d.active);
        return doctors[0] || MC.db.data.doctors.find((d) => d.active) || null;
    }

    function recommendDoctors(complaint, symptomIds, patientUser) {
        const data = MC.db.data;
        const cls = classify(complaint, symptomIds);
        const targetSpec = MC.db.specById(cls.specId) || { id: 'sp-umum', name: 'Dokter Umum', short: 'Umum' };

        const age = patientUser && patientUser.patient ? MC.age(patientUser.patient.dob) : null;
        const isChild = age !== null && age < 12;

        const activeDocs = data.doctors.filter((d) => d.active);

        const scored = activeDocs.map((d) => {
            const dSpec = MC.db.specById(d.specId) || { name: 'Dokter Umum', short: 'Umum' };
            let score = (d.rating || 4.5) * 10 + (d.experience || 0);
            let isPrimary = false;
            let matchBadge = 'Dokter Tersedia';
            let matchType = 'other';
            let matchReason = '';

            if (isChild && d.specId === 'sp-anak') {
                score += 200;
                isPrimary = true;
                matchType = 'primary';
                matchBadge = 'Rekomendasi Utama • Spesialis Anak';
                matchReason = `Sangat direkomendasikan untuk pasien usia anak (${age} tahun).`;
            } else if (d.specId === cls.specId) {
                score += 150;
                isPrimary = true;
                matchType = 'primary';
                matchBadge = `Rekomendasi Utama • ${dSpec.short}`;
                matchReason = `Keahlian tepat menangani ${cls.reason || 'keluhan yang dialami'}.`;
            } else if (d.specId === 'sp-umum') {
                score += 75;
                matchType = 'general';
                matchBadge = 'Dokter Umum • Praktik Terbuka';
                matchReason = 'Penanganan menyeluruh keluhan harian dan penilaian awal.';
            } else {
                score += 30;
                matchType = 'related';
                matchBadge = `Spesialis • ${dSpec.short}`;
                matchReason = 'Pilihan dokter spesialis lain yang siap melayani.';
            }

            return {
                id: d.id,
                name: d.name,
                title: d.title,
                specId: d.specId,
                specName: dSpec.name,
                specShort: dSpec.short,
                rating: d.rating || 4.8,
                experience: d.experience || 5,
                patients: d.patients || 500,
                schedule: d.schedule || 'Senin–Jumat, 09:00–15:00',
                about: d.about || '',
                score,
                isPrimary,
                matchType,
                matchBadge,
                matchReason,
            };
        });

        scored.sort((a, b) => b.score - a.score);

        const primaryMatches = scored.filter((d) => d.matchType === 'primary');
        const generalMatches = scored.filter((d) => d.matchType === 'general');

        const recs = [];
        primaryMatches.slice(0, 2).forEach((d) => recs.push(d));
        if (cls.specId !== 'sp-umum' && generalMatches.length) {
            recs.push(generalMatches[0]);
        }
        scored.forEach((d) => {
            if (recs.length < 3 && !recs.some((r) => r.id === d.id)) {
                recs.push(d);
            }
        });

        return {
            targetSpec,
            reason: cls.reason,
            isChild,
            recommendations: recs,
            allDoctors: scored,
        };
    }

    function createRecommendationMessage(session, user) {
        const textToAnalyze = (session.complaint || '') + ' ' + (session.triageSummary || '');
        const patientUser = user || (MC.db && MC.db.userById ? MC.db.userById(session.patientId) : null);
        const recData = recommendDoctors(textToAnalyze, session.symptomIds, patientUser);
        const specName = recData.targetSpec ? recData.targetSpec.name : 'Dokter Spesialis';

        const text = `Terima kasih atas penjelasan yang Anda berikan. Saya telah menyelesaikan asesmen awal keluhan Anda. Berdasarkan gejala yang teridentifikasi, sesi konsultasi ini paling tepat dilanjutkan dengan dokter di bidang **${specName}** atau dokter umum terkait.

Berikut rekomendasi pilihan dokter terbaik yang siap melanjutkan sesi konsultasi Anda. Silakan pilih dokter yang Anda inginkan:`;

        return {
            id: MC.uid('msg'),
            sender: 'triage',
            text,
            at: new Date().toISOString(),
            meta: {
                type: 'doctor_recommendations',
                specId: recData.targetSpec.id,
                specName: recData.targetSpec.name,
                reason: recData.reason,
                recommendations: recData.recommendations,
                allDoctors: recData.allDoctors,
            },
        };
    }

    /* ---------------------------------------------------------- messages */
    function push(session, sender, text, meta) {
        const data = MC.db.data;
        const s = data.sessions.find((x) => x.id === session.id);
        if (!s) return;
        s.messages.push({
            id: MC.uid('msg'),
            sender,
            text,
            at: new Date().toISOString(),
            meta: meta || null,
        });
        MC.store.write(data);
    }

    /* ---------------------------------------------------------- triage */
    function triageCount(session) {
        return session.messages.filter((m) => m.sender === 'triage').length;
    }

    function triageReply(session) {
        const n = triageCount(session);
        const spec = MC.db.specById(MC.engine.classify(session.complaint, session.symptomIds).specId);
        const questions = [
            `Halo ${session.patientName.split(' ')[0]}, saya Asisten Triage Medicare. Terima kasih sudah menceritakan keluhan Anda. Sudah berapa lama keluhan ini berlangsung, dan apakah memberat saat beraktivitas?`,
            `Baik, saya catat. Apakah Anda sudah mencoba obat atau tindakan apa pun sebelumnya? Dan apakah ada riwayat alergi obat atau penyakit bawaan yang perlu kami perhatikan?`,
            `Terima kasih. Berdasarkan penjelasan Anda, keluhan ini mengarah ke bidang ${spec ? spec.name : 'dokter umum'}. Saya telah menyusun sugesti rekomendasi dokter yang sesuai untuk Anda.`,
        ];
        return questions[Math.min(n, questions.length - 1)];
    }

    function handover(session, doctorIdOrSpecId) {
        const data = MC.db.data;
        const s = data.sessions.find((x) => x.id === session.id);
        if (!s) return null;

        // Cek apakah parameter berupa id dokter langsung
        let doc = data.doctors.find((d) => d.id === doctorIdOrSpecId && d.active);
        // Jika bukan, cari dokter berdasarkan spesialisasi
        if (!doc) doc = doctorForSpec(doctorIdOrSpecId);
        // Fallback ke dokter aktif mana pun
        if (!doc) doc = data.doctors.find((d) => d.active) || null;
        if (!doc) return null;

        s.doctorId = doc.id;
        s.doctorName = doc.name;
        s.assignedTo = doc.id;
        s.status = 'IN_CHAT';

        s.messages.push({
            id: MC.uid('msg'),
            sender: 'system',
            text: `Sesi berhasil diteruskan ke ${doc.name} — ${doc.title}. Rekam triage dan keluhan Anda telah diserahkan.`,
            at: new Date().toISOString(),
        });
        s.messages.push({
            id: MC.uid('msg'),
            sender: 'doctor',
            text: `Halo ${session.patientName.split(' ')[0]}, saya ${doc.name}. Saya sudah membaca rangkuman keluhan Anda: "${s.triageSummary}". Saya akan membantu menelusuri kondisi Anda lebih mendalam. Boleh dijelaskan bagaimana keluhan berkembang dari hari ke hari, dan apakah ada faktor yang memperberat?`,
            at: new Date().toISOString(),
        });

        MC.store.write(data);
        MC.db.notify('doctor', doc.id, `Sesi baru ${s.code} dari ${s.patientName} menunggu Anda.`);
        MC.db.log(doc.name, 'SESSION_HANDOVER', `Sesi ${s.code} dialihkan ke ${doc.name}.`, 'info');
        return doc;
    }

    /* ---------------------------------------------------------- doctor bot */
    const DOCTOR_QUESTIONS = [
        'Terima kasih. Apakah keluhan disertai demam, dan bila ya, berapa suhu tubuh terakhir yang diukur?',
        'Apakah ada kondisi lain seperti mual, pusing, atau nyeri saat menelan?',
        'Apakah Anda sedang mengonsumsi obat rutin atau memiliki penyakit bawaan tertentu?',
    ];

    function doctorTurns(session) {
        return session.messages.filter((m) => m.sender === 'doctor').length;
    }

    function canFinalize(session) {
        return doctorTurns(session) >= 2 && session.status === 'IN_CHAT';
    }

    function doctorReply(session, patientText) {
        const turns = doctorTurns(session);
        if (turns - 1 < DOCTOR_QUESTIONS.length) {
            return DOCTOR_QUESTIONS[Math.min(turns - 1, DOCTOR_QUESTIONS.length - 1)];
        }
        return 'Baik, informasi tersebut cukup membantu. Berdasarkan pola keluhan yang Anda sampaikan, saya sudah dapat menyusun kesimpulan awal dan rencana terapi. Silakan tekan "Selesaikan Konsultasi" agar saya terbitkan e-resep digital Anda.';
    }

    /* ---------------------------------------------------------- knowledge */
    const PLAYBOOK = {
        'sp-pulmo': {
            dx: 'Bronkitis Akut Ringan',
            icd10: 'J20.9',
            notes: 'Batuk berdahak dengan sesak ringan, tanpa tanda distress napas berat.',
            advice: 'Istirahat 2 hari, hidrasi air hangat 2–2,5 L/hari, hindari asap rokok dan pendingin ruangan berlebih. Kontrol bila sesak memberat.',
            meds: [
                { medicineId: 'med-ambroxol', quantity: 1, dosage: '3 x 1 sendok takar (5 ml) sehari', timing: 'Sesudah makan', notes: 'Pengencer dahak' },
                { medicineId: 'med-vitc', quantity: 10, dosage: '1 x 1 tablet sehari', timing: 'Pagi sesudah makan', notes: 'Menjaga daya tahan tubuh' },
                { medicineId: 'med-salbutamol', quantity: 10, dosage: '3 x 1 tablet sehari', timing: 'Saat mengi/sesak', notes: 'Pereda bronkospasme ringan' },
            ],
        },
        'sp-gi': {
            dx: 'Gastroesophageal Reflux Disease (GERD)',
            icd10: 'K21.9',
            notes: 'Nyeri ulu hati dan sensasi terbakar, dipicu pola makan tidak teratur.',
            advice: 'Makan porsi kecil tetapi sering, hindari kopi/pedas/makan 3 jam sebelum tidur, elevasi kepala tempat tidur 15–20 cm.',
            meds: [
                { medicineId: 'med-omeprazole', quantity: 14, dosage: '1 x 1 kapsul sehari', timing: '30 menit sebelum makan pagi', notes: 'Penghambat pompa proton' },
                { medicineId: 'med-antasida', quantity: 10, dosage: '3 x 1 tablet sehari', timing: 'Sesudah makan / saat nyeri', notes: 'Netralisir asam lambung' },
            ],
        },
        'sp-derma': {
            dx: 'Urtikaria Akut (Alergi Kulit)',
            icd10: 'L50.9',
            notes: 'Ruam kemerahan dan gatal akut, tanpa tanda angioedema jalan napas.',
            advice: 'Hindari pemicu (makanan laut, debu, deterjen), kompres dingin, jangan menggaruk. Segera ke IGD bila bengkak wajah/bibir atau sesak.',
            meds: [
                { medicineId: 'med-cetirizine', quantity: 10, dosage: '1 x 1 tablet sehari', timing: 'Malam hari', notes: 'Antihistamin' },
                { medicineId: 'med-loratadine', quantity: 10, dosage: '1 x 1 tablet sehari', timing: 'Pagi hari', notes: 'Alternatif antihistamin non-sedatif' },
            ],
        },
        'sp-jantung': {
            dx: 'Palpitasi dengan Kecurigaan Aritmia Ringan',
            icd10: 'R00.2',
            notes: 'Jantung berdebar tanpa nyeri dada menjalar, tanpa keringat dingin.',
            advice: 'Batasi kafein dan stimulan, tidur cukup, hindari olahraga berat sementara. Wajib evaluasi EKG di fasilitas kesehatan.',
            meds: [
                { medicineId: 'med-vitc', quantity: 10, dosage: '1 x 1 tablet sehari', timing: 'Pagi sesudah makan', notes: 'Suportif' },
            ],
        },
        'sp-anak': {
            dx: 'Demam Akut Non-Spesifik pada Anak',
            icd10: 'R50.9',
            notes: 'Demam akut tanpa tanda bahaya, status hidrasi baik.',
            advice: 'Pantau suhu tiap 4 jam, kompres hangat, pastikan asupan cairan. Segera ke IGD bila kejang, lemas, atau tidak mau minum.',
            meds: [
                { medicineId: 'med-pct-sirup', quantity: 1, dosage: '3 x 1 sendok takar (5 ml) sesuai berat badan', timing: 'Saat demam', notes: 'Antipiretik anak' },
                { medicineId: 'med-ors', quantity: 1, dosage: 'Sesuai kebutuhan', timing: 'Setelah BAB cair', notes: 'Rehidrasi' },
            ],
        },
        'sp-umum': {
            dx: 'Infeksi Saluran Napas Atas (Common Cold)',
            icd10: 'J06.9',
            notes: 'Keluhan ringan saluran napas atas tanpa tanda komplikasi.',
            advice: 'Istirahat cukup, minum air hangat, konsumsi makanan bergizi. Kontrol bila demam >3 hari atau sesak muncul.',
            meds: [
                { medicineId: 'med-pct', quantity: 10, dosage: '3 x 1 tablet sehari', timing: 'Saat demam/nyeri', notes: 'Antipiretik & analgesik' },
                { medicineId: 'med-vitc', quantity: 10, dosage: '1 x 1 tablet sehari', timing: 'Pagi sesudah makan', notes: 'Suportif' },
            ],
        },
    };

    function allergyConflict(medicine, patientAllergies) {
        const a = String(patientAllergies || '').toLowerCase();
        if (!a || /tidak ada|none|tidak memiliki/.test(a)) return false;
        return (medicine.allergyTags || []).some((tag) => a.indexOf(tag) !== -1);
    }

    function buildPlan(session) {
        const data = MC.db.data;
        const user = data.users.find((u) => u.id === session.patientId);
        const patient = (user && user.patient) || {};
        const specId = (function () {
            const doc = data.doctors.find((d) => d.id === session.doctorId);
            return doc ? doc.specId : 'sp-umum';
        })();

        let plan = MC.clone(PLAYBOOK[specId] || PLAYBOOK['sp-umum']);

        /* age-based routing for children */
        const age = MC.age(patient.dob);
        if (age !== null && age < 12) {
            plan = MC.clone(PLAYBOOK['sp-anak']);
        }

        const items = [];
        const conflicts = [];
        plan.meds.forEach((m) => {
            const med = MC.db.medicineById(m.medicineId);
            if (!med || !med.active) return;
            if (allergyConflict(med, patient.allergies)) {
                conflicts.push(med.name);
                return;
            }
            items.push({
                medicineId: med.id,
                name: med.name,
                quantity: m.quantity,
                dosage: m.dosage,
                timing: m.timing,
                notes: m.notes,
                className: med.className,
            });
        });

        return { plan, items, conflicts, patient, specId };
    }

    function finalize(session) {
        const data = MC.db.data;
        const s = data.sessions.find((x) => x.id === session.id);
        if (!s) return { ok: false, message: 'Sesi tidak ditemukan.' };

        const { plan, items, conflicts } = buildPlan(s);
        if (!items.length) {
            return { ok: false, message: 'Tidak ada obat aman yang dapat diresepkan. Rujuk pasien ke fasilitas kesehatan.' };
        }

        const now = new Date().toISOString();
        const dxId = MC.uid('dx');
        data.diagnoses.push({
            id: dxId,
            sessionId: s.id,
            primary: plan.dx,
            icd10: plan.icd10,
            notes: plan.notes,
            advice: plan.advice,
            createdAt: now,
        });

        const rxNumber = 'RX-' + now.slice(0, 10).replace(/-/g, '') + '-' + String(200 + data.prescriptions.length).slice(-3);
        const rx = {
            id: MC.uid('rx'),
            rxNumber,
            sessionId: s.id,
            sessionCode: s.code,
            patientId: s.patientId,
            patientName: s.patientName,
            doctorId: s.doctorId,
            doctorName: s.doctorName,
            diagnosis: plan.dx,
            icd10: plan.icd10,
            clinicalNotes: plan.notes,
            advice: plan.advice,
            items,
            issuedAt: now,
            expiryDate: new Date(Date.now() + 7 * 864e5).toISOString(),
            status: 'ISSUED',
        };
        data.prescriptions.unshift(rx);

        s.status = 'COMPLETED';
        s.completedAt = now;
        s.messages.push({
            id: MC.uid('msg'),
            sender: 'doctor',
            text: `Konsultasi selesai. Diagnosis kerja: ${plan.dx} (ICD-10: ${plan.icd10}). E-resep digital ${rxNumber} telah diterbitkan dan dapat diunduh.`,
            at: now,
        });
        s.messages.push({ id: MC.uid('msg'), sender: 'system', text: `E-resep ${rxNumber} siap diunduh.`, at: now, meta: { rxNumber } });

        MC.store.write(data);
        MC.db.notify('patient', s.patientId, `E-resep ${rxNumber} dari ${s.doctorName} sudah terbit.`);
        MC.db.log(s.doctorName, 'PRESCRIPTION_ISSUED', `E-resep ${rxNumber} untuk ${s.patientName}.`, 'success');

        return { ok: true, rx, plan, conflicts };
    }

    function startSession(patientUser, opts) {
        const data = MC.db.data;
        const now = new Date().toISOString();
        const codeDate = now.slice(0, 10).replace(/-/g, '');
        const session = {
            id: MC.uid('ses'),
            code: 'MC-' + codeDate + '-' + String(3000 + data.sessions.length).slice(-4),
            patientId: patientUser.id,
            patientName: patientUser.fullName,
            doctorId: null,
            doctorName: 'Bot Penengah',
            categoryId: opts.categoryId,
            symptomIds: opts.symptomIds || [],
            complaint: opts.complaint,
            triageSummary: opts.complaint,
            status: 'IN_TRIAGE',
            redFlag: false,
            messages: [],
            createdAt: now,
            completedAt: null,
            assignedTo: null,
        };
        data.sessions.unshift(session);
        MC.store.write(data);
        return session;
    }

    function addMessage(sessionId, sender, text) {
        const data = MC.db.data;
        const s = data.sessions.find((x) => x.id === sessionId);
        if (!s) return null;
        s.messages.push({ id: MC.uid('msg'), sender, text, at: new Date().toISOString() });
        MC.store.write(data);
        return s;
    }

    return {
        detectRedFlags,
        classify,
        doctorForSpec,
        triageReply,
        handover,
        doctorReply,
        canFinalize,
        finalize,
        startSession,
        addMessage,
        buildPlan,
        allergyConflict,
        push,
        PLAYBOOK,
        recommendDoctors,
        createRecommendationMessage,
    };
})();
