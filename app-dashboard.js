/**
 * app-dashboard.js (v5.1 — Rezervare sus + Task-uri)
 * Dashboard principal HESTIA
 */

export function renderDashboard(container, callback) {
    // ── Citim datele reale din store ──────────────────────────
    let rooms = [], reservations = [], departments = [], services = [];
    try {
        const s = window._hestiaStore || {};
        rooms        = Array.isArray(s.rooms) ? s.rooms : [];
        reservations = Array.isArray(s.reservations) ? s.reservations : [];
        departments  = Array.isArray(s.departments) ? s.departments : [];
        services     = Array.isArray(s.customServices) ? s.customServices : [];
    } catch (_) {
        console.warn('[Dashboard] Nu s-au putut încărca datele.');
    }

    // Funcție de verificare dacă o cameră este ocupată ASTĂZI
    const isRoomOccupied = (roomNum) => {
        return reservations.some(r => {
            if (!r) return false;
            if (r.status === 'cancelled') return false;
            if (String(r.roomNum) !== String(roomNum)) return false;

            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const ci = new Date(r.checkIn);
            const co = new Date(r.checkOut);
            if (isNaN(ci.getTime()) || isNaN(co.getTime())) return false;
            ci.setHours(0, 0, 0, 0);
            co.setHours(0, 0, 0, 0);

            // activ dacă azi ∈ [checkIn, checkOut)
            return ci <= today && co > today;
        });
    };

    // ── Calcul Statistici Sincronizate ───────────────────────
    const totalRooms = rooms.length;

    // Ocupate = numărul de camere unice care au o rezervare activă azi
    const occupiedSet = new Set();
    rooms.forEach(room => {
        if (!room || room.num == null) return;
        if (isRoomOccupied(room.num)) {
            occupiedSet.add(String(room.num));
        }
    });

    const occupied     = occupiedSet.size;
    const available    = Math.max(totalRooms - occupied, 0);
    const occupancyPct = totalRooms > 0 ? Math.round((occupied / totalRooms) * 100) : 0;

    // Venituri: suma prețurilor pentru toate rezervările active azi
    const revenueNumber = reservations
        .filter(r => isActiveToday(r))
        .reduce((sum, r) => sum + (Number(r.totalPrice) || 0), 0);
    const revenue = revenueNumber.toLocaleString('ro-RO');

    const checkInsAzi  = reservations.filter(r => isCheckInToday(r)).length;
    const checkOutsAzi = reservations.filter(r => isCheckOutToday(r)).length;

    // Rezervări ordonate după număr cameră (crescător) și check-in
    const recentRes = [...reservations].sort((a, b) => {
        const ra = Number(a.roomNum) || 0;
        const rb = Number(b.roomNum) || 0;
        if (ra !== rb) return ra - rb;

        const ai = new Date(a.checkIn || a.createdAt || 0).getTime();
        const bi = new Date(b.checkIn || b.createdAt || 0).getTime();
        return ai - bi;
    });

    container.innerHTML = `
    <div style="padding:0; animation: fadeIn 0.4s ease-out;">

        <div style="display:flex; justify-content:flex-end; gap:10px; margin-bottom:18px;">
            <button
                type="button"
                onclick="window.openNewReservationModal && window.openNewReservationModal()"
                style="padding:10px 18px;background:linear-gradient(135deg,#27ae60,#1e8449);
                    color:white;border:none;border-radius:999px;cursor:pointer;
                    font-weight:700;font-size:13px;display:flex;align-items:center;gap:8px;
                    box-shadow:0 3px 10px rgba(39,174,96,0.35);">
                <i class="fas fa-plus-circle"></i>
                Rezervare nouă
            </button>

            <button
                type="button"
                onclick="window._hestiaOpenTaskModal && window._hestiaOpenTaskModal()"
                style="padding:10px 18px;background:linear-gradient(135deg,#8e5a2b,#5c3a1a);
                    color:white;border:none;border-radius:999px;cursor:pointer;
                    font-weight:700;font-size:13px;display:flex;align-items:center;gap:8px;
                    box-shadow:0 3px 10px rgba(140,98,56,0.35);">
                <i class="fas fa-tasks"></i>
                Task nou
            </button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:20px;">
            ${statCard('fa-door-open',    'Total Camere',  totalRooms,         '#008080', '#e6f4f4', 'Configurate în sistem')}
            ${statCard('fa-bed',           'Ocupate Azi',   occupied,           '#e74c3c', '#fdecea', occupancyPct + '% grad ocupare')}
            ${statCard('fa-check-circle', 'Disponibile',   available,          '#27ae60', '#eafaf1', 'Gata de check-in')}
            ${statCard('fa-coins',        'Venituri (active)',  revenue + ' RON',  '#f39c12', '#fef9e7', 'Calculat din preț total')}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:20px;">
            ${miniCard('fa-sign-in-alt',   'Check-in azi',    checkInsAzi,  '#3498db')}
            ${miniCard('fa-sign-out-alt',  'Check-out azi',   checkOutsAzi, '#9b59b6')}
            ${miniCard('fa-sitemap',       'Departamente',    departments.length, '#008080')}
            ${miniCard('fa-concierge-bell','Servicii active', services.length, '#e67e22')}
        </div>

        <div style="background:white;border-radius:12px;padding:20px;margin-bottom:20px; box-shadow:0 1px 4px rgba(0,0,0,0.07);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <span style="font-weight:600;color:#333;font-size:15px;">Grad de ocupare hotel</span>
                <span style="font-weight:700;color:#008080;font-size:20px;">${occupancyPct}%</span>
            </div>
            <div style="background:#f0f0f0;border-radius:8px;height:12px;overflow:hidden;">
                <div style="height:100%;width:${occupancyPct}%; background:linear-gradient(90deg,#27ae60,#008080); transition:width 1s ease;"></div>
            </div>
        </div>

        <div style="background:white;border-radius:12px;padding:20px;margin-bottom:20px; box-shadow:0 1px 4px rgba(0,0,0,0.07);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                <h3 style="color:#008080;margin:0;font-size:16px;font-weight:600;">
                    <i class="fas fa-history" style="margin-right:8px;"></i>Ultimile rezervări
                </h3>
                <span style="font-size:12px; color:#888;">Click pe date pentru a edita • butoane pentru modificare/ștergere</span>
            </div>
            <div style="max-height:350px; overflow-y:auto; border:1px solid #f0f0f0; border-radius:8px;">
                ${recentRes.length > 0 ? renderTable(recentRes) : emptyState()}
            </div>
        </div>

    </div>`;

    // expunem funcția pentru Task nou (modal)
    window._hestiaOpenTaskModal = () => openTaskModal(departments);

    if (typeof callback === 'function') callback();
}

// ── Functie Randare Tabel Editabil ──────────────────────────
function renderTable(list) {
    const rows = list.slice(0, 50).map(r => `
        <tr
            style="border-bottom:1px solid #f5f5f5; transition:background 0.2s;"
            title="Click pe câmpurile rezervării pentru a o edita"
            onmouseenter="this.style.background='#f0f9f9'"
            onmouseleave="this.style.background=''"
        >
            <td
                style="padding:12px 14px; font-weight:600; color:#333; cursor:pointer;"
                onclick="window._hestiaEditRes && window._hestiaEditRes('${r.id}')"
            >
                ${escHtml(r.guestName || 'Fără nume')}
            </td>

            <td
                style="padding:12px 14px; cursor:pointer;"
                onclick="window._hestiaEditRes && window._hestiaEditRes('${r.id}')"
            >
                <span style="background:#00808015; color:#008080; padding:4px 8px; border-radius:6px; font-weight:700; font-size:12px;">
                    Cam. ${escHtml(String(r.roomNum || '?'))}
                </span>
            </td>

            <td
                style="padding:12px 14px; color:#666; font-size:13px; cursor:pointer;"
                onclick="window._hestiaEditRes && window._hestiaEditRes('${r.id}')"
            >
                ${formatDate(r.checkIn)}
            </td>

            <td
                style="padding:12px 14px; color:#666; font-size:13px; cursor:pointer;"
                onclick="window._hestiaEditRes && window._hestiaEditRes('${r.id}')"
            >
                ${formatDate(r.checkOut)}
            </td>

            <td style="padding:12px 14px; text-align:right; white-space:nowrap;">
                <span
                    style="padding:4px 10px; border-radius:20px; font-size:11px; font-weight:700;
                           background:${statusBg(r.status)}; color:${statusColor(r.status)};
                           cursor:pointer; margin-right:8px;"
                    onclick="window._hestiaEditRes && window._hestiaEditRes('${r.id}')"
                >
                    ${statusLabel(r.status)}
                </span>

                <button
                    type="button"
                    onclick="event.stopPropagation(); window._hestiaEditRes && window._hestiaEditRes('${r.id}')"
                    style="border:none; background:#f0f9f9; color:#008080; padding:4px 8px;
                           border-radius:6px; font-size:11px; font-weight:600; cursor:pointer; margin-right:6px;"
                >
                    <i class="fas fa-pen" style="margin-right:4px;"></i>Modifică
                </button>

                <button
                    type="button"
                    onclick="event.stopPropagation(); window._hestiaDeleteRes && window._hestiaDeleteRes('${r.id}')"
                    style="border:none; background:#fdecea; color:#e74c3c; padding:4px 8px;
                           border-radius:6px; font-size:11px; font-weight:600; cursor:pointer;"
                >
                    <i class="fas fa-trash" style="margin-right:4px;"></i>Șterge
                </button>
            </td>
        </tr>`).join('');

    return `
    <table style="width:100%; border-collapse:collapse;">
        <thead style="background:#fcfcfc; position:sticky; top:0; z-index:5;">
            <tr style="border-bottom:2px solid #eee;">
                <th style="padding:12px 14px; text-align:left; font-size:11px; color:#888; text-transform:uppercase;">Oaspete</th>
                <th style="padding:12px 14px; text-align:left; font-size:11px; color:#888; text-transform:uppercase;">Cameră</th>
                <th style="padding:12px 14px; text-align:left; font-size:11px; color:#888; text-transform:uppercase;">In</th>
                <th style="padding:12px 14px; text-align:left; font-size:11px; color:#888; text-transform:uppercase;">Out</th>
                <th style="padding:12px 14px; text-align:right; font-size:11px; color:#888; text-transform:uppercase;">Status / Acțiuni</th>
            </tr>
        </thead>
        <tbody>${rows}</tbody>
    </table>`;
}

// ── Helpers UI ─────────────────────────────────────────────

function statCard(icon, label, value, color, bg, subtitle) {
    return `
    <div style="background:white; padding:20px; border-radius:14px; border-left:4px solid ${color};
        box-shadow:0 2px 8px rgba(0,0,0,0.05); display:flex; align-items:center; gap:16px;">
        <div style="width:48px; height:48px; border-radius:12px; background:${bg}; display:flex; align-items:center; justify-content:center;">
            <i class="fas ${icon}" style="color:${color}; font-size:20px;"></i>
        </div>
        <div>
            <p style="margin:0; font-size:11px; color:#888; font-weight:700; text-transform:uppercase;">${label}</p>
            <p style="margin:2px 0; font-size:22px; font-weight:800; color:#222;">${value}</p>
            <p style="margin:0; font-size:11px; color:#aaa;">${subtitle}</p>
        </div>
    </div>`;
}

function miniCard(icon, label, value, color) {
    return `
    <div style="background:white; padding:12px 16px; border-radius:12px; box-shadow:0 1px 3px rgba(0,0,0,0.05); display:flex; align-items:center; gap:12px;">
        <i class="fas ${icon}" style="color:${color}; font-size:14px; width:20px; text-align:center;"></i>
        <div>
            <p style="margin:0; font-size:10px; color:#999; text-transform:uppercase;">${label}</p>
            <p style="margin:0; font-size:16px; font-weight:700; color:#333;">${value}</p>
        </div>
    </div>`;
}

// ── Logica Date ─────────────────────────────────────────────

function isActiveToday(r) {
    if (!r || !r.checkIn || !r.checkOut || r.status === 'cancelled') return false;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const ci = new Date(r.checkIn); ci.setHours(0, 0, 0, 0);
    const co = new Date(r.checkOut); co.setHours(0, 0, 0, 0);
    if (isNaN(ci.getTime()) || isNaN(co.getTime())) return false;
    return ci <= today && co > today;
}

function isCheckInToday(r) {
    if (!r || !r.checkIn || r.status === 'cancelled') return false;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const ci = new Date(r.checkIn); ci.setHours(0, 0, 0, 0);
    if (isNaN(ci.getTime())) return false;
    return ci.getTime() === today.getTime();
}

function isCheckOutToday(r) {
    if (!r || !r.checkOut || r.status === 'cancelled') return false;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const co = new Date(r.checkOut); co.setHours(0, 0, 0, 0);
    if (isNaN(co.getTime())) return false;
    return co.getTime() === today.getTime();
}

function formatDate(d) {
    if (!d) return '—';
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return '—';
    return dt.toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit' });
}

function escHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function statusBg(s) {
    const map = { confirmed: '#eafaf1', pending: '#fef9e7', cancelled: '#fdecea', checkedin: '#e8f4fd' };
    return map[s] || '#f5f5f5';
}
function statusColor(s) {
    const map = { confirmed: '#27ae60', pending: '#f39c12', cancelled: '#e74c3c', checkedin: '#3498db' };
    return map[s] || '#888';
}
function statusLabel(s) {
    const map = { confirmed: 'Confirmat', pending: 'În așteptare', cancelled: 'Anulat', checkedin: 'Cazat' };
    return map[s] || s || 'Necunoscut';
}

function emptyState() {
    return `<div style="text-align:center; padding:40px; color:#ccc; font-size:13px;">Nu sunt rezervări recente.</div>`;
}

/* ── Modal Task Nou ───────────────────────────────────────── */

function openTaskModal(departments) {
    const overlay = document.createElement('div');
    overlay.className = 'hestia-modal-overlay'; // clasă pentru identificare ușoară la click
    overlay.style.cssText = `
        position:fixed;inset:0;background:rgba(0,0,0,0.55);
        display:flex;align-items:center;justify-content:center;
        z-index:9999;padding:16px;box-sizing:border-box;
    `;

    // Închidere la click în exterior pentru Task Modal
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.remove();
    });

    const deptOptions = departments.map(d =>
        `<option value="${d.id}">${escHtml(d.label)}</option>`
    ).join('');

    overlay.innerHTML = `
      <div style="background:white;border-radius:16px;max-width:520px;width:100%;
                  padding:22px 22px 18px;position:relative;box-shadow:0 18px 50px rgba(0,0,0,0.35);">
        <button type="button"
            style="position:absolute;right:14px;top:10px;border:none;background:none;
                   font-size:22px;color:#aaa;cursor:pointer;line-height:1;"
            onclick="this.closest('div').parentElement.remove()">
          &times;
        </button>

        <h3 style="margin:0 0 12px 0;color:#8e5a2b;font-size:18px;">
          <i class="fas fa-tasks" style="margin-right:6px;"></i>Task nou
        </h3>

        <label style="display:block;font-size:11px;font-weight:700;color:#666;margin-top:6px;margin-bottom:4px;">
          Titlu task
        </label>
        <input id="taskTitle" type="text"
            style="width:100%;padding:9px 10px;border-radius:8px;border:1px solid #ddd;font-size:13px;box-sizing:border-box;"
            placeholder="ex: Curățenie urgentă la camera 205">

        <div style="display:flex;gap:10px;margin-top:10px;">
          <div style="flex:1;">
            <label style="display:block;font-size:11px;font-weight:700;color:#666;margin-bottom:4px;">
              Departament trimițător
            </label>
            <select id="taskFrom"
                style="width:100%;padding:9px 10px;border-radius:8px;border:1px solid #ddd;font-size:13px;box-sizing:border-box;">
              <option value="">Selectează...</option>
              ${deptOptions}
            </select>
          </div>
          <div style="flex:1;">
            <label style="display:block;font-size:11px;font-weight:700;color:#666;margin-bottom:4px;">
              Departament destinatar
            </label>
            <select id="taskTo"
                style="width:100%;padding:9px 10px;border-radius:8px;border:1px solid #ddd;font-size:13px;box-sizing:border-box;">
              <option value="">Selectează...</option>
              ${deptOptions}
            </select>
          </div>
        </div>

        <label style="display:block;font-size:11px;font-weight:700;color:#666;margin-top:10px;margin-bottom:4px;">
          Detalii task
        </label>
        <textarea id="taskDetails"
            style="width:100%;min-height:80px;padding:9px 10px;border-radius:8px;border:1px solid #ddd;
                   font-size:13px;box-sizing:border-box;resize:vertical;"
            placeholder="Descrieți clar ce trebuie făcut, unde și până când."></textarea>

        <label style="display:block;font-size:11px;font-weight:700;color:#666;margin-top:10px;margin-bottom:4px;">
          Prioritate
        </label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <label style="font-size:12px;display:flex;align-items:center;gap:4px;cursor:pointer;
                        padding:4px 8px;border-radius:999px;border:1px solid #e74c3c33;background:#fdecea;">
            <input type="radio" name="taskPriority" value="urgent" style="accent-color:#e74c3c;" checked>
            <span style="color:#e74c3c;font-weight:600;">Urgent</span>
          </label>
          <label style="font-size:12px;display:flex;align-items:center;gap:4px;cursor:pointer;
                        padding:4px 8px;border-radius:999px;border:1px solid #f39c1233;background:#fef9e7;">
            <input type="radio" name="taskPriority" value="normal" style="accent-color:#f39c12;">
            <span style="color:#f39c12;font-weight:600;">Normal</span>
          </label>
          <label style="font-size:12px;display:flex;align-items:center;gap:4px;cursor:pointer;
                        padding:4px 8px;border-radius:999px;border:1px solid #95a5a633;background:#f4f6f6;">
            <input type="radio" name="taskPriority" value="low" style="accent-color:#95a5a6;">
            <span style="color:#7f8c8d;font-weight:600;">Scăzută</span>
          </label>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">
          <button type="button"
              onclick="this.closest('div').parentElement.remove()"
              style="padding:8px 14px;border-radius:999px;border:1px solid #ddd;
                     background:white;font-size:12px;cursor:pointer;">
            Anulează
          </button>
          <button type="button" id="taskSaveBtn"
              style="padding:8px 16px;border-radius:999px;border:none;
                     background:linear-gradient(135deg,#8e5a2b,#5c3a1a);
                     color:white;font-size:12px;font-weight:700;cursor:pointer;">
            <i class="fas fa-save" style="margin-right:4px;"></i>Salvează task
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const saveBtn = overlay.querySelector('#taskSaveBtn');
    saveBtn.onclick = () => {
        const title   = overlay.querySelector('#taskTitle').value.trim();
        const from    = overlay.querySelector('#taskFrom').value;
        const to      = overlay.querySelector('#taskTo').value;
        const details = overlay.querySelector('#taskDetails').value.trim();
        const prEl    = overlay.querySelector('input[name="taskPriority"]:checked');
        const priority = prEl ? prEl.value : 'normal';

        if (!title || !from || !to) {
            alert('Completează titlul și selectează departamentele trimițător și destinatar.');
            return;
        }

        const task = {
            id: Date.now().toString(),
            title,
            fromDeptId: from,
            toDeptId: to,
            details,
            priority, // urgent / normal / low
            status: 'open',
            createdAt: new Date().toISOString()
        };

        if (typeof window._hestiaCreateTask === 'function') {
            window._hestiaCreateTask(task);
        } else {
            console.log('[TASK nou]', task);
        }

        overlay.remove();
    };
}

// ── Listener Global pentru Pop-up-uri Externe ─────────────────
// Rezervarea nouă și Editarea sunt apelate global. 
// Acest listener detectează click-ul pe fundalul lor întunecat.
document.addEventListener('mousedown', (e) => {
    // Verificăm dacă elementul apăsat are stil de "overlay" (de obicei fundal negru transparent)
    // Majoritatea modalelor din sistem folosesc un div care acoperă tot ecranul
    const isOverlay = e.target.style && 
                     (e.target.style.position === 'fixed' || e.target.style.position === 'absolute') && 
                     (e.target.style.backgroundColor?.includes('rgba(0, 0, 0') || e.target.style.background?.includes('rgba(0, 0, 0'));
    
    if (isOverlay) {
        // Dacă e un div de fundal, îl eliminăm din DOM
        e.target.remove();
    }
});