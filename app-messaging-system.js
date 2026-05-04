// ============================================================
// HESTIA HMS — app-messaging-system.js
// Comunicare Internă — Versiunea Completă cu Firebase
// ============================================================

import { getCurrentSession } from './app-staff-auth.js';
import { hasModuleAccess } from './app-permissions.js';
// FIX: importăm instanța deja inițializată din app-core, nu apelăm getDatabase() direct
import { database as db } from './app-core.js';
import { ref, push, onValue, off } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// db este acum instanța corect inițializată — nu mai e nevoie de getDatabase()

let currentDept = null;
let chatListenerRef = null;

const DEPARTMENTS = [
    { id: 'receptie',     label: 'Recepție',     icon: 'fa-concierge-bell', color: '#008080' },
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
    if (session?.dept) {
        const found = DEPARTMENTS.find(d => d.id === session.dept);
        if (found) return found.id;
    }
    return 'receptie';
}

function convKey(a, b) {
    return [a, b].sort().join('---');
}

function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));
}

// ── Entry Point ─────────────────────────────────────────────
export function renderChat(container) {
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
    if (!currentDept) currentDept = others[0]?.id || null;

    container.innerHTML = `
    <div style="padding:0;">
        <h2 style="color:#008080;margin:0 0 20px 0;font-size:22px;font-weight:700;">
            <i class="fas fa-comments" style="margin-right:10px;"></i>Comunicare Internă
        </h2>

        <div style="background:linear-gradient(135deg,#008080,#005f5f);color:white;border-radius:10px;
            padding:10px 16px;margin-bottom:16px;display:flex;align-items:center;gap:10px;font-size:13px;">
            <i class="fas ${myDeptObj?.icon || 'fa-user'}" style="font-size:16px;"></i>
            <span>Ești conectat ca: <strong>${myDeptObj?.label || myDept}</strong></span>
        </div>

        <div style="display:flex;gap:0;background:white;border-radius:12px;overflow:hidden;
            box-shadow:0 1px 6px rgba(0,0,0,0.08);height:560px;">

            <div style="width:240px;min-width:240px;border-right:1px solid #eef5f5;display:flex;flex-direction:column;">
                <div style="padding:12px 14px;border-bottom:1px solid #eef5f5;">
                    <div style="font-size:10px;font-weight:700;color:#aaa;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:8px;">Departamente</div>
                    <input type="text" id="msgSearchInput" placeholder="Caută departament..."
                        style="width:100%;padding:7px 10px;border:1px solid #e0f0f0;border-radius:7px;font-size:12px;box-sizing:border-box;outline:none;">
                </div>
                <div id="msgDeptList" style="flex:1;overflow-y:auto;padding:8px;">
                    ${buildDeptList(myDept, others, '')}
                </div>
            </div>

            <div style="flex:1;display:flex;flex-direction:column;min-width:0;">
                <div id="msgChatHeader" style="padding:14px 20px;border-bottom:1px solid #eef5f5;display:flex;align-items:center;gap:12px;background:#fafefe;">
                    ${buildChatHeader(currentDept)}
                </div>

                <div id="msgMessages" style="flex:1;overflow-y:auto;padding:16px 20px;background:#f8fafa;">
                    <div style="text-align:center;color:#ccc;padding-top:50px;">Se încarcă mesajele...</div>
                </div>

                <div style="padding:12px 16px;border-top:1px solid #eef5f5;display:flex;gap:8px;background:white;">
                    <input type="text" id="msgInput" placeholder="Scrie un mesaj..."
                        style="flex:1;padding:10px 14px;border:1px solid #e0f0f0;border-radius:24px;font-size:13px;outline:none;">
                    <button id="msgSendBtn" style="padding:10px 18px;background:linear-gradient(135deg,#008080,#005f5f);
                        color:white;border:none;border-radius:24px;cursor:pointer;font-weight:600;font-size:13px;display:flex;align-items:center;gap:6px;">
                        <i class="fas fa-paper-plane"></i> Trimite
                    </button>
                </div>
            </div>
        </div>
    </div>`;

    attachEvents(myDept, others);
    setupFirebaseListener(myDept);
}

function buildDeptList(myDept, others, filter) {
    const filtered = others.filter(d => d.label.toLowerCase().includes((filter || '').toLowerCase()));
    return filtered.map(d => {
        const isActive = d.id === currentDept;
        return `
        <div class="msg-dept-item" data-dept="${d.id}"
            style="padding:12px 14px;border-radius:8px;cursor:pointer;display:flex;align-items:center;gap:10px;margin-bottom:4px;
            background:${isActive ? 'rgba(0,128,128,0.12)' : 'transparent'};
            border-left:3px solid ${isActive ? '#008080' : 'transparent'};">
            <div style="width:38px;height:38px;border-radius:50%;background:${isActive ? '#008080' : '#e0f0f0'};
                display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                <i class="fas ${d.icon}" style="color:${isActive ? 'white' : d.color};font-size:14px;"></i>
            </div>
            <div style="flex:1;min-width:0;">
                <div style="font-weight:600;color:#333;font-size:13px;">${d.label}</div>
                <div style="font-size:11px;color:#888;">Online</div>
            </div>
        </div>`;
    }).join('');
}

function buildChatHeader(otherDeptId) {
    const d = getDept(otherDeptId);
    if (!d) return '';
    return `
        <div style="width:38px;height:38px;border-radius:50%;background:#008080;display:flex;align-items:center;justify-content:center;">
            <i class="fas ${d.icon}" style="color:white;font-size:15px;"></i>
        </div>
        <div>
            <div style="font-weight:700;color:#333;font-size:14px;">${d.label}</div>
            <div style="font-size:11px;color:#27ae60;"><i class="fas fa-circle" style="font-size:7px;"></i> Activ acum</div>
        </div>`;
}

function setupFirebaseListener(myDept) {
    if (chatListenerRef) off(chatListenerRef);
    if (!currentDept) return;

    const key = convKey(myDept, currentDept);
    chatListenerRef = ref(db, `chats/${key}`);

    onValue(chatListenerRef, (snapshot) => {
        const data = snapshot.val();
        const msgs = data ? Object.values(data) : [];
        renderMessages(myDept, msgs);
    });
}

function renderMessages(myDept, msgs) {
    const container = document.getElementById('msgMessages');
    if (!container) return;

    if (msgs.length === 0) {
        container.innerHTML = `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#ccc;">Niciun mesaj încă.</div>`;
        return;
    }

    container.innerHTML = msgs.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)).map(m => {
        const isMe = m.senderDept === myDept;
        const time = new Date(m.timestamp).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
        return `
        <div style="display:flex;justify-content:${isMe ? 'flex-end' : 'flex-start'};margin-bottom:12px;">
            <div style="max-width:70%;">
                <div style="padding:10px 14px;border-radius:${isMe ? '14px 14px 4px 14px' : '14px 14px 14px 4px'};
                    background:${isMe ? '#008080' : 'white'};color:${isMe ? 'white' : '#333'};
                    font-size:13px;box-shadow:0 1px 3px rgba(0,0,0,0.1);line-height:1.5;">
                    ${escapeHtml(m.message)}
                </div>
                <div style="font-size:10px;color:#aaa;margin-top:3px;text-align:${isMe ? 'right' : 'left'};padding:0 4px;">
                    ${time}
                </div>
            </div>
        </div>`;
    }).join('');
    container.scrollTop = container.scrollHeight;
}

function attachEvents(myDept, others) {
    const input = document.getElementById('msgInput');
    const sendBtn = document.getElementById('msgSendBtn');

    document.getElementById('msgSearchInput')?.addEventListener('input', (e) => {
        document.getElementById('msgDeptList').innerHTML = buildDeptList(myDept, others, e.target.value);
        attachDeptClicks(myDept, others);
    });

    const sendAction = () => {
        const text = input.value.trim();
        if (!text || !currentDept) return;

        const key = convKey(myDept, currentDept);
        push(ref(db, `chats/${key}`), {
            senderDept: myDept,
            targetDept: currentDept,
            message: text,
            timestamp: new Date().toISOString(),
            senderName: getCurrentSession()?.name || myDept
        });
        input.value = '';
    };

    sendBtn.onclick = sendAction;
    input.onkeypress = (e) => { if (e.key === 'Enter') sendAction(); };
    attachDeptClicks(myDept, others);
}

function attachDeptClicks(myDept, others) {
    document.querySelectorAll('.msg-dept-item').forEach(el => {
        el.onclick = () => {
            currentDept = el.dataset.dept;
            document.getElementById('msgChatHeader').innerHTML = buildChatHeader(currentDept);
            document.getElementById('msgDeptList').innerHTML = buildDeptList(myDept, others, '');
            attachDeptClicks(myDept, others);
            setupFirebaseListener(myDept);
        };
    });
}