// ============================================================
// HESTIA HMS — app-communication.js (v7 — Chips sub selectori + Kanban fix + Task nou)
import {
    db, currentUser, getDepartments, store,
    safeGet, safeSet, sortedRooms, escapeHtml,
    collection, addDoc, onSnapshot, query, orderBy, serverTimestamp
} from './app-core.js';
import i18n from './i18n.js';

// ── Injectare stiluri ─────────────────────────────────────────
(function injectStyles() {
    if (document.getElementById('comm-styles-v7')) return;
    const s = document.createElement('style');
    s.id = 'comm-styles-v7';
    s.textContent = `
    @keyframes commFadeUp { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
    @keyframes bubblePop  { 0%{opacity:0;transform:scale(0.88)} 60%{transform:scale(1.02)} 100%{opacity:1;transform:scale(1)} }
    @keyframes spin       { to{transform:rotate(360deg)} }
    @keyframes chipIn     { from{opacity:0;transform:scale(0.75)} to{opacity:1;transform:scale(1)} }

    /* ═══ SELECTOR DROPDOWN ═══ */
    .csd-wrap { position:relative; }
    .csd-btn {
        padding:8px 12px; border-radius:10px; cursor:pointer;
        display:flex; align-items:center; gap:8px;
        border:1.5px solid rgba(255,255,255,0.3);
        background:rgba(255,255,255,0.15);
        color:white; font-size:13px; font-weight:600;
        transition:background 0.15s; text-align:left; width:100%;
    }
    .csd-btn:hover { background:rgba(255,255,255,0.25); }
    .csd-btn .dot  { width:10px;height:10px;border-radius:50%;flex-shrink:0; }
    .csd-btn .lbl  { flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap; }
    .csd-btn .chev { font-size:10px;opacity:0.7;flex-shrink:0;transition:transform 0.2s; }
    .csd-btn.open .chev { transform:rotate(180deg); }
    .csd-dd {
        position:absolute; top:calc(100% + 6px); left:0;
        min-width:230px; background:white; border-radius:12px;
        box-shadow:0 10px 30px rgba(0,0,0,0.18);
        border:1.5px solid #e0eded; z-index:700;
        display:none; overflow:hidden;
    }
    .csd-dd.open { display:block; }
    .csd-section { padding:7px 13px 3px; font-size:10px; font-weight:800;
        color:#aaa; text-transform:uppercase; letter-spacing:0.6px; }
    .csd-option {
        padding:9px 14px; display:flex; align-items:center; gap:10px;
        font-size:13px; color:#333; cursor:pointer; transition:background 0.12s;
    }
    .csd-option:hover { background:#f0f8f8; color:#008080; }
    .csd-option.sel  { background:#e6f4f4; color:#008080; font-weight:700; }
    .csd-option .opt-dot { width:9px;height:9px;border-radius:50%;flex-shrink:0; }
    .csd-option .opt-av  {
        width:26px;height:26px;border-radius:50%;flex-shrink:0;
        display:flex;align-items:center;justify-content:center;
        font-size:10px;font-weight:800;
    }
    .csd-divider { height:1px;background:#f0f0f0;margin:3px 0; }
    .csd-all {
        padding:9px 14px; display:flex; align-items:center; gap:10px;
        font-size:12px; color:#888; cursor:pointer; font-style:italic;
        transition:background 0.12s;
    }
    .csd-all:hover { background:#f8f8f8; color:#555; }
    .csd-all.sel { color:#008080; font-weight:700; font-style:normal; }

    /* ═══ LAYOUT ═══ */
    #commWrap {
        display:flex; flex-direction:column;
        height:calc(100vh - 128px);
        background:white; border-radius:16px;
        border:1.5px solid #e0eded;
        box-shadow:0 2px 16px rgba(0,128,128,0.07);
        overflow:hidden;
    }

    /* ═══ TOP BAR ═══ */
    #commTopBar {
        background:linear-gradient(135deg,#008080 0%,#005f5f 100%);
        padding:14px 18px; display:flex; flex-direction:column;
        gap:10px; flex-shrink:0;
    }
    .top-title {
        font-size:13px;font-weight:800;color:white;
        text-transform:uppercase;letter-spacing:1px;
        display:flex;align-items:center;gap:8px;
    }
    .top-sel-row {
        display:flex; align-items:center; gap:10px; flex-wrap:wrap;
    }
    .top-lbl {
        font-size:10px; font-weight:700; color:rgba(255,255,255,0.65);
        text-transform:uppercase; white-space:nowrap;
    }
    .top-arrow { color:rgba(255,255,255,0.5); font-size:16px; flex-shrink:0; }
    .comm-pg-tab {
        padding:7px 18px; border:none; border-radius:8px 8px 0 0;
        font-size:13px; font-weight:700; cursor:pointer; transition:all 0.15s; white-space:nowrap;
    }
    .comm-pg-tab.active { background:white; color:#008080; }
    .comm-pg-tab:not(.active) { background:rgba(255,255,255,0.12); color:rgba(255,255,255,0.75); }

    /* ═══ RÂND CHIPS DESTINATARI (sub selectori) ═══ */
    #toChipsRow {
        display:flex; align-items:center; gap:7px; flex-wrap:wrap;
        padding:8px 0 2px;
        border-top:1px solid rgba(255,255,255,0.12);
        min-height:36px;
    }
    .chips-lbl {
        font-size:10px; font-weight:800; color:rgba(255,255,255,0.55);
        text-transform:uppercase; white-space:nowrap;
        display:flex; align-items:center; gap:5px; flex-shrink:0;
    }

    /* Chip destinatar */
    .to-chip {
        display:inline-flex; align-items:center; gap:5px;
        border-radius:20px; padding:5px 7px 5px 11px;
        font-size:12px; font-weight:700; color:white;
        animation:chipIn 0.18s ease both;
        border:1.5px solid rgba(255,255,255,0.2);
        white-space:nowrap;
        position: relative;
    }
    .to-chip .chip-x {
        width:18px; height:18px; border-radius:50%;
        background:rgba(0,0,0,0.22); cursor:pointer;
        display:inline-flex; align-items:center; justify-content:center;
        font-size:13px; line-height:1; margin-left:3px;
        transition:background 0.15s; flex-shrink:0;
    }
    .to-chip .chip-x:hover { background:rgba(0,0,0,0.4); }

    /* Buton + adaugă departament */
    .add-chip-wrap { position:relative; display:inline-block; }
    .add-chip-btn {
        display:inline-flex; align-items:center; gap:5px;
        border-radius:20px; padding:5px 13px;
        border:1.5px dashed rgba(255,255,255,0.45);
        background:rgba(255,255,255,0.08);
        color:rgba(255,255,255,0.85); font-size:11px; font-weight:700;
        cursor:pointer; transition:all 0.15s; white-space:nowrap;
    }
    .add-chip-btn:hover { background:rgba(255,255,255,0.2); border-color:rgba(255,255,255,0.7); }
    .add-chip-dd {
        position:absolute; top:calc(100% + 6px); left:0;
        min-width:210px; background:white; border-radius:12px;
        box-shadow:0 10px 30px rgba(0,0,0,0.2);
        border:1.5px solid #e0eded; z-index:800;
        display:none; overflow:hidden;
    }
    .add-chip-dd.open { display:block; }

    /* ═══ MESAJE ═══ */
    #commMessages {
        flex:1; overflow-y:auto; padding:18px 22px;
        display:flex; flex-direction:column; gap:4px;
        background:#f5f9f9; scroll-behavior:smooth;
    }
    #commMessages::-webkit-scrollbar { width:5px; }
    #commMessages::-webkit-scrollbar-thumb { background:#c8e0e0; border-radius:10px; }
    .msg-date-sep {
        text-align:center; font-size:11px; color:#aaa;
        margin:10px 0 4px; font-weight:600;
        display:flex; align-items:center; gap:10px;
    }
    .msg-date-sep::before,.msg-date-sep::after { content:'';flex:1;height:1px;background:#e0eded; }
    .bw { animation:bubblePop 0.22s ease both; }
    .bo { display:flex;justify-content:flex-end;margin-bottom:3px; }
    .bt { display:flex;justify-content:flex-start;gap:8px;margin-bottom:3px; }
    .b-av {
        width:30px;height:30px;border-radius:50%;flex-shrink:0;
        display:flex;align-items:center;justify-content:center;
        font-size:10px;font-weight:800;margin-top:14px;
    }
    .b-bd { max-width:65%;display:flex;flex-direction:column;gap:2px; }
    .b-own   { align-items:flex-end; }
    .b-other { align-items:flex-start; }
    .b-nm { font-size:10px;font-weight:700;letter-spacing:0.3px; }
    .b-tx {
        padding:9px 13px; border-radius:14px;
        font-size:13px;line-height:1.55;word-break:break-word;
    }
    .b-own .b-tx   { border-bottom-right-radius:3px; }
    .b-other .b-tx { border-bottom-left-radius:3px;box-shadow:0 2px 8px rgba(0,0,0,0.07); }
    .b-tm { font-size:10px;color:#bbb; }
    .b-to-tags { display:flex;gap:4px;flex-wrap:wrap;margin-top:3px; }
    .b-to-tag { font-size:10px;padding:2px 7px;border-radius:10px;font-weight:700;color:white;opacity:0.9; }

    /* ═══ INPUT ═══ */
    #commInputBar {
        padding:12px 16px; border-top:1.5px solid #e8f0f0;
        background:white; display:flex; gap:10px;
        align-items:flex-end; flex-shrink:0;
    }
    #commInputBar.off { opacity:0.45;pointer-events:none; }
    #commTxt {
        flex:1; resize:none; border:1.5px solid #dde8e8;
        border-radius:12px; padding:10px 14px;
        font-size:13px;font-family:inherit;outline:none;
        min-height:42px;max-height:110px;line-height:1.5;
        transition:border-color 0.2s;
    }
    #commTxt:focus { border-color:#008080; }
    #commSend {
        width:42px;height:42px;border-radius:12px;
        background:linear-gradient(135deg,#008080,#005f5f);
        border:none;color:white;font-size:15px;cursor:pointer;
        display:flex;align-items:center;justify-content:center;
        transition:opacity 0.15s;
    }
    #commSend:hover { opacity:0.85; }

    /* ═══ KANBAN ═══ */
    .kn-col { background:white;border-radius:14px;overflow:hidden;animation:commFadeUp 0.3s ease both; }
    .tk-card {
        background:#fff;border-radius:11px;padding:13px;font-size:13px;
        transition:transform 0.15s,box-shadow 0.15s;animation:commFadeUp 0.25s ease both;
    }
    .tk-card:hover { transform:translateY(-2px);box-shadow:0 5px 16px rgba(0,0,0,0.08); }
    .prio-badge {
        display:inline-flex; align-items:center; gap:5px;
        border-radius:8px; padding:3px 9px;
        font-size:11px; font-weight:700; white-space:nowrap;
    }
    .prio-urgent { background:#fdecea; color:#c0392b; border:1.5px solid #f5c6c2; }
    .prio-normal { background:#fff3e0; color:#e67e22; border:1.5px solid #fddba7; }
    .prio-later  { background:#e8f5e9; color:#27ae60; border:1.5px solid #b2dfdb; }

    /* ═══ MODAL ═══ */
    .cm-bd {
        position:fixed;inset:0;background:rgba(0,0,0,0.52);
        z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;
    }
    .cm-bx {
        background:white;border-radius:18px;
        width:540px;max-width:100%;max-height:92vh;overflow-y:auto;
        box-shadow:0 20px 60px rgba(0,0,0,0.3);animation:commFadeUp 0.22s ease;
    }
    .cm-hd {
        background:linear-gradient(135deg,#008080,#005f5f);color:white;
        padding:16px 22px;border-radius:18px 18px 0 0;
        display:flex;align-items:center;justify-content:space-between;
        font-weight:bold;font-size:15px;position:sticky;top:0;z-index:1;
    }
    .cm-cl {
        cursor:pointer;font-size:22px;opacity:0.8;line-height:1;
        transition:opacity 0.15s;width:32px;height:32px;
        display:flex;align-items:center;justify-content:center;
        border-radius:50%;background:rgba(255,255,255,0.1);border:none;color:white;
    }
    .cm-cl:hover { opacity:1;background:rgba(255,255,255,0.22); }
    .cm-by { padding:22px; }
    .cm-gr { margin-bottom:16px; }
    .cm-gr label { display:block;font-size:11px;font-weight:800;color:#555;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:6px; }
    .cm-in {
        width:100%;border:1.5px solid #ddd;border-radius:10px;
        padding:10px 13px;font-size:13px;font-family:inherit;
        outline:none;box-sizing:border-box;transition:border-color 0.2s;background:#fafafa;
    }
    .cm-in:focus { border-color:#008080;background:white; }

    /* Prioritate */
    .prio-sel-row { display:flex;gap:8px; }
    .prio-sel-btn {
        flex:1;padding:11px 6px;border-radius:11px;cursor:pointer;
        border:2px solid #e8e8e8;background:#f8f8f8;
        font-size:12px;font-weight:700;text-align:center;
        transition:all 0.18s;display:flex;flex-direction:column;
        align-items:center;gap:4px;color:#999;
    }
    .prio-sel-btn .prio-icon { font-size:22px; }
    .prio-sel-btn:hover { border-color:#ccc;background:#f0f0f0;color:#666; }
    .prio-sel-btn.active-urgent { border-color:#c0392b;background:#fdecea;color:#c0392b; }
    .prio-sel-btn.active-normal { border-color:#e67e22;background:#fff3e0;color:#e67e22; }
    .prio-sel-btn.active-later  { border-color:#27ae60;background:#e8f5e9;color:#27ae60; }

    /* Departamente destinatare */
    .dept-tag-list { display:flex;flex-wrap:wrap;gap:7px;margin-top:6px; }
    .dept-tag {
        display:inline-flex;align-items:center;gap:5px;
        border-radius:20px;padding:5px 12px;
        font-size:12px;font-weight:700;cursor:pointer;
        border:2px solid transparent;transition:all 0.15s;
        opacity:0.38;color:white;
    }
    .dept-tag.sel { opacity:1;border-color:rgba(255,255,255,0.45); }
    .dept-tag:hover { opacity:0.7; }

    .cm-ok {
        width:100%;padding:13px;border:none;border-radius:11px;
        background:linear-gradient(135deg,#008080,#005f5f);
        color:white;font-size:14px;font-weight:bold;cursor:pointer;
        margin-top:8px;transition:opacity 0.2s;
        box-shadow:0 4px 14px rgba(0,128,128,0.35);
        display:flex;align-items:center;justify-content:center;gap:8px;
    }
    .cm-ok:hover { opacity:0.88; }
    .spinner { animation:spin 0.9s linear infinite;display:inline-block; }

    /* Buton Task nou în top bar */
    #commNewTaskBtn {
        padding:8px 16px;
        border:none;
        border-radius:8px;
        background:linear-gradient(135deg,#008080,#005f5f);
        color:white;
        font-size:13px;
        font-weight:700;
        cursor:pointer;
        display:flex;
        align-items:center;
        gap:8px;
        box-shadow:0 3px 10px rgba(0,128,128,0.3);
        transition: all 0.2s ease;
    }
    #commNewTaskBtn:hover {
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(0,128,128,0.4);
    }
    `;
    document.head.appendChild(s);
})();

// ═════════════════════════════════════════════════════════════
// State global modul
// ═════════════════════════════════════════════════════════════
let commPage     = 'chat';
let fromDeptId   = null;
let fromStaffId  = null;
let toDeptId     = null;
let toStaffId    = null;
let extraToDepts = [];

export let commUnsub = null;

let tasks      = [];
let nextTaskId = 1;
try { tasks = safeGet('hestia_tasks') || []; } catch {}
if (tasks.length) nextTaskId = Math.max(...tasks.map(x => x.id || 0)) + 1;

const T = (k, fb) => (i18n && i18n.t(k)) || fb || k;

function hue(name) {
    let h = 0;
    for (let i = 0; i < (name||'').length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
    return Math.abs(h) % 360;
}
function initials(name) {
    return (name||'?').split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
}
function staffForDept(deptId) {
    const depts = getDepartments();
    const d = depts.find(x => x.id === deptId);
    if (!d) return [];
    return (store.staff||[]).filter(s => s.dept === d.label || s.dept === deptId);
}
function fmtTime(ts) {
    try { const d = ts?.toDate ? ts.toDate() : new Date(ts); return d.toLocaleTimeString('ro-RO',{hour:'2-digit',minute:'2-digit'}); } catch { return ''; }
}
function fmtDate(ts) {
    try {
        const d=ts?.toDate?ts.toDate():new Date(ts),td=new Date();td.setHours(0,0,0,0);
        const dd=new Date(d);dd.setHours(0,0,0,0);const diff=(td-dd)/86400000;
        if(diff===0)return'Astăzi';if(diff===1)return'Ieri';
        return d.toLocaleDateString('ro-RO',{day:'numeric',month:'long',year:'numeric'});
    } catch{return'';}
}
function channelId() {
    const allTo = [toDeptId,...extraToDepts].filter(Boolean);
    return [fromDeptId,...allTo].filter(Boolean).sort().join('__ch__');
}
function closeAllDropdowns() {
    document.querySelectorAll('.csd-dd.open').forEach(x=>x.classList.remove('open'));
    document.querySelectorAll('.csd-btn.open').forEach(x=>x.classList.remove('open'));
    document.querySelectorAll('.add-chip-dd.open').forEach(x=>x.classList.remove('open'));
}
document.addEventListener('click', closeAllDropdowns);

// ── Dropdown reutilizabil ─────────────────────────────────────
function buildDropdown(cfg) {
    const btn = document.getElementById(cfg.btnId);
    const dd  = document.getElementById(cfg.ddId);
    if (!btn || !dd) return;

    function refresh() {
        const dept  = cfg.depts.find(d => d.id === cfg.selDeptId);
        const slist = cfg.selDeptId ? staffForDept(cfg.selDeptId) : [];
        const staff = slist.find(s => s.username === cfg.selStaffId);
        if (cfg.labelEl) cfg.labelEl.textContent = dept ? (staff ? `${dept.label} · ${staff.name}` : dept.label) : T('select_department','Selectează...');
        if (cfg.dotEl)   cfg.dotEl.style.background = dept ? dept.color : '#ccc';

        let html = `<div class="csd-section">Departamente</div>`;
        cfg.depts.forEach(d => {
            html += `<div class="csd-option ${d.id===cfg.selDeptId?'sel':''}" data-dept="${d.id}">
                <span class="opt-dot" style="background:${d.color};"></span>
                <span>${escapeHtml(d.label)}</span></div>`;
        });
        if (cfg.selDeptId && slist.length > 0) {
            html += `<div class="csd-divider"></div><div class="csd-section">Angajat — ${escapeHtml(dept?.label||'')}</div>
                <div class="csd-all ${!cfg.selStaffId?'sel':''}" data-staff="">
                    <i class="fas fa-users" style="color:#aaa;font-size:11px;width:26px;text-align:center;"></i>Tot departamentul</div>`;
            slist.forEach(st => {
                const h = hue(st.name);
                html += `<div class="csd-option ${st.username===cfg.selStaffId?'sel':''}" data-staff="${st.username}">
                    <span class="opt-av" style="background:hsl(${h},48%,85%);"><span style="color:hsl(${h},42%,32%);font-size:9px;">${initials(st.name)}</span></span>
                    <span>${escapeHtml(st.name)}${st.role?`<span style="color:#aaa;font-size:11px;"> · ${escapeHtml(st.role)}</span>`:''}</span></div>`;
            });
        } else if (cfg.selDeptId) {
            html += `<div class="csd-divider"></div><div style="padding:10px 14px;font-size:12px;color:#bbb;font-style:italic;">Niciun angajat în acest departament</div>`;
        }
        dd.innerHTML = html;
        dd.querySelectorAll('[data-dept]').forEach(el => {
            el.onclick = e => { e.stopPropagation(); cfg.selDeptId=el.dataset.dept; cfg.selStaffId=null; cfg.onDept(cfg.selDeptId); refresh(); };
        });
        dd.querySelectorAll('[data-staff]').forEach(el => {
            el.onclick = e => { e.stopPropagation(); cfg.selStaffId=el.dataset.staff||null; cfg.onStaff(cfg.selStaffId); refresh(); dd.classList.remove('open'); btn.classList.remove('open'); };
        });
    }
    refresh();
    btn.onclick = e => { e.stopPropagation(); const was=dd.classList.contains('open'); closeAllDropdowns(); if(!was){dd.classList.add('open');btn.classList.add('open');} };
    return refresh;
}

// ═════════════════════════════════════════════════════════════
// Rândul de chips — toți destinatarii, fiecare cu ×
// ═════════════════════════════════════════════════════════════
function buildChipsRow(depts, onChanged) {
    const row = document.getElementById('toChipsRow');
    if (!row) return;

    const allToDepts = [toDeptId, ...extraToDepts].filter(Boolean);
    const usedSet    = new Set([fromDeptId, ...allToDepts]);
    const available  = depts.filter(d => !usedSet.has(d.id));

    let html = '';

    // Afișează doar butonul de adăugare departament
    if (available.length > 0) {
        html += `<div class="add-chip-wrap" id="addChipWrap">
            <button class="add-chip-btn" id="addChipBtn">
                <i class="fas fa-plus"></i> Adaugă departament
            </button>
            <div class="add-chip-dd" id="addChipDD">
                <div class="csd-section">Adaugă destinatar</div>
                ${available.map(d=>`<div class="csd-option" data-add="${d.id}">
                    <span class="opt-dot" style="background:${d.color};"></span>
                    <span>${escapeHtml(d.label)}</span></div>`).join('')}
            </div>
        </div>`;
    }

    // Afișează chip-urile pentru departamentele adăugate
    extraToDepts.forEach(dId => {
        const d = depts.find(x => x.id === dId);
        if (!d) return;
        html += `<span class="to-chip" style="background:${d.color};">
            <i class="fas ${d.icon||'fa-building'}" style="font-size:10px;"></i>
            ${escapeHtml(d.label)}
            <span class="chip-x" data-remove="${dId}" title="Elimină din conversație">×</span>
        </span>`;
    });

    row.innerHTML = html;

    // Elimină chip
    row.querySelectorAll('[data-remove]').forEach(el => {
        el.onclick = e => {
            e.stopPropagation();
            const rmId = el.dataset.remove;
            extraToDepts = extraToDepts.filter(id => id !== rmId);
            buildChipsRow(depts, onChanged);
            onChanged();
        };
    });

    // Dropdown adaugă
    const addBtn = document.getElementById('addChipBtn');
    const addDD  = document.getElementById('addChipDD');
    if (addBtn && addDD) {
        addBtn.onclick = e => {
            e.stopPropagation();
            const was = addDD.classList.contains('open');
            closeAllDropdowns();
            if (!was) addDD.classList.add('open');
        };
        addDD.querySelectorAll('[data-add]').forEach(el => {
            el.onclick = e => {
                e.stopPropagation();
                extraToDepts.push(el.dataset.add);
                addDD.classList.remove('open');
                buildChipsRow(depts, onChanged);
                onChanged();
            };
        });
    }
}

// ═════════════════════════════════════════════════════════════
// ENTRY POINT
// ═════════════════════════════════════════════════════════════
export function renderCommunication(container) {
    if (!container) return;
    const depts = getDepartments();

    if (!fromDeptId && depts.length > 0) fromDeptId = depts[0].id;
    if (!toDeptId   && depts.length > 1) toDeptId   = depts[1].id;
    else if (!toDeptId && depts.length > 0) toDeptId = depts[0].id;

    const fromDept = depts.find(d => d.id === fromDeptId);
    const toDept   = depts.find(d => d.id === toDeptId);

    function chipLabel(dId, sId) {
        const d = depts.find(x => x.id === dId);
        if (!d) return '—';
        if (sId) { const st = staffForDept(dId).find(s => s.username === sId); return st ? `${d.label} · ${st.name}` : d.label; }
        return d.label;
    }

    container.innerHTML = `
    <div id="commWrap">
        <div id="commTopBar">
            <!-- Titlu + Tabs + Buton Task nou -->
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
                <div class="top-title"><i class="fas fa-comments"></i>${T('comm_title','Comunicare Departamente')}</div>
                <div style="display:flex;gap:6px;">
                    <button class="comm-pg-tab ${commPage==='chat'?'active':''}" id="tabChat">
                        <i class="fas fa-comments"></i> Chat
                    </button>
                    <button id="commNewTaskBtn">
                        <i class="fas fa-plus"></i> Task nou
                    </button>
                </div>
            </div>

            <!-- Selectori: De la → Destinatar principal -->
            <div class="top-sel-row">
                <div class="top-lbl">${T('comm_from','De la')}</div>
                <div class="csd-wrap" style="flex:1;min-width:140px;max-width:230px;">
                    <button class="csd-btn" id="fromBtn">
                        <span class="dot" id="fromDot" style="background:${fromDept?.color||'#ccc'};"></span>
                        <span class="lbl" id="fromLbl">${escapeHtml(chipLabel(fromDeptId,fromStaffId))}</span>
                        <i class="fas fa-chevron-down chev"></i>
                    </button>
                    <div class="csd-dd" id="fromDD"></div>
                </div>
                <span class="top-arrow"><i class="fas fa-long-arrow-alt-right"></i></span>
                <div class="top-lbl">Destinatar</div>
                <div class="csd-wrap" style="flex:1;min-width:140px;max-width:230px;">
                    <button class="csd-btn" id="toBtn">
                        <span class="dot" id="toDot" style="background:${toDept?.color||'#ccc'};"></span>
                        <span class="lbl" id="toLbl">${escapeHtml(chipLabel(toDeptId,toStaffId))}</span>
                        <i class="fas fa-chevron-down chev"></i>
                    </button>
                    <div class="csd-dd" id="toDD"></div>
                </div>
            </div>

            <!-- Chips destinatari (toți, cu ×) + buton Adaugă -->
            <div id="toChipsRow"></div>
        </div>

        <!-- Conținut: mesaje sau kanban -->
        <div id="commMessages">
            ${depts.length === 0
                ? `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:40px;text-align:center;">
                    <i class="fas fa-sitemap" style="font-size:44px;color:#ccc;opacity:0.25;"></i>
                    <p style="font-size:14px;color:#aaa;max-width:280px;line-height:1.6;">${T('comm_no_dept','Niciun departament. Mergi la Setări → Departamente.')}</p>
                   </div>`
                : `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#bbb;font-size:13px;">
                    <span class="spinner"><i class="fas fa-circle-notch"></i></span>&nbsp;Se încarcă...</div>`}
        </div>

        <!-- Input chat -->
        <div id="commInputBar" class="${depts.length===0?'off':''}">
            <textarea id="commTxt" rows="1" placeholder="${T('comm_msg_placeholder','Scrieți mesajul… (Enter = trimite)')}"></textarea>
            <button id="commSend"><i class="fas fa-paper-plane"></i></button>
        </div>
    </div>`;

    // Callback schimbare destinatari
    function onToChanged() {
        if (commPage === 'chat') subscribeChat();
    }

    // Construiește chips
    buildChipsRow(depts, onToChanged);

    // Dropdown expeditor
    buildDropdown({
        btnId:'fromBtn', ddId:'fromDD', depts,
        selDeptId: fromDeptId, selStaffId: fromStaffId,
        labelEl: document.getElementById('fromLbl'),
        dotEl:   document.getElementById('fromDot'),
        onDept: id => {
            fromDeptId = id; fromStaffId = null;
            if (toDeptId === id) { toDeptId = extraToDepts[0] || null; extraToDepts = extraToDepts.slice(1); }
            else extraToDepts = extraToDepts.filter(x => x !== id);
            buildChipsRow(depts, onToChanged);
            if (commPage === 'chat') subscribeChat();
        },
        onStaff: id => { fromStaffId = id; },
    });

    // Dropdown destinatar principal
    buildDropdown({
        btnId:'toBtn', ddId:'toDD', depts,
        selDeptId: toDeptId, selStaffId: toStaffId,
        labelEl: document.getElementById('toLbl'),
        dotEl:   document.getElementById('toDot'),
        onDept: id => {
            toDeptId = id; toStaffId = null;
            extraToDepts = extraToDepts.filter(x => x !== id);
            buildChipsRow(depts, onToChanged);
            if (commPage === 'chat') subscribeChat();
        },
        onStaff: id => { toStaffId = id; },
    });

    // Tabs
    document.getElementById('tabChat').onclick  = () => { commPage='chat';  renderCommunication(container); };

    // Buton Task nou
    document.getElementById('commNewTaskBtn').onclick = () => {
        window._hestiaOpenTaskModal();
    };

    // Pagina curentă
    if (commPage === 'tasks') {
        document.getElementById('commInputBar').style.display = 'none';
        renderKanban(document.getElementById('commMessages'));
    } else {
        setupInput();
        if (depts.length > 0) subscribeChat();
    }
}

// ═════════════════════════════════════════════════════════════
// CHAT — Firestore
// ═════════════════════════════════════════════════════════════
function subscribeChat() {
    if (commUnsub) { commUnsub(); commUnsub = null; }
    const chId = channelId();
    if (!chId) return;
    try {
        const q = query(collection(db, `hestia_chat_${chId}`), orderBy('timestamp','asc'));
        commUnsub = onSnapshot(q, snap => {
            const msgs = [];
            snap.forEach(d => msgs.push({id:d.id,...d.data()}));
            renderMsgs(msgs);
        }, err => {
            console.warn('[Comm]', err);
            const a = document.getElementById('commMessages');
            if (a) a.innerHTML = `<div style="text-align:center;padding:40px;color:#aaa;font-size:13px;">
                <i class="fas fa-wifi-slash" style="font-size:32px;display:block;margin-bottom:12px;opacity:0.3;"></i>
                Conexiune indisponibilă.</div>`;
        });
    } catch(e) { console.warn('[Comm] subscribe failed', e); }
}

function renderMsgs(msgs) {
    const area = document.getElementById('commMessages');
    if (!area) return;
    const depts = getDepartments();
    if (!msgs.length) {
        area.innerHTML = `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:40px;text-align:center;">
            <i class="fas fa-comment-dots" style="font-size:48px;color:#ccc;opacity:0.3;"></i>
            <p style="font-size:14px;color:#bbb;max-width:260px;line-height:1.6;">Niciun mesaj încă.<br>Scrieți primul mesaj!</p></div>`;
        return;
    }
    let html='',lastDate='';
    msgs.forEach((m,idx) => {
        const dl = fmtDate(m.timestamp);
        if (dl !== lastDate) { html += `<div class="msg-date-sep">${escapeHtml(dl)}</div>`; lastDate=dl; }
        const isMine=m.fromDept===fromDeptId;
        const dept=depts.find(d=>d.id===m.fromDept);
        const color=dept?.color||m.fromColor||'#008080';
        const label=m.fromLabel||dept?.label||m.fromDept||'?';
        const delay=Math.min(idx*0.02,0.18);
        const av=initials(label);
        const tm=fmtTime(m.timestamp);
        const toDeptsList=m.toDepts||(m.toDept?[m.toDept]:[]);
        const toTagsHtml=toDeptsList.map(dId=>{
            const d=depts.find(x=>x.id===dId);
            return d?`<span class="b-to-tag" style="background:${d.color}99;"><i class="fas ${d.icon||'fa-building'}" style="font-size:9px;"></i> ${escapeHtml(d.label)}</span>`:'';
        }).join('');
        if (isMine) {
            html+=`<div class="bw bo" style="animation-delay:${delay}s;"><div class="b-bd b-own">
                <div class="b-nm" style="color:${color};">${escapeHtml(label)}</div>
                <div class="b-tx" style="background:${color};color:white;">${escapeHtml(m.text)}</div>
                ${toTagsHtml?`<div class="b-to-tags">${toTagsHtml}</div>`:''}
                <div class="b-tm">${tm}</div></div></div>`;
        } else {
            html+=`<div class="bw bt" style="animation-delay:${delay}s;">
                <div class="b-av" style="background:${color};color:white;">${av}</div>
                <div class="b-bd b-other">
                <div class="b-nm" style="color:${color};">${escapeHtml(label)}</div>
                <div class="b-tx" style="background:white;color:#222;border:1.5px solid ${color}22;">${escapeHtml(m.text)}</div>
                ${toTagsHtml?`<div class="b-to-tags">${toTagsHtml}</div>`:''}
                <div class="b-tm">${tm}</div></div></div>`;
        }
    });
    area.innerHTML = html;
    area.scrollTop = area.scrollHeight;
}

function setupInput() {
    const txt=document.getElementById('commTxt'), send=document.getElementById('commSend');
    if (!txt||!send) return;
    txt.addEventListener('input',function(){this.style.height='auto';this.style.height=Math.min(this.scrollHeight,110)+'px';});
    txt.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();doSend();}});
    send.onclick=()=>doSend();
}

async function doSend() {
    const txt=document.getElementById('commTxt');
    const text=txt?.value?.trim();
    if (!text||!fromDeptId||!toDeptId) return;
    const depts=getDepartments();
    const fDept=depts.find(d=>d.id===fromDeptId);
    const fStaff=fromStaffId?staffForDept(fromDeptId).find(s=>s.username===fromStaffId):null;
    const fromLabel=fStaff?`${fDept?.label||fromDeptId} · ${fStaff.name}`:(fDept?.label||fromDeptId);
    const chId=channelId();
    const allToDepts=[toDeptId,...extraToDepts].filter(Boolean);
    const msgData={text,fromDept:fromDeptId,fromLabel,fromStaff:fromStaffId||'',fromColor:fDept?.color||'#008080',
        toDept:toDeptId,toDepts:allToDepts,toStaff:toStaffId||'',channel:chId,
        timestamp:serverTimestamp(),userId:currentUser?.uid||'anonymous'};
    txt.value='';txt.style.height='auto';
    try {
        await addDoc(collection(db,`hestia_chat_${chId}`),msgData);
    } catch(e) {
        console.warn('[Comm] send failed, local fallback:',e);
        const area=document.getElementById('commMessages');
        if (area) {
            const div=document.createElement('div');div.className='bw bo';
            div.innerHTML=`<div class="b-bd b-own">
                <div class="b-nm" style="color:${msgData.fromColor};">${escapeHtml(fromLabel)}</div>
                <div class="b-tx" style="background:${msgData.fromColor};color:white;">${escapeHtml(text)}</div>
                <div class="b-tm">${new Date().toLocaleTimeString('ro-RO',{hour:'2-digit',minute:'2-digit'})}</div>
            </div>`;
            area.appendChild(div);area.scrollTop=area.scrollHeight;
        }
    }
}

// ═════════════════════════════════════════════════════════════
// KANBAN
// ═════════════════════════════════════════════════════════════
const PRIORITIES = [
    {id:'urgent', label:'Urgent',     icon:'🔴', desc:'Necesită atenție imediată', cls:'prio-urgent', color:'#c0392b'},
    {id:'normal', label:'Normal',     icon:'🟡', desc:'Prioritate standard',        cls:'prio-normal', color:'#e67e22'},
    {id:'later',  label:'Mai târziu', icon:'🟢', desc:'Când e timp disponibil',     cls:'prio-later',  color:'#27ae60'},
];

// Expune openTaskModal global pentru dashboard și alte module
window._hestiaOpenTaskModal = () => openTaskModal(null, null);
function getPrio(id) {
    if (id==='scazuta') id='later';
    return PRIORITIES.find(p=>p.id===id)||PRIORITIES[1];
}

function renderKanban(msgArea) {
    const depts=getDepartments();
    const cols=[
        {id:'nou',      label:'Nou',      color:'#e67e22',icon:'fa-plus-circle'},
        {id:'in_lucru', label:'În lucru', color:'#2980b9',icon:'fa-spinner'},
        {id:'finalizat',label:'Finalizat',color:'#27ae60',icon:'fa-check-circle'},
    ];
    msgArea.style.display    = 'block';
    msgArea.style.overflowY  = 'auto';
    msgArea.style.background = '#f5f9f9';
    msgArea.style.padding    = '18px 20px';
    msgArea.style.flexDirection = '';
    msgArea.style.gap        = '';

    const urgentOpen=tasks.filter(t=>t.priority==='urgent'&&t.status!=='finalizat').length;

    msgArea.innerHTML=`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${PRIORITIES.map(p=>{
                const cnt=tasks.filter(t=>(t.priority===p.id||(p.id==='later'&&t.priority==='scazuta'))&&t.status!=='finalizat').length;
                return cnt?`<span class="prio-badge ${p.cls}">${p.icon} ${p.label}: <strong>${cnt}</strong></span>`:'';
            }).join('')}
            ${urgentOpen>0?`<span style="font-size:11px;color:#c0392b;font-weight:700;display:inline-flex;align-items:center;gap:4px;">
                <i class="fas fa-exclamation-triangle"></i>${urgentOpen} task${urgentOpen>1?'uri':''} urgent${urgentOpen>1?'e':''}!</span>`:''}
        </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;align-items:start;">
        ${cols.map((col,ci)=>{
            const ct=tasks.filter(t=>t.status===col.id).sort((a,b)=>{
                const ord={urgent:0,normal:1,later:2,scazuta:2};
                return(ord[a.priority]??1)-(ord[b.priority]??1);
            });
            return `<div class="kn-col" style="border:1.5px solid ${col.color}33;animation-delay:${ci*0.07}s;">
                <div style="background:linear-gradient(135deg,${col.color},${col.color}cc);
                    padding:12px 16px;color:white;font-weight:700;font-size:14px;
                    display:flex;align-items:center;gap:8px;">
                    <i class="fas ${col.icon}"></i>${col.label}
                    <span style="margin-left:auto;background:rgba(255,255,255,0.22);border-radius:12px;padding:2px 10px;font-size:12px;">${ct.length}</span>
                </div>
                <div style="padding:10px;display:flex;flex-direction:column;gap:8px;min-height:150px;background:#fefefe;">
                    ${ct.map((t,ti)=>buildTaskCard(t,col.color,depts,ti)).join('')
                    ||`<div style="text-align:center;padding:26px 10px;color:#ccc;font-size:12px;">
                        <i class="fas fa-inbox" style="font-size:22px;display:block;margin-bottom:8px;opacity:0.4;"></i>Nicio sarcină</div>`}
                </div>
            </div>`;
        }).join('')}
    </div>`;

    msgArea.querySelectorAll('.tk-st').forEach(b=>{
        b.onclick=e=>{ e.stopPropagation(); const t=tasks.find(x=>x.id===parseInt(b.dataset.id));
            if(t){t.status=b.dataset.status;safeSet('hestia_tasks',tasks);renderKanban(msgArea);} };
    });
    msgArea.querySelectorAll('.tk-ed').forEach(b=>{
        b.onclick=e=>{ e.stopPropagation(); openTaskModal(parseInt(b.dataset.id),msgArea); };
    });
    msgArea.querySelectorAll('.tk-dl').forEach(b=>{
        b.onclick=e=>{ e.stopPropagation();
            if(confirm('Ștergeți acest task?')){
                tasks=tasks.filter(x=>x.id!==parseInt(b.dataset.id));
                safeSet('hestia_tasks',tasks);renderKanban(msgArea);
            }
        };
    });
}

function buildTaskCard(task,colColor,depts,idx){
    const prio=getPrio(task.priority);
    const toDeptIds=task.toDepts||(task.toDept?[task.toDept]:[]);
    const fD=depts.find(d=>d.id===task.fromDept);
    const others=[{id:'nou',label:'Nou'},{id:'in_lucru',label:'În lucru'},{id:'finalizat',label:'Finalizat'}].filter(s=>s.id!==task.status);
    const toDeptChips=toDeptIds.map(dId=>{
        const d=depts.find(x=>x.id===dId);
        return d?`<span style="background:${d.color}18;color:${d.color};border-radius:7px;padding:2px 8px;font-size:11px;font-weight:600;border:1px solid ${d.color}33;">
            <i class="fas ${d.icon||'fa-circle'}"></i> ${escapeHtml(d.label)}</span>`:'';
    }).join('');
    return `<div class="tk-card" style="border:1.5px solid ${prio.color}22;border-left:4px solid ${prio.color};animation-delay:${idx*0.05}s;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;gap:6px;">
            <span style="font-weight:700;color:#222;font-size:13px;line-height:1.35;flex:1;">${escapeHtml(task.title)}</span>
            <span class="prio-badge ${prio.cls}" style="flex-shrink:0;">${prio.icon} ${prio.label}</span>
        </div>
        ${task.desc?`<div style="color:#777;font-size:12px;line-height:1.5;padding:7px 10px;background:#f8f8f8;border-radius:8px;margin-bottom:8px;">${escapeHtml(task.desc)}</div>`:''}
        <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:9px;">
            ${fD?`<span style="background:${fD.color}18;color:${fD.color};border-radius:7px;padding:2px 8px;font-size:11px;font-weight:600;border:1px solid ${fD.color}33;">
                <i class="fas ${fD.icon||'fa-circle'}"></i> ${escapeHtml(fD.label)}</span>`:''}
            ${toDeptIds.length>0?`<i class="fas fa-arrow-right" style="color:#ccc;font-size:9px;"></i>`:''}
            ${toDeptChips}
            ${task.roomNum?`<span style="background:#f0f0f0;color:#666;border-radius:7px;padding:2px 8px;font-size:11px;font-weight:600;">
                <i class="fas fa-door-open"></i> Camera ${escapeHtml(String(task.roomNum))}</span>`:''}
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;border-top:1px solid #f0f0f0;padding-top:8px;">
            ${others.map(s=>`<button class="tk-st" data-id="${task.id}" data-status="${s.id}"
                style="flex:1;background:#f5f5f5;border:1.5px solid #e5e5e5;border-radius:7px;
                padding:5px 6px;cursor:pointer;font-size:11px;color:#555;font-weight:600;white-space:nowrap;">→ ${s.label}</button>`).join('')}
            <button class="tk-ed" data-id="${task.id}"
                style="background:#e6f4f4;color:#008080;border:none;border-radius:7px;padding:5px 11px;cursor:pointer;font-size:12px;" title="Editează">
                <i class="fas fa-edit"></i></button>
            <button class="tk-dl" data-id="${task.id}"
                style="background:#fdecea;color:#e74c3c;border:none;border-radius:7px;padding:5px 11px;cursor:pointer;font-size:12px;" title="Șterge">
                <i class="fas fa-trash"></i></button>
        </div>
    </div>`;
}

// ─────────────────────────────────────────────────────────────
// MODAL task
// ─────────────────────────────────────────────────────────────
function openTaskModal(id, kanbanArea) {
    // Elimină orice modal deschis anterior
    document.querySelectorAll('.cm-bd').forEach(el => el.remove());

    const isEdit=id!==null&&id!==undefined;
    const task=isEdit?tasks.find(t=>t.id===id):null;
    const depts=getDepartments();

    let modalPriority=task?.priority||'normal';
    if(modalPriority==='scazuta') modalPriority='later';
    let modalToDepts=task?.toDepts||(task?.toDept?[task.toDept]:[toDeptId].filter(Boolean));

    const bd=document.createElement('div');
    bd.className='cm-bd';

    bd.innerHTML=`
    <div class="cm-bx" id="cmBx">
        <div class="cm-hd">
            <span><i class="fas fa-tasks" style="margin-right:8px;"></i>${isEdit?'Editează task':'Task nou'}</span>
            <button class="cm-cl" id="cmCl" type="button">&times;</button>
        </div>
        <div class="cm-by">

            <div class="cm-gr">
                <label for="tTit">Titlu *</label>
                <input type="text" id="tTit" class="cm-in"
                    value="${isEdit?escapeHtml(task.title||''):''}"
                    placeholder="ex: Curățenie camera 302" autocomplete="off">
            </div>

            <div class="cm-gr">
                <label for="tDsc">Descriere</label>
                <textarea id="tDsc" class="cm-in" rows="3" style="resize:vertical;"
                    placeholder="Detalii suplimentare…">${isEdit?escapeHtml(task.desc||''):''}</textarea>
            </div>

            <div class="cm-gr">
                <label for="tFr">De la (departament)</label>
                <select id="tFr" class="cm-in">
                    ${depts.map(d=>`<option value="${d.id}" ${(isEdit?task.fromDept===d.id:d.id===fromDeptId)?'selected':''}>
                        ${escapeHtml(d.label)}</option>`).join('')}
                </select>
            </div>

            <div class="cm-gr">
                <label>Către (departamente) *</label>
                <div class="dept-tag-list" id="deptTagList">
                    ${depts.map(d=>{
                        const sel=modalToDepts.includes(d.id);
                        return `<span class="dept-tag ${sel?'sel':''}" data-did="${d.id}"
                            style="background:${d.color};">
                            <i class="fas ${d.icon||'fa-building'}" style="font-size:10px;"></i>
                            ${escapeHtml(d.label)}</span>`;
                    }).join('')}
                </div>
                <div id="deptTagErr" style="font-size:11px;color:#c0392b;margin-top:5px;display:none;">
                    <i class="fas fa-exclamation-circle"></i> Selectați cel puțin un departament.
                </div>
                <div style="font-size:11px;color:#aaa;margin-top:5px;">Apasă pentru a selecta / deselecta</div>
            </div>

            <div class="cm-gr">
                <label>Prioritate</label>
                <div class="prio-sel-row">
                    ${PRIORITIES.map(p=>`
                        <button type="button" class="prio-sel-btn ${modalPriority===p.id?'active-'+p.id:''}" data-prio="${p.id}">
                            <span class="prio-icon">${p.icon}</span>
                            <span>${p.label}</span>
                            <span style="font-size:10px;font-weight:400;opacity:0.7;">${p.desc}</span>
                        </button>`).join('')}
                </div>
                <input type="hidden" id="tPr" value="${modalPriority}">
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <div class="cm-gr">
                    <label for="tRm">Camera</label>
                    <select id="tRm" class="cm-in">
                        <option value="">— Nicio cameră —</option>
                        ${(sortedRooms()||[]).map(r=>`<option value="${r.num}" ${isEdit&&task.roomNum===r.num?'selected':''}>Camera ${r.num}</option>`).join('')}
                    </select>
                </div>
                <div class="cm-gr">
                    <label for="tSt">Status</label>
                    <select id="tSt" class="cm-in">
                        <option value="nou"       ${(!isEdit||task.status==='nou')?'selected':''}>📋 Nou</option>
                        <option value="in_lucru"  ${isEdit&&task.status==='in_lucru'?'selected':''}>⚙️ În lucru</option>
                        <option value="finalizat" ${isEdit&&task.status==='finalizat'?'selected':''}>✅ Finalizat</option>
                    </select>
                </div>
            </div>

            <button class="cm-ok" id="tSv" type="button">
                ${isEdit?'<i class="fas fa-save"></i> Salvează modificările':'<i class="fas fa-paper-plane"></i> Trimite task'}
            </button>
        </div>
    </div>`;

    document.body.appendChild(bd);
    setTimeout(()=>{ const el=bd.querySelector('#tTit'); if(el) el.focus(); },60);

    // Închidere
    bd.addEventListener('click', e=>{ if(e.target===bd) bd.remove(); });
    bd.querySelector('#cmCl').addEventListener('click', ()=>bd.remove());
    const escHandler=e=>{ if(e.key==='Escape'){bd.remove();document.removeEventListener('keydown',escHandler);} };
    document.addEventListener('keydown', escHandler);

    // Toggle departamente
    bd.querySelectorAll('.dept-tag').forEach(el=>{
        el.addEventListener('click',()=>{
            const did=el.dataset.did;
            if(modalToDepts.includes(did)){
                modalToDepts=modalToDepts.filter(x=>x!==did);
                el.classList.remove('sel');
            } else {
                modalToDepts.push(did);
                el.classList.add('sel');
            }
        });
    });

    // Toggle prioritate
    bd.querySelectorAll('.prio-sel-btn').forEach(btn=>{
        btn.addEventListener('click',()=>{
            const pId=btn.dataset.prio;
            modalPriority=pId;
            bd.querySelector('#tPr').value=pId;
            bd.querySelectorAll('.prio-sel-btn').forEach(b=>{
                b.className=`prio-sel-btn${b.dataset.prio===pId?' active-'+pId:''}`;
            });
        });
    });

    // Salvare
    bd.querySelector('#tSv').addEventListener('click',()=>{
        const titleEl=bd.querySelector('#tTit');
        const title=titleEl.value.trim();
        if(!title){ titleEl.style.borderColor='#c0392b'; titleEl.focus(); return; }
        titleEl.style.borderColor='';
        const errEl=bd.querySelector('#deptTagErr');
        if(!modalToDepts.length){ errEl.style.display='block'; return; }
        errEl.style.display='none';
        const data={
            title, desc:bd.querySelector('#tDsc').value.trim(),
            fromDept:bd.querySelector('#tFr').value,
            toDept:modalToDepts[0], toDepts:[...modalToDepts],
            priority:bd.querySelector('#tPr').value||'normal',
            roomNum:bd.querySelector('#tRm').value,
            status:bd.querySelector('#tSt').value,
            updatedAt:new Date().toISOString(),
        };
        if(isEdit){ const i=tasks.findIndex(t=>t.id===id); if(i>=0) tasks[i]={...tasks[i],...data}; }
        else tasks.push({id:nextTaskId++,createdAt:new Date().toISOString(),...data});
        safeSet('hestia_tasks',tasks);
        bd.remove();
        if(kanbanArea) renderKanban(kanbanArea);
    });
}