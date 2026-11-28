/* =====================================================================
   MEDICARE CONSULT — APP SHELL (sidebar, topbar, guard, notifikasi)
   ===================================================================== */

MC.nav = {
    patient: [
        { group: 'Layanan' },
        { page: 'dashboard', href: 'dashboard.html', icon: 'layout-dashboard', label: 'Dashboard' },
        { page: 'consult', href: 'consult.html', icon: 'stethoscope', label: 'Mulai Konsultasi' },
        { page: 'records', href: 'records.html', icon: 'history', label: 'Riwayat Konsultasi' },
        { page: 'prescriptions', href: 'prescriptions.html', icon: 'pill', label: 'E-Resep Saya' },
        { group: 'Akun' },
        { page: 'profile', href: 'profile.html', icon: 'user-round', label: 'Profil & Rekam Medis' },
    ],
    doctor: [
        { group: 'Praktik' },
        { page: 'doctor', href: 'doctor.html', icon: 'layout-dashboard', label: 'Dashboard Dokter' },
        { page: 'queue', href: 'doctor.html?tab=queue', icon: 'inbox', label: 'Antrean Konsultasi', countKey: 'queue' },
        { page: 'patients', href: 'doctor.html?tab=patients', icon: 'users-round', label: 'Daftar Pasien' },
        { page: 'rx', href: 'doctor.html?tab=rx', icon: 'file-text', label: 'Resep Diterbitkan' },
        { group: 'Akun' },
        { page: 'schedule', href: 'doctor.html?tab=schedule', icon: 'calendar-clock', label: 'Jadwal Praktik' },
        { page: 'profile', href: 'profile.html', icon: 'user-round', label: 'Profil Dokter' },
    ],
    admin: [
        { group: 'Operasional' },
        { page: 'admin', href: 'admin.html', icon: 'layout-dashboard', label: 'Ringkasan Sistem' },
        { page: 'admin-users', href: 'admin-users.html', icon: 'users', label: 'Manajemen Pengguna' },
        { page: 'admin-doctors', href: 'admin-doctors.html', icon: 'user-round-check', label: 'Dokter & Persona' },
        { page: 'admin-symptoms', href: 'admin-symptoms.html', icon: 'activity', label: 'Gejala & Spesialisasi' },
        { page: 'admin-medicines', href: 'admin-medicines.html', icon: 'pill', label: 'Katalog Obat' },
        { group: 'Tata Kelola' },
        { page: 'admin-audit', href: 'admin-audit.html', icon: 'shield-check', label: 'Audit & Keamanan' },
        { page: 'admin-settings', href: 'admin-settings.html', icon: 'settings', label: 'Pengaturan Sistem' },
        { group: 'Akun' },
        { page: 'profile', href: 'profile.html', icon: 'user-round', label: 'Profil Saya' },
    ],
};

/* MC.roleLabel didefinisikan di db.js agar tersedia di semua halaman. */

MC.mountShell = function (config) {
    const cfg = config || {};
    const user = MC.auth.requireRole(cfg.roles || [cfg.role || 'patient'].flat());
    if (!user) return null;

    const role = user.role;
    const nav = MC.nav[role] || [];
    const home = MC.auth.homeFor(role);

    /* counts for sidebar badges */
    const counts = {};
    if (role === 'doctor') {
        const doc = MC.db.doctorById(user.doctorId);
        if (doc) {
            counts.queue = MC.db.sessionsByDoctor(doc.id).filter((s) => s.status === 'IN_CHAT').length;
        }
    }

    const notifs = MC.db.notificationsFor(role, role === 'doctor' ? user.doctorId : user.id);
    const unread = notifs.filter((n) => !n.read).length;

    const comp = role === 'patient' ? MC.profileCompleteness(user) : null;

    const sidebarNav = nav
        .map((item) => {
            if (item.group) return `<div class="sidebar-group">${MC.escape(item.group)}</div>`;
            const c = item.countKey && counts[item.countKey] ? `<span class="count">${counts[item.countKey]}</span>` : '';
            return `<a href="${item.href}" class="sidebar-link" data-nav="${item.page}">
                ${MC.icon(item.icon, 17)}<span>${MC.escape(item.label)}</span>${c}
            </a>`;
        })
        .join('');

    const shell = document.createElement('div');
    shell.style.cssText = 'position:relative;z-index:1;display:flex;min-height:100vh';
    shell.innerHTML = `
    <div class="mc-dot-grid"></div>
    <aside class="mc-sidebar scroll-thin" style="display:flex;flex-direction:column;position:sticky;top:0;height:100vh;overflow-y:auto;flex-shrink:0">
      <div style="padding:1.15rem 1.15rem .9rem;display:flex;align-items:center;gap:.6rem">
        <a href="${home}" style="display:flex;align-items:center;gap:.6rem;text-decoration:none">
          <span style="width:34px;height:34px;border-radius:11px;background:var(--mc-primary);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:17px;box-shadow:0 10px 22px -14px rgba(13,110,101,.9)">+</span>
          <span style="display:flex;flex-direction:column;line-height:1.15">
            <span style="font-weight:800;font-size:.93rem;letter-spacing:-.02em;color:var(--mc-ink)">Medicare</span>
            <span style="font-size:.62rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--mc-muted)">Consult</span>
          </span>
        </a>
        <button type="button" class="btn btn-ghost btn-sm" onclick="MC.closeDrawer()" style="margin-left:auto;display:none" id="drawerClose">
          ${MC.icon('x', 17)}
        </button>
      </div>

      <div style="padding:0 1.15rem .85rem">
        <div style="display:flex;align-items:center;gap:.45rem;background:var(--mc-primary-light);border:1px solid #D8ECE7;border-radius:999px;padding:.32rem .65rem">
          <span style="width:6px;height:6px;border-radius:999px;background:var(--mc-primary)"></span>
          <span style="font-size:.64rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--mc-primary)">${MC.roleLabel[role]}</span>
          ${role === 'doctor' && user.status === 'pending' ? '<span class="badge badge-amber" style="margin-left:auto;padding:.1rem .4rem;font-size:.56rem">Pending</span>' : ''}
        </div>
      </div>

      <nav style="padding:0 .7rem;flex:1;display:flex;flex-direction:column;gap:.14rem">${sidebarNav}</nav>

      <div style="padding:.85rem .9rem 1rem">
        <div style="border:1px solid var(--mc-line);border-radius:16px;padding:.7rem;background:#FBFDFC">
          <div style="display:flex;align-items:center;gap:.55rem;margin-bottom:.6rem">
            ${MC.avatarHtml(user.fullName, 34)}
            <div style="min-width:0;flex:1">
              <div style="font-size:.76rem;font-weight:800;color:var(--mc-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${MC.escape(user.fullName)}</div>
              <div style="font-size:.64rem;color:var(--mc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${MC.escape(user.email)}</div>
            </div>
          </div>
          <button type="button" onclick="MC.logout()" class="btn btn-outline btn-sm btn-block" style="justify-content:center">
            ${MC.icon('log-out', 14)} Keluar
          </button>
        </div>
        <p style="font-size:.58rem;color:#A6B3AF;text-align:center;margin-top:.7rem;line-height:1.5">Data tersimpan lokal di perangkat ini</p>
      </div>
    </aside>

    <div style="flex:1;min-width:0;display:flex;flex-direction:column">
      <header style="position:sticky;top:0;z-index:40;background:rgba(246,250,249,.86);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--mc-line)">
        <div style="padding:.75rem 1rem;display:flex;align-items:center;gap:.7rem;flex-wrap:wrap">
          <button type="button" class="btn btn-outline btn-sm" onclick="MC.openDrawer()" style="display:none" id="drawerOpen">
            ${MC.icon('menu', 17)}
          </button>
          <div style="flex:1;min-width:150px">
            <div style="font-size:.66rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--mc-muted)">${MC.escape(cfg.eyebrow || MC.roleLabel[role] + ' Portal')}</div>
            <h1 style="font-size:1.05rem;font-weight:800;letter-spacing:-.02em;color:var(--mc-ink);line-height:1.25">${MC.escape(cfg.title || '')}</h1>
          </div>
          <div style="display:flex;align-items:center;gap:.45rem">
            <div style="position:relative">
              <button type="button" class="btn btn-outline btn-sm" id="notifBtn" style="position:relative;padding:.5rem .55rem">
                ${MC.icon('bell', 17)}
                ${unread ? `<span style="position:absolute;top:-3px;right:-3px;min-width:15px;height:15px;border-radius:999px;background:#D93B3B;color:#fff;font-size:.55rem;font-weight:800;display:flex;align-items:center;justify-content:center;padding:0 3px">${unread}</span>` : ''}
              </button>
              <div id="notifPanel" style="display:none;position:absolute;right:0;top:calc(100% + .5rem);width:min(340px,calc(100vw - 2rem));background:#fff;border:1px solid var(--mc-line);border-radius:18px;box-shadow:var(--mc-shadow-float);overflow:hidden;z-index:60">
                <div style="padding:.7rem .85rem;border-bottom:1px solid var(--mc-line);display:flex;align-items:center;justify-content:space-between">
                  <span style="font-size:.78rem;font-weight:800">Notifikasi</span>
                  <span class="badge badge-teal">${notifs.length}</span>
                </div>
                <div class="scroll-thin" style="max-height:300px;overflow-y:auto">
                  ${
                      notifs.length
                          ? notifs
                                .map(
                                    (n) => `<div style="padding:.65rem .85rem;border-bottom:1px solid #F3F7F6;display:flex;gap:.55rem">
                          <span style="width:7px;height:7px;border-radius:999px;background:${n.read ? '#CFDDD9' : 'var(--mc-primary)'};margin-top:.35rem;flex-shrink:0"></span>
                          <div style="min-width:0">
                            <p style="font-size:.74rem;color:var(--mc-body);line-height:1.45">${MC.escape(n.text)}</p>
                            <p style="font-size:.62rem;color:var(--mc-muted);margin-top:.2rem">${MC.relTime(n.at)}</p>
                          </div>
                        </div>`
                                )
                                .join('')
                          : `<p style="padding:1.4rem;text-align:center;font-size:.75rem;color:var(--mc-muted)">Belum ada notifikasi.</p>`
                  }
                </div>
              </div>
            </div>
            <div style="position:relative">
              <button type="button" id="userBtn" style="display:flex;align-items:center;gap:.5rem;background:#fff;border:1px solid var(--mc-line);border-radius:999px;padding:.28rem .65rem .28rem .3rem;cursor:pointer">
                ${MC.avatarHtml(user.fullName, 27)}
                <span style="font-size:.73rem;font-weight:750;color:var(--mc-ink);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${MC.escape(user.fullName.split(' ')[0])}</span>
                ${MC.icon('chevron-down', 14)}
              </button>
              <div id="userPanel" style="display:none;position:absolute;right:0;top:calc(100% + .5rem);width:230px;background:#fff;border:1px solid var(--mc-line);border-radius:16px;box-shadow:var(--mc-shadow-float);overflow:hidden;z-index:60">
                <div style="padding:.75rem .85rem;border-bottom:1px solid var(--mc-line)">
                  <div style="font-size:.78rem;font-weight:800">${MC.escape(user.fullName)}</div>
                  <div style="font-size:.66rem;color:var(--mc-muted)">${MC.escape(user.email)}</div>
                </div>
                <a href="profile.html" style="display:flex;align-items:center;gap:.5rem;padding:.6rem .85rem;font-size:.74rem;font-weight:650;color:var(--mc-body);text-decoration:none">${MC.icon('user-round', 15)} Profil Saya</a>
                <button type="button" onclick="MC.resetDemo()" style="display:flex;align-items:center;gap:.5rem;padding:.6rem .85rem;font-size:.74rem;font-weight:650;color:var(--mc-body);background:none;border:0;width:100%;cursor:pointer;text-align:left">${MC.icon('rotate-ccw', 15)} Reset Data Demo</button>
                <button type="button" onclick="MC.logout()" style="display:flex;align-items:center;gap:.5rem;padding:.6rem .85rem;font-size:.74rem;font-weight:650;color:#B92C2C;background:none;border:0;width:100%;cursor:pointer;text-align:left;border-top:1px solid var(--mc-line)">${MC.icon('log-out', 15)} Keluar</button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main id="pageContent" style="padding:1rem;flex:1;width:100%;max-width:1240px;margin:0 auto">
        ${
            role === 'patient' && comp && !comp.complete
                ? `<div class="fade-up" style="margin-bottom:1rem;border:1px solid #F6E3BD;background:#FFFBF2;border-radius:18px;padding:.9rem 1rem;display:flex;gap:.75rem;align-items:flex-start;flex-wrap:wrap">
                    <span style="width:34px;height:34px;border-radius:11px;background:#FDF2E0;color:#A9640F;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0">${MC.icon('alert-triangle', 18)}</span>
                    <div style="flex:1;min-width:180px">
                      <div style="font-size:.8rem;font-weight:800;color:#8C5E11">Profil rekam medis Anda baru ${comp.percent}% lengkap</div>
                      <p style="font-size:.73rem;color:#99723A;margin-top:.15rem;line-height:1.5">Sesuai standar keselamatan klinis, lengkapi biodata &amp; riwayat alergi sebelum memulai konsultasi. Belum lengkap: ${MC.escape(comp.missing.slice(0, 3).join(', '))}${comp.missing.length > 3 ? ', dll.' : ''}.</p>
                    </div>
                    <a href="profile.html" class="btn btn-primary btn-sm" style="background:#A9640F;box-shadow:none">${MC.icon('arrow-right', 14)} Lengkapi</a>
                  </div>`
                : ''
        }
      </main>

      <footer style="padding:.9rem 1rem 1.3rem;text-align:center;font-size:.66rem;color:#93A19D">
        © 2026 Medicare Consult • Demo statis, data disimpan di localStorage perangkat Anda.
      </footer>
    </div>`;

    document.body.appendChild(shell);
    document.body.style.background = 'var(--mc-bg)';

    /* responsive controls */
    const drawerOpen = shell.querySelector('#drawerOpen');
    const drawerClose = shell.querySelector('#drawerClose');
    const mq = window.matchMedia('(max-width: 1023px)');
    const applyMq = () => {
        drawerOpen.style.display = mq.matches ? 'inline-flex' : 'none';
        drawerClose.style.display = mq.matches ? 'inline-flex' : 'none';
        if (!mq.matches) MC.closeDrawer();
        const sb = shell.querySelector('.mc-sidebar');
        sb.style.position = mq.matches ? 'fixed' : 'sticky';
    };
    applyMq();
    mq.addEventListener('change', applyMq);

    /* dropdowns */
    const notifBtn = shell.querySelector('#notifBtn');
    const notifPanel = shell.querySelector('#notifPanel');
    const userBtn = shell.querySelector('#userBtn');
    const userPanel = shell.querySelector('#userPanel');

    notifBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        notifPanel.style.display = notifPanel.style.display === 'none' ? 'block' : 'none';
        userPanel.style.display = 'none';
        if (notifPanel.style.display === 'block') {
            const data = MC.db.data;
            data.notifications.forEach((n) => {
                if (n.forRole === role && (!n.forId || n.forId === (role === 'doctor' ? user.doctorId : user.id))) n.read = true;
            });
            MC.store.write(data);
        }
    });
    userBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        userPanel.style.display = userPanel.style.display === 'none' ? 'block' : 'none';
        notifPanel.style.display = 'none';
    });
    document.addEventListener('click', () => {
        notifPanel.style.display = 'none';
        userPanel.style.display = 'none';
    });

    MC.setActiveNav(cfg.active || '');
    MC.refreshIcons();

    const content = shell.querySelector('#pageContent');
    return { user, role, content, shell, comp };
};

MC.logout = async function () {
    const ok = await MC.confirm({
        title: 'Keluar dari akun?',
        message: 'Sesi Anda akan diakhiri. Data konsultasi tetap tersimpan di perangkat ini.',
        okText: 'Ya, keluar',
        cancelText: 'Tetap di sini',
        danger: true,
    });
    if (!ok) return;
    MC.auth.logout();
    location.replace('login.html');
};

MC.resetDemo = async function () {
    const ok = await MC.confirm({
        title: 'Reset seluruh data demo?',
        message: 'Semua akun, konsultasi, dan resep yang Anda buat akan dihapus dan dikembalikan ke data contoh awal. Tindakan ini tidak bisa dibatalkan.',
        okText: 'Reset sekarang',
        danger: true,
    });
    if (!ok) return;
    MC.store.reset();
    MC.toast('Data demo berhasil direset.', 'success');
    setTimeout(() => location.reload(), 600);
};

/* ------------------------------------------------------------------ guards */
MC.patientGuard = function () {
    const u = MC.auth.requireRole(['patient']);
    if (!u) return null;
    return u;
};
