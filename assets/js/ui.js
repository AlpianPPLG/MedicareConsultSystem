/* =====================================================================
   MEDICARE CONSULT — UI KIT (toast, modal, drawer, helpers)
   ===================================================================== */

/* ------------------------------------------------------------------ toast */
MC.toast = function (message, type) {
    let wrap = document.getElementById('mcToastWrap');
    if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'mcToastWrap';
        document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = 'mc-toast ' + (type || 'info');
    const icon = { success: 'check-circle-2', error: 'alert-circle', warn: 'alert-triangle', info: 'info' }[type || 'info'];
    el.innerHTML = `<i data-lucide="${icon}" style="width:15px;height:15px;flex-shrink:0;margin-top:2px"></i><span>${MC.escape(message)}</span>`;
    wrap.appendChild(el);
    if (window.lucide) lucide.createIcons();
    setTimeout(() => {
        el.classList.add('out');
        setTimeout(() => el.remove(), 220);
    }, 3600);
};

/* ------------------------------------------------------------------ modal */
MC.modal = function (opts) {
    const id = 'mcModal-' + Math.random().toString(36).slice(2, 8);
    const backdrop = document.createElement('div');
    backdrop.className = 'mc-modal-backdrop';
    backdrop.id = id;
    const sizeClass = opts.size === 'wide' ? 'wide' : opts.size === 'narrow' ? 'narrow' : '';
    backdrop.innerHTML = `
    <div class="mc-modal ${sizeClass}" role="dialog" aria-modal="true">
      <div class="mc-modal-head">
        <div style="flex:1;min-width:0">
          ${opts.eyebrow ? `<div class="eyebrow" style="margin-bottom:.2rem">${MC.escape(opts.eyebrow)}</div>` : ''}
          <h3 style="font-size:1.02rem;font-weight:800;letter-spacing:-.015em;color:var(--mc-ink)">${MC.escape(opts.title || '')}</h3>
          ${opts.subtitle ? `<p class="hint" style="margin-top:.25rem">${MC.escape(opts.subtitle)}</p>` : ''}
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-close aria-label="Tutup" style="padding:.4rem">
          <i data-lucide="x" style="width:17px;height:17px"></i>
        </button>
      </div>
      <div class="mc-modal-body" id="${id}-body">${opts.body || ''}</div>
      ${opts.footer ? `<div class="mc-modal-foot" id="${id}-foot">${opts.footer}</div>` : ''}
    </div>`;

    document.body.appendChild(backdrop);
    if (window.lucide) lucide.createIcons();

    const close = () => {
        backdrop.remove();
        document.removeEventListener('keydown', onKey);
        if (typeof opts.onClose === 'function') opts.onClose();
    };
    const onKey = (e) => {
        if (e.key === 'Escape') close();
    };

    backdrop.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
    backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop && opts.dismissible !== false) close();
    });
    document.addEventListener('keydown', onKey);

    const api = {
        el: backdrop,
        body: backdrop.querySelector('#' + id + '-body'),
        foot: backdrop.querySelector('#' + id + '-foot'),
        close,
        $: (sel) => backdrop.querySelector(sel),
        $$: (sel) => Array.from(backdrop.querySelectorAll(sel)),
    };

    if (typeof opts.onMount === 'function') opts.onMount(api);
    return api;
};

MC.confirm = function (opts) {
    return new Promise((resolve) => {
        let settled = false;
        const done = (v) => {
            if (settled) return;
            settled = true;
            resolve(v);
        };
        const m = MC.modal({
            size: 'narrow',
            title: opts.title || 'Konfirmasi',
            subtitle: opts.subtitle,
            body: `<p style="font-size:.85rem;color:var(--mc-body);line-height:1.6">${MC.escape(opts.message || '')}</p>`,
            footer: `
              <button class="btn btn-outline" data-cancel>${MC.escape(opts.cancelText || 'Batal')}</button>
              <button class="btn ${opts.danger ? 'btn-danger' : 'btn-primary'}" data-ok>${MC.escape(opts.okText || 'Ya, lanjutkan')}</button>`,
            onClose: () => done(false),
        });
        m.$('[data-cancel]').addEventListener('click', () => {
            done(false);
            m.close();
        });
        m.$('[data-ok]').addEventListener('click', () => {
            done(true);
            m.close();
        });
    });
};

/* ------------------------------------------------------------------ badges */
MC.badgeFor = function (status) {
    const map = {
        IN_TRIAGE: ['badge-amber', 'Menunggu Triage'],
        IN_CHAT: ['badge-blue', 'Konsultasi Aktif'],
        COMPLETED: ['badge-green', 'Selesai'],
        EMERGENCY_REFERRED: ['badge-red', 'Rujukan Darurat'],
        CANCELLED: ['badge-gray', 'Dibatalkan'],
        ISSUED: ['badge-teal', 'Terbit'],
        REDEEMED: ['badge-green', 'Sudah Ditebus'],
        EXPIRED: ['badge-gray', 'Kedaluwarsa'],
        active: ['badge-green', 'Aktif'],
        inactive: ['badge-gray', 'Nonaktif'],
        pending: ['badge-amber', 'Menunggu Verifikasi'],
        suspended: ['badge-red', 'Ditangguhkan'],
        BEBAS_HIJAU: ['badge-green', 'Obat Bebas'],
        BEBAS_TERBATAS_BIRU: ['badge-blue', 'Bebas Terbatas'],
        SUPLEMEN: ['badge-violet', 'Suplemen'],
    };
    const v = map[status] || ['badge-gray', status];
    return `<span class="badge ${v[0]}"><span class="dot"></span>${MC.escape(v[1])}</span>`;
};

MC.avatarHtml = function (name, size) {
    const s = size || 36;
    const colors = ['#0D6E65', '#0E7A70', '#14554E', '#237A6C', '#1A6B5F'];
    let hash = 0;
    String(name).split('').forEach((c) => (hash = (hash * 31 + c.charCodeAt(0)) % 997));
    const bg = colors[hash % colors.length];
    return `<span class="avatar" style="width:${s}px;height:${s}px;font-size:${Math.round(s * 0.36)}px;background:${bg};color:#fff">${MC.escape(
        MC.initials(name)
    )}</span>`;
};

/* ------------------------------------------------------------------ charts */
MC.sparkline = function (values, opts) {
    const o = opts || {};
    const w = o.width || 320;
    const h = o.height || 90;
    const pad = 6;
    const max = Math.max.apply(null, values) || 1;
    const min = Math.min.apply(null, values);
    const range = max - min || 1;
    const step = (w - pad * 2) / (values.length - 1 || 1);
    const pts = values.map((v, i) => [pad + i * step, h - pad - ((v - min) / range) * (h - pad * 2)]);
    const line = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const area = `${pad},${h - pad} ${line} ${w - pad},${h - pad}`;
    const color = o.color || '#0D6E65';
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="width:100%;height:${h}px;display:block" aria-hidden="true">
      <defs><linearGradient id="sg-${o.id || Math.random().toString(36).slice(2, 7)}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${color}" stop-opacity=".22"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/>
      </linearGradient></defs>
      <polygon points="${area}" fill="url(#sg-${o.id || 'a'})"/>
      <polyline points="${line}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
      ${pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="2.4" fill="#fff" stroke="${color}" stroke-width="1.8"/>`).join('')}
    </svg>`;
};

MC.bars = function (items, opts) {
    const o = opts || {};
    const max = Math.max.apply(null, items.map((i) => i.value)) || 1;
    return items
        .map(
            (it) => `
      <div style="margin-bottom:.7rem">
        <div style="display:flex;justify-content:space-between;font-size:.72rem;margin-bottom:.28rem">
          <span style="font-weight:650;color:var(--mc-body)">${MC.escape(it.label)}</span>
          <span style="font-weight:800;color:var(--mc-ink)">${it.value}${o.suffix || ''}</span>
        </div>
        <div class="progress"><span style="width:${Math.max(4, (it.value / max) * 100)}%;background:${it.color || 'linear-gradient(90deg,#2FA394,#0D6E65)'}"></span></div>
      </div>`
        )
        .join('');
};

MC.donut = function (segments, opts) {
    const o = opts || {};
    const total = segments.reduce((a, b) => a + b.value, 0) || 1;
    const r = 54;
    const c = 2 * Math.PI * r;
    let offset = 0;
    const circles = segments
        .map((s) => {
            const len = (s.value / total) * c;
            const el = `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${s.color}" stroke-width="16" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 70 70)" stroke-linecap="butt"/>`;
            offset += len;
            return el;
        })
        .join('');
    return `<div style="display:flex;align-items:center;gap:1.1rem;flex-wrap:wrap">
      <svg viewBox="0 0 140 140" style="width:${o.size || 132}px;height:${o.size || 132}px;flex-shrink:0">
        <circle cx="70" cy="70" r="${r}" fill="none" stroke="#EEF4F3" stroke-width="16"/>
        ${circles}
        <text x="70" y="66" text-anchor="middle" font-size="19" font-weight="800" fill="#112320">${total}</text>
        <text x="70" y="84" text-anchor="middle" font-size="9" font-weight="700" fill="#7A8A86">${MC.escape(o.label || 'TOTAL')}</text>
      </svg>
      <div style="flex:1;min-width:120px;display:grid;gap:.4rem">
        ${segments
            .map(
                (s) => `<div style="display:flex;align-items:center;gap:.5rem;font-size:.73rem">
            <span style="width:8px;height:8px;border-radius:999px;background:${s.color};flex-shrink:0"></span>
            <span style="color:var(--mc-body);font-weight:600;flex:1">${MC.escape(s.label)}</span>
            <span style="font-weight:800;color:var(--mc-ink)">${s.value}</span>
          </div>`
            )
            .join('')}
      </div>
    </div>`;
};

/* ------------------------------------------------------------------ icons */
MC.refreshIcons = function () {
    if (window.lucide) lucide.createIcons();
};

MC.icon = function (name, size) {
    const s = size || 16;
    return `<i data-lucide="${name}" style="width:${s}px;height:${s}px"></i>`;
};

/* ------------------------------------------------------------------ misc */
MC.setActiveNav = function (page) {
    document.querySelectorAll('[data-nav]').forEach((a) => {
        a.classList.toggle('active', a.getAttribute('data-nav') === page);
    });
};

MC.openDrawer = function () {
    const sb = document.querySelector('.mc-sidebar');
    if (!sb) return;
    sb.classList.add('open');
    const scrim = document.createElement('div');
    scrim.className = 'mc-sidebar-scrim';
    scrim.addEventListener('click', MC.closeDrawer);
    document.body.appendChild(scrim);
};

MC.closeDrawer = function () {
    const sb = document.querySelector('.mc-sidebar');
    if (sb) sb.classList.remove('open');
    const scrim = document.querySelector('.mc-sidebar-scrim');
    if (scrim) scrim.remove();
};

MC.emptyState = function (icon, title, text, actionHtml) {
    return `<div class="empty-state">
      <div class="icon-circle">${MC.icon(icon, 24)}</div>
      <h4 style="font-weight:800;font-size:.94rem;color:var(--mc-ink);margin-bottom:.3rem">${MC.escape(title)}</h4>
      <p class="hint" style="max-width:340px;margin:0 auto 1rem">${MC.escape(text || '')}</p>
      ${actionHtml || ''}
    </div>`;
};

MC.copyText = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => MC.toast('Disalin ke clipboard.', 'success'));
    } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        MC.toast('Disalin ke clipboard.', 'success');
    }
};
