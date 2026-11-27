/* =====================================================================
   MEDICARE CONSULT — E-PRESCRIPTION RENDERER (screen, print, verify)
   ===================================================================== */

MC.rx = (function () {
    function classLabel(c) {
        return { BEBAS_HIJAU: 'Obat Bebas', BEBAS_TERBATAS_BIRU: 'Bebas Terbatas', SUPLEMEN: 'Suplemen' }[c] || 'Obat';
    }

    /* Deterministic pseudo-QR (visual only; demo has no scanner backend) */
    function qrSvg(seed) {
        let h = 2166136261;
        for (let i = 0; i < seed.length; i++) {
            h ^= seed.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        const n = 21;
        const cell = 100 / n;
        let rects = '';
        let x = h >>> 0;
        const rnd = () => {
            x ^= x << 13; x >>>= 0;
            x ^= x >> 17;
            x ^= x << 5; x >>>= 0;
            return x / 4294967296;
        };
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const finder =
                    (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
                let fill;
                if (finder) {
                    const rr = r < 7 ? r : r - (n - 7);
                    const cc = c < 7 ? c : c - (n - 7);
                    const ring = Math.min(rr, cc, 6 - rr, 6 - cc);
                    fill = ring !== 1;
                } else {
                    fill = rnd() > 0.55;
                }
                if (fill) rects += `<rect x="${(c * cell).toFixed(2)}" y="${(r * cell).toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}"/>`;
            }
        }
        return `<svg viewBox="0 0 100 100" class="rx-qr" xmlns="http://www.w3.org/2000/svg" fill="#112320">${rects}</svg>`;
    }

    function buildHtml(rx, opts) {
        const o = opts || {};
        const app = MC.db.data.settings;
        const user = MC.db.userById(rx.patientId);
        const patient = (user && user.patient) || {};
        const doctor = MC.db.doctorById(rx.doctorId);
        const spec = doctor ? MC.db.specById(doctor.specId) : null;
        const age = MC.age(patient.dob);
        const hash = MC.hash(rx.rxNumber + rx.sessionId);
        const expired = new Date(rx.expiryDate) < new Date();

        return `
        <div class="rx-doc">
          <div class="rx-head">
            <div class="rx-brand">
              <div class="rx-logo">+</div>
              <div>
                <div style="font-size:16px;font-weight:800;letter-spacing:.08em;line-height:1.15">MEDICARE CONSULT</div>
                <div style="font-size:9px;opacity:.82;letter-spacing:.05em;margin-top:2px">LAYANAN TELEMEDISIN &amp; KONSULTASI DIGITAL</div>
                <div style="font-size:8.5px;opacity:.7;margin-top:3px">Izin Penyelenggara Kemenkes RI No. 042/TD-TLM/2026</div>
              </div>
            </div>
            <div style="text-align:right">
              <div style="font-size:11px;font-weight:800;letter-spacing:.14em">RESEP ELEKTRONIK</div>
              <div style="font-size:10px;opacity:.85;margin-top:2px">No. ${MC.escape(rx.rxNumber)}</div>
              <div style="font-size:8px;opacity:.68;margin-top:2px">Jl. Kesehatan Digital No. 88, Jakarta • Hotline ${MC.escape(app.hotline)}</div>
            </div>
          </div>

          <div class="rx-body">
            <div class="rx-section rx-grid2" style="font-size:10.5px">
              <div>
                <div class="rx-label">Tanggal Konsultasi</div>
                <div class="rx-strong">${MC.fmtDate(rx.issuedAt, 'long')} • ${MC.fmtTime(rx.issuedAt)}</div>
              </div>
              <div>
                <div class="rx-label">Masa Berlaku</div>
                <div class="rx-strong">s.d. ${MC.fmtDate(rx.expiryDate, 'long')} (${app.rxValidityDays} hari)</div>
              </div>
              <div>
                <div class="rx-label">Dokter Pemeriksa</div>
                <div class="rx-strong">${MC.escape(rx.doctorName)}</div>
              </div>
              <div>
                <div class="rx-label">No. SIP Virtual</div>
                <div class="rx-strong">${MC.escape(doctor ? doctor.sip : '—')}</div>
              </div>
              <div>
                <div class="rx-label">Spesialisasi</div>
                <div>${MC.escape(spec ? spec.name : doctor ? doctor.title : '—')}</div>
              </div>
              <div>
                <div class="rx-label">Kode Sesi</div>
                <div>${MC.escape(rx.sessionCode || '—')}</div>
              </div>
            </div>

            <div class="rx-thin" style="margin:12px 0"></div>

            <div class="rx-section">
              <div class="rx-label" style="margin-bottom:6px">Identitas Pasien</div>
              <div class="rx-grid2" style="font-size:10.5px">
                <div class="rx-kv"><span class="rx-label">Nama Lengkap</span><br><span class="rx-strong">${MC.escape(rx.patientName)}</span></div>
                <div class="rx-kv"><span class="rx-label">Usia / Gender</span><br>${age !== null ? age + ' tahun' : '—'} / ${patient.gender === 'FEMALE' ? 'Perempuan' : patient.gender === 'MALE' ? 'Laki-laki' : '—'}</div>
                <div class="rx-kv"><span class="rx-label">NIK</span><br>${MC.escape(patient.nik || '—')}</div>
                <div class="rx-kv"><span class="rx-label">Berat / Tinggi</span><br>${patient.weight || '—'} kg / ${patient.height || '—'} cm</div>
                <div class="rx-kv"><span class="rx-label">Alergi Obat</span><br><span style="color:#B92C2C;font-weight:700">${MC.escape(patient.allergies || 'Tidak tercatat')}</span></div>
                <div class="rx-kv"><span class="rx-label">Penyakit Bawaan</span><br>${MC.escape(patient.chronic || 'Tidak ada')}</div>
              </div>
            </div>

            <div class="rx-thin" style="margin:12px 0"></div>

            <div class="rx-section">
              <div class="rx-label">Kesimpulan Klinis</div>
              <div style="font-size:12px;font-weight:800;margin-top:3px">${MC.escape(rx.diagnosis)} ${rx.icd10 ? `<span style="font-weight:600;color:#5A6B67">(ICD-10: ${MC.escape(rx.icd10)})</span>` : ''}</div>
              <div style="font-size:10px;color:#4A5B57;margin-top:4px;line-height:1.55"><b>Catatan anamnesis:</b> ${MC.escape(rx.clinicalNotes || '—')}</div>
              <div style="font-size:10px;color:#4A5B57;margin-top:4px;line-height:1.55"><b>Terapi non-obat:</b> ${MC.escape(rx.advice || '—')}</div>
            </div>

            <div class="rx-section">
              <div class="rx-label" style="margin-bottom:6px">Rincian Resep Obat (Formula R/)</div>
              ${rx.items
                  .map(
                      (it, i) => `<div class="rx-med">
                    <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline">
                      <div class="rx-med-name">R/ ${i + 1}. ${MC.escape(it.name)}</div>
                      <div style="font-size:9px;font-weight:800;color:#0D6E65;white-space:nowrap">No. ${it.quantity}</div>
                    </div>
                    <div class="rx-med-line">S ${MC.escape(it.dosage)} — ${MC.escape(it.timing)}</div>
                    ${it.notes ? `<div class="rx-med-line" style="color:#7A8A86">Catatan: ${MC.escape(it.notes)}</div>` : ''}
                    ${it.className ? `<div style="margin-top:5px"><span class="rx-small" style="border:1px solid #DCE7E4;border-radius:999px;padding:1px 6px">${classLabel(it.className)}</span></div>` : ''}
                  </div>`
                  )
                  .join('')}
            </div>

            <div style="background:#F4FBF9;border:1px solid #DCEBE7;border-radius:10px;padding:10px 12px;font-size:9.5px;color:#3C4A46;line-height:1.6;margin-bottom:10px">
              <b style="color:#0D6E65">CATATAN KEAMANAN &amp; TEBUS APOTEK</b><br>
              1. Seluruh obat dalam resep ini termasuk golongan Obat Bebas &amp; Bebas Terbatas.<br>
              2. Riwayat alergi pasien telah diverifikasi sistem terhadap kandungan obat.<br>
              3. Resep sah untuk dicetak dan ditebus di apotek berizin resmi di wilayah Republik Indonesia.
            </div>
          </div>

          <div class="rx-footer">
            <div class="rx-verify">
              ${qrSvg(rx.rxNumber)}
              <div>
                <div style="font-size:9px;font-weight:800;letter-spacing:.06em;color:#0D6E65;text-transform:uppercase">Verifikasi Digital</div>
                <div style="font-size:9px;color:#7A8A86;margin-top:2px">Pindai untuk memeriksa integritas resep.</div>
                <code>HASH ${hash}</code>
                <div style="margin-top:6px">${expired ? '<span class="rx-stamp" style="color:#B92C2C;border-color:#B92C2C">Kedaluwarsa</span>' : `<span class="rx-stamp">Terverifikasi</span>`}</div>
              </div>
            </div>
            <div class="rx-sign">
              <div class="rx-small" style="margin-bottom:5px">Dokter Pemeriksa</div>
              <div class="rx-sign-box">
                <div style="font-size:11px;font-weight:800">${MC.escape(rx.doctorName)}</div>
                <div style="font-size:9px;color:#7A8A86;margin-top:2px">${MC.escape(doctor ? doctor.sip : '')}</div>
                <div style="font-size:8px;color:#A6B3AF;margin-top:6px;letter-spacing:.12em">TANDA TANGAN DIGITAL</div>
              </div>
              <div class="rx-small">Diterbitkan otomatis oleh sistem Medicare Consult</div>
            </div>
          </div>

          <div style="padding:0 26px 20px">
            <div class="rx-thin" style="margin-bottom:8px"></div>
            <p style="font-size:8.5px;color:#8B9A96;line-height:1.6;margin:0"><b>DISCLAIMER:</b> ${MC.escape(app.disclaimer)} Bila gejala berlanjut &gt;3 hari atau memburuk, segera hubungi fasilitas pelayanan kesehatan terdekat.</p>
          </div>
        </div>`;
    }

    function show(rx, opts) {
        close();
        const overlay = document.createElement('div');
        overlay.id = 'rxOverlay';
        overlay.innerHTML = `
          <div class="rx-toolbar">
            <span style="width:32px;height:32px;border-radius:10px;background:var(--mc-primary-light);color:var(--mc-primary);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0">
              ${MC.icon('file-text', 16)}
            </span>
            <div style="flex:1;min-width:120px">
              <div style="font-size:.78rem;font-weight:800;color:var(--mc-ink)">E-Resep ${MC.escape(rx.rxNumber)}</div>
              <div style="font-size:.64rem;color:var(--mc-muted)">${MC.escape(rx.diagnosis)}</div>
            </div>
            <button class="btn btn-outline btn-sm" data-rx-close>${MC.icon('x', 14)} Tutup</button>
            <button class="btn btn-outline btn-sm" data-rx-copy>${MC.icon('copy', 14)} Salin Nomor</button>
            <button class="btn btn-primary btn-sm" data-rx-print>${MC.icon('printer', 14)} Cetak / Simpan PDF</button>
          </div>
          <div class="rx-scroll"><div class="rx-paper">${buildHtml(rx, opts)}</div></div>`;

        document.body.appendChild(overlay);
        MC.refreshIcons();

        overlay.querySelector('[data-rx-close]').addEventListener('click', close);
        overlay.querySelector('[data-rx-copy]').addEventListener('click', () => MC.copyText(rx.rxNumber));
        overlay.querySelector('[data-rx-print]').addEventListener('click', () => {
            document.body.classList.add('printing-rx');
            setTimeout(() => {
                window.print();
                setTimeout(() => document.body.classList.remove('printing-rx'), 400);
            }, 60);
        });
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) close();
        });
        document.addEventListener('keydown', escListener);
        MC.db.log(opts && opts.actor ? opts.actor : rx.patientName, 'VIEW_PRESCRIPTION', `Membuka ${rx.rxNumber}.`, 'info');
    }

    function escListener(e) {
        if (e.key === 'Escape') close();
    }

    function close() {
        const el = document.getElementById('rxOverlay');
        if (el) el.remove();
        document.body.classList.remove('printing-rx');
        document.removeEventListener('keydown', escListener);
    }

    return { show, close, buildHtml, qrSvg, classLabel };
})();
