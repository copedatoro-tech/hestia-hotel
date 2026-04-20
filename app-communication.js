// ============================================================
// HESTIA HMS — app-communication.js  (v4 — identitate completă)
// Chat în timp real per departament + Task-uri Kanban
// Panou stânga: "Trimite din" + "Trimite către" (dept + persoană)
// ============================================================

import {
    db, currentUser, getDepartments, store,
    safeGet, safeSet, sortedRooms, t, createModal, escapeHtml,
    collection, addDoc, onSnapshot, query, orderBy, serverTimestamp
} from './app-core.js';

// ── Stiluri globale (injectate o singură dată) ────────────────
(function injectStyles() {
    if (document.getElementById('comm-styles')) return;
    const s = document.createElement('style');
    s.id = 'comm-styles';
    s.textContent = `
    @keyframes commFadeUp {
        from { opacity:0; transform:translateY(18px); }
        to   { opacity:1; transform:translateY(0); }
    }
    @keyframes commFadeIn {
        from { opacity:0; }
        to   { opacity:1; }
    }
    @keyframes slideInLeft {
        from { opacity:0; transform:translateX(-20px); }
        to   { opacity:1; transform:translateX(0); }
    }
    @keyframes bubblePop {
        0%   { opacity:0; transform:scale(0.85) translateY(6px); }
        60%  { transform:scale(1.03) translateY(-2px); }
        100% { opacity:1; transform:scale(1) translateY(0); }
    }
    @keyframes spin { to { transform:rotate(360deg); } }

    .comm-panel      { animation: commFadeUp 0.35s cubic-bezier(.22,.68,0,1.2) both; }
    .comm-panel-left { animation: slideInLeft 0.3s ease both; }

    .dept-channel-btn {
        width:100%; text-align:left; padding:10px 12px;
        border:none; border-radius:10px; cursor:pointer;
        display:flex; align-items:center; gap:10px;
        font-size:13px; font-weight:normal;
        transition: background 0.18s, color 0.18s, transform 0.12s, box-shadow 0.15s;
        margin-bottom:3px;
    }
    .dept-channel-btn:hover { transform:translateX(3px); box-shadow:0 2px 8px rgba(0,0,0,0.08); }
    .dept-channel-btn.active { font-weight:bold; }

    .comm-tab-btn {
        padding:10px 22px; border:none; border-radius:10px;
        cursor:pointer; font-size:14px; font-weight:bold;
        transition: all 0.2s ease;
    }
    .comm-tab-btn:hover { transform:translateY(-1px); box-shadow:0 4px 12px rgba(0,0,0,0.12); }
    .comm-tab-btn.active  { color:white; }
    .comm-tab-btn.inactive{ background:#f0f0f0; color:#666; }

    .chat-bubble-wrap { animation: bubblePop 0.28s cubic-bezier(.22,.68,0,1.2) both; }

    .send-btn {
        background:var(--hestia-green); color:white; border:none;
        border-radius:50%; width:46px; height:46px;
        display:flex; align-items:center; justify-content:center;
        cursor:pointer; font-size:17px; flex-shrink:0;
        transition: transform 0.15s, box-shadow 0.15s;
        box-shadow: 0 3px 10px rgba(45,106,106,0.35);
    }
    .send-btn:hover  { transform:scale(1.1); box-shadow:0 5px 16px rgba(45,106,106,0.45); }
    .send-btn:active { transform:scale(0.95); }

    /* ── Participant chip în header ── */
    .participant-chip {
        display:inline-flex; align-items:center; gap:5px;
        border-radius:20px; padding:4px 10px 4px 6px;
        font-size:12px; font-weight:600;
        background:rgba(255,255,255,0.18);
        border:1.5px solid rgba(255,255,255,0.35);
        color:white; white-space:nowrap;
        animation: commFadeIn 0.2s ease both;
        transition: background 0.15s;
    }
    .participant-chip:hover { background:rgba(255,255,255,0.28); }
    .participant-chip .chip-avatar {
        width:22px; height:22px; border-radius:50%;
        background:rgba(255,255,255,0.25);
        display:flex; align-items:center; justify-content:center;
        flex-shrink:0; font-size:10px;
    }
    .participant-chip .chip-remove {
        cursor:pointer; opacity:0.65; font-size:11px;
        margin-left:2px; transition:opacity 0.15s, transform 0.15s;
        line-height:1;
    }
    .participant-chip .chip-remove:hover { opacity:1; transform:rotate(90deg); }

    /* ── Separator „adaugă participant" ── */
    .add-participant-btn {
        display:inline-flex; align-items:center; gap:5px;
        border-radius:20px; padding:4px 10px;
        font-size:12px; font-weight:600; cursor:pointer;
        background:rgba(255,255,255,0.08);
        border:1.5px dashed rgba(255,255,255,0.45);
        color:rgba(255,255,255,0.8); white-space:nowrap;
        transition: background 0.15s, border-color 0.15s;
    }
    .add-participant-btn:hover {
        background:rgba(255,255,255,0.18);
        border-color:rgba(255,255,255,0.7);
        color:white;
    }

    /* ── Linia „Participanți" în header ── */
    #participantsRow {
        display:flex; align-items:center; gap:6px;
        flex-wrap:wrap; padding:8px 20px 10px;
        border-top:1px solid rgba(255,255,255,0.15);
        background:rgba(0,0,0,0.08);
    }
    #participantsRow .row-label {
        font-size:11px; font-weight:bold; opacity:0.6;
        text-transform:uppercase; letter-spacing:0.5px;
        color:white; margin-right:4px;
    }

    /* ── Secțiuni identitate din panoul stânga ── */
    .identity-section {
        padding:10px 12px 12px;
    }
    .identity-section-title {
        font-size:11px; font-weight:bold; text-transform:uppercase;
        letter-spacing:0.5px; margin-bottom:8px;
        display:flex; align-items:center; gap:5px;
    }
    .identity-field {
        margin-bottom:7px;
    }
    .identity-field:last-child {
        margin-bottom:0;
    }
    .identity-field label {
        font-size:11px; color:#aaa; display:block; margin-bottom:3px;
    }
    .identity-divider {
        height:1px;
        background:linear-gradient(90deg, transparent, #ddd 20%, #ddd 80%, transparent);
        margin:0;
    }

    .task-card {
        background:#fff; border-radius:12px; padding:14px; font-size:13px;
        transition: transform 0.18s, box-shadow 0.18s;
        animation: commFadeUp 0.3s ease both;
    }
    .task-card:hover { transform:translateY(-2px); box-shadow:0 6px 20px rgba(0,0,0,0.1); }

    .kanban-col {
        background:white; border-radius:16px; overflow:hidden;
        animation: commFadeUp 0.4s cubic-bezier(.22,.68,0,1.2) both;
    }

    .chat-input-area {
        padding:12px 16px; border-top:2px solid #eee;
        display:flex; gap:10px; align-items:flex-end; background:white;
    }
    .chat-textarea {
        flex:1; resize:none; border:2px solid #ddd; border-radius:20px;
        padding:11px 16px; font-size:14px; font-family:inherit;
        outline:none; transition:border 0.2s, box-shadow 0.2s; line-height:1.45;
    }
    .chat-textarea:focus { border-color:var(--hestia-green); box-shadow:0 0 0 3px rgba(45,106,106,0.1); }

    .spinner { animation:spin 0.9s linear infinite; display:inline-block; }

    /* ── Modal adaugă participant ── */
    .comm-modal-backdrop {
        position:fixed; inset:0; background:rgba(0,0,0,0.45);
        z-index:9999; display:flex; align-items:center; justify-content:center;
        animation: commFadeIn 0.2s ease;
    }
    .comm-modal-box {
        background:white; border-radius:20px; width:540px;
        max-width:95vw; max-height:90vh; overflow-y:auto;
        box-shadow:0 20px 60px rgba(0,0,0,0.25);
        animation: commFadeUp 0.3s cubic-bezier(.22,.68,0,1.2);
    }
    .comm-modal-header {
        background:var(--hestia-green); color:white;
        padding:18px 24px; border-radius:20px 20px 0 0;
        display:flex; align-items:center; justify-content:space-between;
        font-weight:bold; font-size:17px;
    }
    .comm-modal-close {
        cursor:pointer; font-size:22px; opacity:0.8; line-height:1;
        transition:opacity 0.15s, transform 0.15s;
    }
    .comm-modal-close:hover { opacity:1; transform:rotate(90deg); }
    .comm-modal-body { padding:24px 28px; }
    .comm-form-group { margin-bottom:16px; }
    .comm-form-group label {
        display:block; font-size:12px; font-weight:bold;
        color:#666; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:6px;
    }
    .comm-input {
        width:100%; border:2px solid #ddd; border-radius:10px;
        padding:10px 14px; font-size:14px; font-family:inherit;
        outline:none; box-sizing:border-box;
        transition:border-color 0.2s, box-shadow 0.2s;
    }
    .comm-input:focus { border-color:var(--hestia-green); box-shadow:0 0 0 3px rgba(45,106,106,0.1); }
    .comm-btn-confirm {
        width:100%; padding:13px; border:none; border-radius:12px;
        background:var(--hestia-green); color:white; font-size:15px;
        font-weight:bold; cursor:pointer; margin-top:8px;
        transition:background 0.2s, transform 0.15s, box-shadow 0.15s;
        box-shadow:0 4px 14px rgba(45,106,106,0.35);
    }
    .comm-btn-confirm:hover { background:#245858; transform:translateY(-1px); }
    `;
    document.head.appendChild(s);
})();

// ── Module state ──────────────────────────────────────────────
let commTab      = 'chat';
let chatDept     = null;          // canalul principal (destinatar)
let myFromDept   = null;          // departamentul expeditor
let myPersonName = '';            // numele persoanei care scrie
let toPersonName = '';            // numele persoanei destinatare

// Participanți suplimentari: [{ deptId, personName }]
let extraParticipants = [];

export let commUnsubscribe = null;

let tasks      = safeGet('hestia_tasks', []);
let nextTaskId = tasks.length ? Math.max(...tasks.map(t => t.id || 0)) + 1 : 1;

// ── Helpers ───────────────────────────────────────────────────
function getFirstDept() {
    const depts = getDepartments();
    return depts && depts.length ? depts[0] : null;
}

function ensureState() {
    const depts = getDepartments();
    if (!depts || !depts.length) return;
    if (!chatDept   || !depts.find(d => d.id === chatDept))   chatDept   = depts[0].id;
    if (!myFromDept || !depts.find(d => d.id === myFromDept)) myFromDept = depts.length > 1 ? depts[1].id : depts[0].id;
    // Elimină participanți extra care nu mai există
    extraParticipants = extraParticipants.filter(p =>
        depts.some(d => d.id === p.deptId) && p.deptId !== chatDept
    );
}

// Toți participanții (principal + extra)
function allParticipantDeptIds() {
    return [chatDept, ...extraParticipants.map(p => p.deptId)];
}

// ── Entry point ───────────────────────────────────────────────
export function renderCommunication(dynamicContent) {
    dynamicContent.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:22px;flex-wrap:wrap;gap:12px;">
        <h3 style="margin:0;color:var(--hestia-green);font-size:20px;display:flex;align-items:center;gap:10px;">
            <i class="fas fa-satellite-dish"></i> Comunicare Departamente
        </h3>
        <div style="display:flex;gap:8px;">
            <button id="commTabChat" class="comm-tab-btn ${commTab==='chat'?'active':'inactive'}"
                style="${commTab==='chat'?'background:var(--hestia-green);':''}">
                <i class="fas fa-comments"></i> Chat
            </button>
            <button id="commTabTasks" class="comm-tab-btn ${commTab==='tasks'?'active':'inactive'}"
                style="${commTab==='tasks'?'background:var(--hestia-green);':''}">
                <i class="fas fa-tasks"></i> Task-uri
            </button>
        </div>
    </div>
    <div id="commContent"></div>`;

    document.getElementById('commTabChat').onclick  = () => { commTab='chat';  renderCommunication(dynamicContent); };
    document.getElementById('commTabTasks').onclick = () => { commTab='tasks'; renderCommunication(dynamicContent); };

    if (commTab === 'chat') renderChat();
    else                    renderTasks();
}

// ══════════════════════════════════════════════════════════════
// CHAT
// ══════════════════════════════════════════════════════════════
function renderChat() {
    const depts       = getDepartments();
    const commContent = document.getElementById('commContent');

    if (!depts || !depts.length) {
        commContent.innerHTML = `<div style="text-align:center;padding:50px;color:#aaa;">
            <i class="fas fa-sitemap" style="font-size:36px;display:block;margin-bottom:12px;opacity:0.3;"></i>
            Niciun departament configurat. Mergi la Setări → Departamente.
        </div>`;
        return;
    }

    ensureState();

    const activeDept  = depts.find(d => d.id === chatDept) || depts[0];
    const senderDept  = depts.find(d => d.id === myFromDept) || depts[0];
    const deptColor   = activeDept.color || '#2d6a6a';

    // ── Construiește chips-urile de participanți ────────────
    function makeChip(dept, personName, removable, removeId) {
        const label = personName
            ? `${dept.label} · <em style="font-style:normal;opacity:0.85;">${escapeHtml(personName)}</em>`
            : dept.label;
        const removeBtn = removable
            ? `<span class="chip-remove" data-remove="${removeId}" title="Elimină participant">✕</span>`
            : '';
        return `<span class="participant-chip" style="border-color:rgba(255,255,255,0.4);">
            <span class="chip-avatar" style="background:rgba(255,255,255,0.2);">
                <i class="fas ${dept.icon || 'fa-building'}" style="color:white;font-size:9px;"></i>
            </span>
            ${label}
            ${removeBtn}
        </span>`;
    }

    const mainChip = makeChip(activeDept, toPersonName, false, null);
    const extraChips = extraParticipants.map(p => {
        const d = depts.find(x => x.id === p.deptId);
        if (!d) return '';
        return makeChip(d, p.personName, true, p.deptId);
    }).join('');

    // ── Chip expeditor (afișat separat, mai mic) ───────────
    const senderChip = `<span class="participant-chip" style="background:rgba(0,0,0,0.15);border-color:rgba(255,255,255,0.2);font-size:11px;">
        <span class="chip-avatar" style="background:rgba(255,255,255,0.15);">
            <i class="fas fa-user" style="color:white;font-size:8px;"></i>
        </span>
        ${myPersonName
            ? `<em style="font-style:normal;">${escapeHtml(myPersonName)}</em> · ${senderDept.label}`
            : senderDept.label}
        <span style="opacity:0.5;font-size:10px;margin-left:2px;">(eu)</span>
    </span>`;

    commContent.innerHTML = `
    <div style="display:grid;grid-template-columns:260px 1fr;gap:16px;height:680px;">

        <!-- ══ Panou stânga ══ -->
        <div class="comm-panel-left" style="background:white;border-radius:16px;border:2px solid #e8e8e8;
            overflow:hidden;display:flex;flex-direction:column;box-shadow:0 4px 16px rgba(0,0,0,0.06);">

            <!-- Titlu canale -->
            <div style="background:linear-gradient(135deg,var(--hestia-green),#1a4f4f);padding:14px 16px;
                color:white;font-weight:bold;font-size:13px;letter-spacing:0.4px;display:flex;align-items:center;gap:8px;flex-shrink:0;">
                <i class="fas fa-sitemap"></i> Canale departamente
            </div>

            <!-- Lista canale -->
            <div id="deptList" style="flex:1;overflow-y:auto;padding:10px 8px 6px;min-height:0;">
                ${depts.map((dept, i) => `
                <button class="dept-channel-btn ${chatDept===dept.id?'active':''}"
                    data-dept="${dept.id}"
                    style="background:${chatDept===dept.id?dept.color:'transparent'};
                    color:${chatDept===dept.id?'white':'#444'};
                    animation-delay:${i*0.04}s;">
                    <i class="fas ${dept.icon||'fa-circle'}" style="width:16px;text-align:center;font-size:13px;
                        opacity:${chatDept===dept.id?'1':'0.7'};"></i>
                    <span style="flex:1;">${dept.label}</span>
                    ${chatDept===dept.id?'<span style="width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,0.6);flex-shrink:0;"></span>':''}
                </button>`).join('')}
            </div>

            <!-- ════ Identitate completă ════ -->
            <div style="border-top:2px solid #f0f0f0;background:#fafafa;flex-shrink:0;">

                <!-- ── TRIMITE DIN (expeditor) ── -->
                <div class="identity-section">
                    <div class="identity-section-title" style="color:var(--hestia-green);">
                        <i class="fas fa-paper-plane" style="color:var(--hestia-green);"></i>
                        Trimite din
                    </div>

                    <div class="identity-field">
                        <label>Departament sursă</label>
                        <select id="myFromDeptSelect" class="comm-input" style="padding:7px 10px;font-size:13px;">
                            ${depts.map(d => `<option value="${d.id}" ${myFromDept===d.id?'selected':''}>${d.label}</option>`).join('')}
                        </select>
                    </div>

                    <div class="identity-field">
                        <label>
                            Persoana mea
                            <span style="font-weight:normal;color:#ccc;text-transform:none;letter-spacing:0;">(opțional)</span>
                        </label>
                        <input type="text" id="myPersonNameInput" class="comm-input"
                            style="padding:7px 10px;font-size:13px;"
                            placeholder="ex: Ana, Dan, Maria..."
                            value="${escapeHtml(myPersonName)}">
                    </div>
                </div>

                <!-- ── Linie separator ── -->
                <div class="identity-divider"></div>

                <!-- ── TRIMITE CĂTRE (destinatar) ── -->
                <div class="identity-section">
                    <div class="identity-section-title" style="color:#e67e22;">
                        <i class="fas fa-inbox" style="color:#e67e22;"></i>
                        Trimite către
                    </div>

                    <div class="identity-field">
                        <label>Departament destinatar</label>
                        <select id="myToDeptSelectSide" class="comm-input" style="padding:7px 10px;font-size:13px;">
                            ${depts.map(d => `<option value="${d.id}" ${chatDept===d.id?'selected':''}>${d.label}</option>`).join('')}
                        </select>
                    </div>

                    <div class="identity-field">
                        <label>
                            Persoana destinatară
                            <span style="font-weight:normal;color:#ccc;text-transform:none;letter-spacing:0;">(opțional)</span>
                        </label>
                        <input type="text" id="toPersonNameInput" class="comm-input"
                            style="padding:7px 10px;font-size:13px;"
                            placeholder="ex: Ion, Maria, Mihai..."
                            value="${escapeHtml(toPersonName)}">
                    </div>
                </div>

            </div>
            <!-- ════ Sfârșit identitate ════ -->

        </div>

        <!-- ══ Zona chat ══ -->
        <div class="comm-panel" style="background:white;border-radius:16px;border:2px solid #e8e8e8;
            overflow:hidden;display:flex;flex-direction:column;box-shadow:0 4px 16px rgba(0,0,0,0.06);">

            <!-- Header cu participanți dinamici -->
            <div id="chatHeader" style="background:linear-gradient(135deg,${deptColor},${deptColor}bb);">

                <!-- Rândul principal: titlu canal -->
                <div style="padding:14px 20px 10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                    <div style="width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,0.2);
                        display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                        <i class="fas ${activeDept.icon||'fa-comments'}" style="font-size:17px;color:white;"></i>
                    </div>
                    <div style="flex:1;min-width:0;">
                        <div style="font-weight:bold;font-size:16px;color:white;line-height:1.2;">
                            ${activeDept.label}
                            ${toPersonName ? `<span style="font-weight:normal;font-size:13px;opacity:0.75;">· ${escapeHtml(toPersonName)}</span>` : ''}
                        </div>
                        <div style="font-size:11px;color:rgba(255,255,255,0.65);margin-top:1px;">
                            Canal de comunicare internă
                        </div>
                    </div>
                </div>

                <!-- Rândul participanților -->
                <div id="participantsRow">
                    <span class="row-label"><i class="fas fa-users" style="margin-right:3px;"></i>Participanți:</span>
                    ${mainChip}
                    ${extraChips}

                    <!-- Buton adaugă participant -->
                    <button class="add-participant-btn" id="addParticipantBtn">
                        <i class="fas fa-plus"></i> Adaugă
                    </button>
                </div>

                <!-- Rândul expeditorului (eu) -->
                <div style="padding:6px 20px 10px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span style="font-size:11px;font-weight:bold;opacity:0.55;text-transform:uppercase;
                        letter-spacing:0.5px;color:white;margin-right:4px;">Scrii ca:</span>
                    ${senderChip}
                </div>
            </div>

            <!-- Mesaje -->
            <div id="chatMessages" style="flex:1;overflow-y:auto;padding:16px 20px;
                display:flex;flex-direction:column;gap:6px;
                background:linear-gradient(180deg,#f4f8f8 0%,#eef4f4 100%);">
                <div style="text-align:center;color:#bbb;font-size:13px;padding:30px;">
                    <span class="spinner"><i class="fas fa-circle-notch"></i></span> Se încarcă mesajele...
                </div>
            </div>

            <!-- Input trimitere -->
            <div class="chat-input-area">
                <textarea id="chatInput" class="chat-textarea"
                    placeholder="Scrie un mesaj… (Enter = trimite · Shift+Enter = linie nouă)" rows="2"></textarea>
                <button id="sendChatBtn" class="send-btn">
                    <i class="fas fa-paper-plane"></i>
                </button>
            </div>
        </div>
    </div>`;

    // ── Events ────────────────────────────────────────────────

    // Schimbare canal din lista stânga
    document.querySelectorAll('.dept-channel-btn').forEach(btn => {
        btn.onclick = () => {
            chatDept = btn.getAttribute('data-dept');
            // Sincronizează și selectul "Trimite către" din panou
            const toDeptSel = document.getElementById('myToDeptSelectSide');
            if (toDeptSel) toDeptSel.value = chatDept;
            extraParticipants = [];
            renderChat();
        };
    });

    // Schimbare canal destinatar din panoul stânga (selectul "Trimite către")
    document.getElementById('myToDeptSelectSide').onchange = function() {
        chatDept = this.value;
        extraParticipants = [];
        renderChat();
    };

    // Schimbare departament expeditor
    document.getElementById('myFromDeptSelect').onchange = function() {
        myFromDept = this.value;
        refreshSenderRow();
    };

    // Schimbare nume persoană expeditor
    document.getElementById('myPersonNameInput').addEventListener('input', function() {
        myPersonName = this.value.trim();
        refreshSenderRow();
    });

    // Schimbare nume persoană destinatară
    document.getElementById('toPersonNameInput').addEventListener('input', function() {
        toPersonName = this.value.trim();
        refreshRecipientHeader();
    });

    // Elimină participant extra
    document.querySelectorAll('.chip-remove').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const removeId = btn.getAttribute('data-remove');
            extraParticipants = extraParticipants.filter(p => p.deptId !== removeId);
            renderChat();
        };
    });

    // Adaugă participant
    document.getElementById('addParticipantBtn').onclick = () => openAddParticipantModal(depts);

    // Trimitere mesaj
    const sendBtn   = document.getElementById('sendChatBtn');
    const chatInput = document.getElementById('chatInput');

    const sendMessage = async () => {
        const text = chatInput.value.trim();
        if (!text) return;
        const fromDeptData = depts.find(d => d.id === myFromDept);
        const senderLabel  = myPersonName
            ? `${myPersonName} · ${fromDeptData ? fromDeptData.label : myFromDept}`
            : (fromDeptData ? fromDeptData.label : myFromDept);

        const msgData = {
            text,
            fromDept:    myFromDept,
            fromLabel:   senderLabel,
            fromPerson:  myPersonName || '',
            fromColor:   fromDeptData ? fromDeptData.color : '#2d6a6a',
            toDept:      chatDept,
            toPerson:    toPersonName || '',
            participants: allParticipantDeptIds(),
            timestamp:   serverTimestamp(),
            userId:      currentUser ? currentUser.uid : 'anonymous'
        };
        chatInput.value = '';
        chatInput.style.height = '';
        try {
            await addDoc(collection(db, `hestia_chat_${chatDept}`), msgData);
        } catch(e) {
            console.warn('Chat send failed:', e);
            appendLocalChatMessage({ ...msgData, timestamp: new Date() });
        }
    };

    sendBtn.onclick = sendMessage;
    chatInput.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    });
    chatInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = Math.min(this.scrollHeight, 120) + 'px';
    });

    // ── Abonare Firestore ────────────────────────────────────
    if (commUnsubscribe) { commUnsubscribe(); commUnsubscribe = null; }
    try {
        const q = query(collection(db, `hestia_chat_${chatDept}`), orderBy('timestamp', 'asc'));
        commUnsubscribe = onSnapshot(q, snap => {
            const msgs = [];
            snap.forEach(d => msgs.push({ id: d.id, ...d.data() }));
            renderChatMessages(msgs);
        }, err => {
            console.warn('Chat snapshot error:', err);
            const cm = document.getElementById('chatMessages');
            if (cm) cm.innerHTML = `<div style="text-align:center;color:#aaa;font-size:13px;padding:30px;">
                <i class="fas fa-wifi" style="font-size:28px;display:block;margin-bottom:10px;opacity:0.3;"></i>
                Conexiune indisponibilă.
            </div>`;
        });
    } catch(e) { console.warn('Chat subscribe failed:', e); }
}

// ── Refresh rândul expeditor fără re-render complet ───────────
function refreshSenderRow() {
    const depts      = getDepartments();
    const senderDept = depts.find(d => d.id === myFromDept) || depts[0];
    if (!senderDept) return;

    const senderRow = document.querySelector('#chatHeader > div:last-of-type');
    if (!senderRow) return;

    const label = myPersonName
        ? `<em style="font-style:normal;">${escapeHtml(myPersonName)}</em> · ${senderDept.label}`
        : senderDept.label;

    senderRow.innerHTML = `
        <span style="font-size:11px;font-weight:bold;opacity:0.55;text-transform:uppercase;
            letter-spacing:0.5px;color:white;margin-right:4px;">Scrii ca:</span>
        <span class="participant-chip" style="background:rgba(0,0,0,0.15);border-color:rgba(255,255,255,0.2);font-size:11px;">
            <span class="chip-avatar" style="background:rgba(255,255,255,0.15);">
                <i class="fas fa-user" style="color:white;font-size:8px;"></i>
            </span>
            ${label}
            <span style="opacity:0.5;font-size:10px;margin-left:2px;">(eu)</span>
        </span>`;
}

// ── Refresh titlu header când se schimbă numele destinatarului ─
function refreshRecipientHeader() {
    const depts      = getDepartments();
    const activeDept = depts.find(d => d.id === chatDept) || depts[0];
    if (!activeDept) return;

    // Actualizează titlul din primul rând al header-ului
    const titleDiv = document.querySelector('#chatHeader > div:first-child > div:nth-child(2) > div:first-child');
    if (titleDiv) {
        titleDiv.innerHTML = `${activeDept.label}
            ${toPersonName
                ? `<span style="font-weight:normal;font-size:13px;opacity:0.75;">· ${escapeHtml(toPersonName)}</span>`
                : ''}`;
    }

    // Actualizează și chip-ul principal din rândul participanților
    const participantsRow = document.getElementById('participantsRow');
    if (!participantsRow) return;
    const mainChip = participantsRow.querySelector('.participant-chip:not([data-remove])');
    // Reconstruiește primul chip fără buton de remove
    const allChips = participantsRow.querySelectorAll('.participant-chip');
    if (allChips.length > 0) {
        const firstChip = allChips[0];
        const chipLabel = toPersonName
            ? `${activeDept.label} · <em style="font-style:normal;opacity:0.85;">${escapeHtml(toPersonName)}</em>`
            : activeDept.label;
        firstChip.innerHTML = `
            <span class="chip-avatar" style="background:rgba(255,255,255,0.2);">
                <i class="fas ${activeDept.icon || 'fa-building'}" style="color:white;font-size:9px;"></i>
            </span>
            ${chipLabel}`;
    }
}

// ── Modal „Adaugă participant" ────────────────────────────────
function openAddParticipantModal(depts) {
    const used      = allParticipantDeptIds();
    const available = depts.filter(d => !used.includes(d.id));

    if (!available.length) {
        alert('Toate departamentele sunt deja incluse în conversație.');
        return;
    }

    const backdrop = document.createElement('div');
    backdrop.className = 'comm-modal-backdrop';
    backdrop.innerHTML = `
    <div class="comm-modal-box" style="width:420px;" onclick="event.stopPropagation()">
        <div class="comm-modal-header">
            <span><i class="fas fa-user-plus"></i> Adaugă participant</span>
            <span class="comm-modal-close" id="closeAddPart">&times;</span>
        </div>
        <div class="comm-modal-body">
            <p style="color:#666;font-size:14px;margin:0 0 16px;">
                Selectează departamentul de adăugat în conversație.
                Poți adăuga și numele persoanei (opțional).
            </p>

            <div class="comm-form-group">
                <label>Departament</label>
                <select id="newPartDept" class="comm-input">
                    ${available.map(d => `<option value="${d.id}">${d.label}</option>`).join('')}
                </select>
            </div>

            <div class="comm-form-group">
                <label>Numele persoanei <span style="font-weight:normal;color:#ccc;">(opțional)</span></label>
                <input type="text" id="newPartName" class="comm-input"
                    placeholder="ex: Ion, Maria, Mihai...">
            </div>

            <!-- Preview chip -->
            <div id="newPartPreview" style="margin-bottom:16px;"></div>

            <button class="comm-btn-confirm" id="confirmAddPart">
                <i class="fas fa-plus"></i> Adaugă în conversație
            </button>
        </div>
    </div>`;

    document.body.appendChild(backdrop);
    backdrop.onclick = () => backdrop.remove();
    document.getElementById('closeAddPart').onclick = () => backdrop.remove();

    function updatePreview() {
        const selId = document.getElementById('newPartDept').value;
        const name  = document.getElementById('newPartName').value.trim();
        const d     = depts.find(x => x.id === selId);
        if (!d) return;
        const label = name ? `${d.label} · <em style="font-style:normal;">${escapeHtml(name)}</em>` : d.label;
        document.getElementById('newPartPreview').innerHTML = `
            <div style="font-size:11px;color:#aaa;margin-bottom:6px;">Previzualizare chip:</div>
            <span style="display:inline-flex;align-items:center;gap:5px;border-radius:20px;padding:5px 12px 5px 7px;
                background:${d.color}18;border:1.5px solid ${d.color}55;color:${d.color};font-size:13px;font-weight:600;">
                <span style="width:24px;height:24px;border-radius:50%;background:${d.color};display:flex;align-items:center;justify-content:center;">
                    <i class="fas ${d.icon||'fa-building'}" style="color:white;font-size:10px;"></i>
                </span>
                ${label}
            </span>`;
    }

    updatePreview();
    document.getElementById('newPartDept').onchange = updatePreview;
    document.getElementById('newPartName').oninput  = updatePreview;

    document.getElementById('confirmAddPart').onclick = () => {
        const deptId    = document.getElementById('newPartDept').value;
        const personName= document.getElementById('newPartName').value.trim();
        if (!extraParticipants.find(p => p.deptId === deptId)) {
            extraParticipants.push({ deptId, personName });
        }
        backdrop.remove();
        renderChat();
    };
}

// ── Render mesaje ─────────────────────────────────────────────
function renderChatMessages(msgs) {
    const container = document.getElementById('chatMessages');
    if (!container) return;

    if (!msgs.length) {
        container.innerHTML = `<div style="text-align:center;color:#bbb;font-size:13px;padding:40px 20px;">
            <i class="fas fa-comment-slash" style="font-size:32px;display:block;margin-bottom:12px;opacity:0.3;"></i>
            Niciun mesaj în acest canal.
        </div>`;
        return;
    }

    let html = '', lastDate = '';
    msgs.forEach((msg, idx) => {
        const ts      = msg.timestamp ? (msg.timestamp.toDate ? msg.timestamp.toDate() : new Date(msg.timestamp)) : new Date();
        const timeStr = ts.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
        const dateStr = ts.toLocaleDateString('ro-RO', { day:'numeric', month:'long', year:'numeric' });

        if (dateStr !== lastDate) {
            html += `<div style="text-align:center;margin:12px 0 6px;">
                <span style="background:rgba(0,0,0,0.08);color:#666;font-size:11px;padding:4px 14px;
                    border-radius:12px;font-weight:600;">${dateStr}</span>
            </div>`;
            lastDate = dateStr;
        }

        const isMine      = msg.fromDept === myFromDept;
        const bubbleColor = msg.fromColor || '#2d6a6a';
        const delay       = Math.min(idx * 0.03, 0.25);

        const senderLabel = msg.fromLabel || msg.fromDept || '';

        if (isMine) {
            html += `<div class="chat-bubble-wrap" style="display:flex;justify-content:flex-end;
                margin-bottom:4px;animation-delay:${delay}s;">
                <div style="max-width:72%;display:flex;flex-direction:column;align-items:flex-end;gap:2px;">
                    <div style="font-size:10px;color:#aaa;font-weight:600;margin-bottom:1px;">
                        ${escapeHtml(senderLabel)}
                    </div>
                    <div style="background:${bubbleColor};color:white;border-radius:20px;
                        border-bottom-right-radius:5px;padding:11px 16px;font-size:14px;
                        line-height:1.5;word-break:break-word;box-shadow:0 2px 8px ${bubbleColor}55;">
                        ${escapeHtml(msg.text)}
                    </div>
                    <div style="font-size:10px;color:#bbb;">${timeStr}</div>
                </div>
            </div>`;
        } else {
            html += `<div class="chat-bubble-wrap" style="display:flex;justify-content:flex-start;
                margin-bottom:4px;gap:8px;animation-delay:${delay}s;">
                <div style="width:34px;height:34px;border-radius:50%;background:${bubbleColor};
                    display:flex;align-items:center;justify-content:center;flex-shrink:0;
                    margin-top:18px;box-shadow:0 2px 6px ${bubbleColor}55;">
                    <i class="fas fa-building" style="color:white;font-size:11px;"></i>
                </div>
                <div style="max-width:72%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;">
                    <div style="font-size:10px;color:${bubbleColor};font-weight:bold;margin-bottom:1px;">
                        ${escapeHtml(senderLabel)}
                    </div>
                    <div style="background:white;color:#222;border-radius:20px;
                        border-bottom-left-radius:5px;padding:11px 16px;font-size:14px;
                        line-height:1.5;word-break:break-word;
                        box-shadow:0 2px 8px rgba(0,0,0,0.08);border:1.5px solid ${bubbleColor}33;">
                        ${escapeHtml(msg.text)}
                    </div>
                    <div style="font-size:10px;color:#bbb;">${timeStr}</div>
                </div>
            </div>`;
        }
    });

    container.innerHTML = html;
    container.scrollTop = container.scrollHeight;
}

function appendLocalChatMessage(msg) {
    const container = document.getElementById('chatMessages');
    if (!container) return;
    const isMine      = msg.fromDept === myFromDept;
    const bubbleColor = msg.fromColor || '#2d6a6a';
    const timeStr     = new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
    const el = document.createElement('div');
    el.className = 'chat-bubble-wrap';
    el.style.cssText = `display:flex;justify-content:${isMine?'flex-end':'flex-start'};margin-bottom:4px;${!isMine?'gap:8px;':''}`;
    if (isMine) {
        el.innerHTML = `<div style="max-width:72%;display:flex;flex-direction:column;align-items:flex-end;gap:2px;">
            <div style="font-size:10px;color:#aaa;font-weight:600;">${escapeHtml(msg.fromLabel||'')}</div>
            <div style="background:${bubbleColor};color:white;border-radius:20px;border-bottom-right-radius:5px;
                padding:11px 16px;font-size:14px;word-break:break-word;box-shadow:0 2px 8px ${bubbleColor}55;">
                ${escapeHtml(msg.text)}
            </div>
            <div style="font-size:10px;color:#bbb;">${timeStr}</div>
        </div>`;
    } else {
        el.innerHTML = `
        <div style="width:34px;height:34px;border-radius:50%;background:${bubbleColor};
            display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:18px;">
            <i class="fas fa-building" style="color:white;font-size:11px;"></i>
        </div>
        <div style="max-width:72%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;">
            <div style="font-size:10px;color:${bubbleColor};font-weight:bold;">${escapeHtml(msg.fromLabel||'')}</div>
            <div style="background:white;color:#222;border-radius:20px;border-bottom-left-radius:5px;
                padding:11px 16px;font-size:14px;word-break:break-word;
                box-shadow:0 2px 8px rgba(0,0,0,0.08);border:1.5px solid ${bubbleColor}33;">
                ${escapeHtml(msg.text)}
            </div>
            <div style="font-size:10px;color:#bbb;">${timeStr}</div>
        </div>`;
    }
    container.appendChild(el);
    container.scrollTop = container.scrollHeight;
}

// ══════════════════════════════════════════════════════════════
// TASKS — Kanban
// ══════════════════════════════════════════════════════════════
function renderTasks() {
    const commContent = document.getElementById('commContent');
    const depts = getDepartments();

    const statuses = [
        { id:'nou',       label:'Nou',       color:'#e67e22', icon:'fa-plus-circle' },
        { id:'in_lucru',  label:'În lucru',  color:'#2980b9', icon:'fa-spinner' },
        { id:'finalizat', label:'Finalizat', color:'#27ae60', icon:'fa-check-circle' },
    ];

    commContent.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
        <div style="color:#666;font-size:14px;">
            <i class="fas fa-tasks" style="color:var(--hestia-green);"></i>
            ${tasks.length} task${tasks.length!==1?'-uri':''} total
        </div>
        <button id="addTaskBtn" style="padding:11px 22px;border:none;border-radius:12px;
            background:var(--hestia-green);color:white;font-size:14px;font-weight:bold;
            cursor:pointer;display:flex;align-items:center;gap:8px;
            box-shadow:0 4px 14px rgba(45,106,106,0.35);transition:all 0.15s;">
            <i class="fas fa-plus"></i> Task nou
        </button>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;align-items:start;">
        ${statuses.map((st,ci) => `
        <div class="kanban-col" style="border:2px solid ${st.color}33;animation-delay:${ci*0.08}s;">
            <div style="background:linear-gradient(135deg,${st.color},${st.color}cc);padding:14px 18px;
                color:white;font-weight:bold;font-size:14px;display:flex;align-items:center;gap:8px;">
                <i class="fas ${st.icon}"></i> ${st.label}
                <span style="margin-left:auto;background:rgba(255,255,255,0.25);border-radius:12px;
                    padding:2px 10px;font-size:12px;font-weight:bold;">
                    ${tasks.filter(t=>t.status===st.id).length}
                </span>
            </div>
            <div style="padding:12px;display:flex;flex-direction:column;gap:8px;min-height:180px;background:#fdfdfd;">
                ${tasks.filter(t=>t.status===st.id).map((task,ti)=>buildTaskCard(task,st.color,depts,ti)).join('')
                || `<div style="text-align:center;padding:30px 10px;color:#ccc;font-size:13px;">
                    <i class="fas fa-inbox" style="font-size:26px;display:block;margin-bottom:8px;opacity:0.5;"></i>Nicio sarcină
                </div>`}
            </div>
        </div>`).join('')}
    </div>`;

    document.getElementById('addTaskBtn').onclick = () => openTaskModal(null);
    commContent.querySelectorAll('.task-status-btn').forEach(btn => {
        btn.onclick = () => {
            const task = tasks.find(t=>t.id===parseInt(btn.getAttribute('data-id')));
            if (task) { task.status=btn.getAttribute('data-status'); safeSet('hestia_tasks',tasks); renderTasks(); }
        };
    });
    commContent.querySelectorAll('.task-edit-btn').forEach(btn => {
        btn.onclick = () => openTaskModal(parseInt(btn.getAttribute('data-id')));
    });
    commContent.querySelectorAll('.task-delete-btn').forEach(btn => {
        btn.onclick = () => {
            if (confirm('Ștergeți acest task?')) {
                tasks=tasks.filter(t=>t.id!==parseInt(btn.getAttribute('data-id')));
                safeSet('hestia_tasks',tasks); renderTasks();
            }
        };
    });
}

function buildTaskCard(task, colColor, depts, idx=0) {
    const fromDept = depts.find(d=>d.id===task.fromDept);
    const toDept   = depts.find(d=>d.id===task.toDept);
    const pColors  = {urgent:'#c0392b',normal:'#e67e22',scazuta:'#27ae60'};
    const pLabels  = {urgent:'🔴 Urgent',normal:'🟡 Normal',scazuta:'🟢 Scăzut'};
    const pc=pColors[task.priority]||'#888', pl=pLabels[task.priority]||'Normal';
    const statusActions=[{id:'nou',label:'Nou'},{id:'in_lucru',label:'În lucru'},{id:'finalizat',label:'Finalizat'}]
        .filter(s=>s.id!==task.status);
    return `<div class="task-card" style="border:1.5px solid ${colColor}33;animation-delay:${idx*0.06}s;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
            <span style="font-weight:bold;color:#222;font-size:14px;flex:1;line-height:1.35;">${escapeHtml(task.title)}</span>
            <span style="background:${pc};color:white;border-radius:8px;padding:2px 8px;font-size:11px;margin-left:8px;white-space:nowrap;font-weight:600;">${pl}</span>
        </div>
        ${task.desc?`<div style="color:#777;margin-bottom:10px;font-size:12px;line-height:1.5;padding:8px 10px;background:#f8f8f8;border-radius:8px;">${escapeHtml(task.desc)}</div>`:''}
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
            ${fromDept?`<span style="background:${fromDept.color}18;color:${fromDept.color};border-radius:7px;padding:3px 9px;font-size:11px;font-weight:600;border:1px solid ${fromDept.color}33;">
                <i class="fas ${fromDept.icon||'fa-circle'}"></i> ${fromDept.label}</span>`:''}
            <i class="fas fa-long-arrow-alt-right" style="color:#ccc;font-size:11px;"></i>
            ${toDept?`<span style="background:${toDept.color}18;color:${toDept.color};border-radius:7px;padding:3px 9px;font-size:11px;font-weight:600;border:1px solid ${toDept.color}33;">
                <i class="fas ${toDept.icon||'fa-circle'}"></i> ${toDept.label}</span>`:''}
            ${task.roomNum?`<span style="background:#f0f0f0;color:#555;border-radius:7px;padding:3px 9px;font-size:11px;font-weight:600;">
                <i class="fas fa-door-open"></i> Camera ${task.roomNum}</span>`:''}
        </div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;border-top:1px solid #f0f0f0;padding-top:8px;">
            ${statusActions.map(s=>`<button class="task-status-btn" data-id="${task.id}" data-status="${s.id}"
                style="flex:1;background:#f8f8f8;border:1.5px solid #e0e0e0;border-radius:8px;padding:5px 6px;
                cursor:pointer;font-size:11px;color:#555;white-space:nowrap;font-weight:600;">→ ${s.label}</button>`).join('')}
            <button class="task-edit-btn" data-id="${task.id}"
                style="background:var(--hestia-green);color:white;border:none;border-radius:8px;padding:5px 10px;cursor:pointer;font-size:12px;">
                <i class="fas fa-edit"></i></button>
            <button class="task-delete-btn" data-id="${task.id}"
                style="background:#f0f0f0;color:#999;border:none;border-radius:8px;padding:5px 10px;cursor:pointer;font-size:12px;">
                <i class="fas fa-trash"></i></button>
        </div>
    </div>`;
}

function openTaskModal(id) {
    const isEdit=id!==null, task=isEdit?tasks.find(t=>t.id===id):null, depts=getDepartments();
    const backdrop=document.createElement('div');
    backdrop.className='comm-modal-backdrop';
    backdrop.innerHTML=`<div class="comm-modal-box" onclick="event.stopPropagation()">
        <div class="comm-modal-header">
            <span><i class="fas fa-tasks"></i> ${isEdit?'Editează task':'Task nou'}</span>
            <span class="comm-modal-close" id="closeTaskModal">&times;</span>
        </div>
        <div class="comm-modal-body">
            <div class="comm-form-group"><label>Titlu task *</label>
                <input type="text" id="taskTitle" class="comm-input" value="${isEdit?escapeHtml(task.title||''):''}" placeholder="ex: Curățenie camera 302">
            </div>
            <div class="comm-form-group"><label>Descriere</label>
                <textarea id="taskDesc" class="comm-input" rows="3" style="resize:vertical;" placeholder="Detalii...">${isEdit?escapeHtml(task.desc||''):''}</textarea>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
                <div class="comm-form-group"><label>De la departament</label>
                    <select id="taskFrom" class="comm-input">${depts.map(d=>`<option value="${d.id}" ${isEdit&&task.fromDept===d.id?'selected':''}>${d.label}</option>`).join('')}</select>
                </div>
                <div class="comm-form-group"><label>Către departament</label>
                    <select id="taskTo" class="comm-input">${depts.map(d=>`<option value="${d.id}" ${isEdit&&task.toDept===d.id?'selected':''}>${d.label}</option>`).join('')}</select>
                </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
                <div class="comm-form-group"><label>Prioritate</label>
                    <select id="taskPriority" class="comm-input">
                        <option value="urgent"  ${isEdit&&task.priority==='urgent'?'selected':''}>🔴 Urgent</option>
                        <option value="normal"  ${!isEdit||task.priority==='normal'?'selected':''}>🟡 Normal</option>
                        <option value="scazuta" ${isEdit&&task.priority==='scazuta'?'selected':''}>🟢 Scăzut</option>
                    </select>
                </div>
                <div class="comm-form-group"><label>Camera (opțional)</label>
                    <select id="taskRoom" class="comm-input">
                        <option value="">— Nicio cameră —</option>
                        ${sortedRooms().map(r=>`<option value="${r.num}" ${isEdit&&task.roomNum===r.num?'selected':''}>${t('room_detail_title')} ${r.num}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div class="comm-form-group"><label>Status</label>
                <select id="taskStatus" class="comm-input">
                    <option value="nou"       ${!isEdit||task.status==='nou'?'selected':''}>📋 Nou</option>
                    <option value="in_lucru"  ${isEdit&&task.status==='in_lucru'?'selected':''}>⚙️ În lucru</option>
                    <option value="finalizat" ${isEdit&&task.status==='finalizat'?'selected':''}>✅ Finalizat</option>
                </select>
            </div>
            <button class="comm-btn-confirm" id="saveTaskBtn">
                ${isEdit?'<i class="fas fa-save"></i> Salvează':'<i class="fas fa-plus"></i> Adaugă task'}
            </button>
        </div>
    </div>`;
    document.body.appendChild(backdrop);
    backdrop.onclick=()=>backdrop.remove();
    document.getElementById('closeTaskModal').onclick=()=>backdrop.remove();
    setTimeout(()=>{const ti=document.getElementById('taskTitle');if(ti)ti.focus();},100);
    document.getElementById('saveTaskBtn').onclick=()=>{
        const title=document.getElementById('taskTitle').value.trim();
        if(!title){document.getElementById('taskTitle').style.borderColor='#e74c3c';return;}
        const taskData={
            title,
            desc:document.getElementById('taskDesc').value.trim(),
            fromDept:document.getElementById('taskFrom').value,
            toDept:document.getElementById('taskTo').value,
            priority:document.getElementById('taskPriority').value,
            roomNum:document.getElementById('taskRoom').value,
            status:document.getElementById('taskStatus').value,
            updatedAt:new Date().toISOString()
        };
        if(isEdit){const idx=tasks.findIndex(t=>t.id===id);if(idx>=0)tasks[idx]={...tasks[idx],...taskData};}
        else tasks.push({id:nextTaskId++,createdAt:new Date().toISOString(),...taskData});
        safeSet('hestia_tasks',tasks);
        backdrop.remove();
        renderTasks();
    };
}