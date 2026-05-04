// ============================================================
// HESTIA HMS — app-settings.js
// ============================================================

import {
    store, getDepartments, t, getPricingLabel, getServiceColor,
    updateStorage, createModal, escapeHtml
} from './app-core.js';
import i18n from './i18n.js';

let _settingsTab = 'catalog';

// ── Stiluri globale ──────────────────────────────────────────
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
.h-card-title { font-weight: 700; font-size: 13px; color: #222; line-height: 1.3; word-break: break-word; }
.h-card-sub   { font-size: 11px; color: #888; line-height: 1.3; }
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

/* Schedule slot row */
.sched-slot {
    display: flex;
    align-items: center;
    gap: 8px;
    background: #f8fefe;
    border: 1.5px solid #d0eded;
    border-radius: 10px;
    padding: 10px 12px;
    margin-bottom: 8px;
}
.sched-slot-days {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
}
.day-pill {
    width: 32px; height: 32px;
    border-radius: 50%;
    border: 2px solid #ddd;
    background: white;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    transition: all 0.15s;
    flex-shrink: 0;
}
.day-pill.active { background: #008080; border-color: #008080; color: white; }
.day-pill.weekend { color: #e74c3c; }
.day-pill.active.weekend { background: #e74c3c; border-color: #e74c3c; color: white; }

.sched-time-input {
    width: 88px;
    padding: 7px 8px;
    border: 1.5px solid #ddd;
    border-radius: 8px;
    font-size: 13px;
    font-family: inherit;
    outline: none;
    flex-shrink: 0;
}
.sched-time-input:focus { border-color: #008080; }

.sched-nonstop-btn {
    padding: 5px 10px;
    border: 1.5px solid #008080;
    border-radius: 20px;
    background: #f0f9f9;
    color: #008080;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
    transition: all 0.15s;
}
.sched-nonstop-btn:hover { background: #008080; color: white; }

.sched-del-btn {
    width: 28px; height: 28px;
    border-radius: 8px;
    border: none;
    background: #fdecea;
    color: #e74c3c;
    cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    font-size: 13px;
    flex-shrink: 0;
    transition: background 0.15s;
    margin-left: auto;
}
.sched-del-btn:hover { background: #e74c3c; color: white; }
</style>`;

// ── Helper modal ─────────────────────────────────────────────
function hsModal(innerHtml) {
    const overlay = document.createElement('div');
    overlay.style.cssText = `position:fixed;top:0;left:0;width:100%;height:100%;
        background:rgba(0,0,0,0.55);z-index:9000;display:flex;
        align-items:center;justify-content:center;padding:20px;box-sizing:border-box;`;
    overlay.innerHTML = `<div style="background:white;border-radius:16px;padding:28px;
        max-width:560px;width:100%;max-height:88vh;overflow-y:auto;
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

function bindCustomSelect(m, selectId, wrapId, trigger) {
    const sel  = m.querySelector(`#${selectId}`);
    const wrap = m.querySelector(`#${wrapId}`);
    if (!sel || !wrap) return;
    const upd = () => { wrap.style.display = sel.value === trigger ? 'block' : 'none'; };
    sel.onchange = upd;
    upd();
}

// ════════════════════════════════════════════════════════════
export function renderSettings(dynamicContent, tab) {
    if (tab) _settingsTab = tab;
    if (!document.getElementById('hestia-settings-style')) {
        document.head.insertAdjacentHTML('beforeend', CARD_STYLE);
    }

    const tabs = [
        { id: 'catalog',     icon: 'fa-concierge-bell', label: i18n.t('nav_services')      || 'Servicii' },
        { id: 'departments', icon: 'fa-sitemap',         label: i18n.t('departments_tab')   || 'Departamente' },
        { id: 'rooms',       icon: 'fa-bed',             label: i18n.t('nav_rooms')         || 'Camere' },
        { id: 'staff',       icon: 'fa-users-cog',       label: i18n.t('staff_tab')         || 'Personal' },
        { id: 'hours',       icon: 'fa-clock',           label: i18n.t('nav_schedule')      || 'Orare' },
    ];

    dynamicContent.innerHTML = `
        <h3 style="margin:0 0 16px 0;color:#008080;font-size:20px;">
            <i class="fas fa-sliders-h" style="margin-right:8px;"></i>
            ${i18n.t('settings_title') || 'Configurare Sistem'}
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
const PRICING_MODES = [
    ['per_service', 'Per Serviciu'],
    ['per_day',     'Pe Zi'],
    ['per_night',   'Pe Noapte'],
    ['per_hour',    'Pe Oră'],
    ['per_person',  'Per Persoană'],
    ['custom',      'Personalizat (introduceți manual)'],
];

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
                <div class="h-card-sub">${s.price} RON / ${s.pricingMode==='custom'?(s.customLabel||'custom'):(getPricingLabel?getPricingLabel(s.pricingMode):s.pricingMode)}</div>
            </div>`;
        }).join('')}
        <div class="h-add-card" onclick="window._hsAddSvc()">
            <i class="fas fa-plus-circle" style="font-size:24px;"></i>
            <span>${i18n.t('btn_add_service')||'Serviciu Nou'}</span>
        </div>
    </div>`;

    window._hsAddSvc  = () => openSvcModal(null, dc);
    window._hsEditSvc = (i) => openSvcModal(i, dc);
    window._hsDelSvc  = (i) => {
        if (confirm(i18n.t('confirm_delete_service')||'Ștergeți?')) {
            store.customServices.splice(i, 1);
            updateStorage(); renderSettings(dc);
        }
    };
}

function openSvcModal(idx, dc) {
    const isEdit = idx !== null;
    const s = isEdit ? store.customServices[idx] : null;
    const depts = getDepartments();

    const m = hsModal(`
        <h3 style="margin:0 0 4px 0;color:#008080;">
            ${isEdit ? i18n.t('modal_edit_service') : i18n.t('modal_add_service')}
        </h3>
        <span class="hs-modal-label">${i18n.t('service_name')}</span>
        <input class="hs-input" id="svcName" value="${isEdit?escapeHtml(s.name):''}"
            placeholder="${i18n.t('service_name_ph')||'ex: Room Service'}">
        <div class="hs-row">
            <div>
                <span class="hs-modal-label">${i18n.t('service_price')}</span>
                <input class="hs-input" type="number" id="svcPrice"
                    value="${isEdit?Math.abs(parseFloat(s.price)||0):''}"
                    placeholder="0.00" min="0" step="0.01">
            </div>
            <div>
                <span class="hs-modal-label">${i18n.t('pricing_mode')}</span>
                <select class="hs-input" id="svcMode">
                    ${PRICING_MODES.map(([v,l])=>`<option value="${v}" ${isEdit&&s.pricingMode===v?'selected':''}>${l}</option>`).join('')}
                </select>
            </div>
        </div>
        <div id="svcCustomWrap" style="display:${isEdit&&s.pricingMode==='custom'?'block':'none'};">
            <span class="hs-modal-label">${i18n.t('custom_pricing_mode')}</span>
            <input class="hs-input" id="svcCustomLabel"
                value="${isEdit&&s.customLabel?escapeHtml(s.customLabel):''}"
                placeholder="${i18n.t('custom_label_ph')||'ex: per pachet'}">
        </div>
        <span class="hs-modal-label">${i18n.t('dept_responsible')}</span>
        <select class="hs-input" id="svcDept">
            <option value="">— ${i18n.t('none_option')||'Niciunul'} —</option>
            ${depts.map(d=>`<option value="${d.id}" ${isEdit&&s.dept===d.id?'selected':''}>${d.label}</option>`).join('')}
        </select>
        <button id="svcSave" style="margin-top:18px;width:100%;padding:12px;
            background:linear-gradient(135deg,#008080,#005f5f);color:white;border:none;
            border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;">
            <i class="fas fa-save" style="margin-right:6px;"></i>
            ${isEdit?i18n.t('btn_update'):i18n.t('btn_save')}
        </button>`);

    bindCustomSelect(m, 'svcMode', 'svcCustomWrap', 'custom');
    m.querySelector('#svcPrice').addEventListener('keydown', e => {
        if (e.key==='-'||e.key==='e'||e.key==='E') e.preventDefault();
    });
    m.querySelector('#svcPrice').addEventListener('input', function() {
        if (parseFloat(this.value)<0) this.value='';
    });
    m.querySelector('#svcSave').onclick = () => {
        const name  = m.querySelector('#svcName').value.trim();
        const price = parseFloat(m.querySelector('#svcPrice').value);
        if (!name)              { alert(i18n.t('fill_service_name')); return; }
        if (isNaN(price)||price<0) { alert(i18n.t('fill_valid_price')); return; }
        const data = {
            id: isEdit?s.id:Date.now(), name, price,
            pricingMode: m.querySelector('#svcMode').value,
            customLabel: m.querySelector('#svcCustomLabel').value.trim(),
            dept:        m.querySelector('#svcDept').value,
        };
        if (!store.customServices) store.customServices=[];
        if (isEdit) store.customServices[idx]=data;
        else store.customServices.push(data);
        updateStorage(); m.remove(); renderSettings(dc);
    };
}

// ════════════════════════════════════════════════════════════
// TAB: DEPARTAMENTE
// ════════════════════════════════════════════════════════════
const DEPT_ICONS = [
    'fa-building','fa-concierge-bell','fa-utensils','fa-broom','fa-wrench','fa-tools',
    'fa-spa','fa-shield-alt','fa-swimming-pool','fa-dumbbell','fa-cocktail','fa-wine-glass-alt',
    'fa-coffee','fa-bed','fa-car','fa-parking','fa-suitcase','fa-luggage-cart',
    'fa-phone-alt','fa-headset','fa-user-tie','fa-cash-register','fa-leaf','fa-fire-extinguisher',
    'fa-key','fa-lock','fa-camera','fa-music','fa-baby','fa-medkit',
    'fa-wifi','fa-snowflake','fa-sun','fa-tree','fa-bicycle','fa-ship',
];
const DEPT_COLORS = [
    '#008080','#27ae60','#2980b9','#8e44ad','#e67e22','#c0392b',
    '#16a085','#1abc9c','#2ecc71','#3498db','#9b59b6','#e74c3c',
    '#f39c12','#d35400','#7f8c8d','#2c3e50','#34495e','#95a5a6',
];

function renderDepartments(sc, dc) {
    const depts = getDepartments();
    const emptyMsg = i18n.t('no_departments_yet') || 'Nu există departamente. Adăugați primul departament.';
    sc.innerHTML = `<div class="h-grid">
        ${depts.length===0
            ? `<div style="grid-column:1/-1;text-align:center;padding:40px;color:#aaa;font-size:14px;">
                <i class="fas fa-sitemap" style="font-size:36px;display:block;margin-bottom:12px;opacity:0.3;"></i>
                ${emptyMsg}
               </div>`
            : depts.map((d,i)=>`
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
            <span>${i18n.t('add_department')||'Departament Nou'}</span>
        </div>
    </div>`;

    window._hsAddDept  = () => openDeptModal(null, dc);
    window._hsEditDept = (i) => openDeptModal(i, dc);
    window._hsDelDept  = (i) => {
        const d = getDepartments()[i];
        if (confirm(`${i18n.t('confirm_delete')||'Ștergeți'} "${d.label}"?`)) {
            store.departments.splice(i,1);
            updateStorage(); renderSettings(dc);
        }
    };
}

function openDeptModal(idx, dc) {
    const isEdit = idx!==null;
    const d = isEdit?store.departments[idx]:null;
    let selIcon  = isEdit?(d.icon||'fa-building'):'fa-building';
    let selColor = isEdit?d.color:'#008080';

    const m = hsModal(`
        <h3 style="margin:0 0 4px 0;color:#008080;">
            ${isEdit?i18n.t('edit_department'):i18n.t('add_department')}
        </h3>
        <span class="hs-modal-label">${i18n.t('dept_name')}</span>
        <input class="hs-input" id="deptLabel" value="${isEdit?escapeHtml(d.label):''}"
            placeholder="${i18n.t('dept_name_ph')||'ex: Housekeeping'}">

        <span class="hs-modal-label">${i18n.t('icon_label')}</span>
        <div id="iconGrid" style="display:grid;grid-template-columns:repeat(9,1fr);gap:6px;
            max-height:180px;overflow-y:auto;padding:6px;border:1.5px solid #eee;border-radius:10px;">
            ${DEPT_ICONS.map(ic=>`
            <button type="button" class="icon-pick" data-icon="${ic}"
                style="aspect-ratio:1;border-radius:8px;border:2px solid ${ic===selIcon?'#008080':'#eee'};
                background:${ic===selIcon?'#e6f4f4':'white'};cursor:pointer;
                display:flex;align-items:center;justify-content:center;">
                <i class="fas ${ic}" style="font-size:15px;color:${ic===selIcon?'#008080':'#666'};"></i>
            </button>`).join('')}
        </div>

        <span class="hs-modal-label">${i18n.t('color_label')}</span>
        <div id="colorGrid" style="display:flex;flex-wrap:wrap;gap:8px;padding:10px;
            border:1.5px solid #eee;border-radius:10px;">
            ${DEPT_COLORS.map(c=>`
            <div class="col-pick" data-color="${c}"
                style="width:28px;height:28px;border-radius:50%;background:${c};cursor:pointer;
                border:3px solid ${c===selColor?'#333':'transparent'};
                box-shadow:${c===selColor?'0 0 0 1px #333':'none'};transition:transform 0.15s;"
                onmouseover="this.style.transform='scale(1.15)'"
                onmouseout="this.style.transform='scale(1)'">
            </div>`).join('')}
        </div>

        <span class="hs-modal-label">${i18n.t('preview_label')}</span>
        <div style="display:flex;align-items:center;gap:12px;padding:12px;background:#f8fafa;border-radius:10px;">
            <div id="prevIcon" style="width:48px;height:48px;border-radius:50%;
                background:${selColor};display:flex;align-items:center;justify-content:center;">
                <i id="prevIconI" class="fas ${selIcon}" style="color:white;font-size:20px;"></i>
            </div>
            <strong id="prevLabel" style="color:#333;font-size:15px;">
                ${isEdit?escapeHtml(d.label):(i18n.t('dept_name')||'Nume departament')}
            </strong>
        </div>

        <button id="deptSave" style="margin-top:12px;width:100%;padding:12px;
            background:linear-gradient(135deg,#008080,#005f5f);color:white;border:none;
            border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;">
            <i class="fas fa-save" style="margin-right:6px;"></i>
            ${isEdit?i18n.t('btn_update'):i18n.t('btn_create')}
        </button>`);

    m.querySelectorAll('.icon-pick').forEach(btn => {
        btn.onclick = () => {
            m.querySelectorAll('.icon-pick').forEach(b => {
                b.style.border='2px solid #eee'; b.style.background='white';
                b.querySelector('i').style.color='#666';
            });
            btn.style.border='2px solid #008080'; btn.style.background='#e6f4f4';
            btn.querySelector('i').style.color='#008080';
            selIcon = btn.dataset.icon;
            m.querySelector('#prevIconI').className=`fas ${selIcon}`;
        };
    });

    m.querySelectorAll('.col-pick').forEach(dot => {
        dot.onclick = () => {
            m.querySelectorAll('.col-pick').forEach(d2=>{d2.style.border='3px solid transparent';d2.style.boxShadow='none';});
            dot.style.border='3px solid #333'; dot.style.boxShadow='0 0 0 1px #333';
            selColor = dot.dataset.color;
            m.querySelector('#prevIcon').style.background=selColor;
        };
    });

    m.querySelector('#deptLabel').oninput = function() {
        m.querySelector('#prevLabel').textContent = this.value || (i18n.t('dept_name')||'Nume departament');
    };

    m.querySelector('#deptSave').onclick = () => {
        const label = m.querySelector('#deptLabel').value.trim();
        if (!label) { alert(i18n.t('fill_dept_name')||'Introduceți numele!'); return; }
        const data = {
            id:    isEdit?d.id:label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'_'),
            label, color:selColor, icon:selIcon,
        };
        if (!store.departments) store.departments=[];
        if (isEdit) store.departments[idx]=data;
        else store.departments.push(data);
        updateStorage(); m.remove(); renderSettings(dc);
    };
}

// ════════════════════════════════════════════════════════════
// TAB: CAMERE
// ════════════════════════════════════════════════════════════
const ROOM_TYPES = [
    'Single Standard','Dublă Standard','Dublă Matrimonială','Dublă Twin',
    'Triple','Familială (2+2)','Suită Junior','Suită','Suită Prezidențială',
    'Apartament','Studio','Bungalow','Villa','Cameră Deluxe',
    'Cameră cu vedere la mare','Cameră cu vedere la munte',
    'Altul (introduceți manual)',
];
const TYPE_COLORS = {
    'Suită':'#008080','Suită Junior':'#008080','Suită Prezidențială':'#8e44ad',
    'Apartament':'#2980b9','Dublă Standard':'#27ae60','Dublă Matrimonială':'#27ae60',
    'Single Standard':'#95a5a6','Bungalow':'#e67e22','Villa':'#c0392b',
};
function typeColor(type) { return TYPE_COLORS[type]||'#7f8c8d'; }

function renderRooms(sc, dc) {
    const rooms = store.rooms||[];
    sc.innerHTML = `<div class="h-grid">
        ${rooms.map((r,i)=>{
            const col=typeColor(r.type), adults=r.adults!=null?r.adults:(r.capacity||2), children=r.children||0;
            return `<div class="h-card" onclick="window._hsEditRoom(${i})">
                <div class="h-card-actions">
                    <button class="h-card-btn edit" onclick="event.stopPropagation();window._hsEditRoom(${i})"><i class="fas fa-pencil-alt"></i></button>
                    <button class="h-card-btn del"  onclick="event.stopPropagation();window._hsDelRoom(${i})"><i class="fas fa-trash"></i></button>
                </div>
                <div class="h-card-icon" style="background:${col}18;border-radius:12px;">
                    <span style="font-size:18px;font-weight:800;color:${col};">${r.num}</span>
                </div>
                <div class="h-card-title">${escapeHtml(r.type)}</div>
                <div class="h-card-sub">
                    <i class="fas fa-user-tie" style="color:#3498db;font-size:10px;"></i> ${adults} ${i18n.t('adults')||'adulți'}
                    ${children>0?`&nbsp;<i class="fas fa-baby" style="color:#e67e22;font-size:10px;"></i> ${children} ${i18n.t('children')||'copii'}`:''}
                </div>
                <div class="h-card-sub" style="color:#27ae60;font-weight:600;">${r.price} RON/${i18n.t('night')||'noapte'}</div>
            </div>`;
        }).join('')}
        <div class="h-add-card" onclick="window._hsAddRoom()">
            <i class="fas fa-plus-circle" style="font-size:24px;"></i>
            <span>${i18n.t('btn_add_room')||'Cameră Nouă'}</span>
        </div>
    </div>`;

    window._hsAddRoom  = () => openRoomModal(null, dc);
    window._hsEditRoom = (i) => openRoomModal(i, dc);
    window._hsDelRoom  = (i) => {
        if (confirm(`${i18n.t('confirm_delete_room')||'Ștergeți camera'} ${store.rooms[i].num}?`)) {
            store.rooms.splice(i,1); updateStorage(); renderSettings(dc);
        }
    };
}

function openRoomModal(idx, dc) {
    const isEdit = idx!==null;
    const r = isEdit?store.rooms[idx]:null;
    const isCustomType = isEdit && !ROOM_TYPES.slice(0,-1).includes(r.type);
    const selectedType = isCustomType?'Altul (introduceți manual)':(isEdit?r.type:'Single Standard');
    const FACILITIES = ['Wi-Fi','Balcon','Cadă','Duș','AC','TV Smart','Mini-bar','Seif','Vedere la mare','Vedere la munte','Jacuzzi','Terasă privată'];

    const m = hsModal(`
        <h3 style="margin:0 0 4px 0;color:#008080;">
            ${isEdit?i18n.t('edit_room'):i18n.t('add_room')}
        </h3>
        <div class="hs-row">
            <div>
                <span class="hs-modal-label">${i18n.t('room_number')}</span>
                <input class="hs-input" id="rNum" value="${isEdit?escapeHtml(String(r.num)):''}" placeholder="${i18n.t('room_num_ph')||'ex: 101'}">
            </div>
            <div>
                <span class="hs-modal-label">${i18n.t('floor_label')}</span>
                <input class="hs-input" type="number" id="rFloor" value="${isEdit&&r.floor!=null?r.floor:''}" placeholder="${i18n.t('floor_ph')||'ex: 1'}" min="0">
            </div>
        </div>
        <span class="hs-modal-label">${i18n.t('room_type')}</span>
        <select class="hs-input" id="rType">
            ${ROOM_TYPES.map(tp=>`<option value="${tp}" ${tp===selectedType?'selected':''}>${tp}</option>`).join('')}
        </select>
        <div id="rCustomTypeWrap" style="margin-top:8px;display:${isCustomType?'block':'none'};">
            <span class="hs-modal-label">${i18n.t('specify_type')}</span>
            <input class="hs-input" id="rTypeCustom" value="${isCustomType?escapeHtml(r.type):''}" placeholder="${i18n.t('custom_type_ph')||'ex: Bungalow cu piscină'}">
        </div>
        <span class="hs-modal-label">${i18n.t('adults_capacity')}</span>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:4px;">
            <button type="button" class="hs-counter-btn" data-target="rAdults" data-dir="-1">−</button>
            <input class="hs-input" type="number" id="rAdults" value="${isEdit&&r.adults!=null?r.adults:2}" min="1" max="20" style="text-align:center;width:70px;flex-shrink:0;">
            <button type="button" class="hs-counter-btn" data-target="rAdults" data-dir="1">+</button>
            <span style="font-size:12px;color:#888;"><i class="fas fa-user-tie" style="color:#3498db;"></i> ${i18n.t('adults')||'adulți'}</span>
        </div>
        <span class="hs-modal-label">${i18n.t('children_capacity')}</span>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:4px;">
            <button type="button" class="hs-counter-btn" data-target="rChildren" data-dir="-1">−</button>
            <input class="hs-input" type="number" id="rChildren" value="${isEdit&&r.children!=null?r.children:0}" min="0" max="20" style="text-align:center;width:70px;flex-shrink:0;">
            <button type="button" class="hs-counter-btn" data-target="rChildren" data-dir="1">+</button>
            <span style="font-size:12px;color:#888;"><i class="fas fa-baby" style="color:#e67e22;"></i> ${i18n.t('children')||'copii'}</span>
        </div>
        <div class="hs-row" style="margin-top:4px;">
            <div>
                <span class="hs-modal-label">${i18n.t('price_per_night')}</span>
                <input class="hs-input" type="number" id="rPrice" value="${isEdit?Math.abs(parseFloat(r.price)||0):''}" placeholder="0.00" min="0" step="0.01">
            </div>
            <div>
                <span class="hs-modal-label">${i18n.t('col_status')}</span>
                <select class="hs-input" id="rStatus">
                    <option value="available"   ${isEdit&&r.status==='available'  ?'selected':''}>${i18n.t('status_available')}</option>
                    <option value="occupied"    ${isEdit&&r.status==='occupied'   ?'selected':''}>${i18n.t('status_occupied')}</option>
                    <option value="cleaning"    ${isEdit&&r.status==='cleaning'   ?'selected':''}>${i18n.t('status_cleaning')}</option>
                    <option value="maintenance" ${isEdit&&r.status==='maintenance'?'selected':''}>${i18n.t('status_maintenance')}</option>
                </select>
            </div>
        </div>
        <span class="hs-modal-label">${i18n.t('facilities_label')}</span>
        <div style="display:flex;flex-wrap:wrap;gap:8px;padding:10px;border:1.5px solid #eee;border-radius:8px;" id="facilitiesGrid">
            ${FACILITIES.map(f=>{
                const checked=isEdit&&r.facilities&&r.facilities.includes(f);
                return `<label style="display:flex;align-items:center;gap:5px;font-size:12px;cursor:pointer;
                    background:${checked?'#e6f4f4':'#f8f8f8'};padding:4px 10px;border-radius:20px;
                    border:1px solid ${checked?'#008080':'#eee'};transition:all 0.15s;" class="fac-label">
                    <input type="checkbox" value="${f}" ${checked?'checked':''} style="accent-color:#008080;">${f}
                </label>`;
            }).join('')}
        </div>
        <button id="rSave" style="margin-top:18px;width:100%;padding:12px;
            background:linear-gradient(135deg,#008080,#005f5f);color:white;border:none;
            border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;">
            <i class="fas fa-save" style="margin-right:6px;"></i>
            ${isEdit?i18n.t('btn_update'):i18n.t('btn_add_room_confirm')}
        </button>`);

    bindCustomSelect(m,'rType','rCustomTypeWrap','Altul (introduceți manual)');
    m.querySelector('#rPrice').addEventListener('keydown',e=>{if(e.key==='-'||e.key==='e'||e.key==='E')e.preventDefault();});
    m.querySelector('#rPrice').addEventListener('input',function(){if(parseFloat(this.value)<0)this.value='';});
    m.querySelectorAll('.hs-counter-btn').forEach(btn=>{
        btn.style.cssText=`width:32px;height:32px;border-radius:8px;border:1.5px solid #ddd;background:white;font-size:18px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;`;
        btn.onmouseenter=()=>btn.style.background='#f0f8f8';
        btn.onmouseleave=()=>btn.style.background='white';
        btn.onclick=()=>{
            const inp=m.querySelector(`#${btn.dataset.target}`);
            const val=parseInt(inp.value)||0, dir=parseInt(btn.dataset.dir);
            inp.value=Math.max(btn.dataset.target==='rAdults'?1:0, val+dir);
        };
    });
    m.querySelectorAll('.fac-label').forEach(lbl=>{
        lbl.onclick=()=>{
            const cb=lbl.querySelector('input');
            setTimeout(()=>{lbl.style.background=cb.checked?'#e6f4f4':'#f8f8f8';lbl.style.borderColor=cb.checked?'#008080':'#eee';},0);
        };
    });
    m.querySelector('#rSave').onclick=()=>{
        const num=m.querySelector('#rNum').value.trim();
        if(!num){alert(i18n.t('fill_room_num'));return;}
        const typeVal=m.querySelector('#rType').value;
        const finalType=typeVal==='Altul (introduceți manual)'?(m.querySelector('#rTypeCustom').value.trim()||'Standard'):typeVal;
        const price=parseFloat(m.querySelector('#rPrice').value);
        if(isNaN(price)||price<0){alert(i18n.t('fill_valid_price'));return;}
        const adults=parseInt(m.querySelector('#rAdults').value)||2;
        const children=parseInt(m.querySelector('#rChildren').value)||0;
        const facilities=[...m.querySelectorAll('#facilitiesGrid input:checked')].map(cb=>cb.value);
        const data={num,type:finalType,adults,children,capacity:adults+children,price,
            status:m.querySelector('#rStatus').value,floor:m.querySelector('#rFloor').value,facilities};
        if(!store.rooms)store.rooms=[];
        if(isEdit)store.rooms[idx]=data; else store.rooms.push(data);
        updateStorage(); m.remove(); renderSettings(dc);
    };
}

// ════════════════════════════════════════════════════════════
// TAB: PERSONAL
// ════════════════════════════════════════════════════════════
const STAFF_ROLES = [
    'Manager General','Director Hotel','Recepționer Principal','Recepționer',
    'Guvernantă','Cameristă','Șef Bucătar','Bucătar','Ospătar','Barman',
    'Tehnician','Electrician','Instalator','Agent Securitate',
    'Animator','Șofer','Contabil','HR Manager',
    'Alt rol (introduceți manual)',
];

function renderStaff(sc, dc) {
    const staff=store.staff||[];
    sc.innerHTML=`<div class="h-grid">
        ${staff.map((s,i)=>{
            const initials=s.name.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
            const hue=(s.name.charCodeAt(0)*37)%360;
            return `<div class="h-card" onclick="window._hsEditStaff(${i})">
                <div class="h-card-actions">
                    <button class="h-card-btn edit" onclick="event.stopPropagation();window._hsEditStaff(${i})"><i class="fas fa-pencil-alt"></i></button>
                    <button class="h-card-btn del"  onclick="event.stopPropagation();window._hsDelStaff(${i})"><i class="fas fa-trash"></i></button>
                </div>
                <div class="h-card-icon" style="background:hsl(${hue},55%,88%);border-radius:50%;">
                    <span style="font-size:18px;font-weight:800;color:hsl(${hue},45%,35%);">${initials}</span>
                </div>
                <div class="h-card-title">${escapeHtml(s.name)}</div>
                <div class="h-card-sub">${escapeHtml(s.role||'')}</div>
                <div class="h-card-sub" style="color:#008080;">${escapeHtml(s.dept||'')}</div>
            </div>`;
        }).join('')}
        <div class="h-add-card" onclick="window._hsAddStaff()">
            <i class="fas fa-user-plus" style="font-size:24px;"></i>
            <span>${i18n.t('add_staff')||'Angajat Nou'}</span>
        </div>
    </div>`;
    window._hsAddStaff  = ()=>openStaffModal(null,dc);
    window._hsEditStaff = (i)=>openStaffModal(i,dc);
    window._hsDelStaff  = (i)=>{
        if(confirm(`${i18n.t('confirm_delete')||'Ștergeți'} "${store.staff[i].name}"?`)){
            store.staff.splice(i,1); updateStorage(); renderSettings(dc);
        }
    };
}

function openStaffModal(idx, dc) {
    const isEdit=idx!==null, s=isEdit?store.staff[idx]:null, depts=getDepartments();
    const isCustomRole=isEdit&&!STAFF_ROLES.slice(0,-1).includes(s.role);
    const selectedRole=isCustomRole?'Alt rol (introduceți manual)':(isEdit?s.role:STAFF_ROLES[0]);
    const deptInList=isEdit&&depts.some(d=>d.label===s.dept);
    const isCustomDept=isEdit&&s.dept&&!deptInList;

    // FIX: template literals corecte pentru username și password
    const usernameVal = isEdit ? escapeHtml(s.username || '') : '';
    const passwordVal = isEdit ? escapeHtml(s.password || '') : '';

    const m=hsModal(`
        <h3 style="margin:0 0 4px 0;color:#008080;">
            ${isEdit?i18n.t('edit_staff'):i18n.t('add_staff')}
        </h3>
        <span class="hs-modal-label">${i18n.t('staff_name')}</span>
        <input class="hs-input" id="stName" value="${isEdit?escapeHtml(s.name):''}" placeholder="${i18n.t('staff_name_ph')||'Prenume Nume'}">
        <span class="hs-modal-label">${i18n.t('departments_tab')}</span>
        <select class="hs-input" id="stDept">
            ${depts.map(d=>`<option value="${escapeHtml(d.label)}" ${isEdit&&!isCustomDept&&s.dept===d.label?'selected':''}>${escapeHtml(d.label)}</option>`).join('')}
            <option value="__custom__" ${isCustomDept?'selected':''}>${i18n.t('other_dept')||'Alt departament'}</option>
        </select>
        <div id="stCustomDeptWrap" style="margin-top:8px;display:${isCustomDept?'block':'none'};">
            <span class="hs-modal-label">${i18n.t('specify_dept')}</span>
            <input class="hs-input" id="stDeptCustom" value="${isCustomDept?escapeHtml(s.dept):''}" placeholder="${i18n.t('custom_dept_ph')||'ex: Wellness'}">
        </div>
        <span class="hs-modal-label">${i18n.t('staff_role')}</span>
        <select class="hs-input" id="stRole">
            ${STAFF_ROLES.map(r=>`<option value="${escapeHtml(r)}" ${r===selectedRole?'selected':''}>${r}</option>`).join('')}
        </select>
        <div id="stCustomRoleWrap" style="margin-top:8px;display:${isCustomRole?'block':'none'};">
            <span class="hs-modal-label">${i18n.t('specify_role')}</span>
            <input class="hs-input" id="stRoleCustom" value="${isCustomRole?escapeHtml(s.role):''}" placeholder="${i18n.t('custom_role_ph')||'ex: Coordonator Wellness'}">
        </div>
        <div class="hs-row" style="margin-top:4px;">
            <div>
                <span class="hs-modal-label">${i18n.t('username_label')}</span>
                <input class="hs-input" id="stUser" value="${usernameVal}" placeholder="${i18n.t('auto_generated')||'auto-generat'}">
            </div>
            <div>
                <span class="hs-modal-label">${i18n.t('password_label')}</span>
                <input class="hs-input" id="stPass" value="${passwordVal}" placeholder="${i18n.t('auto_generated')||'auto-generată'}">
            </div>
        </div>
        <p style="font-size:11px;color:#aaa;margin:4px 0 0 0;">
            <i class="fas fa-info-circle"></i> ${i18n.t('auto_gen_hint')||'Lăsați gol pentru auto-generare'}
        </p>
        <button id="stSave" style="margin-top:18px;width:100%;padding:12px;
            background:linear-gradient(135deg,#008080,#005f5f);color:white;border:none;
            border-radius:8px;font-weight:700;font-size:14px;cursor:pointer;">
            <i class="fas fa-save" style="margin-right:6px;"></i>
            ${isEdit?i18n.t('btn_update'):i18n.t('save_generate')}
        </button>`);

    bindCustomSelect(m,'stRole','stCustomRoleWrap','Alt rol (introduceți manual)');
    bindCustomSelect(m,'stDept','stCustomDeptWrap','__custom__');

    m.querySelector('#stSave').onclick=()=>{
        const name=m.querySelector('#stName').value.trim();
        if(!name){alert(i18n.t('fill_staff_name'));return;}
        const roleVal=m.querySelector('#stRole').value;
        const finalRole=roleVal==='Alt rol (introduceți manual)'?(m.querySelector('#stRoleCustom').value.trim()||roleVal):roleVal;
        const deptVal=m.querySelector('#stDept').value;
        const finalDept=deptVal==='__custom__'?(m.querySelector('#stDeptCustom').value.trim()||''):deptVal;
        const autoUser=name.split(' ')[0].toLowerCase()+Math.floor(100+Math.random()*900);
        const autoPass=Math.random().toString(36).slice(-6).toUpperCase();
        const data={name,dept:finalDept,role:finalRole,
            username:m.querySelector('#stUser').value.trim()||autoUser,
            password:m.querySelector('#stPass').value.trim()||autoPass};
        if(!store.staff)store.staff=[];
        if(isEdit)store.staff[idx]=data; else store.staff.push(data);
        updateStorage(); m.remove(); renderSettings(dc);
    };
}

// ════════════════════════════════════════════════════════════
// TAB: ORARE
// Fiecare departament poate avea MULTIPLE sloturi de orar.
// Un slot = { days:[1,2,3,4,5], open:'08:00', close:'22:00' }
// sau      = { days:[6,0], open:'10:00', close:'18:00' }
// sau      = { days:[1,2,3,4,5,6,0], open:'00:00', close:'24:00', nonstop:true }
// ════════════════════════════════════════════════════════════

const DAY_INFO = [
    {val:1, abbr:'L',  full:'Luni',      we:false},
    {val:2, abbr:'Ma', full:'Marți',     we:false},
    {val:3, abbr:'Mi', full:'Miercuri',  we:false},
    {val:4, abbr:'J',  full:'Joi',       we:false},
    {val:5, abbr:'V',  full:'Vineri',    we:false},
    {val:6, abbr:'S',  full:'Sâmbătă',   we:true},
    {val:0, abbr:'D',  full:'Duminică',  we:true},
];

function renderHours(sc, dc) {
    const depts = getDepartments();
    if (!store.deptHours) store.deptHours = {};

    sc.innerHTML = `
    <div style="max-width:780px;display:flex;flex-direction:column;gap:20px;">

        <!-- Check-in / Check-out -->
        <div style="background:white;padding:20px;border-radius:12px;border:1.5px solid #eee;">
            <h4 style="margin:0 0 14px 0;color:#008080;">
                <i class="fas fa-key" style="margin-right:8px;"></i>
                ${i18n.t('reception_intervals')||'Intervale Recepție'}
            </h4>
            <div class="hs-row">
                <div>
                    <span class="hs-modal-label">${i18n.t('check_in_standard')}</span>
                    <input class="hs-input" type="time" id="cIn" value="${store.checkInTime||'14:00'}">
                </div>
                <div>
                    <span class="hs-modal-label">${i18n.t('check_out_standard')}</span>
                    <input class="hs-input" type="time" id="cOut" value="${store.checkOutTime||'11:00'}">
                </div>
            </div>
        </div>

        <!-- Program departamente -->
        <div style="background:white;padding:20px;border-radius:12px;border:1.5px solid #eee;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
                <h4 style="margin:0;color:#008080;">
                    <i class="fas fa-clock" style="margin-right:8px;"></i>
                    ${i18n.t('working_hours')||'Program de Lucru Departamente'}
                </h4>
            </div>
            ${depts.length===0
                ? `<div style="text-align:center;padding:30px;color:#bbb;">
                    <i class="fas fa-sitemap" style="font-size:36px;display:block;margin-bottom:12px;opacity:0.3;"></i>
                    <p>${i18n.t('comm_no_dept')||'Niciun departament configurat.'}</p>
                    <a href="#" onclick="event.preventDefault();renderSettings(document.querySelector('#settingsContent')?.closest('[id]'),'departments')"
                       style="color:#008080;font-weight:700;">→ ${i18n.t('departments_tab')||'Mergi la Departamente'}</a>
                   </div>`
                : `<div style="display:flex;flex-direction:column;gap:14px;" id="hoursAccordion">
                    ${depts.map((d,i)=>{
                        const h = store.deptHours[d.id] || { schedule: [] };
                        const slots = Array.isArray(h.schedule) ? h.schedule : (h.open ? [{days:h.days||[],open:h.open,close:h.close}] : []);
                        const hasSlots = slots.length > 0;
                        const DAY_ABBR_MAP = {0:'D',1:'L',2:'Ma',3:'Mi',4:'J',5:'V',6:'S'};

                        const summaryPills = slots.map(sl => {
                            const dayLabels = (sl.days||[]).sort().map(dv=>DAY_ABBR_MAP[dv]||dv).join(' ');
                            const timeLabel = sl.nonstop ? '∞ Non-stop' : `${sl.open||'?'}–${sl.close||'?'}`;
                            return `<span style="background:#e6f4f4;color:#008080;border-radius:20px;padding:2px 8px;font-size:10px;font-weight:700;white-space:nowrap;">${dayLabels} ${timeLabel}</span>`;
                        }).join('');

                        return `<div style="border:1.5px solid #e0f0f0;border-radius:12px;overflow:hidden;">
                            <div style="display:flex;align-items:center;gap:12px;padding:12px 16px;
                                background:#f8fefe;cursor:pointer;"
                                onclick="window._hsToggleHourPanel(${i})">
                                <div style="width:38px;height:38px;border-radius:50%;background:${d.color};
                                    display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                                    <i class="fas ${d.icon||'fa-building'}" style="color:white;font-size:15px;"></i>
                                </div>
                                <div style="flex:1;min-width:0;">
                                    <div style="font-weight:700;color:#222;font-size:14px;">${escapeHtml(d.label)}</div>
                                    <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:3px;">
                                        ${hasSlots ? summaryPills : `<span style="font-size:11px;color:#aaa;">${i18n.t('not_configured')||'Neconfigurat'}</span>`}
                                    </div>
                                </div>
                                <i class="fas fa-chevron-down" id="hourChevron_${i}"
                                    style="color:#008080;transition:transform 0.2s;flex-shrink:0;"></i>
                            </div>
                            <div id="hourPanel_${i}" style="display:none;padding:16px;border-top:1.5px solid #e0f0f0;background:white;">
                                <div id="slotsContainer_${i}">
                                    ${slots.map((sl,si)=>buildSlotHtml(i,si,sl)).join('')}
                                </div>
                                <button onclick="window._hsAddSlot(${i})"
                                    style="margin-top:8px;width:100%;padding:9px;border:2px dashed #008080;
                                    border-radius:8px;background:transparent;color:#008080;font-weight:700;
                                    font-size:13px;cursor:pointer;transition:background 0.15s;"
                                    onmouseover="this.style.background='#f0f8f8'"
                                    onmouseout="this.style.background='transparent'">
                                    <i class="fas fa-plus"></i> ${i18n.t('new_schedule')||'Orar Nou'}
                                </button>
                            </div>
                        </div>`;
                    }).join('')}
                   </div>`
            }
        </div>

        <!-- Salvare -->
        <button id="saveAllHours"
            style="padding:14px;background:linear-gradient(135deg,#008080,#005f5f);color:white;
            border:none;border-radius:10px;font-weight:700;font-size:15px;cursor:pointer;
            box-shadow:0 2px 8px rgba(0,128,128,0.3);">
            <i class="fas fa-save" style="margin-right:8px;"></i>
            ${i18n.t('save_reception_intervals')||'Salvează Intervalele Recepție'}
        </button>
    </div>`;

    document.getElementById('saveAllHours').onclick = function() {
        store.checkInTime  = document.getElementById('cIn').value;
        store.checkOutTime = document.getElementById('cOut').value;
        updateStorage();
        this.innerHTML = '<i class="fas fa-check"></i> '+( i18n.t('success_save')||'Salvat!');
        this.style.background = 'linear-gradient(135deg,#27ae60,#1e8449)';
        setTimeout(()=>{
            this.innerHTML = `<i class="fas fa-save" style="margin-right:8px;"></i>${i18n.t('save_reception_intervals')||'Salvează Intervalele Recepție'}`;
            this.style.background = 'linear-gradient(135deg,#008080,#005f5f)';
        }, 1800);
    };

    // Toggle panou departament
    window._hsToggleHourPanel = (i) => {
        const panel   = document.getElementById(`hourPanel_${i}`);
        const chevron = document.getElementById(`hourChevron_${i}`);
        if (!panel) return;
        const isOpen = panel.style.display !== 'none';
        panel.style.display   = isOpen ? 'none' : 'block';
        if (chevron) chevron.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';

        // FIX: atașăm evenimentele la prima deschidere a panoului
        if (!isOpen) {
            attachSlotEvents(i);
        }
    };

    // Adaugă slot nou
    window._hsAddSlot = (deptIdx) => {
        const depts = getDepartments();
        const dept  = depts[deptIdx];
        if (!dept) return;
        if (!store.deptHours) store.deptHours = {};
        if (!store.deptHours[dept.id]) store.deptHours[dept.id] = { schedule: [] };
        const h = store.deptHours[dept.id];
        if (!Array.isArray(h.schedule)) h.schedule = [];
        h.schedule.push({ days: [], open: '', close: '' });
        updateStorage();

        // FIX: verificăm că panoul este deschis înainte de a actualiza DOM-ul
        const panel = document.getElementById(`hourPanel_${deptIdx}`);
        if (panel && panel.style.display !== 'none') {
            const container = document.getElementById(`slotsContainer_${deptIdx}`);
            if (container) {
                container.innerHTML = h.schedule.map((sl,si)=>buildSlotHtml(deptIdx,si,sl)).join('');
                attachSlotEvents(deptIdx);
            }
        }
    };

    // Șterge slot
    window._hsDelSlot = (deptIdx, slotIdx) => {
        const depts = getDepartments();
        const dept  = depts[deptIdx];
        if (!dept || !store.deptHours?.[dept.id]?.schedule) return;
        store.deptHours[dept.id].schedule.splice(slotIdx, 1);
        updateStorage();

        // FIX: verificăm că panoul este deschis înainte de a actualiza DOM-ul
        const panel = document.getElementById(`hourPanel_${deptIdx}`);
        if (panel && panel.style.display !== 'none') {
            const container = document.getElementById(`slotsContainer_${deptIdx}`);
            if (container) {
                container.innerHTML = store.deptHours[dept.id].schedule.map((sl,si)=>buildSlotHtml(deptIdx,si,sl)).join('');
                attachSlotEvents(deptIdx);
            }
        }
    };

    // Nu atașăm evenimentele la render inițial — panourile sunt închise (display:none)
    // Evenimentele se atașează la prima deschidere via _hsToggleHourPanel
}

function buildSlotHtml(deptIdx, slotIdx, slot) {
    const days = slot.days || [];
    const isNonstop = slot.nonstop || false;

    const dayPills = DAY_INFO.map(di => {
        const active = days.includes(di.val);
        return `<button type="button"
            class="day-pill ${active?'active':''} ${di.we?'weekend':''}"
            data-day="${di.val}"
            title="${di.full}">${di.abbr}</button>`;
    }).join('');

    return `<div class="sched-slot" data-dept="${deptIdx}" data-slot="${slotIdx}">
        <div style="display:flex;flex-direction:column;gap:6px;flex:1;">
            <div class="sched-slot-days">${dayPills}</div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <input type="time" class="sched-time-input sched-open"
                    value="${isNonstop?'00:00':(slot.open||'')}"
                    ${isNonstop?'disabled':''}>
                <span style="color:#888;font-size:13px;font-weight:700;">–</span>
                <input type="time" class="sched-time-input sched-close"
                    value="${isNonstop?'24:00':(slot.close||'')}"
                    ${isNonstop?'disabled':''}>
                <button type="button" class="sched-nonstop-btn ${isNonstop?'active':''}"
                    style="${isNonstop?'background:#008080;color:white;':''}"
                    title="${i18n.t('nonstop_label')||'Non-stop'}">
                    ∞ Non-stop
                </button>
                <button type="button" class="sched-save-btn"
                    style="padding:5px 12px;border:none;border-radius:8px;
                    background:linear-gradient(135deg,#008080,#005f5f);color:white;
                    font-size:12px;font-weight:700;cursor:pointer;">
                    <i class="fas fa-save"></i>
                </button>
            </div>
        </div>
        <button type="button" class="sched-del-btn" title="Șterge">
            <i class="fas fa-trash"></i>
        </button>
    </div>`;
}

function attachSlotEvents(deptIdx) {
    const depts = getDepartments();
    const dept  = depts[deptIdx];
    if (!dept) return;

    const container = document.getElementById(`slotsContainer_${deptIdx}`);
    if (!container) return;

    container.querySelectorAll('.sched-slot').forEach(slotEl => {
        const si = parseInt(slotEl.dataset.slot);

        // Toggle zile
        slotEl.querySelectorAll('.day-pill').forEach(pill => {
            pill.onclick = () => {
                pill.classList.toggle('active');
                saveSlotFromDOM(dept.id, si, slotEl);
            };
        });

        // Non-stop toggle
        slotEl.querySelector('.sched-nonstop-btn').onclick = function() {
            const isNow = this.classList.toggle('active');
            this.style.background = isNow ? '#008080' : '';
            this.style.color      = isNow ? 'white'   : '';
            const openInp  = slotEl.querySelector('.sched-open');
            const closeInp = slotEl.querySelector('.sched-close');
            if (isNow) {
                openInp.value  = '00:00';
                closeInp.value = '24:00';
                openInp.disabled  = true;
                closeInp.disabled = true;
            } else {
                openInp.value  = '';
                closeInp.value = '';
                openInp.disabled  = false;
                closeInp.disabled = false;
            }
            saveSlotFromDOM(dept.id, si, slotEl);
        };

        // Salvare manuală
        slotEl.querySelector('.sched-save-btn').onclick = () => {
            saveSlotFromDOM(dept.id, si, slotEl);
            const btn = slotEl.querySelector('.sched-save-btn');
            btn.innerHTML = '<i class="fas fa-check"></i>';
            btn.style.background = 'linear-gradient(135deg,#27ae60,#1e8449)';
            setTimeout(() => {
                btn.innerHTML = '<i class="fas fa-save"></i>';
                btn.style.background = 'linear-gradient(135deg,#008080,#005f5f)';
            }, 1200);
        };

        // Ștergere slot
        slotEl.querySelector('.sched-del-btn').onclick = () => {
            if (confirm('Ștergeți acest orar?')) window._hsDelSlot(deptIdx, si);
        };

        // Salvare automată la schimbare orar
        slotEl.querySelector('.sched-open').addEventListener('change', () => saveSlotFromDOM(dept.id, si, slotEl));
        slotEl.querySelector('.sched-close').addEventListener('change',() => saveSlotFromDOM(dept.id, si, slotEl));
    });
}

function saveSlotFromDOM(deptId, slotIdx, slotEl) {
    if (!store.deptHours) store.deptHours = {};
    if (!store.deptHours[deptId]) store.deptHours[deptId] = { schedule: [] };
    if (!Array.isArray(store.deptHours[deptId].schedule)) store.deptHours[deptId].schedule = [];

    const days    = [...slotEl.querySelectorAll('.day-pill.active')].map(p => parseInt(p.dataset.day));
    const open    = slotEl.querySelector('.sched-open').value;
    const close   = slotEl.querySelector('.sched-close').value;
    const nonstop = slotEl.querySelector('.sched-nonstop-btn').classList.contains('active');

    store.deptHours[deptId].schedule[slotIdx] = { days, open, close, nonstop };
    updateStorage();
}