/* =====================================================================
   MEDICARE CONSULT — ADMIN HELPERS
   ===================================================================== */

MC.admin = {
    statCard(icon, label, value, sub, tone) {
        const tones = {
            teal: ['#E8F4F2', '#0D6E65'],
            green: ['#E7F5EF', '#0B6B4F'],
            amber: ['#FDF2E0', '#A9640F'],
            blue: ['#EAF1FE', '#1D4ED8'],
            red: ['#FDECEC', '#B92C2C'],
            violet: ['#F1ECFD', '#6D3FD4'],
        };
        const t = tones[tone || 'teal'];
        return `<div class="card card-pad" style="display:flex;flex-direction:column;gap:.5rem">
          <div style="display:flex;align-items:center;justify-content:space-between">
            <span style="width:34px;height:34px;border-radius:10px;background:${t[0]};color:${t[1]};display:inline-flex;align-items:center;justify-content:center">${MC.icon(icon, 17)}</span>
            ${sub ? `<span style="font-size:.6rem;font-weight:750;color:var(--mc-muted);text-align:right">${sub}</span>` : ''}
          </div>
          <div>
            <div style="font-size:1.42rem;font-weight:800;letter-spacing:-.03em;color:var(--mc-ink);line-height:1.1">${value}</div>
            <div style="font-size:.67rem;color:var(--mc-muted);font-weight:600;margin-top:.12rem">${label}</div>
          </div>
        </div>`;
    },

    toolbar(inner) {
        return `<div class="card card-pad" style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap">${inner}</div>`;
    },

    searchInput(id, placeholder, value) {
        return `<div style="flex:1;min-width:190px;position:relative">
          <span style="position:absolute;left:.8rem;top:50%;transform:translateY(-50%);color:#93A19D">${MC.icon('search', 15)}</span>
          <input id="${id}" class="input" placeholder="${MC.escape(placeholder)}" value="${MC.escape(value || '')}" style="padding-left:2.3rem">
        </div>`;
    },

    logLevelBadge(level) {
        return (
            {
                danger: '<span class="badge badge-red">Kritis</span>',
                warn: '<span class="badge badge-amber">Peringatan</span>',
                success: '<span class="badge badge-green">Sukses</span>',
                info: '<span class="badge badge-teal">Info</span>',
            }[level] || '<span class="badge badge-gray">Log</span>'
        );
    },

    empty(icon, title, text) {
        return MC.emptyState(icon, title, text);
    },
};
