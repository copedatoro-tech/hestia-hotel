// ============================================================
// HESTIA HMS — app-messaging-system.js
// Comunicare Internă între Departamente
// ============================================================

import { getCurrentSession } from './app-staff-auth.js';
import { hasModuleAccess } from './app-permissions.js';

let currentDept = null;
let messageRefreshInterval = null;

// ── Departamente fixe ───────────────────────────────────────
const DEPARTMENTS = [
    { id: 'receptie',     label: 'Recepție',      icon: 'fa-concierge-bell', color: '#008080' },
    { id: 'housekeeping', label: 'Housekeeping',   icon: 'fa-broom',          color: '#8e44ad' },
    { id: 'restaurant',   label: 'Restaurant',     icon: 'fa-utensils',       color: '#e67e22' },
    { id: 'tehnic',       label: 'Tehnic',         icon: 'fa-tools',          color: '#2980b9' },
    { id: 'management',   label: 'Management',     icon: 'fa-briefcase',      color: '#c0392b' },
    { id: 'securitate',   label: 'Securitate',     icon: 'fa-shield-alt',     color: '#27ae60' },
];

function getDept(id) {
    return DEPARTMENTS.find(d => d.id === id);
}

function getMyDept() {
    const session = getCurrentSession();
    // Încearcă să mapeze rolul/dept-ul sesiunii la un departament din listă
    if (session?.dept) {
        const found = DEPARTMENTS.find(d => d.id === session.dept);
        if (found) return found.id;
    }
    // Fallback implicit
    return 'receptie';
}

function convKey(a, b) {
    return [a, b].sort().join('---');
}

// ── Storage ─────────────────────────────────────────────────
function getAllMessages() {
    try {
        return JSON.parse(localStorage.getItem('hestia_dept_messages') || '[]');
    } catch (_) { return []; }
}

function saveMessages(msgs) {
    localStorage.setItem('hestia_dept_messages', JSON.stringify(msgs));
}

function addMessage(msgObj) {
    const all = getAllMessages();
    all.push({ id: Date.now(), ...msgObj });
    saveMessages(all);
}

function getConvMessages(myDept, otherDept) {
    const key = convKey(myDept, otherDept);
    return getAllMessages()
        .filter(m => convKey(m.senderDept, m.targetDept) === key)
        .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
}

function markRead(myDept, otherDept) {
    const key = convKey(myDept, otherDept);
    const all = getAllMessages().map(m => {
        if (convKey(m.senderDept, m.targetDept) === key && m.targetDept === myDept) {
            return { ...m, read: true };
        }
        return m;
    });
    saveMessages(all);
}

function hasUnread(myDept, otherDept) {
    return getAllMessages().some(m =>
        convKey(m.senderDept, m.targetDept) === convKey(myDept, otherDept) &&
        m.targetDept === myDept && !m.read
    );
}

function getLastMessage(myDept, otherDept) {
    const msgs = getConvMessages(myDept, otherDept);
    return msgs[msgs.length - 1] || null;
}

function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));
}

// ── Entry Point ─────────────────────────────────────────────
export function renderMessagingSystem(container) {
    if (!hasModuleAccess('messages')) {
        container.innerHTML = `
            <div style="text-align:center;padding:60px 20px;color:#c0392b;">
                <i class="fas fa-lock" style="font-size:60px;margin-bottom:20px;display:block;"></i>
                <h3>Acces Interzis</h3>
                <p>Nu aveți permisiunea să accesați această pagină.</p>
            </div>`;
        return;
    }

    const myDept = getMyDept();
    const myDeptObj = getDept(myDept);
    const others = DEPARTMENTS.filter(d => d.id !== myDept);
    currentDept = others[0]?.id || null;

    container.innerHTML = `
    <div style="padding:0;">
        <h2 style="color:#008080;margin:0 0 20px 0;font-size:22px;font-weight:700;">
            <i class="fas fa-comments" style="margin-right:10px;"></i>Comunicare Internă
        </h2>

        <!-- Banner departament propriu -->
        <div style="background:linear-gradient(135deg,#008080,#005f5f);color:white;border-radius:10px;
            padding:10px 16px;margin-bottom:16px;display:flex;align-items:center;gap:10px;font-size:13px;">
            <i class="fas ${myDeptObj?.icon || 'fa-user'}" style="font-size:16px;"></i>
            <span>Ești conectat ca: <strong>${myDeptObj?.label || myDept}</strong></span>
        </div>

        <div style="display:flex;gap:0;background:white;border-radius:12px;overflow:hidden;
            box-shadow:0 1px 6px rgba(0,0,0,0.08);height:560px;">

            <!-- ── Sidebar departamente ── -->
            <div style="width:240px;min-width:240px;border-right:1px solid #eef5f5;display:flex;flex-direction:column;">
                <div style="padding:12px 14px;border-bottom:1px solid #eef5f5;">
                    <div style="font-size:10px;font-weight:700;color:#aaa;text-transform:uppercase;
                        letter-spacing:0.8px;margin-bottom:8px;">Departamente</div>
                    <input type="text" id="msgSearchInput" placeholder="Caută departament..."
                        style="width:100%;padding:7px 10px;border:1px solid #e0f0f0;border-radius:7px;
                        font-size:12px;box-sizing:border-box;outline:none;">
                </div>
                <div id="msgDeptList" style="flex:1;overflow-y:auto;padding:8px;">
                    ${buildDeptList(myDept, others, '')}
                </div>
            </div>

            <!-- ── Zona chat ── -->
            <div style="flex:1;display:flex;flex-direction:column;min-width:0;">

                <!-- Chat header -->
                <div id="msgChatHeader" style="padding:14px 20px;border-bottom:1px solid #eef5f5;
                    display:flex;align-items:center;gap:12px;background:#fafefe;">
                    ${buildChatHeader(myDept, currentDept)}
                </div>

                <!-- Mesaje -->
                <div id="msgMessages" style="flex:1;overflow-y:auto;padding:16px 20px;background:#f8fafa;">
                    ${buildMessages(myDept, currentDept)}
                </div>

                <!-- Input -->
                <div style="padding:12px 16px;border-top:1px solid #eef5f5;display:flex;gap:8px;background:white;">
                    <input type="text" id="msgInput"
                        placeholder="Scrie un mesaj către ${getDept(currentDept)?.label || ''}..."
                        style="flex:1;padding:10px 14px;border:1px solid #e0f0f0;border-radius:24px;
                        font-size:13px;outline:none;transition:border-color 0.2s;"
                        onfocus="this.style.borderColor='#008080'"
                        onblur="this.style.borderColor='#e0f0f0'">
                    <button id="msgSendBtn"
                        style="padding:10px 18px;background:linear-gradient(135deg,#008080,#005f5f);
                        color:white;border:none;border-radius:24px;cursor:pointer;font-weight:600;
                        font-size:13px;display:flex;align-items:center;gap:6px;white-space:nowrap;">
                        <i class="fas fa-paper-plane"></i> Trimite
                    </button>
                </div>
            </div>
        </div>
    </div>`;

    attachEvents(myDept, others);
    startRefresh(myDept, others);
}

// ── Build dept list ─────────────────────────────────────────
function buildDeptList(myDept, others, filter) {
    const filtered = others.filter(d =>
        d.label.toLowerCase().includes((filter || '').toLowerCase())
    );

    if (filtered.length === 0) {
        return `<div style="text-align:center;color:#ccc;padding:20px;font-size:13px;">Niciun departament găsit</div>`;
    }

    return filtered.map(d => {
        const isActive = d.id === currentDept;
        const unread = hasUnread(myDept, d.id);
        const last = getLastMessage(myDept, d.id);

        return `
        <div class="msg-dept-item" data-dept="${d.id}"
            style="padding:12px 14px;border-radius:8px;cursor:pointer;display:flex;align-items:center;
            gap:10px;margin-bottom:4px;transition:background 0.15s;
            background:${isActive ? 'rgba(0,128,128,0.12)' : 'transparent'};
            border-left:3px solid ${isActive ? '#008080' : 'transparent'};">
            <div style="width:38px;height:38px;border-radius:50%;
                background:${isActive ? '#008080' : '#e0f0f0'};
                display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                <i class="fas ${d.icon}" style="color:${isActive ? 'white' : d.color};font-size:14px;"></i>
            </div>
            <div style="flex:1;min-width:0;">
                <div style="font-weight:600;color:#333;font-size:13px;">${d.label}</div>
                <div style="font-size:11px;color:#888;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    ${last ? escapeHtml(last.message.substring(0, 28)) + (last.message.length > 28 ? '...' : '') : 'Niciun mesaj'}
                </div>
            </div>
            ${unread ? `<span style="width:8px;height:8px;border-radius:50%;background:#c0392b;flex-shrink:0;"></span>` : ''}
        </div>`;
    }).join('');
}

// ── Build chat header ───────────────────────────────────────
function buildChatHeader(myDept, otherDeptId) {
    const d = getDept(otherDeptId);
    if (!d) return '';
    return `
        <div style="width:38px;height:38px;border-radius:50%;background:#008080;
            display:flex;align-items:center;justify-content:center;">
            <i class="fas ${d.icon}" style="color:white;font-size:15px;"></i>
        </div>
        <div>
            <div style="font-weight:700;color:#333;font-size:14px;">${d.label}</div>
            <div style="font-size:11px;color:#27ae60;">
                <i class="fas fa-circle" style="font-size:7px;"></i> Online
            </div>
        </div>`;
}

// ── Build messages ──────────────────────────────────────────
function buildMessages(myDept, otherDeptId) {
    if (!otherDeptId) return '';
    const msgs = getConvMessages(myDept, otherDeptId);
    const myDeptObj = getDept(myDept);
    const otherDeptObj = getDept(otherDeptId);

    if (msgs.length === 0) {
        return `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#ccc;">
            <div style="text-align:center;">
                <i class="fas fa-comments" style="font-size:36px;margin-bottom:12px;display:block;"></i>
                <p style="margin:0;font-size:14px;">Niciun mesaj cu ${otherDeptObj?.label || otherDeptId}</p>
            </div>
        </div>`;
    }

    return msgs.map(m => {
        const isMe = m.senderDept === myDept;
        const senderObj = getDept(m.senderDept);
        const time = new Date(m.timestamp).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
        return `
        <div style="display:flex;justify-content:${isMe ? 'flex-end' : 'flex-start'};margin-bottom:12px;">
            <div style="max-width:70%;">
                <div style="padding:10px 14px;
                    border-radius:${isMe ? '14px 14px 4px 14px' : '14px 14px 14px 4px'};
                    background:${isMe ? '#008080' : 'white'};
                    color:${isMe ? 'white' : '#333'};
                    font-size:13px;box-shadow:0 1px 3px rgba(0,0,0,0.1);line-height:1.5;">
                    ${escapeHtml(m.message)}
                </div>
                <div style="font-size:10px;color:#aaa;margin-top:3px;
                    text-align:${isMe ? 'right' : 'left'};padding:0 4px;">
                    ${time} · ${senderObj?.label || m.senderDept}
                </div>
            </div>
        </div>`;
    }).join('');
}

// ── Attach events ───────────────────────────────────────────
function attachEvents(myDept, others) {
    // Căutare
    document.getElementById('msgSearchInput')?.addEventListener('input', (e) => {
        document.getElementById('msgDeptList').innerHTML = buildDeptList(myDept, others, e.target.value);
        attachDeptClicks(myDept, others);
    });

    attachDeptClicks(myDept, others);

    // Trimitere mesaj
    function send() {
        const input = document.getElementById('msgInput');
        const text = input?.value?.trim();
        if (!text || !currentDept) return;

        addMessage({
            senderDept: myDept,
            targetDept: currentDept,
            senderName: getCurrentSession()?.name || myDept,
            message: text,
            timestamp: new Date().toISOString(),
            read: false
        });

        input.value = '';
        refreshChat(myDept, others);
    }

    document.getElementById('msgSendBtn')?.addEventListener('click', send);
    document.getElementById('msgInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') send();
    });
}

function attachDeptClicks(myDept, others) {
    document.querySelectorAll('.msg-dept-item').forEach(el => {
        el.addEventListener('click', () => {
            currentDept = el.dataset.dept;
            markRead(myDept, currentDept);

            // Actualizează sidebar
            document.getElementById('msgDeptList').innerHTML = buildDeptList(
                myDept, others,
                document.getElementById('msgSearchInput')?.value || ''
            );
            attachDeptClicks(myDept, others);

            // Actualizează header
            document.getElementById('msgChatHeader').innerHTML = buildChatHeader(myDept, currentDept);

            // Actualizează placeholder
            const inputEl = document.getElementById('msgInput');
            if (inputEl) inputEl.placeholder = `Scrie un mesaj către ${getDept(currentDept)?.label || ''}...`;

            // Actualizează mesaje
            const msgBox = document.getElementById('msgMessages');
            if (msgBox) {
                msgBox.innerHTML = buildMessages(myDept, currentDept);
                msgBox.scrollTop = msgBox.scrollHeight;
            }
        });
    });
}

function refreshChat(myDept, others) {
    document.getElementById('msgDeptList').innerHTML = buildDeptList(
        myDept, others,
        document.getElementById('msgSearchInput')?.value || ''
    );
    attachDeptClicks(myDept, others);

    const msgBox = document.getElementById('msgMessages');
    if (msgBox && currentDept) {
        msgBox.innerHTML = buildMessages(myDept, currentDept);
        msgBox.scrollTop = msgBox.scrollHeight;
    }
}

// ── Auto refresh ────────────────────────────────────────────
function startRefresh(myDept, others) {
    if (messageRefreshInterval) clearInterval(messageRefreshInterval);
    messageRefreshInterval = setInterval(() => {
        if (document.getElementById('msgMessages')) {
            refreshChat(myDept, others);
        } else {
            clearInterval(messageRefreshInterval);
        }
    }, 3000);
}

export function cleanupMessaging() {
    if (messageRefreshInterval) clearInterval(messageRefreshInterval);
}