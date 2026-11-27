/* =====================================================================
   MEDICARE CONSULT — AUTH (registrasi, login, sesi tersimpan lokal)
   ===================================================================== */

const SESSION_KEY = 'medicare_session';

MC.auth = {
    current() {
        this._reason = null;
        try {
            const raw = localStorage.getItem(SESSION_KEY);
            if (!raw) return null;
            const s = JSON.parse(raw);
            if (!s || !s.userId) return null;
            if (s.expiresAt && Date.now() > s.expiresAt) {
                localStorage.removeItem(SESSION_KEY);
                this._reason = 'expired';
                return null;
            }
            const user = MC.db.userById(s.userId);
            if (!user) {
                localStorage.removeItem(SESSION_KEY);
                this._reason = 'missing';
                return null;
            }
            if (user.status !== 'active') {
                localStorage.removeItem(SESSION_KEY);
                this._reason = user.status === 'pending' ? 'pending' : 'inactive';
                return null;
            }
            return { ...s, user };
        } catch (e) {
            return null;
        }
    },

    user() {
        const s = this.current();
        return s ? s.user : null;
    },

    role() {
        const u = this.user();
        return u ? u.role : null;
    },

    setSession(user, remember) {
        const ttl = remember ? 30 * 864e5 : 12 * 36e5;
        localStorage.setItem(
            SESSION_KEY,
            JSON.stringify({
                userId: user.id,
                role: user.role,
                startedAt: new Date().toISOString(),
                expiresAt: Date.now() + ttl,
                remember: !!remember,
            })
        );
    },

    login(identifier, password, expectedRole) {
        const data = MC.db.data;
        const id = String(identifier || '').trim().toLowerCase();
        const pass = String(password || '');
        if (!id || !pass) return { ok: false, message: 'Email/NIK dan kata sandi wajib diisi.' };

        const user = data.users.find((u) => {
            if (u.email.toLowerCase() === id) return true;
            if (u.role === 'patient' && u.patient && u.patient.nik && u.patient.nik === id) return true;
            return false;
        });

        if (!user) return { ok: false, message: 'Akun tidak ditemukan. Periksa email/NIK atau daftar terlebih dahulu.' };
        if (user.passwordHash !== MC.hash(pass)) return { ok: false, message: 'Kata sandi salah. Silakan coba lagi.' };
        if (user.status === 'inactive') return { ok: false, message: 'Akun Anda nonaktif. Hubungi administrator Medicare Consult.' };
        if (user.status === 'suspended') return { ok: false, message: 'Akun Anda ditangguhkan karena pelanggaran ketentuan layanan.' };
        if (user.status === 'pending') {
            const what =
                user.role === 'doctor'
                    ? 'Akun dokter Anda masih menunggu verifikasi nomor SIP oleh administrator.'
                    : 'Akun Anda masih menunggu aktivasi oleh administrator.';
            return { ok: false, message: what + ' Anda akan bisa masuk setelah akun diaktifkan.' };
        }
        if (user.status !== 'active') return { ok: false, message: 'Akun Anda belum aktif. Hubungi administrator Medicare Consult.' };

        if (expectedRole && expectedRole !== 'any' && user.role !== expectedRole) {
            const label = { patient: 'Pasien', doctor: 'Dokter', admin: 'Administrator' }[user.role] || user.role;
            return { ok: false, message: `Akun ini terdaftar sebagai ${label}. Pilih tab peran yang sesuai.` };
        }

        return { ok: true, user };
    },

    emailExists(email) {
        const e = String(email || '').trim().toLowerCase();
        return MC.db.data.users.some((u) => u.email.toLowerCase() === e);
    },

    register(payload) {
        const data = MC.db.data;
        const email = String(payload.email || '').trim().toLowerCase();
        const name = String(payload.fullName || '').trim();
        const password = String(payload.password || '');
        const role = payload.role || 'patient';

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, message: 'Format email tidak valid.' };
        if (name.length < 3) return { ok: false, message: 'Nama lengkap minimal 3 karakter.' };
        if (password.length < 8) return { ok: false, message: 'Kata sandi minimal 8 karakter.' };
        if (this.emailExists(email)) return { ok: false, message: 'Email sudah terdaftar. Silakan masuk atau gunakan email lain.' };
        if (['patient', 'doctor', 'admin'].indexOf(role) === -1) return { ok: false, message: 'Peran tidak valid.' };

        const user = {
            id: MC.uid('usr'),
            email,
            passwordHash: MC.hash(password),
            role,
            fullName: name,
            phone: String(payload.phone || '').trim(),
            status: role === 'doctor' ? 'pending' : 'active',
            createdAt: new Date().toISOString(),
            patient:
                role === 'patient'
                    ? {
                          nik: '',
                          dob: '',
                          gender: '',
                          bloodType: 'UNKNOWN',
                          weight: 0,
                          height: 0,
                          allergies: '',
                          chronic: '',
                          address: '',
                          profileCompleted: false,
                      }
                    : undefined,
        };

        if (role === 'doctor') {
            const specId = payload.specId || 'sp-umum';
            const doctor = {
                id: MC.uid('doc'),
                userId: user.id,
                name: payload.title ? `${name}, ${payload.title}` : name,
                title: MC.db.specName(specId),
                specId,
                sip: payload.sip || 'SIP-MENUNGGU-VERIFIKASI',
                avatar: '',
                experience: Number(payload.experience || 0),
                rating: 0,
                patients: 0,
                about: payload.about || '',
                active: false,
                schedule: 'Belum ditentukan',
            };
            data.doctors.push(doctor);
            user.doctorId = doctor.id;
        }

        data.users.push(user);
        MC.store.write(data);

        MC.db.log(name, 'REGISTER', `Akun baru terdaftar sebagai ${role}.`, 'success');
        return { ok: true, user };
    },

    logout() {
        localStorage.removeItem(SESSION_KEY);
    },

    updatePassword(userId, oldPass, newPass) {
        const data = MC.db.data;
        const user = data.users.find((u) => u.id === userId);
        if (!user) return { ok: false, message: 'Akun tidak ditemukan.' };
        if (user.passwordHash !== MC.hash(oldPass)) return { ok: false, message: 'Kata sandi lama salah.' };
        if (String(newPass).length < 8) return { ok: false, message: 'Kata sandi baru minimal 8 karakter.' };
        user.passwordHash = MC.hash(newPass);
        MC.store.write(data);
        return { ok: true };
    },

    updateProfile(userId, patch) {
        const data = MC.db.data;
        const user = data.users.find((u) => u.id === userId);
        if (!user) return { ok: false, message: 'Akun tidak ditemukan.' };
        Object.assign(user, patch);
        MC.store.write(data);
        return { ok: true, user };
    },

    /* Redirect helpers ------------------------------------------------- */
    homeFor(role) {
        return { patient: 'dashboard.html', doctor: 'doctor.html', admin: 'admin.html' }[role] || 'login.html';
    },

    requireRole(roles) {
        const s = this.current();
        if (!s) {
            const reason = this._reason;
            this._reason = null;
            const q = reason ? '&reason=' + reason : '';
            const next = encodeURIComponent(location.pathname.split('/').pop() + location.search);
            location.replace('login.html?next=' + next + q);
            return null;
        }
        const allowed = Array.isArray(roles) ? roles : [roles];
        if (allowed.length && allowed.indexOf(s.user.role) === -1) {
            location.replace(this.homeFor(s.user.role));
            return null;
        }
        return s.user;
    },

    guard() {
        const s = this.current();
        if (!s) {
            const next = encodeURIComponent(location.pathname.split('/').pop() + location.search);
            location.replace('login.html?next=' + next);
            return null;
        }
        return s.user;
    },
};

/* Patient profile completeness (gatekeeper) ------------------------------ */
MC.profileCompleteness = function (user) {
    if (!user || user.role !== 'patient') return { percent: 0, missing: [], complete: false };
    const p = user.patient || {};
    const fields = [
        ['nik', 'NIK (16 digit)', (v) => /^\d{16}$/.test(String(v || ''))],
        ['dob', 'Tanggal lahir', (v) => !!v],
        ['gender', 'Jenis kelamin', (v) => v === 'MALE' || v === 'FEMALE'],
        ['bloodType', 'Golongan darah', (v) => !!v && v !== 'UNKNOWN'],
        ['weight', 'Berat badan', (v) => parseFloat(v) > 0],
        ['height', 'Tinggi badan', (v) => parseFloat(v) > 0],
        ['allergies', 'Riwayat alergi obat', (v) => String(v || '').trim().length > 0],
        ['chronic', 'Riwayat penyakit bawaan', (v) => String(v || '').trim().length > 0],
        ['address', 'Alamat domisili', (v) => String(v || '').trim().length > 2],
    ];
    const missing = fields.filter((f) => !f[2](p[f[0]])).map((f) => f[1]);
    const percent = Math.round(((fields.length - missing.length) / fields.length) * 100);
    p.profileCompleted = missing.length === 0;
    return { percent, missing, complete: missing.length === 0 };
};
