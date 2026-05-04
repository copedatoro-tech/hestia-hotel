/**
 * app-dashboard.js (v9 — Fix Persistență Date și Sincronizare)
 */

import i18n from './i18n.js';

export function renderDashboard(container, callback) {
    if (!container) return;

    const s = window._hestiaStore || {};
    const rooms         = Array.isArray(s.rooms)          ? s.rooms          : [];
    const reservations = Array.isArray(s.reservations)   ? s.reservations   : [];
    const departments  = Array.isArray(s.departments)    ? s.departments    : [];
    const services     = Array.isArray(s.customServices) ? s.customServices : [];

    const T = (key, fb) => i18n.t(key) || fb || key;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    function parseDate(str) {
        if (!str) return null;
        const d = new Date(str + (str.includes('T') ? '' : 'T00:00:00'));
        return isNaN(d.getTime()) ? null : d;
    }
    function isActiveToday(r) {
        if (!r || r.status === 'cancelled') return false;
        const ci = parseDate(r.checkIn), co = parseDate(r.checkOut);
        if (!ci || !co) return false;
        ci.setHours(0,0,0,0); co.setHours(0,0,0,0);
        return ci <= today && co > today;
    }
    function isCheckInToday(r) {
        if (!r || r.status === 'cancelled') return false;
        const ci = parseDate(r.checkIn); if (!ci) return false;
        ci.setHours(0,0,0,0); return ci.getTime() === today.getTime();
    }
    function isCheckOutToday(r) {
        if (!r || r.status === 'cancelled') return false;
        const co = parseDate(r.checkOut); if (!co) return false;
        co.setHours(0,0,0,0); return co.getTime() === today.getTime();
    }
    function isRoomOccupied(roomNum) {
        return reservations.some(r => String(r.roomNum) === String(roomNum) && isActiveToday(r));
    }

    const totalRooms   = rooms.length;
    const occupied     = rooms.filter(r => r && r.num != null && isRoomOccupied(r.num)).length;
    const available    = Math.max(totalRooms - occupied, 0);
    const occupancyPct = totalRooms > 0 ? Math.round((occupied / totalRooms) * 100) : 0;
    const revenueNum   = reservations.filter(r => isActiveToday(r)).reduce((s,r) => s + (Number(r.totalPrice)||0), 0);
    const checkInsAzi  = reservations.filter(r => isCheckInToday(r)).length;
    const checkOutsAzi = reservations.filter(r => isCheckOutToday(r)).length;

    const sortedRes = [...reservations].sort((a, b) => {
        const ra = Number(a.roomNum)||0, rb = Number(b.roomNum)||0;
        if (ra !== rb) return ra - rb;
        return new Date(a.checkIn||0) - new Date(b.checkIn||0);
    });

    container.innerHTML = `
    <div style="animation:fadeIn 0.4s ease-out;">

        <div style="display:flex;justify-content:flex-end;gap:10px;margin-bottom:20px;flex-wrap:wrap;">
            <button type="button" id="dashBtnNewRes"
                style="padding:10px 20px;background:linear-gradient(135deg,#27ae60,#1e8449);
                    color:white;border:none;border-radius:999px;cursor:pointer;
                    font-weight:700;font-size:13px;display:flex;align-items:center;gap:8px;
                    box-shadow:0 3px 10px rgba(39,174,96,0.3);">
                <i class="fas fa-plus-circle"></i> ${T('btn_new_reservation','Rezervare nouă')}
            </button>
            <button type="button" id="dashBtnNewTask"
                style="padding:10px 20px;background:linear-gradient(135deg,#008080,#005f5f);
                    color:white;border:none;border-radius:999px;cursor:pointer;
                    font-weight:700;font-size:13px;display:flex;align-items:center;gap:8px;
                    box-shadow:0 3px 10px rgba(0,128,128,0.3);">
                <i class="fas fa-tasks"></i> ${T('task_new','Task nou')}
            </button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:20px;">
            ${statCard('fa-door-open',   T('col_room','Total Camere'),      totalRooms,      '#008080','#e6f4f4', T('rooms_configured','Configurate în sistem'))}
            ${statCard('fa-bed',          T('status_occupied','Ocupate'),   occupied,        '#e74c3c','#fdecea', occupancyPct+'% '+T('occupancy','grad ocupare'))}
            ${statCard('fa-check-circle',T('status_available','Libere'),   available,       '#27ae60','#eafaf1', T('ready_checkin','Gata de check-in'))}
            ${statCard('fa-coins',        T('revenue','Venituri active'),   revenueNum.toLocaleString('ro-RO')+' RON', '#f39c12','#fef9e7', T('from_total_price','Din prețul total'))}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:20px;">
            ${miniCard('fa-sign-in-alt',    T('checkin_today','Check-in azi'),   checkInsAzi,        '#3498db')}
            ${miniCard('fa-sign-out-alt',   T('checkout_today','Check-out azi'), checkOutsAzi,       '#9b59b6')}
            ${miniCard('fa-sitemap',         T('departments_tab','Departamente'), departments.length,  '#008080')}
            ${miniCard('fa-concierge-bell', T('nav_services','Servicii'),        services.length,     '#e67e22')}
        </div>

        <div style="background:white;border-radius:12px;padding:20px;margin-bottom:20px;box-shadow:0 1px 4px rgba(0,0,0,0.07);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <span style="font-weight:600;color:#333;font-size:15px;">${T('occupancy_rate','Grad de ocupare hotel')}</span>
                <span style="font-weight:700;color:#008080;font-size:20px;">${occupancyPct}%</span>
            </div>
            <div style="background:#f0f0f0;border-radius:8px;height:12px;overflow:hidden;">
                <div style="height:100%;width:${occupancyPct}%;background:linear-gradient(90deg,#27ae60,#008080);transition:width 1s ease;border-radius:8px;"></div>
            </div>
        </div>

        <div style="background:white;border-radius:12px;padding:20px;box-shadow:0 1px 4px rgba(0,0,0,0.07);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">
                <h3 style="color:#008080;margin:0;font-size:16px;font-weight:600;">
                    <i class="fas fa-list" style="margin-right:8px;"></i>${T('recent_reservations','Rezervări')}
                </h3>
                <span style="font-size:12px;color:#aaa;">${sortedRes.length} ${T('total','total')}</span>
            </div>
            <div style="max-height:420px;overflow-y:auto;border:1px solid #f0f0f0;border-radius:8px;">
                ${sortedRes.length > 0 ? renderResTable(sortedRes, T) : emptyState(T)}
            </div>
        </div>
    </div>`;

    // ── Butoane rapide ────────────────────────────────────────────────
    container.querySelector('#dashBtnNewRes').onclick = () => {
        if (typeof window.openNewReservationModal === 'function') {
            window.openNewReservationModal();
        }
    };

    container.querySelector('#dashBtnNewTask').onclick = () => {
        if (typeof window._hestiaOpenTaskModal === 'function') {
            window._hestiaOpenTaskModal();
        } else {
            _openDashTaskModal(departments, T);
        }
    };

    // ── Butoane edit/delete din tabel ─────────────────────────────────
    container.querySelectorAll('[data-edit-res]').forEach(btn => {
        btn.onclick = () => {
            const id = btn.dataset.editRes;
            if (typeof window._hestiaEditRes === 'function') {
                window._hestiaEditRes(id);
            }
        };
    });

    container.querySelectorAll('[data-delete-res]').forEach(btn => {
        btn.onclick = () => {
            const id = btn.dataset.deleteRes;
            _deleteReservation(id, T, container, callback);
        };
    });

    window._hestiaRefreshDashboard = () => renderDashboard(container, callback);

    if (typeof callback === 'function') callback();
}

// ── Tabel rezervări ───────────────────────────────────────────────────
function renderResTable(list, T) {
    const rows = list.slice(0, 100).map(r => {
        const id = escHtml(r.id || '');
        const contact = [r.phone, r.email].filter(Boolean).join(' · ');
        return `<tr style="border-bottom:1px solid #f5f5f5;transition:background 0.15s;"
            onmouseenter="this.style.background='#f8fefe'" onmouseleave="this.style.background=''">
            <td style="padding:11px 14px;">
                <div style="font-weight:600;color:#333;">${escHtml(r.guestName || '—')}</div>
                ${contact ? `<div style="font-size:11px;color:#aaa;margin-top:2px;">${escHtml(contact)}</div>` : ''}
            </td>
            <td style="padding:11px 14px;">
                <span style="background:#00808015;color:#008080;padding:3px 8px;border-radius:6px;font-weight:700;font-size:12px;">
                    Cam. ${escHtml(String(r.roomNum || '?'))}
                </span>
            </td>
            <td style="padding:11px 14px;color:#666;font-size:13px;">${formatDateShort(r.checkIn)}</td>
            <td style="padding:11px 14px;color:#666;font-size:13px;">${formatDateShort(r.checkOut)}</td>
            <td style="padding:11px 14px;">
                <span style="padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;
                    background:${statusBg(r.status)};color:${statusColor(r.status)};">
                    ${statusLabel(r.status, T)}
                </span>
            </td>
            <td style="padding:11px 14px;text-align:right;white-space:nowrap;">
                <button type="button" data-edit-res="${id}"
                    style="border:none;background:#f0f9f9;color:#008080;padding:5px 11px;
                    border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;margin-right:5px;">
                    <i class="fas fa-pen"></i> ${T('btn_update','Editează')}
                </button>
                <button type="button" data-delete-res="${id}"
                    style="border:none;background:#fdecea;color:#e74c3c;padding:5px 11px;
                    border-radius:7px;font-size:11px;font-weight:600;cursor:pointer;">
                    <i class="fas fa-trash"></i> ${T('btn_delete','Șterge')}
                </button>
            </td>
        </tr>`;
    }).join('');

    return `
    <table style="width:100%;border-collapse:collapse;">
        <thead style="background:#fcfcfc;position:sticky;top:0;z-index:5;">
            <tr style="border-bottom:2px solid #eee;">
                <th style="padding:11px 14px;text-align:left;font-size:11px;color:#888;text-transform:uppercase;">${T('col_guest','Oaspete')}</th>
                <th style="padding:11px 14px;text-align:left;font-size:11px;color:#888;text-transform:uppercase;">${T('col_room','Cameră')}</th>
                <th style="padding:11px 14px;text-align:left;font-size:11px;color:#888;text-transform:uppercase;">In</th>
                <th style="padding:11px 14px;text-align:left;font-size:11px;color:#888;text-transform:uppercase;">Out</th>
                <th style="padding:11px 14px;text-align:left;font-size:11px;color:#888;text-transform:uppercase;">${T('col_status','Status')}</th>
                <th style="padding:11px 14px;text-align:right;font-size:11px;color:#888;text-transform:uppercase;">${T('actions','Acțiuni')}</th>
            </tr>
        </thead>
        <tbody>${rows}</tbody>
    </table>`;
}

// ── Delete rezervare (Sincronizat și Robust) ─────────────────
async function _deleteReservation(id, T, container, callback) {
    const s = window._hestiaStore || {};
    const reservations = Array.isArray(s.reservations) ? s.reservations : [];
    const res = reservations.find(r => r.id === id);
    const name = res ? res.guestName : id;

    if (!confirm(`${T('confirm_delete','Ștergeți rezervarea pentru')} "${name}"?`)) return;

    // 1. Modificăm local
    const updatedReservations = reservations.filter(r => r.id !== id);
    s.reservations = updatedReservations;
    window._hestiaStore = s;

    try {
        // 2. Apelăm funcția de salvare și AȘTEPTĂM confirmarea (async)
        if (typeof window._hestiaSaveStore === 'function') {
            await window._hestiaSaveStore(s);
        } else if (typeof window.safeSet === 'function') {
            await window.safeSet('reservations', s.reservations);
        }

        // 3. Notificăm sistemul de schimbare
        if (typeof window._hestiaOnStoreChange === 'function') {
            window._hestiaOnStoreChange(s);
        }

        // 4. Re-render dashboard
        renderDashboard(container, callback);
        console.log("Rezervare ștearsă cu succes din server.");
    } catch (err) {
        console.error("Eroare la ștergerea rezervării:", err);
        alert("Eroare la sincronizarea cu serverul. Reîmprospătați pagina.");
    }
}

// ── Modal Task simplu ────────────────────────────────────────────────
function _openDashTaskModal(departments, T) {
    document.querySelectorAll('#_hestiaTaskOverlay').forEach(el => el.remove());

    const overlay = document.createElement('div');
    overlay.id = '_hestiaTaskOverlay';
    overlay.style.cssText = `position:fixed;inset:0;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px;box-sizing:border-box;`;
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });

    const PRIORITIES = [
        {v:'urgent', l:'🔴 Urgent',     col:'#c0392b', bg:'#fdecea'},
        {v:'normal', l:'🟡 Normal',     col:'#e67e22', bg:'#fff3e0'},
        {v:'later',  l:'🟢 Mai târziu', col:'#27ae60', bg:'#e8f5e9'},
    ];

    const deptOpts = (departments||[]).map(d =>
        `<option value="${escHtml(d.id)}">${escHtml(d.label)}</option>`
    ).join('');

    overlay.innerHTML = `
    <div style="background:white;border-radius:18px;max-width:520px;width:100%;
        padding:24px;box-shadow:0 20px 60px rgba(0,0,0,0.3);max-height:90vh;overflow-y:auto;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;">
            <h3 style="margin:0;color:#008080;font-size:17px;font-weight:800;">
                <i class="fas fa-tasks" style="margin-right:8px;"></i>${T('task_new','Task Nou')}
            </h3>
            <button onclick="document.getElementById('_hestiaTaskOverlay').remove()"
                style="border:none;background:none;font-size:22px;color:#aaa;cursor:pointer;">&times;</button>
        </div>

        <div style="margin-bottom:13px;">
            <label style="display:block;font-size:11px;font-weight:800;color:#555;text-transform:uppercase;margin-bottom:5px;">Titlu *</label>
            <input id="_taskTitle" type="text" style="width:100%;padding:10px 13px;border-radius:9px;border:1.5px solid #ddd;font-size:13px;box-sizing:border-box;outline:none;" placeholder="ex: Curățenie urgentă camera 205">
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:13px;">
            <div>
                <label style="display:block;font-size:11px;font-weight:800;color:#555;text-transform:uppercase;margin-bottom:5px;">De la</label>
                <select id="_taskFrom" style="width:100%;padding:10px 13px;border-radius:9px;border:1.5px solid #ddd;font-size:13px;box-sizing:border-box;outline:none;">
                    <option value="">— Selectează —</option>${deptOpts}
                </select>
            </div>
            <div>
                <label style="display:block;font-size:11px;font-weight:800;color:#555;text-transform:uppercase;margin-bottom:5px;">Către</label>
                <select id="_taskTo" style="width:100%;padding:10px 13px;border-radius:9px;border:1.5px solid #ddd;font-size:13px;box-sizing:border-box;outline:none;">
                    <option value="">— Selectează —</option>${deptOpts}
                </select>
            </div>
        </div>

        <div style="margin-bottom:13px;">
            <label style="display:block;font-size:11px;font-weight:800;color:#555;text-transform:uppercase;margin-bottom:5px;">Descriere</label>
            <textarea id="_taskDetails" rows="3" style="width:100%;padding:10px 13px;border-radius:9px;border:1.5px solid #ddd;font-size:13px;box-sizing:border-box;outline:none;resize:vertical;" placeholder="Detalii suplimentare…"></textarea>
        </div>

        <div style="margin-bottom:18px;">
            <label style="display:block;font-size:11px;font-weight:800;color:#555;text-transform:uppercase;margin-bottom:8px;">Prioritate</label>
            <div style="display:flex;gap:8px;">
                ${PRIORITIES.map((p,i)=>`
                <label style="flex:1;display:flex;flex-direction:column;align-items:center;gap:5px;cursor:pointer;
                    padding:10px 6px;border-radius:10px;border:2px solid ${i===0?p.col:'#e8e8e8'};
                    background:${i===0?p.bg:'#f8f8f8'};transition:all 0.15s;"
                    id="_pLbl_${p.v}">
                    <input type="radio" name="_taskPri" value="${p.v}" ${i===0?'checked':''} style="display:none;">
                    <span style="font-size:20px;">${p.l.split(' ')[0]}</span>
                    <span style="font-size:12px;font-weight:700;color:${i===0?p.col:'#999'}" id="_pTxt_${p.v}">${p.l.split(' ').slice(1).join(' ')}</span>
                </label>`).join('')}
            </div>
        </div>

        <div style="display:flex;gap:10px;">
            <button onclick="document.getElementById('_hestiaTaskOverlay').remove()"
                style="flex:1;padding:12px;border:1.5px solid #ddd;border-radius:10px;background:white;font-size:13px;cursor:pointer;color:#666;">
                Anulează
            </button>
            <button id="_taskSaveBtn"
                style="flex:2;padding:12px;border:none;border-radius:10px;
                background:linear-gradient(135deg,#008080,#005f5f);color:white;
                font-size:14px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;
                box-shadow:0 4px 12px rgba(0,128,128,0.3);">
                <i class="fas fa-paper-plane"></i> Trimite task
            </button>
        </div>
    </div>`;

    document.body.appendChild(overlay);

    overlay.querySelectorAll('input[name="_taskPri"]').forEach(radio => {
        radio.addEventListener('change', () => {
            PRIORITIES.forEach(p => {
                const lbl = overlay.querySelector(`#_pLbl_${p.v}`);
                const txt = overlay.querySelector(`#_pTxt_${p.v}`);
                const isActive = radio.value === p.v;
                lbl.style.borderColor = isActive ? p.col : '#e8e8e8';
                lbl.style.background  = isActive ? p.bg  : '#f8f8f8';
                txt.style.color = isActive ? p.col : '#999';
            });
        });
    });

    overlay.querySelector('#_taskSaveBtn').onclick = () => {
        const title = overlay.querySelector('#_taskTitle').value.trim();
        const from  = overlay.querySelector('#_taskFrom').value;
        const to    = overlay.querySelector('#_taskTo').value;
        if (!title || !from || !to) {
            alert('Completează titlul și departamentele!');
            return;
        }
        const prEl     = overlay.querySelector('input[name="_taskPri"]:checked');
        const priority = prEl ? prEl.value : 'normal';

        const task = {
            id: Date.now(),
            title,
            desc:      overlay.querySelector('#_taskDetails').value.trim(),
            fromDept: from, toDept: to, toDepts: [to],
            priority, status: 'nou',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        try {
            const existing = JSON.parse(localStorage.getItem('hestia_tasks') || '[]');
            existing.push(task);
            localStorage.setItem('hestia_tasks', JSON.stringify(existing));
        } catch(e) { console.warn('Task save failed', e); }

        overlay.remove();
        const toast = document.createElement('div');
        toast.style.cssText = 'position:fixed;bottom:24px;right:24px;background:#008080;color:white;padding:12px 20px;border-radius:12px;font-weight:700;font-size:13px;z-index:9999;box-shadow:0 4px 16px rgba(0,128,128,0.4);animation:fadeIn 0.2s ease;';
        toast.innerHTML = '<i class="fas fa-check-circle" style="margin-right:8px;"></i>Task trimis cu succes!';
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    };

    setTimeout(() => { overlay.querySelector('#_taskTitle')?.focus(); }, 60);
}

// ── Helpers UI ────────────────────────────────────────────────────────
function statCard(icon, label, value, color, bg, subtitle) {
    return `
    <div style="background:white;padding:20px;border-radius:14px;border-left:4px solid ${color};
        box-shadow:0 2px 8px rgba(0,0,0,0.05);display:flex;align-items:center;gap:16px;">
        <div style="width:48px;height:48px;border-radius:12px;background:${bg};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
            <i class="fas ${icon}" style="color:${color};font-size:20px;"></i>
        </div>
        <div>
            <p style="margin:0;font-size:11px;color:#888;font-weight:700;text-transform:uppercase;">${label}</p>
            <p style="margin:2px 0;font-size:22px;font-weight:800;color:#222;">${value}</p>
            <p style="margin:0;font-size:11px;color:#aaa;">${subtitle}</p>
        </div>
    </div>`;
}
function miniCard(icon, label, value, color) {
    return `
    <div style="background:white;padding:12px 16px;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,0.05);display:flex;align-items:center;gap:12px;">
        <i class="fas ${icon}" style="color:${color};font-size:15px;width:20px;text-align:center;flex-shrink:0;"></i>
        <div>
            <p style="margin:0;font-size:10px;color:#999;text-transform:uppercase;">${label}</p>
            <p style="margin:0;font-size:17px;font-weight:700;color:#333;">${value}</p>
        </div>
    </div>`;
}
function emptyState(T) {
    return `<div style="text-align:center;padding:40px;color:#ccc;font-size:13px;">
        <i class="fas fa-calendar-times" style="font-size:36px;display:block;margin-bottom:12px;opacity:0.3;"></i>
        ${T('no_reservations','Nu sunt rezervări.')}
    </div>`;
}
function statusBg(s)     { return {confirmed:'#eafaf1',pending:'#fef9e7',cancelled:'#fdecea',checkedin:'#e8f4fd'}[s]||'#f5f5f5'; }
function statusColor(s) { return {confirmed:'#27ae60',pending:'#f39c12',cancelled:'#e74c3c',checkedin:'#3498db'}[s]||'#888'; }
function statusLabel(s, T) {
    return {
        confirmed: T('status_confirmed','Confirmat'),
        pending:   T('status_pending','În așteptare'),
        cancelled: T('status_cancelled','Anulat'),
        checkedin: T('status_checkedin','Cazat'),
    }[s] || s || '—';
}
function formatDateShort(d) {
    if (!d) return '—';
    const dt = new Date(d + (d.includes('T') ? '' : 'T00:00:00'));
    return isNaN(dt.getTime()) ? '—' : dt.toLocaleDateString('ro-RO',{day:'2-digit',month:'2-digit',year:'2-digit'});
}
function escHtml(str) {
    return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}