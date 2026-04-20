// ============================================================
// HESTIA HMS — app-settings.js (VERSIUNE COMPLETĂ REDESIGN)
// Carduri 5/rând, editare la click + creion, coș gunoi colț dr sus
// ============================================================

import {
    store, getDepartments, t, getPricingLabel, getServiceColor,
    updateStorage, createModal, escapeHtml
} from './app-core.js';
import i18n from './i18n.js';

let _settingsTab = 'catalog';

// ── Stiluri globale pentru carduri ──────────────────────────
const CARD_STYLE = `
<style id="hestia-settings-style">
.h-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 14px;
    margin-top: 4px;
}
@media (max-width: 1200px) { .h-grid { grid-template-columns: repeat(4, 1fr); } }
@media (max-width: 900px)  { .h-grid { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 600px)  { .h-grid { grid-template-columns: repeat(2, 1fr); } }

.h-card {
    position: relative;
    background: white;
    border-radius: 12px;
    border: 1.5px solid #eef0f2;
    padding: 18px 14px 14px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    transition: box-shadow 0.18s, transform 0.18s, border-color 0.18s;
    min-height: 130px;
    text-align: center;
    box-shadow: 0 1px 4px rgba(0,0,0,0.05);
}
.h-card:hover {
    box-shadow: 0 6px 20px rgba(0,0,0,0.1);
    transform: translateY(-2px);
    border-color: #008080;
}
.h-card-actions {
    position: absolute;
    top: 7px; right: 7px;
    display: flex;
    gap: 4px;
    opacity: 0;
    transition: opacity 0.15s;
}
.h-card:hover .h-card-actions { opacity: 1; }
.h-card-btn {
    width: 26px; height: 26px;
    border-radius: 6px;
    border: none;
    cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    font-size: 11px;
    transition: background 0.15s;
}
.h-card-btn.edit { background: #e8f8f0; color: #27ae60; }
.h-card-btn.edit:hover { background: #27ae60; color: white; }
.h-card-btn.del  { background: #fdecea; color: #e74c3c; }
.h-card-btn.del:hover  { background: #e74c3c; color: white; }
.h-card-icon {
    width: 52px; height: 52px;
    border-radius: 14px;
    display: flex; align-items: center; justify-content: center;
    font-size: 22px;
    flex-shrink: 0;
}
.h-card-title {
    font-weight: 700;
    font-size: 13px;
    color: #222;
    line-height: 1.3;
    word-break: break-word;
}
.h-card-sub {
    font-size: 11px;
    color: #888;
    line-height: 1.3;
}
.h-add-card {
    border: 2px dashed #cce8e8;
    background: #f8fefe;
    color: #008080;
    cursor: pointer;
    border-radius: 12px;
    min-height: 130px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-size: 13px;
    font-weight: 600;
    transition: background 0.15s, border-color 0.15s;
}
.h-add-card:hover { background: #e6f4f4; border-color: #008080; }

/* Modals */
.hs-modal-label {
    font-size: 11px; font-weight: 700; color: #666;
    text-transform: uppercase; letter-spacing: 0.5px;
    display: block; margin-bottom: 5px; margin-top: 12px;
}
.hs-input {
    width: 100%; padding: 10px 12px;
    border: 1.5px solid #ddd; border-radius: 8px;
    font-size: 13px; font-family: inherit;
    outline: none; box-sizing: border-box;
    transition: border-color 0.2s;
}
.hs-input:focus { border-color: #008080; }
.hs-row { display: flex; gap: 10px; }
.hs-row > div { flex: 1; }

/* Custom text field that appears below a select when "Altul" is chosen */
.hs-custom-wrap {
    margin-top: 6px;
    display: none;
}
.hs-custom-wrap.visible {
    display: block;
}
</style>`;

// ── Helper modal uniform ────────────────────────────────────
function hsModal(innerHtml) {
    const overlay = document.createElement('div');
    overlay.style.cssText = `position:fixed;top:0;left:0;width:100%;height:100%;
        background:rgba(0,0,0,0.55);z-index:9000;display:flex;
        align-items:center;justify-content:center;padding:20px;box-sizing:border-box;`;
    overlay.innerHTML = `<div style="background:white;border-radius:16px;padding:28px;
        max-width:540px;width:100%;max-height:88vh;overflow-y:auto;
        box-shadow:0 20px 60px rgba(0,0,0,0.25);position:relative;">
        <button id="hsCloseBtn" style="position:absolute;top:14px;right:16px;
            background:none;border:none;font-size:24px;cursor:pointer;color:#aaa;line-height:1;">&times;</button>
        ${innerHtml}
    </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('#hsCloseBtn').onclick = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
    return overlay;
}

// ── Helper: conectează un <select> cu un câmp text "personalizat" ──
// selectId     = id-ul select-ului
// customWrapId = id-ul div-ului cu câmpul personalizat
// triggerValue = valoarea opțiunii care declanșează afișarea (ex: 'Altul (personalizat)')
function bindCustomSelect(m, selectId, customWrapId, triggerValue) {
    const sel  = m.querySelector(`#${selectId}`);
    const wrap = m.querySelector(`#${customWrapId}`);
    if (!sel || !wrap) return;
    const update = () => {
        wrap.style.display = sel.value === triggerValue ? 'block' : 'none';
    };
    sel.onchange = update;
    update();
}

// ════════════════════════════════════════════════════════════
export function renderSettings(dynamicContent, tab) {
    if (tab) _settingsTab = tab;

    if (!document.getElementById('hestia-settings-style')) {
        document.head.insertAdjacentHTML('beforeend', CARD_STYLE);
    }

    const tabs = [
        { id: 'catalog',     icon: 'fa-concierge-bell', label: 'Servicii' },
        { id: 'departments', icon: 'fa-sitemap',         label: 'Departamente' },
        { id: 'rooms',       icon: 'fa-bed',             label: 'Camere' },
        { id: 'staff',       icon: 'fa-users-cog',       label: 'Personal' },
        { id: 'hours',       icon: 'fa-clock',           label: 'Orare' },
    ];

    dynamicContent.innerHTML = `
        <h3 style="margin:0 0 16px 0;color:#008080;font-size:20px;">
            <i class="fas fa-sliders-h" style="margin-right:8px;"></i>Configurare Sistem
        </h3>
        <div style="display:flex;border-bottom:2px solid #eee;margin-bottom:24px;gap:0;overflow-x:auto;scrollbar-width:none;">
            ${tabs.map(tb => {
                const active = _settingsTab === tb.id;
                return `<button class="settings-tab-btn" data-tab="${tb.id}"
                    style="padding:10px 20px;border:none;border-bottom:3px solid ${active?'#008080':'transparent'};
                    background:transparent;font-size:13px;font-weight:700;
                    color:${active?'#008080':'#888'};cursor:pointer;white-space:nowrap;
                    display:flex;align-items:center;gap:7px;">
                    <i class="fas ${tb.icon}"></i>${tb.label}
                </button>`;
            }).join('')}
        </div>
        <div id="settingsContent"></div>`;

    dynamicContent.querySelectorAll('.settings-tab-btn').forEach(btn => {
        btn.onclick = () => { _settingsTab = btn.dataset.tab; renderSettings(dynamicContent); };
    });

    const sc = dynamicContent.querySelector('#settingsContent');
    if      (_settingsTab === 'catalog')     renderCatalog(sc, dynamicContent);
    else if (_settingsTab === 'departments') renderDepartments(sc, dynamicContent);
    else if (_settingsTab === 'rooms')       renderRooms(sc, dynamicContent);
    else if (_settingsTab === 'staff')       renderStaff(sc, dynamicContent);
    else if (_settingsTab === 'hours')       renderHours(sc, dynamicContent);
}

// ════════════════════════════════════════════════════════════
// TAB: SERVICII
// ════════════════════════════════════════════════════════════
function renderCatalog(sc, dc) {
    const svcs = store.customServices || [];
    sc.innerHTML = `<div class="h-grid">
        ${svcs.map((s, i) => {
            const col = (getServiceColor(s.name) || {}).bg || '#008080';
            return `<div class="h-card" onclick="window._hsEditSvc(${i})">
                <div class="h-card-actions">
                    <button class="h-card-btn edit" onclick="event.stopPropagation();window._hsEditSvc(${i})"><i class="fas fa-pencil-alt"></i></button>
                    <button class="h-card-btn del"  onclick="event.stopPropagation();window._hsDelSvc(${i})"><i class="fas fa-trash"></i></button>
                </div>
                <div class="h-card-icon" style="background:${col}22;">
                    <i class="fas fa-concierge-bell" style="color:${col};"></i>
                </div>
                <div class="h-card-title">${escapeHtml(s.name)}</div>
                <div class="h-card-sub">${s.price} RON / ${s.pricingMode === 'custom' ? (s.customLabel||'custom') : (getPricingLabel ? getPricingLabel(s.pricingMode) : s.pricingMode)}</div>
            </div>`;
        }).join('')}
        <div class="h-add-card" onclick="window._hsAddSvc()">
            <i class="fas fa-plus-circle" style="font-size:24px;"></i>
            <span>Serviciu Nou</span>
        </div>
    </div>`;

    window._hsAddSvc = () => openSvcModal(null, dc);
    window._hsEditSvc = (i) => openSvcModal(i, dc);
    window._hsDelSvc = (i) => {
        if (confirm('Ștergeți acest serviciu?')) {
            store.customServices.splice(i, 1);
            updateStorage(); renderSettings(dc);
        }
    };
}

// Moduri de taxare — ultimul e "personalizat" (editabil)
const PRICING_MODES = [
    ['per_service', 'Per Serviciu'],
    ['per_day',     'Pe Zi'],
    ['per_night',   'Pe Noapte'],
    ['per_hour',    'Pe Oră'],
    ['per_person',  'Per Persoană'],
    ['custom',      'Personalizat (introduceți manual)'],
];

function openSvcModal(idx, dc) {
    const isEdit = idx !== null;
    const s = isEdit ? store.customServices[idx] : null;
    const depts = getDepartments();

    const m = hsModal(`
        <h3 style="margin:0 0 4px 0;color:#008080;">${isEdit?'Editează Serviciu':'Serviciu Nou'}</h3>

        <span class="hs-modal-label">Nume Serviciu</span>
        <input class="hs-input" id="svcName" value="${isEdit?escapeHtml(s.name):''}" placeholder="ex: Room Service">

        <div class="hs-row">
            <div>
                <span class="hs-modal-label">Preț (RON)</span>
                <!-- FIX: min="0" și step="0.01" — nu mai permite valori negative -->
                <input class="hs-input" type="number" id="svcPrice"
                    value="${isEdit ? Math.abs(parseFloat(s.price)||0) : ''}"
                    placeholder="0.00" min="0" step="0.01">
            </div>
            <div>
                <span class="hs-modal-label">Mod Taxare</span>
                <select class="hs-input" id="svcMode">
                    ${PRICING_MODES.map(([v,l]) =>
                        `<option value="${v}" ${isEdit && s.pricingMode===v ? 'selected':''}>${l}</option>`
                    ).join('')}
                </select>
            </div>
        </div>

        <!-- Câmp liber pentru mod de taxare personalizat -->
        <div id="svcCustomWrap" style="display:${isEdit && s.pricingMode==='custom' ? 'block':'none'};">
            <span class="hs-modal-label">Etichetă Personalizată (ex: per pachet, per eveniment)</span>
            <input class="hs-input" id="svcCustomLabel"
                value="${isEdit && s.customLabel ? escapeHtml(s.customLabel) : ''}"
                placeholder="Introduceți eticheta dorită">
        </div>

        <span class="hs-modal-label">Departament Responsabil</span>
        <select class="hs-input" id="svcDept">
            <option value="">— Niciunul —</option>
            ${depts.map(d => `<option value="${d.id}" ${isEdit && s.dept===d.id ? 'selected':''}>${d.label}</option>`).join('')}
        </select>

        <button id="svcSave" style="margin-top:18px;width:100%;padding:12px;
            background:linear-gradient(135deg,#008080,#005f5f);
            color:white;border:none;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;">
            <i class="fas fa-save" style="margin-right:6px;"></i>${isEdit?'Actualizează':'Salvează'}
        </button>`);

    bindCustomSelect(m, 'svcMode', 'svcCustomWrap', 'custom');

    // FIX: blochează tastarea '-' și 'e' în câmpul de preț
    m.querySelector('#svcPrice').addEventListener('keydown', e => {
        if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
    });
    m.querySelector('#svcPrice').addEventListener('input', function() {
        if (parseFloat(this.value) < 0) this.value = '';
    });

    m.querySelector('#svcSave').onclick = () => {
        const name  = m.querySelector('#svcName').value.trim();
        const price = parseFloat(m.querySelector('#svcPrice').value);
        if (!name)        { alert('Completați numele serviciului!'); return; }
        if (isNaN(price) || price < 0) { alert('Introduceți un preț valid (≥ 0)!'); return; }
        const data = {
            id:          isEdit ? s.id : Date.now(),
            name,
            price:       price,
            pricingMode: m.querySelector('#svcMode').value,
            customLabel: m.querySelector('#svcCustomLabel').value.trim(),
            dept:        m.querySelector('#svcDept').value,
        };
        if (!store.customServices) store.customServices = [];
        if (isEdit) store.customServices[idx] = data;
        else store.customServices.push(data);
        updateStorage(); m.remove(); renderSettings(dc);
    };
}

// ════════════════════════════════════════════════════════════
// TAB: DEPARTAMENTE
// ════════════════════════════════════════════════════════════
const DEPT_ICONS = [
    'fa-building',        'fa-concierge-bell',  'fa-utensils',
    'fa-broom',           'fa-wrench',          'fa-tools',
    'fa-spa',             'fa-shield-alt',      'fa-swimming-pool',
    'fa-dumbbell',        'fa-cocktail',        'fa-wine-glass-alt',
    'fa-coffee',          'fa-bed',             'fa-car',
    'fa-parking',         'fa-suitcase',        'fa-luggage-cart',
    'fa-phone-alt',       'fa-headset',         'fa-user-tie',
    'fa-cash-register',   'fa-leaf',            'fa-fire-extinguisher',
    'fa-key',             'fa-lock',            'fa-camera',
    'fa-music',           'fa-baby',            'fa-medkit',
    'fa-wifi',            'fa-snowflake',       'fa-sun',
    'fa-tree',            'fa-bicycle',         'fa-ship',
];

const DEPT_COLORS = [
    '#008080','#27ae60','#2980b9','#8e44ad','#e67e22','#c0392b',
    '#16a085','#1abc9c','#2ecc71','#3498db','#9b59b6','#e74c3c',
    '#f39c12','#d35400','#7f8c8d','#2c3e50','#34495e','#95a5a6',
    '#e8daef','#fadbd8','#d5f5e3','#d6eaf8','#fdebd0','#f9ebea',
];

function renderDepartments(sc, dc) {
    const depts = getDepartments();
    sc.innerHTML = `<div class="h-grid">
        ${depts.map((d, i) => `
        <div class="h-card" onclick="window._hsEditDept(${i})">
            <div class="h-card-actions">
                <button class="h-card-btn edit" onclick="event.stopPropagation();window._hsEditDept(${i})"><i class="fas fa-pencil-alt"></i></button>
                <button class="h-card-btn del"  onclick="event.stopPropagation();window._hsDelDept(${i})"><i class="fas fa-trash"></i></button>
            </div>
            <div class="h-card-icon" style="background:${d.color};border-radius:50%;">
                <i class="fas ${d.icon||'fa-building'}" style="color:white;font-size:20px;"></i>
            </div>
            <div class="h-card-title">${escapeHtml(d.label)}</div>
        </div>`).join('')}
        <div class="h-add-card" onclick="window._hsAddDept()">
            <i class="fas fa-plus-circle" style="font-size:24px;"></i>
            <span>Departament Nou</span>
        </div>
    </div>`;

    window._hsAddDept  = () => openDeptModal(null, dc);
    window._hsEditDept = (i) => openDeptModal(i, dc);
    window._hsDelDept  = (i) => {
        const d = getDepartments()[i];
        if (confirm(`Ștergeți departamentul "${d.label}"?`)) {
            store.departments.splice(i, 1);
            updateStorage(); renderSettings(dc);
        }
    };
}

function openDeptModal(idx, dc) {
    const isEdit = idx !== null;
    const d = isEdit ? store.departments[idx] : null;
    let selIcon  = isEdit ? (d.icon||'fa-building') : 'fa-building';
    let selColor = isEdit ? d.color : '#008080';

    const m = hsModal(`
        <h3 style="margin:0 0 4px 0;color:#008080;">${isEdit?'Editează Departament':'Departament Nou'}</h3>

        <span class="hs-modal-label">Nume Departament</span>
        <input class="hs-input" id="deptLabel"
            value="${isEdit ? escapeHtml(d.label) : ''}"
            placeholder="ex: Housekeeping">

        <span class="hs-modal-label">Iconiță</span>
        <div id="iconGrid" style="display:grid;grid-template-columns:repeat(9,1fr);gap:6px;
            max-height:180px;overflow-y:auto;padding:6px;
            border:1.5px solid #eee;border-radius:10px;margin-bottom:4px;">
            ${DEPT_ICONS.map(ic => `
            <button type="button" class="icon-pick" data-icon="${ic}"
                style="aspect-ratio:1;border-radius:8px;border:2px solid ${ic===selIcon?'#008080':'#eee'};
                background:${ic===selIcon?'#e6f4f4':'white'};cursor:pointer;
                display:flex;align-items:center;justify-content:center;
                transition:all 0.15s;">
                <i class="fas ${ic}" style="font-size:15px;color:${ic===selIcon?'#008080':'#666'};"></i>
            </button>`).join('')}
        </div>

        <span class="hs-modal-label">Culoare</span>
        <div id="colorGrid" style="display:flex;flex-wrap:wrap;gap:8px;padding:10px;
            border:1.5px solid #eee;border-radius:10px;margin-bottom:4px;">
            ${DEPT_COLORS.map(c => `
            <div class="col-pick" data-color="${c}"
                style="width:28px;height:28px;border-radius:50%;background:${c};cursor:pointer;
                border:3px solid ${c===selColor?'#333':'transparent'};
                box-shadow:${c===selColor?'0 0 0 1px #333':'none'};
                transition:transform 0.15s;"
                onmouseover="this.style.transform='scale(1.15)'"
                onmouseout="this.style.transform='scale(1)'">
            </div>`).join('')}
        </div>

        <span class="hs-modal-label">Previzualizare</span>
        <div id="deptPreview" style="display:flex;align-items:center;gap:12px;padding:12px;
            background:#f8fafa;border-radius:10px;margin-bottom:4px;">
            <div id="prevIcon" style="width:48px;height:48px;border-radius:50%;
                background:${selColor};display:flex;align-items:center;justify-content:center;">
                <i id="prevIconI" class="fas ${selIcon}" style="color:white;font-size:20px;"></i>
            </div>
            <strong id="prevLabel" style="color:#333;font-size:15px;">
                ${isEdit ? escapeHtml(d.label) : 'Nume departament'}
            </strong>
        </div>

        <button id="deptSave" style="margin-top:12px;width:100%;padding:12px;
            background:linear-gradient(135deg,#008080,#005f5f);
            color:white;border:none;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;">
            <i class="fas fa-save" style="margin-right:6px;"></i>${isEdit?'Actualizează':'Creează'}
        </button>`);

    m.querySelectorAll('.icon-pick').forEach(btn => {
        btn.onclick = () => {
            m.querySelectorAll('.icon-pick').forEach(b => {
                b.style.border = '2px solid #eee'; b.style.background = 'white';
                b.querySelector('i').style.color = '#666';
            });
            btn.style.border = '2px solid #008080';
            btn.style.background = '#e6f4f4';
            btn.querySelector('i').style.color = '#008080';
            selIcon = btn.dataset.icon;
            m.querySelector('#prevIconI').className = `fas ${selIcon}`;
        };
    });

    m.querySelectorAll('.col-pick').forEach(dot => {
        dot.onclick = () => {
            m.querySelectorAll('.col-pick').forEach(d2 => {
                d2.style.border = '3px solid transparent'; d2.style.boxShadow = 'none';
            });
            dot.style.border = '3px solid #333';
            dot.style.boxShadow = '0 0 0 1px #333';
            selColor = dot.dataset.color;
            m.querySelector('#prevIcon').style.background = selColor;
        };
    });

    m.querySelector('#deptLabel').oninput = function() {
        m.querySelector('#prevLabel').textContent = this.value || 'Nume departament';
    };

    m.querySelector('#deptSave').onclick = () => {
        const label = m.querySelector('#deptLabel').value.trim();
        if (!label) { alert('Introduceți numele departamentului!'); return; }
        const data = {
            id:    isEdit ? d.id : label.toLowerCase().normalize('NFD')
                        .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'_'),
            label, color: selColor, icon: selIcon,
        };
        if (!store.departments) store.departments = [];
        if (isEdit) store.departments[idx] = data;
        else store.departments.push(data);
        updateStorage(); m.remove(); renderSettings(dc);
    };
}

// ════════════════════════════════════════════════════════════
// TAB: CAMERE
// ════════════════════════════════════════════════════════════
// Ultima opțiune e "Altul" — editabilă liber
const ROOM_TYPES = [
    'Single Standard', 'Dublă Standard', 'Dublă Matrimonială', 'Dublă Twin',
    'Triple', 'Familială (2+2)', 'Suită Junior', 'Suită', 'Suită Prezidențială',
    'Apartament', 'Studio', 'Bungalow', 'Villa', 'Cameră Deluxe',
    'Cameră cu vedere la mare', 'Cameră cu vedere la munte',
    'Altul (introduceți manual)',
];

const TYPE_COLORS = {
    'Suită':                '#008080', 'Suită Junior':          '#008080',
    'Suită Prezidențială':  '#8e44ad', 'Apartament':            '#2980b9',
    'Dublă Standard':       '#27ae60', 'Dublă Matrimonială':    '#27ae60',
    'Single Standard':      '#95a5a6', 'Bungalow':              '#e67e22',
    'Villa':                '#c0392b',
};
function typeColor(type) { return TYPE_COLORS[type] || '#7f8c8d'; }

function renderRooms(sc, dc) {
    const rooms = store.rooms || [];
    sc.innerHTML = `<div class="h-grid">
        ${rooms.map((r, i) => {
            const col      = typeColor(r.type);
            const adults   = r.adults   || r.capacity || 2;
            const children = r.children || 0;
            return `<div class="h-card" onclick="window._hsEditRoom(${i})">
                <div class="h-card-actions">
                    <button class="h-card-btn edit"
                        onclick="event.stopPropagation();window._hsEditRoom(${i})">
                        <i class="fas fa-pencil-alt"></i>
                    </button>
                    <button class="h-card-btn del"
                        onclick="event.stopPropagation();window._hsDelRoom(${i})">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
                <div class="h-card-icon" style="background:${col}18;border-radius:12px;">
                    <span style="font-size:18px;font-weight:800;color:${col};">${r.num}</span>
                </div>
                <div class="h-card-title">${escapeHtml(r.type)}</div>
                <div class="h-card-sub">
                    <i class="fas fa-user-tie" style="color:#3498db;font-size:10px;"></i> ${adults} adulți
                    ${children > 0 ? `&nbsp;<i class="fas fa-baby" style="color:#e67e22;font-size:10px;"></i> ${children} copii` : ''}
                </div>
                <div class="h-card-sub" style="color:#27ae60;font-weight:600;">${r.price} RON/noapte</div>
            </div>`;
        }).join('')}
        <div class="h-add-card" onclick="window._hsAddRoom()">
            <i class="fas fa-plus-circle" style="font-size:24px;"></i>
            <span>Cameră Nouă</span>
        </div>
    </div>`;

    window._hsAddRoom  = () => openRoomModal(null, dc);
    window._hsEditRoom = (i) => openRoomModal(i, dc);
    window._hsDelRoom  = (i) => {
        if (confirm(`Ștergeți camera ${store.rooms[i].num}?`)) {
            store.rooms.splice(i, 1);
            updateStorage(); renderSettings(dc);
        }
    };
}

function openRoomModal(idx, dc) {
    const isEdit = idx !== null;
    const r = isEdit ? store.rooms[idx] : null;

    // Detectăm dacă tipul salvat nu e în lista predefinită
    const isCustomType = isEdit && !ROOM_TYPES.slice(0, -1).includes(r.type);
    const selectedType = isCustomType ? 'Altul (introduceți manual)' : (isEdit ? r.type : 'Single Standard');

    const FACILITIES = [
        'Wi-Fi','Balcon','Cadă','Duș','AC','TV Smart',
        'Mini-bar','Seif','Vedere la mare','Vedere la munte',
        'Jacuzzi','Terasă privată',
    ];

    const m = hsModal(`
        <h3 style="margin:0 0 4px 0;color:#008080;">
            ${isEdit ? 'Editează Camera' : 'Cameră Nouă'}
        </h3>

        <div class="hs-row">
            <div>
                <span class="hs-modal-label">Număr Cameră</span>
                <input class="hs-input" id="rNum"
                    value="${isEdit ? escapeHtml(String(r.num)) : ''}"
                    placeholder="ex: 101">
            </div>
            <div>
                <span class="hs-modal-label">Etaj</span>
                <input class="hs-input" type="number" id="rFloor"
                    value="${isEdit && r.floor != null ? r.floor : ''}"
                    placeholder="ex: 1" min="0">
            </div>
        </div>

        <span class="hs-modal-label">Tip Cameră</span>
        <select class="hs-input" id="rType">
            ${ROOM_TYPES.map(tp =>
                `<option value="${tp}" ${tp === selectedType ? 'selected' : ''}>${tp}</option>`
            ).join('')}
        </select>
        <!-- Câmp liber dacă e selectat "Altul" -->
        <div id="rCustomTypeWrap" style="margin-top:8px;display:${isCustomType ? 'block' : 'none'};">
            <span class="hs-modal-label">Specificați Tipul</span>
            <input class="hs-input" id="rTypeCustom"
                value="${isCustomType ? escapeHtml(r.type) : ''}"
                placeholder="ex: Bungalow cu piscină privată">
        </div>

        <span class="hs-modal-label">Capacitate Adulți</span>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:4px;">
            <button type="button" class="hs-counter-btn" data-target="rAdults" data-dir="-1">−</button>
            <input class="hs-input" type="number" id="rAdults"
                value="${isEdit && r.adults != null ? r.adults : 2}"
                min="1" max="20"
                style="text-align:center;width:70px;flex-shrink:0;">
            <button type="button" class="hs-counter-btn" data-target="rAdults" data-dir="1">+</button>
            <span style="font-size:12px;color:#888;">
                <i class="fas fa-user-tie" style="color:#3498db;"></i> adulți
            </span>
        </div>

        <span class="hs-modal-label">Capacitate Copii</span>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:4px;">
            <button type="button" class="hs-counter-btn" data-target="rChildren" data-dir="-1">−</button>
            <input class="hs-input" type="number" id="rChildren"
                value="${isEdit && r.children != null ? r.children : 0}"
                min="0" max="20"
                style="text-align:center;width:70px;flex-shrink:0;">
            <button type="button" class="hs-counter-btn" data-target="rChildren" data-dir="1">+</button>
            <span style="font-size:12px;color:#888;">
                <i class="fas fa-baby" style="color:#e67e22;"></i> copii
            </span>
        </div>

        <div class="hs-row" style="margin-top:4px;">
            <div>
                <span class="hs-modal-label">Tarif (RON/noapte)</span>
                <!-- FIX: min="0" step="0.01" — nu permite valori negative -->
                <input class="hs-input" type="number" id="rPrice"
                    value="${isEdit ? Math.abs(parseFloat(r.price)||0) : ''}"
                    placeholder="0.00" min="0" step="0.01">
            </div>
            <div>
                <span class="hs-modal-label">Status</span>
                <select class="hs-input" id="rStatus">
                    <option value="available"   ${isEdit && r.status==='available'   ? 'selected':''}>Disponibilă</option>
                    <option value="occupied"    ${isEdit && r.status==='occupied'    ? 'selected':''}>Ocupată</option>
                    <option value="cleaning"    ${isEdit && r.status==='cleaning'    ? 'selected':''}>Curățenie</option>
                    <option value="maintenance" ${isEdit && r.status==='maintenance' ? 'selected':''}>Mentenanță</option>
                </select>
            </div>
        </div>

        <span class="hs-modal-label">Facilități (opțional)</span>
        <div style="display:flex;flex-wrap:wrap;gap:8px;padding:10px;
            border:1.5px solid #eee;border-radius:8px;" id="facilitiesGrid">
            ${FACILITIES.map(f => {
                const checked = isEdit && r.facilities && r.facilities.includes(f);
                return `<label style="display:flex;align-items:center;gap:5px;font-size:12px;cursor:pointer;
                    background:${checked?'#e6f4f4':'#f8f8f8'};padding:4px 10px;border-radius:20px;
                    border:1px solid ${checked?'#008080':'#eee'};transition:all 0.15s;"
                    class="fac-label">
                    <input type="checkbox" value="${f}" ${checked?'checked':''} style="accent-color:#008080;">
                    ${f}
                </label>`;
            }).join('')}
        </div>

        <button id="rSave" style="margin-top:18px;width:100%;padding:12px;
            background:linear-gradient(135deg,#008080,#005f5f);
            color:white;border:none;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;">
            <i class="fas fa-save" style="margin-right:6px;"></i>${isEdit ? 'Actualizează' : 'Adaugă Camera'}
        </button>`);

    // Tip cameră — afișează câmpul liber dacă e "Altul"
    bindCustomSelect(m, 'rType', 'rCustomTypeWrap', 'Altul (introduceți manual)');

    // FIX: blochează valori negative la preț
    m.querySelector('#rPrice').addEventListener('keydown', e => {
        if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
    });
    m.querySelector('#rPrice').addEventListener('input', function() {
        if (parseFloat(this.value) < 0) this.value = '';
    });

    // Butoane +/- adulți/copii
    m.querySelectorAll('.hs-counter-btn').forEach(btn => {
        btn.style.cssText = `width:32px;height:32px;border-radius:8px;border:1.5px solid #ddd;
            background:white;font-size:18px;cursor:pointer;display:flex;
            align-items:center;justify-content:center;flex-shrink:0;`;
        btn.onmouseenter = () => btn.style.background = '#f0f8f8';
        btn.onmouseleave = () => btn.style.background = 'white';
        btn.onclick = () => {
            const inp = m.querySelector(`#${btn.dataset.target}`);
            const val = parseInt(inp.value) || 0;
            const dir = parseInt(btn.dataset.dir);
            const min = btn.dataset.target === 'rAdults' ? 1 : 0;
            inp.value = Math.max(min, val + dir);
        };
    });

    // Facilități — toggle vizual
    m.querySelectorAll('.fac-label').forEach(lbl => {
        lbl.onclick = () => {
            const cb = lbl.querySelector('input');
            setTimeout(() => {
                lbl.style.background   = cb.checked ? '#e6f4f4' : '#f8f8f8';
                lbl.style.borderColor  = cb.checked ? '#008080' : '#eee';
            }, 0);
        };
    });

    m.querySelector('#rSave').onclick = () => {
        const num = m.querySelector('#rNum').value.trim();
        if (!num) { alert('Introduceți numărul camerei!'); return; }

        const typeVal   = m.querySelector('#rType').value;
        const finalType = typeVal === 'Altul (introduceți manual)'
            ? (m.querySelector('#rTypeCustom').value.trim() || 'Standard')
            : typeVal;

        const price = parseFloat(m.querySelector('#rPrice').value);
        if (isNaN(price) || price < 0) { alert('Introduceți un tarif valid (≥ 0)!'); return; }

        const adults   = parseInt(m.querySelector('#rAdults').value)   || 2;
        const children = parseInt(m.querySelector('#rChildren').value) || 0;
        const facilities = [...m.querySelectorAll('#facilitiesGrid input:checked')].map(cb => cb.value);

        const data = {
            num:        num,
            type:       finalType,
            adults:     adults,
            children:   children,
            capacity:   adults + children,
            price:      price,
            status:     m.querySelector('#rStatus').value,
            floor:      m.querySelector('#rFloor').value,
            facilities,
        };
        if (!store.rooms) store.rooms = [];
        if (isEdit) store.rooms[idx] = data;
        else store.rooms.push(data);
        updateStorage(); m.remove(); renderSettings(dc);
    };
}

// ════════════════════════════════════════════════════════════
// TAB: PERSONAL
// ════════════════════════════════════════════════════════════
// Ultima opțiune e editabilă liber
const STAFF_ROLES = [
    'Manager General', 'Director Hotel', 'Recepționer Principal', 'Recepționer',
    'Guvernantă', 'Cameristă', 'Șef Bucătar', 'Bucătar', 'Ospătar', 'Barman',
    'Tehnician', 'Electrician', 'Instalator', 'Agent Securitate',
    'Animator', 'Șofer', 'Contabil', 'HR Manager',
    'Alt rol (introduceți manual)',
];

function renderStaff(sc, dc) {
    const staff = store.staff || [];
    sc.innerHTML = `<div class="h-grid">
        ${staff.map((s, i) => {
            const initials = s.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
            const hue = (s.name.charCodeAt(0) * 37) % 360;
            return `<div class="h-card" onclick="window._hsEditStaff(${i})">
                <div class="h-card-actions">
                    <button class="h-card-btn edit"
                        onclick="event.stopPropagation();window._hsEditStaff(${i})">
                        <i class="fas fa-pencil-alt"></i>
                    </button>
                    <button class="h-card-btn del"
                        onclick="event.stopPropagation();window._hsDelStaff(${i})">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
                <div class="h-card-icon" style="background:hsl(${hue},55%,88%);border-radius:50%;">
                    <span style="font-size:18px;font-weight:800;color:hsl(${hue},45%,35%);">${initials}</span>
                </div>
                <div class="h-card-title">${escapeHtml(s.name)}</div>
                <div class="h-card-sub">${escapeHtml(s.role || '')}</div>
                <div class="h-card-sub" style="color:#008080;">${escapeHtml(s.dept || '')}</div>
            </div>`;
        }).join('')}
        <div class="h-add-card" onclick="window._hsAddStaff()">
            <i class="fas fa-user-plus" style="font-size:24px;"></i>
            <span>Angajat Nou</span>
        </div>
    </div>`;

    window._hsAddStaff  = () => openStaffModal(null, dc);
    window._hsEditStaff = (i) => openStaffModal(i, dc);
    window._hsDelStaff  = (i) => {
        if (confirm(`Ștergeți angajatul "${store.staff[i].name}"?`)) {
            store.staff.splice(i, 1);
            updateStorage(); renderSettings(dc);
        }
    };
}

function openStaffModal(idx, dc) {
    const isEdit = idx !== null;
    const s = isEdit ? store.staff[idx] : null;
    const depts = getDepartments();

    // Dacă rolul salvat nu e în listă, e personalizat
    const isCustomRole = isEdit && !STAFF_ROLES.slice(0, -1).includes(s.role);
    const selectedRole = isCustomRole ? 'Alt rol (introduceți manual)' : (isEdit ? s.role : STAFF_ROLES[0]);

    // Dacă departamentul salvat nu e în lista curentă, permitem câmp liber
    const deptInList   = isEdit && depts.some(d => d.label === s.dept);
    const isCustomDept = isEdit && s.dept && !deptInList;

    const m = hsModal(`
        <h3 style="margin:0 0 4px 0;color:#008080;">
            ${isEdit ? 'Editează Angajat' : 'Angajat Nou'}
        </h3>

        <span class="hs-modal-label">Nume Complet</span>
        <input class="hs-input" id="stName"
            value="${isEdit ? escapeHtml(s.name) : ''}"
            placeholder="Prenume Nume">

        <span class="hs-modal-label">Departament</span>
        <select class="hs-input" id="stDept">
            ${depts.map(d =>
                `<option value="${escapeHtml(d.label)}"
                    ${isEdit && !isCustomDept && s.dept === d.label ? 'selected' : ''}>
                    ${escapeHtml(d.label)}
                </option>`
            ).join('')}
            <option value="__custom__" ${isCustomDept ? 'selected' : ''}>
                Alt departament (introduceți manual)
            </option>
        </select>
        <div id="stCustomDeptWrap" style="margin-top:8px;display:${isCustomDept ? 'block' : 'none'};">
            <span class="hs-modal-label">Specificați Departamentul</span>
            <input class="hs-input" id="stDeptCustom"
                value="${isCustomDept ? escapeHtml(s.dept) : ''}"
                placeholder="ex: Wellness, Aquapark, Eveniment">
        </div>

        <span class="hs-modal-label">Funcție / Rol</span>
        <select class="hs-input" id="stRole">
            ${STAFF_ROLES.map(r =>
                `<option value="${escapeHtml(r)}"
                    ${r === selectedRole ? 'selected' : ''}>
                    ${r}
                </option>`
            ).join('')}
        </select>
        <div id="stCustomRoleWrap" style="margin-top:8px;display:${isCustomRole ? 'block' : 'none'};">
            <span class="hs-modal-label">Specificați Rolul</span>
            <input class="hs-input" id="stRoleCustom"
                value="${isCustomRole ? escapeHtml(s.role) : ''}"
                placeholder="ex: Coordonator Wellness, Instructor Yoga">
        </div>

        <div class="hs-row" style="margin-top:4px;">
            <div>
                <span class="hs-modal-label">Utilizator</span>
                <input class="hs-input" id="stUser"
                    value="${isEdit ? escapeHtml(s.username || '') : ''}"
                    placeholder="auto-generat">
            </div>
            <div>
                <span class="hs-modal-label">Parolă</span>
                <input class="hs-input" id="stPass"
                    value="${isEdit ? escapeHtml(s.password || '') : ''}"
                    placeholder="auto-generată">
            </div>
        </div>
        <p style="font-size:11px;color:#aaa;margin:4px 0 0 0;">
            <i class="fas fa-info-circle"></i> Lăsați gol pentru auto-generare
        </p>

        <button id="stSave" style="margin-top:18px;width:100%;padding:12px;
            background:linear-gradient(135deg,#008080,#005f5f);
            color:white;border:none;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;">
            <i class="fas fa-save" style="margin-right:6px;"></i>
            ${isEdit ? 'Actualizează' : 'Salvează & Generează Cont'}
        </button>`);

    bindCustomSelect(m, 'stRole', 'stCustomRoleWrap', 'Alt rol (introduceți manual)');
    bindCustomSelect(m, 'stDept', 'stCustomDeptWrap', '__custom__');

    m.querySelector('#stSave').onclick = () => {
        const name = m.querySelector('#stName').value.trim();
        if (!name) { alert('Introduceți numele angajatului!'); return; }

        const roleVal   = m.querySelector('#stRole').value;
        const finalRole = roleVal === 'Alt rol (introduceți manual)'
            ? (m.querySelector('#stRoleCustom').value.trim() || roleVal)
            : roleVal;

        const deptVal   = m.querySelector('#stDept').value;
        const finalDept = deptVal === '__custom__'
            ? (m.querySelector('#stDeptCustom').value.trim() || '')
            : deptVal;

        const autoUser = name.split(' ')[0].toLowerCase() + Math.floor(100 + Math.random() * 900);
        const autoPass = Math.random().toString(36).slice(-6).toUpperCase();

        const data = {
            name,
            dept:     finalDept,
            role:     finalRole,
            username: m.querySelector('#stUser').value.trim() || autoUser,
            password: m.querySelector('#stPass').value.trim() || autoPass,
        };
        if (!store.staff) store.staff = [];
        if (isEdit) store.staff[idx] = data;
        else store.staff.push(data);
        updateStorage(); m.remove(); renderSettings(dc);
    };
}

// ════════════════════════════════════════════════════════════
// TAB: ORARE
// ════════════════════════════════════════════════════════════
function renderHours(sc, dc) {
    const depts = getDepartments();
    if (!store.deptHours) store.deptHours = {};

    sc.innerHTML = `
    <div style="max-width:720px;display:flex;flex-direction:column;gap:20px;">

        <!-- Check-in / Check-out -->
        <div style="background:white;padding:20px;border-radius:12px;border:1.5px solid #eee;">
            <h4 style="margin:0 0 14px 0;color:#008080;">
                <i class="fas fa-key" style="margin-right:8px;"></i>Intervale Recepție
            </h4>
            <div class="hs-row">
                <div>
                    <span class="hs-modal-label">Check-in Standard</span>
                    <input class="hs-input" type="time" id="cIn"
                        value="${store.checkInTime || '14:00'}">
                </div>
                <div>
                    <span class="hs-modal-label">Check-out Standard</span>
                    <input class="hs-input" type="time" id="cOut"
                        value="${store.checkOutTime || '11:00'}">
                </div>
            </div>
        </div>

        <!-- Program departamente -->
        <div style="background:white;padding:20px;border-radius:12px;border:1.5px solid #eee;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
                <h4 style="margin:0;color:#008080;">
                    <i class="fas fa-clock" style="margin-right:8px;"></i>Program de Lucru Departamente
                </h4>
                <button onclick="window._hsAddHourDept()"
                    style="padding:8px 16px;background:linear-gradient(135deg,#008080,#005f5f);
                    color:white;border:none;border-radius:8px;cursor:pointer;font-weight:700;
                    font-size:13px;display:flex;align-items:center;gap:7px;">
                    <i class="fas fa-plus"></i> Adaugă Departament
                </button>
            </div>

            ${depts.length === 0
                ? `<div style="text-align:center;padding:30px;color:#bbb;">
                    <i class="fas fa-sitemap" style="font-size:36px;display:block;margin-bottom:12px;"></i>
                    <p style="margin:0 0 12px 0;">Nu există departamente configurate.</p>
                   </div>`
                : `<div class="h-grid" id="hoursGrid">
                    ${depts.map((d, i) => {
                        const h          = store.deptHours[d.id] || {};
                        const isClosed   = h.closed || false;
                        const openTime   = h.open  || '—';
                        const closeTime  = h.close || '—';
                        const DAY_ABBR   = ['D','L','Ma','Mi','J','V','S'];
                        const activeDays = h.days !== undefined ? h.days : [];
                        const daysRow    = DAY_ABBR.map((abbr, dayVal) => {
                            const on     = activeDays.includes(dayVal);
                            const isWe   = dayVal === 0 || dayVal === 6;
                            return `<span style="width:20px;height:20px;border-radius:50%;
                                font-size:9px;font-weight:700;display:inline-flex;
                                align-items:center;justify-content:center;
                                background:${on ? (isWe ? '#e74c3c' : '#008080') : '#eee'};
                                color:${on ? 'white' : '#bbb'};">${abbr}</span>`;
                        }).join('');

                        return `<div class="h-card" onclick="window._hsEditHourDept(${i})"
                            style="min-height:160px;">
                            <div class="h-card-actions">
                                <button class="h-card-btn edit"
                                    onclick="event.stopPropagation();window._hsEditHourDept(${i})">
                                    <i class="fas fa-pencil-alt"></i>
                                </button>
                            </div>
                            <div class="h-card-icon" style="background:${d.color};border-radius:50%;">
                                <i class="fas ${d.icon||'fa-building'}" style="color:white;font-size:18px;"></i>
                            </div>
                            <div class="h-card-title">${escapeHtml(d.label)}</div>
                            ${isClosed
                                ? `<div class="h-card-sub" style="color:#e74c3c;font-weight:700;">
                                    <i class="fas fa-times-circle"></i> Închis
                                   </div>`
                                : (h.open
                                    ? `<div class="h-card-sub" style="color:#27ae60;font-weight:600;">
                                        <i class="fas fa-clock" style="font-size:9px;"></i>
                                        ${openTime} – ${closeTime}
                                       </div>`
                                    : `<div class="h-card-sub" style="color:#aaa;">Neconfigurat</div>`)
                            }
                            <div style="display:flex;gap:3px;justify-content:center;flex-wrap:wrap;margin-top:2px;">
                                ${daysRow}
                            </div>
                        </div>`;
                    }).join('')}
                </div>`
            }
        </div>

        <!-- Salvare check-in/check-out -->
        <button id="saveAllHours"
            style="padding:14px;background:linear-gradient(135deg,#008080,#005f5f);
            color:white;border:none;border-radius:10px;font-weight:700;font-size:15px;
            cursor:pointer;box-shadow:0 2px 8px rgba(0,128,128,0.3);">
            <i class="fas fa-save" style="margin-right:8px;"></i>Salvează Intervalele Recepție
        </button>
    </div>`;

    document.getElementById('saveAllHours').onclick = function() {
        store.checkInTime  = document.getElementById('cIn').value;
        store.checkOutTime = document.getElementById('cOut').value;
        updateStorage();
        this.innerHTML = '<i class="fas fa-check"></i> Salvat!';
        this.style.background = 'linear-gradient(135deg,#27ae60,#1e8449)';
        setTimeout(() => {
            this.innerHTML = '<i class="fas fa-save" style="margin-right:8px;"></i>Salvează Intervalele Recepție';
            this.style.background = 'linear-gradient(135deg,#008080,#005f5f)';
        }, 1600);
    };

    window._hsEditHourDept = (i) => openHourDeptModal(i, dc);
    window._hsAddHourDept  = () => openHourDeptModal(null, dc);
}

// ── Modal orar departament — fără preseturi, doar câmpuri libere ──
function openHourDeptModal(idx, dc) {
    const depts = getDepartments();
    if (!store.deptHours) store.deptHours = {};

    const isEdit = idx !== null;
    const dept   = isEdit ? depts[idx] : null;
    // Nu punem valori implicite — câmpurile rămân goale până utilizatorul introduce
    const h = isEdit ? (store.deptHours[dept.id] || {}) : {};

    const savedOpen  = h.open  || '';
    const savedClose = h.close || '';
    const isClosed   = h.closed || false;
    const activeDays = h.days !== undefined ? h.days : [];

    const deptOptions = depts.map((d, i) =>
        `<option value="${i}" ${isEdit && i === idx ? 'selected' : ''}>${escapeHtml(d.label)}</option>`
    ).join('');

    const m = hsModal(`
        <h3 style="margin:0 0 4px 0;color:#008080;">
            <i class="fas fa-clock" style="margin-right:8px;"></i>
            ${isEdit ? 'Editează Orar' : 'Orar Departament Nou'}
        </h3>

        ${isEdit
            ? `<div style="display:flex;align-items:center;gap:12px;padding:12px;
                   background:#f0f8f8;border-radius:10px;margin-bottom:4px;">
                   <div style="width:42px;height:42px;border-radius:50%;background:${dept.color};
                       display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                       <i class="fas ${dept.icon||'fa-building'}" style="color:white;font-size:17px;"></i>
                   </div>
                   <strong style="color:#333;font-size:15px;">${escapeHtml(dept.label)}</strong>
               </div>`
            : `<span class="hs-modal-label">Selectează Departamentul</span>
               <select class="hs-input" id="hourDeptSel">${deptOptions}</select>`
        }

        <!-- Toggle Închis -->
        <div style="display:flex;align-items:center;justify-content:space-between;
            padding:12px 14px;background:#f8f8f8;border-radius:10px;
            margin-top:12px;margin-bottom:4px;">
            <span style="font-weight:600;color:#333;font-size:13px;">
                <i class="fas fa-door-closed" style="color:#e74c3c;margin-right:6px;"></i>
                Departament Închis (zi liberă)
            </span>
            <label style="position:relative;display:inline-block;width:46px;height:26px;cursor:pointer;">
                <input type="checkbox" id="deptClosed" ${isClosed ? 'checked' : ''}
                    style="opacity:0;width:0;height:0;">
                <span id="toggleKnob" style="position:absolute;top:0;left:0;right:0;bottom:0;
                    background:${isClosed?'#e74c3c':'#ccc'};border-radius:26px;transition:0.3s;">
                    <span id="toggleBall" style="position:absolute;height:20px;width:20px;
                        left:${isClosed?'23px':'3px'};bottom:3px;background:white;
                        border-radius:50%;transition:0.3s;display:block;"></span>
                </span>
            </label>
        </div>

        <!-- Ore deschidere / închidere — câmpuri libere, fără valori implicite -->
        <div id="hoursInputWrap" style="display:${isClosed ? 'none' : 'block'};">
            <div class="hs-row" style="margin-top:4px;">
                <div>
                    <span class="hs-modal-label">
                        <i class="fas fa-sun" style="color:#f39c12;"></i> Ora Deschidere
                    </span>
                    <input class="hs-input" type="time" id="dOpen"
                        value="${savedOpen}"
                        placeholder="ex: 08:00">
                </div>
                <div>
                    <span class="hs-modal-label">
                        <i class="fas fa-moon" style="color:#8e44ad;"></i> Ora Închidere
                    </span>
                    <input class="hs-input" type="time" id="dClose"
                        value="${savedClose}"
                        placeholder="ex: 22:00">
                </div>
            </div>

            <!-- Zile săptămână — fără nicio zi selectată implicit -->
            <span class="hs-modal-label" style="margin-top:12px;">
                <i class="fas fa-calendar-week" style="color:#008080;margin-right:4px;"></i>
                Zile Lucrătoare
            </span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
                ${[
                    [1,'L','Luni'],
                    [2,'Ma','Marți'],
                    [3,'Mi','Miercuri'],
                    [4,'J','Joi'],
                    [5,'V','Vineri'],
                    [6,'S','Sâmbătă'],
                    [0,'D','Duminică'],
                ].map(([val, abbr, full]) => {
                    const active    = activeDays.includes(val);
                    const isWeekend = val === 0 || val === 6;
                    return `<button type="button" class="day-btn"
                        data-day="${val}" data-active="${active}" title="${full}"
                        style="width:40px;height:40px;border-radius:50%;
                        border:2px solid ${active ? '#008080' : '#ddd'};
                        background:${active ? '#008080' : 'white'};
                        color:${active ? 'white' : (isWeekend ? '#e74c3c' : '#555')};
                        font-size:12px;font-weight:700;cursor:pointer;
                        transition:all 0.15s;flex-shrink:0;">
                        ${abbr}
                    </button>`;
                }).join('')}
            </div>
            <p style="font-size:11px;color:#aaa;margin:4px 0 0 0;">
                <i class="fas fa-info-circle"></i>
                Apăsați pe zilele dorite pentru a le activa/dezactiva.
            </p>
        </div>

        <button id="hourSave"
            style="margin-top:18px;width:100%;padding:12px;
            background:linear-gradient(135deg,#008080,#005f5f);
            color:white;border:none;border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;">
            <i class="fas fa-save" style="margin-right:6px;"></i>Salvează Orarul
        </button>`);

    // Toggle închis/deschis
    const cbClosed  = m.querySelector('#deptClosed');
    const knob      = m.querySelector('#toggleKnob');
    const ball      = m.querySelector('#toggleBall');
    const hoursWrap = m.querySelector('#hoursInputWrap');

    cbClosed.onchange = function() {
        hoursWrap.style.display = this.checked ? 'none' : 'block';
        knob.style.background   = this.checked ? '#e74c3c' : '#ccc';
        ball.style.left         = this.checked ? '23px' : '3px';
    };

    // Toggle zile individuale
    m.querySelectorAll('.day-btn').forEach(btn => {
        btn.onclick = () => {
            const isNowActive = btn.dataset.active === 'true';
            const newActive   = !isNowActive;
            const isWeekend   = btn.dataset.day === '0' || btn.dataset.day === '6';
            btn.dataset.active    = String(newActive);
            btn.style.background  = newActive ? '#008080' : 'white';
            btn.style.borderColor = newActive ? '#008080' : '#ddd';
            btn.style.color       = newActive ? 'white' : (isWeekend ? '#e74c3c' : '#555');
        };
    });

    // Salvare
    m.querySelector('#hourSave').onclick = () => {
        if (!store.deptHours) store.deptHours = {};
        const targetIdx  = isEdit ? idx
            : parseInt(m.querySelector('#hourDeptSel')?.value ?? 0);
        const targetDept = depts[targetIdx];
        if (!targetDept) { alert('Selectați un departament!'); return; }

        const isClosed = m.querySelector('#deptClosed').checked;
        const openVal  = m.querySelector('#dOpen')?.value  || '';
        const closeVal = m.querySelector('#dClose')?.value || '';

        if (!isClosed && (!openVal || !closeVal)) {
            alert('Introduceți ora de deschidere și închidere!');
            return;
        }

        const selectedDays = [...m.querySelectorAll('.day-btn')]
            .filter(b => b.dataset.active === 'true')
            .map(b => parseInt(b.dataset.day));

        store.deptHours[targetDept.id] = {
            open:   openVal,
            close:  closeVal,
            closed: isClosed,
            days:   selectedDays,
        };
        updateStorage();
        m.remove();
        renderSettings(dc, 'hours');
    };
}