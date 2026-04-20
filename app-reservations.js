/**
 * app-reservations.js
 * Timeline interactiv de rezervări HESTIA - Vizualizare 3 Luni cu Selecție prin Drag
 */

export function renderTimeline(container, callback) {
    let rooms = [], reservations = [];
    try {
        const s = window._hestiaStore || {};
        rooms = s.rooms || [];
        reservations = s.reservations || [];
    } catch (_) {}

    if (rooms.length === 0) {
        rooms = Array.from({ length: 15 }, (_, i) => ({
            num: 101 + i,
            type: i < 4 ? 'Suite' : i < 10 ? 'Double' : 'Single'
        }));
    }

    const today = startOfDay(new Date());
    const days  = 90;
    const dates = Array.from({ length: days }, (_, i) => {
        const d = new Date(today);
        d.setDate(d.getDate() + i);
        return d;
    });

    const dayNames = ['Du', 'Lu', 'Ma', 'Mi', 'Jo', 'Vi', 'Sâ'];
    const months   = ['Ian','Feb','Mar','Apr','Mai','Iun','Iul','Aug','Sep','Oct','Nov','Dec'];

    const colW = 50;
    const rowH = 60;

    const resMap = buildResMap(reservations, rooms, today, days);

    let isDragging = false;
    let selectionStart = null;
    let selectionEnd = null;

    // Verificare suprapunere
    function isPeriodOccupied(roomNum, checkIn, checkOut) {
        const start = new Date(checkIn).getTime();
        const end   = new Date(checkOut).getTime();
        
        return reservations.some(res => {
            const resRoom = res.roomNum || res.room;
            if (String(resRoom) !== String(roomNum)) return false;
            
            const resStart = new Date(res.checkIn).getTime();
            const resEnd   = new Date(res.checkOut).getTime();
            
            return start < resEnd && end > resStart;
        });
    }

    function openModal(roomNum, checkIn, checkOut, specialRequests = "") {
        if (roomNum && checkIn && checkOut) {
            if (isPeriodOccupied(roomNum, checkIn, checkOut)) {
                alert("Atenție: Există deja o rezervare pentru această cameră în intervalul selectat!");
                return;
            }
        }

        const fn = window._openReservationModal || window._openNewReservationFromDrag;
        if (typeof fn === 'function') {
            fn(roomNum, checkIn, checkOut, specialRequests);
        } else {
            showHestiaBookingModal(roomNum, checkIn, checkOut);
        }
    }

    container.innerHTML = `
    <style>
        .empty-cell.selecting { background: rgba(39,174,96,0.2) !important; }
        .empty-cell.selection-edge { background: rgba(39,174,96,0.4) !important; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .hestia-input-date { 
            width:100%; 
            padding:12px; 
            border:1px solid #ccc; 
            border-radius:8px; 
            font-family:inherit; 
            background:white; 
            color:#333; 
            font-size:14px; 
            box-sizing:border-box; 
            cursor: pointer;
        }
        .res-bar:hover::after {
            content: attr(data-tooltip);
            position: absolute;
            bottom: 110%;
            left: 50%;
            transform: translateX(-50%);
            background: #333;
            color: white;
            padding: 6px 10px;
            border-radius: 4px;
            white-space: pre-line;
            font-size: 11px;
            z-index: 100;
            max-width: 260px;
            text-align: left;
        }
    </style>
    <div style="padding:0; animation: fadeIn 0.3s ease-in-out; height: 100%; display: flex; flex-direction: column; user-select: none;">

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;flex-wrap:wrap;gap:12px;">
            <div>
                <h2 style="color:#008080;margin:0;font-size:22px;font-weight:700;">
                    <i class="fas fa-calendar-alt" style="margin-right:10px;"></i>Timeline 3 Luni
                </h2>
                <p style="margin:4px 0 0 0; font-size:13px; color:#666;">
                    <i class="fas fa-clock" style="margin-right:5px; font-size:11px;"></i>
                    Interval: ${formatFullDate(today)} – ${formatFullDate(dates[days-1])}
                </p>
            </div>

            <button id="btnNewRes"
                title="Creează o rezervare nouă manual"
                style="padding:12px 24px;background:linear-gradient(135deg,#27ae60,#1e8449);color:white;
                border:none;border-radius:10px;cursor:pointer;font-weight:700;font-size:14px;
                display:flex;align-items:center;gap:8px;box-shadow:0 4px 12px rgba(39,174,96,0.3);
                transition:all 0.2s ease;">
                <i class="fas fa-plus-circle"></i> Rezervare Nouă
            </button>
        </div>

        <div style="display:flex;gap:16px;margin-bottom:20px;padding:12px;background:#f8fafa;border-radius:10px;flex-wrap:wrap;border:1px solid #e0f0f0;">
            ${legend('#27ae60','Confirmat')}
            ${legend('#3498db','Check-in')}
            ${legend('#f39c12','În așteptare')}
            ${legend('#e74c3c','Anulat')}
            <div style="width:1px;background:#ddd;margin:0 8px;"></div>
            ${legend('#008080','Suite')}
            ${legend('#3498db','Double')}
            ${legend('#95a5a6','Single')}
        </div>

        <div style="background:white;border-radius:12px;border:1px solid #eee;box-shadow:0 4px 15px rgba(0,0,0,0.05);flex-grow:1;display:flex;flex-direction:column;max-height:70vh;">
            <div style="overflow:auto;position:relative;flex-grow:1;" id="timelineScrollContainer">
                <table id="timelineTable" style="border-collapse:collapse;min-width:100%;font-size:12px;table-layout:fixed;border-spacing:0;">
                    <thead style="position:sticky;top:0;z-index:20;">
                        <tr style="background:#f0f8f8;">
                            <th style="width:160px;padding:15px;text-align:left;color:#008080;font-weight:700;
                                border-right:2px solid #e0f0f0;border-bottom:1px solid #e0f0f0;
                                position:sticky;left:0;background:#f0f8f8;z-index:30;">
                                Cameră
                            </th>
                            ${dates.map((d, i) => {
                                const isWeekend  = d.getDay() === 0 || d.getDay() === 6;
                                const isToday    = d.getTime() === today.getTime();
                                const nextDay    = new Date(d);
                                nextDay.setDate(d.getDate() + 1);
                                const isMonthEnd = d.getMonth() !== nextDay.getMonth();

                                return `<th style="width:${colW}px;padding:8px 2px;text-align:center;
                                    border-left:1px solid #e0f0f0;border-bottom:1px solid #e0f0f0;
                                    background:${isToday ? '#e6f4f4' : isWeekend ? '#fdf2f2' : '#f0f8f8'};
                                    ${isMonthEnd ? 'border-right:3px solid #008080 !important;' : ''}">
                                    <div style="font-size:9px;color:${isToday ? '#008080' : isWeekend ? '#e74c3c' : '#888'};font-weight:700;">
                                        ${dayNames[d.getDay()]}
                                    </div>
                                    <div style="font-size:14px;font-weight:800;color:${isToday ? '#008080' : '#333'};">
                                        ${d.getDate()}
                                    </div>
                                    <div style="font-size:8px;color:${isMonthEnd ? '#008080' : '#aaa'};text-transform:uppercase;font-weight:${isMonthEnd ? '800' : '400'}">
                                        ${isMonthEnd || i === 0 || d.getDate() === 1 ? months[d.getMonth()] : ''}
                                    </div>
                                </th>`;
                            }).join('')}
                        </tr>
                    </thead>
                    <tbody>
                        ${rooms.map((room, ri) => {
                            const roomRes   = resMap[room.num] || [];
                            const typeColor = room.type === 'Suite' ? '#008080' : room.type === 'Double' ? '#3498db' : '#95a5a6';
                            return `
                            <tr style="background:${ri % 2 === 0 ? '#fafafa' : '#ffffff'};">
                                <td style="padding:10px 15px;border-right:2px solid #e0f0f0;border-bottom:1px solid #f0f0f0;
                                    position:sticky;left:0;background:inherit;z-index:10;box-shadow:2px 0 5px rgba(0,0,0,0.02);">
                                    <div style="display:flex;align-items:center;gap:8px;">
                                        <div style="width:32px;height:32px;border-radius:6px;background:${typeColor}15;
                                            display:flex;align-items:center;justify-content:center;
                                            color:${typeColor};font-weight:700;font-size:11px;">
                                            ${room.num}
                                        </div>
                                        <div>
                                            <div style="font-weight:700;color:#333;font-size:12px;">R${room.num}</div>
                                            <div style="font-size:9px;color:#888;">${room.type}</div>
                                        </div>
                                    </div>
                                </td>
                                ${dates.map((d, di) => {
                                    const res        = roomRes.find(r => r.dayIndex === di);
                                    const isToday    = d.getTime() === today.getTime();
                                    const cellBg     = isToday ? '#f0faf8' : 'transparent';
                                    const nextDay    = new Date(d);
                                    nextDay.setDate(d.getDate() + 1);
                                    const isMonthEnd = d.getMonth() !== nextDay.getMonth();
                                    const dateStr    = d.toISOString().slice(0, 10);

                                    const cellStyle = `padding:0;border-left:1px solid #f0f0f0;border-bottom:1px solid #f0f0f0;
                                        background:${cellBg};height:${rowH}px;position:relative;
                                        ${isMonthEnd ? 'border-right:3px solid #008080 !important;' : ''}`;

                                    if (res) {
                                        const fullRes = reservations.find(r => r.id === res.id);
                                        const tooltipLines = [];
                                        if (fullRes?.guestName) tooltipLines.push('Client: ' + fullRes.guestName);
                                        tooltipLines.push('Cameră: ' + room.num);
                                        tooltipLines.push('Perioadă: ' + formatDate(res.checkIn) + ' - ' + formatDate(res.checkOut));
                                        if (fullRes?.phone) tooltipLines.push('Telefon: ' + fullRes.phone);
                                        if (fullRes?.email) tooltipLines.push('Email: ' + fullRes.email);
                                        if (fullRes?.city || fullRes?.country) {
                                            tooltipLines.push('Adresă: ' + [fullRes.city, fullRes.country].filter(Boolean).join(', '));
                                        }
                                        tooltipLines.push('Status: ' + (fullRes?.status || 'confirmat'));
                                        const tooltip = tooltipLines.join('\\n');

                                        return `<td style="${cellStyle}">
                                            <div class="res-bar"
                                                data-res-id="${res.id}"
                                                data-tooltip="${tooltip.replace(/"/g, '&quot;')}"
                                                style="background:${resColor(res.status)};color:white;height:36px;
                                                display:flex;align-items:center;
                                                border-radius:${res.isStart ? '4px 0 0 4px' : res.isEnd ? '0 4px 4px 0' : '0'};
                                                margin-left:${res.isStart ? '2px' : '0'};margin-right:${res.isEnd ? '2px' : '0'};
                                                padding:0 4px;font-size:10px;font-weight:600;cursor:pointer;overflow:hidden;z-index:1;
                                                transition:all 0.2s;">
                                                ${res.isStart ? `<i class="fas fa-user" style="font-size:9px;margin-right:2px;"></i>` : ''}
                                            </div>
                                        </td>`;
                                    }

                                    return `<td style="${cellStyle};cursor:cell;"
                                        title="Cameră ${room.num} - ${formatDate(d)} | Click și trage pentru selecție"
                                        class="empty-cell"
                                        data-room="${room.num}"
                                        data-date="${dateStr}"
                                        data-index="${di}">
                                    </td>`;
                                }).join('')}
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>`;

    // Drag pentru selecție nouă
    const cells = container.querySelectorAll('.empty-cell');
    cells.forEach(cell => {
        cell.onmousedown = (e) => {
            isDragging = true;
            selectionStart = { room: cell.dataset.room, date: cell.dataset.date, index: parseInt(cell.dataset.index) };
            selectionEnd = selectionStart;
            highlightSelection();
        };
        cell.onmouseenter = () => {
            if (isDragging && cell.dataset.room === selectionStart.room) {
                selectionEnd = { room: cell.dataset.room, date: cell.dataset.date, index: parseInt(cell.dataset.index) };
                highlightSelection();
            }
        };
    });

    window.onmouseup = () => {
        if (isDragging) {
            isDragging = false;
            const startIdx = Math.min(selectionStart.index, selectionEnd.index);
            const endIdx   = Math.max(selectionStart.index, selectionEnd.index);
            const startDate = dates[startIdx].toISOString().slice(0, 10);
            const endDate   = new Date(dates[endIdx]);
            endDate.setDate(endDate.getDate() + 1);
            const endDateStr = endDate.toISOString().slice(0, 10);
            
            openModal(selectionStart.room, startDate, endDateStr);
            clearHighlight();
        }
    };

    function highlightSelection() {
        clearHighlight();
        const startIdx = Math.min(selectionStart.index, selectionEnd.index);
        const endIdx   = Math.max(selectionStart.index, selectionEnd.index);
        cells.forEach(c => {
            const idx = parseInt(c.dataset.index);
            if (c.dataset.room === selectionStart.room && idx >= startIdx && idx <= endIdx) {
                c.classList.add('selecting');
                if (idx === startIdx || idx === endIdx) c.classList.add('selection-edge');
            }
        });
    }

    function clearHighlight() {
        cells.forEach(c => { c.classList.remove('selecting', 'selection-edge'); });
    }

    // Click pe bară de rezervare -> deschide pop-up editare
    container.querySelectorAll('.res-bar').forEach(bar => {
        bar.addEventListener('click', (e) => {
            e.stopPropagation();
            const id = bar.getAttribute('data-res-id');
            if (window._hestiaEditRes && typeof window._hestiaEditRes === 'function') {
                window._hestiaEditRes(id);
            }
        });
    });

    document.getElementById('btnNewRes').onclick = () => openModal();

    if (typeof callback === 'function') callback();
}

function buildResMap(reservations, rooms, today, days) {
    const map = {};
    rooms.forEach(r => { map[r.num] = []; });
    reservations.forEach(res => {
        const ci = startOfDay(new Date(res.checkIn));
        const co = startOfDay(new Date(res.checkOut));
        const roomNum = res.roomNum || res.room;
        if (!map[roomNum]) return;

        for (let di = 0; di < days; di++) {
            const d = new Date(today);
            d.setDate(d.getDate() + di);
            if (d >= ci && d < co) {
                map[roomNum].push({
                    id: res.id,
                    dayIndex: di,
                    isStart: d.getTime() === ci.getTime(),
                    isEnd: d.getTime() === startOfDay(new Date(new Date(co).setDate(co.getDate() - 1))).getTime(),
                    guestName: res.guestName,
                    status: res.status || 'confirmed',
                    checkIn: res.checkIn,
                    checkOut: res.checkOut
                });
            }
        }
    });
    return map;
}

function legend(color, label) {
    return `<div style="display:flex;align-items:center;gap:6px;font-size:11px;color:#555;font-weight:600;">
        <span style="width:12px;height:12px;border-radius:3px;background:${color};"></span>
        ${label}
    </div>`;
}

function startOfDay(d) {
    const r = new Date(d);
    r.setHours(0, 0, 0, 0);
    return r;
}

function resColor(s) {
    const map = { confirmed:'#27ae60', checkedin:'#3498db', pending:'#f39c12', cancelled:'#e74c3c' };
    return map[s] || '#95a5a6';
}

function formatDate(d) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('ro-RO', { day:'2-digit', month:'short' });
}

function formatFullDate(d) {
    return d.toLocaleDateString('ro-RO', { day:'2-digit', month:'long', year:'numeric' });
}