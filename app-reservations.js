/**
 * app-reservations.js (v5 — Fix decalaj date DST)
 *
 * CAUZA DECALAJULUI: new Date('2024-05-05') parsează ca UTC midnight,
 * care în timezone-uri cu offset pozitiv (ex: România UTC+3) devine
 * ora 03:00 pe 5 mai — corect. DAR când adăugăm zile cu
 * timestamp + i * 86400000, la schimbarea orei de vară (DST)
 * o zi are 23h sau 25h, nu 24h, ceea ce decalează data.
 *
 * SOLUȚIA: Toate operațiile pe date folosesc getFullYear/getMonth/getDate
 * local, nu timestamps. Funcțiile _parseLocal, _addDays, _compareDates
 * operează exclusiv cu componente locale.
 */

// ── Expunere globală ──────────────────────────────────────────
(function initGlobalHandlers() {
    window.openNewReservationModal     = () => _openNewReservationModal_impl();
    window._openNewReservationFromDrag = (rn, ci, co) => _openFromDrag_impl(rn, ci, co);
    window._hestiaEditRes              = (id) => _editRes_impl(id);
    window._hestiaDeleteRes            = (id) => _deleteRes_impl(id);
})();

function _openNewReservationModal_impl() {
    const n = new Date();
    const t = new Date(); t.setDate(t.getDate() + 1);
    openResModal(null, null, _fmtLocal(n), _fmtLocal(t));
}
function _openFromDrag_impl(roomNum, ci, co) {
    openResModal(null, roomNum,
        ci instanceof Date ? _fmtLocal(ci) : ci,
        co instanceof Date ? _fmtLocal(co) : co
    );
}
function _editRes_impl(id) {
    const res = ((window._hestiaStore || {}).reservations || []).find(r => r.id === id);
    if (res) openResModal(res, null, null, null);
}
function _deleteRes_impl(id) {
    const s   = window._hestiaStore || {};
    const res = (s.reservations || []).find(r => r.id === id);
    if (!res || !confirm(`Ștergeți rezervarea pentru "${res.guestName}"?`)) return;
    s.reservations = s.reservations.filter(r => r.id !== id);
    window._hestiaStore = s;
    if (typeof window._hestiaSaveStore        === 'function') window._hestiaSaveStore(s);
    if (typeof window._hestiaRefreshDashboard === 'function') window._hestiaRefreshDashboard();
    const tlC = document.getElementById('dynamicContent');
    if (tlC && tlC.querySelector('#tl-root')) renderTimeline(tlC, null);
}

// ══════════════════════════════════════════════════════════════
// HELPERS DATE — fără DST
// ══════════════════════════════════════════════════════════════

/** Formatează o dată ca YYYY-MM-DD local (nu UTC). */
function _fmtLocal(d) {
    const Y = d.getFullYear();
    const M = String(d.getMonth() + 1).padStart(2, '0');
    const D = String(d.getDate()).padStart(2, '0');
    return `${Y}-${M}-${D}`;
}

/**
 * Parsează YYYY-MM-DD ca dată locală.
 * new Date('2024-05-05') → UTC midnight → greșit în timezone-uri cu offset.
 * new Date(2024, 4, 5) → local midnight → corect.
 */
function _parseLocal(str) {
    if (!str) return null;
    const p = str.split('-');
    if (p.length !== 3) return null;
    return new Date(parseInt(p[0]), parseInt(p[1]) - 1, parseInt(p[2]), 0, 0, 0, 0);
}

/** Resetează ora la 00:00:00.000 LOCAL. */
function _startOfDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

/**
 * Adaugă N zile LOCAL (fără DST drift).
 * new Date(y, m, d + n) gestionează automat trecerea lunii/anului
 * și nu e afectat de ora de vară.
 */
function _addDays(d, n) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 0, 0, 0, 0);
}

/**
 * Compară NUMAI an/lună/zi. Returnează <0, 0, sau >0.
 * Nu folosește timestamps pentru a evita DST.
 */
function _cmpDate(a, b) {
    const ay = a.getFullYear(), am = a.getMonth(), ad = a.getDate();
    const by = b.getFullYear(), bm = b.getMonth(), bd = b.getDate();
    if (ay !== by) return ay - by;
    if (am !== bm) return am - bm;
    return ad - bd;
}

// ══════════════════════════════════════════════════════════════
// RENDER TIMELINE
// ══════════════════════════════════════════════════════════════
export function renderTimeline(container, callback, startDateParam = null) {
    if (typeof container._tlCleanup === 'function') {
        container._tlCleanup();
        delete container._tlCleanup;
    }

    let rooms = [], reservations = [];
    try {
        const s = window._hestiaStore || {};
        rooms        = Array.isArray(s.rooms)        ? s.rooms        : [];
        reservations = Array.isArray(s.reservations) ? s.reservations : [];
    } catch (_) {}

    if (rooms.length === 0) {
        container.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;
            justify-content:center;padding:80px 20px;text-align:center;">
            <i class="fas fa-bed" style="font-size:56px;margin-bottom:20px;color:#cce8e8;"></i>
            <h3 style="color:#888;margin:0 0 12px 0;">Nu există camere configurate</h3>
            <button onclick="window._hestiaRouter&&window._hestiaRouter('settings')"
                style="padding:12px 28px;background:linear-gradient(135deg,#008080,#005f5f);
                color:white;border:none;border-radius:10px;cursor:pointer;font-weight:700;font-size:14px;">
                <i class="fas fa-cog"></i> Mergi la Setări
            </button>
        </div>`;
        if (typeof callback === 'function') callback();
        return;
    }

    // Dată de start — LOCAL
    let baseDate;
    if (startDateParam) {
        if (startDateParam instanceof Date) {
            baseDate = _startOfDay(startDateParam);
        } else {
            baseDate = _parseLocal(startDateParam) || _startOfDay(new Date());
        }
    } else {
        baseDate = _startOfDay(new Date());
    }

    const today = _startOfDay(new Date());

    const DAYS   = 45;
    const COL_W  = 44;
    const ROW_H  = 52;
    const ROOM_W = 155;

    const DAY_S  = ['Du','Lu','Ma','Mi','Jo','Vi','Sâ'];
    const DAY_F  = ['Duminică','Luni','Marți','Miercuri','Joi','Vineri','Sâmbătă'];
    const MON_S  = ['Ian','Feb','Mar','Apr','Mai','Iun','Iul','Aug','Sep','Oct','Nov','Dec'];
    const MON_F  = ['Ianuarie','Februarie','Martie','Aprilie','Mai','Iunie',
                    'Iulie','August','Septembrie','Octombrie','Noiembrie','Decembrie'];

    // Array de date LOCAL — fără DST
    const dates = Array.from({ length: DAYS }, (_, i) => _addDays(baseDate, i));

    const resMap = _buildResMap(reservations, rooms, dates);

    let isDragging = false, selStart = null, selEnd = null, scrollIv = null;
    const stopScroll  = () => { if (scrollIv) { clearInterval(scrollIv); scrollIv = null; } };
    const startScroll = (dir, el) => {
        stopScroll();
        scrollIv = setInterval(() => { el.scrollLeft += dir === 'right' ? 18 : -18; }, 20);
    };

    // ── Header luni ───────────────────────────────────────────
    let monthHdr = `<th style="width:${ROOM_W}px;min-width:${ROOM_W}px;
        position:sticky;left:0;z-index:31;background:#e0f0f0;
        border-right:2px solid #c0dede;border-bottom:1px solid #c8e6e6;
        padding:8px 14px;font-size:11px;font-weight:800;color:#008080;
        text-transform:uppercase;letter-spacing:0.8px;">CAMERĂ</th>`;
    let mi = 0;
    while (mi < dates.length) {
        const d = dates[mi];
        let span = 1;
        while (mi + span < dates.length &&
               dates[mi + span].getMonth()    === d.getMonth() &&
               dates[mi + span].getFullYear() === d.getFullYear()) span++;
        monthHdr += `<th colspan="${span}" style="text-align:left;padding:6px 8px;
            font-size:12px;font-weight:800;color:#008080;background:#e8f5f5;
            border-right:2px solid #c0dede;border-bottom:1px solid #c8e6e6;white-space:nowrap;">
            ${MON_F[d.getMonth()]} ${d.getFullYear()}
        </th>`;
        mi += span;
    }

    // ── Header zile ───────────────────────────────────────────
    const dayHdr = dates.map((d, idx) => {
        const isWE    = d.getDay() === 0 || d.getDay() === 6;
        const isTod   = _cmpDate(d, today) === 0;
        const isFirst = d.getDate() === 1 && idx > 0;
        const bg      = isTod ? '#c8eee8' : isWE ? '#fff4f0' : '#f8fcfc';
        const bdrL    = isFirst ? '2px solid #008080' : '1px solid #e0eded';

        const numStyle = isTod
            ? 'background:#008080;color:white;border-radius:50%;width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;font-size:15px;font-weight:900;'
            : `font-size:14px;font-weight:700;color:${isWE ? '#c0392b' : '#222'};`;

        return `<th style="width:${COL_W}px;min-width:${COL_W}px;
            background:${bg};border-left:${bdrL};border-bottom:2px solid #c8e6e6;
            padding:4px 2px;text-align:center;vertical-align:middle;">
            <div style="font-size:10px;font-weight:700;line-height:1.2;margin-bottom:2px;
                color:${isTod ? '#008080' : isWE ? '#d35400' : '#666'};">
                ${DAY_S[d.getDay()]}
            </div>
            <div style="${numStyle}">${d.getDate()}</div>
        </th>`;
    }).join('');

    // ── Rânduri camere ────────────────────────────────────────
    const sortedRooms = [...rooms].sort((a, b) =>
        String(a.num).localeCompare(String(b.num), undefined, { numeric: true })
    );

    const rows = sortedRooms.map((room, ri) => {
        const cells = dates.map((d, di) => {
            const res    = (resMap[String(room.num)] || []).find(r => r.dayIndex === di);
            const isWE   = d.getDay() === 0 || d.getDay() === 6;
            const isTod  = _cmpDate(d, today) === 0;
            const isFirst = d.getDate() === 1 && di > 0;
            const cellBg  = isTod ? '#e8faf6' : isWE ? '#fff8f5' : ri % 2 === 0 ? '#fafcfc' : '#fff';
            const bdrL    = isFirst ? '2px solid #008080' : '1px solid #e8f0f0';

            if (res) {
                const col = _resColor(res.status);
                const isS = res.isStart, isE = res.isEnd;
                const br  = isS && isE ? '6px' : isS ? '6px 0 0 6px' : isE ? '0 6px 6px 0' : '0';
                const ml  = isS ? '3px' : '0';
                const mr  = isE ? '3px' : '0';
                const tip = [
                    `👤 ${res.guestName}`,
                    `📅 ${_fmtShort(res.checkIn)} → ${_fmtShort(res.checkOut)}`,
                    res.phone ? `📞 ${res.phone}` : '',
                    res.email ? `✉️ ${res.email}`  : '',
                    `🔖 ${_statusLbl(res.status)}`,
                ].filter(Boolean).join('\n');

                return `<td style="height:${ROW_H}px;padding:0;
                    background:${cellBg};border-left:${bdrL};
                    border-bottom:1px solid #edf4f4;position:relative;overflow:visible;">
                    <div class="tl-bar" data-res-id="${_ea(res.id)}"
                        style="position:absolute;top:7px;bottom:7px;
                        left:${ml};right:${mr};background:${col};border-radius:${br};
                        display:flex;align-items:center;padding:0 7px;overflow:hidden;
                        cursor:pointer;box-shadow:0 2px 8px ${col}44;z-index:2;">
                        ${isS ? `<span style="color:white;font-size:11px;font-weight:700;
                            white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                            ${_eh(res.guestName || '')}
                        </span>` : ''}
                        <div class="tl-tip">${_eh(tip)}</div>
                    </div>
                </td>`;
            }

            return `<td class="tl-empty"
                data-room="${_ea(String(room.num))}"
                data-date="${_fmtLocal(d)}"
                data-index="${di}"
                style="height:${ROW_H}px;background:${cellBg};
                border-left:${bdrL};border-bottom:1px solid #edf4f4;cursor:cell;"
                title="${DAY_F[d.getDay()]}, ${d.getDate()} ${MON_S[d.getMonth()]} — Camera ${room.num}">
            </td>`;
        }).join('');

        const rowBg = ri % 2 === 0 ? '#f2fafa' : '#fff';
        return `<tr>
            <td style="padding:0 14px;height:${ROW_H}px;position:sticky;left:0;z-index:10;
                background:${rowBg};border-right:2px solid #c0dede;border-bottom:1px solid #edf4f4;
                white-space:nowrap;">
                <div style="display:flex;align-items:center;gap:10px;">
                    <div style="width:34px;height:34px;border-radius:9px;
                        background:linear-gradient(135deg,#008080,#005f5f);flex-shrink:0;
                        display:flex;align-items:center;justify-content:center;
                        color:white;font-size:12px;font-weight:800;">
                        ${_eh(String(room.num))}
                    </div>
                    <div>
                        <div style="font-size:12px;font-weight:700;color:#1a3a3a;">
                            ${_eh(room.type || 'Cameră')}
                        </div>
                        <div style="font-size:10px;color:#6a9a9a;">
                            ${room.adults || 2}+${room.children || 0} pers · ${room.price || 0} RON
                        </div>
                    </div>
                </div>
            </td>
            ${cells}
        </tr>`;
    }).join('');

    // ── HTML ──────────────────────────────────────────────────
    container.innerHTML = `
    <style>
        #tl-root * { box-sizing:border-box; }
        #tl-root { user-select:none; }
        .tl-empty { transition:background 0.08s; }
        .tl-empty:hover { background:rgba(0,128,128,0.10) !important; }
        .tl-empty.tl-sel  { background:rgba(39,174,96,0.20) !important; }
        .tl-empty.tl-edge { background:rgba(39,174,96,0.42) !important; }
        .tl-bar { transition:filter 0.15s; }
        .tl-bar:hover { filter:brightness(1.08); z-index:10 !important; }
        .tl-tip {
            display:none; position:absolute;
            bottom:calc(100% + 10px); left:50%; transform:translateX(-50%);
            background:#1a2e2e; color:white;
            padding:10px 14px; border-radius:10px;
            font-size:12px; line-height:1.65;
            z-index:9999; pointer-events:none;
            box-shadow:0 8px 28px rgba(0,0,0,0.28);
            white-space:pre; min-width:180px; text-align:left;
        }
        .tl-bar:hover .tl-tip { display:block; }
        #tl-scroll { scrollbar-width:thin; scrollbar-color:#b2d4d4 transparent; }
        #tl-scroll::-webkit-scrollbar { height:8px; width:6px; }
        #tl-scroll::-webkit-scrollbar-thumb { background:#b2d4d4; border-radius:6px; }
        .tl-btn {
            padding:8px 16px; border-radius:9px; cursor:pointer;
            border:1.5px solid #c8e6e6; background:white; color:#008080;
            font-size:12px; font-weight:700; font-family:inherit;
            display:flex; align-items:center; gap:6px; transition:all 0.18s;
        }
        .tl-btn:hover { background:#008080; color:white; border-color:#008080; }
        .tl-btn.primary {
            background:linear-gradient(135deg,#27ae60,#1e8449);
            color:white; border:none; box-shadow:0 4px 12px rgba(39,174,96,0.3);
        }
        .tl-btn.primary:hover { filter:brightness(1.08); background:linear-gradient(135deg,#27ae60,#1e8449); }
    </style>

    <div id="tl-root">

        <!-- Toolbar -->
        <div style="display:flex;justify-content:space-between;align-items:center;
            margin-bottom:18px;gap:12px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
                <h2 style="margin:0;color:#008080;font-size:20px;font-weight:800;">
                    <i class="fas fa-calendar-alt"></i> Timeline Rezervări
                </h2>
                <div style="display:flex;align-items:center;gap:6px;background:#f0f8f8;
                    padding:6px 12px;border-radius:10px;border:1.5px solid #d0ecec;">
                    <i class="fas fa-calendar-day" style="color:#008080;font-size:11px;"></i>
                    <input type="date" id="tl-jump" value="${_fmtLocal(baseDate)}"
                        style="border:none;background:transparent;font-size:13px;color:#008080;
                        font-weight:600;outline:none;cursor:pointer;font-family:inherit;">
                </div>
                <button id="tl-today" class="tl-btn" style="padding:7px 12px;font-size:11px;">
                    <i class="fas fa-crosshairs"></i> Astăzi
                </button>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button id="tl-prev" class="tl-btn">
                    <i class="fas fa-chevron-left"></i> −15 zile
                </button>
                <button id="tl-next" class="tl-btn">
                    +15 zile <i class="fas fa-chevron-right"></i>
                </button>
                <button id="tl-new" class="tl-btn primary">
                    <i class="fas fa-plus-circle"></i> Rezervare Nouă
                </button>
            </div>
        </div>

        <!-- Legendă -->
        <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;
            margin-bottom:14px;padding:10px 16px;
            background:#f8fcfc;border-radius:10px;border:1.5px solid #e0eded;">
            ${[['#27ae60','Confirmat'],['#3498db','Cazat'],['#f39c12','Așteptare'],['#e74c3c','Anulat']]
                .map(([c,l]) => `<div style="display:flex;align-items:center;gap:6px;">
                    <div style="width:12px;height:12px;border-radius:3px;background:${c};flex-shrink:0;"></div>
                    <span style="font-size:12px;font-weight:600;color:#4a6060;">${l}</span>
                </div>`).join('')}
            <span style="margin-left:auto;font-size:11px;color:#aaa;
                display:flex;align-items:center;gap:5px;">
                <i class="fas fa-hand-pointer"></i>
                Trage pe calendar · Click pe rezervare pentru editare
            </span>
        </div>

        <!-- Tabel -->
        <div style="background:white;border-radius:14px;border:1.5px solid #d8eaea;
            box-shadow:0 4px 24px rgba(0,128,128,0.08);overflow:hidden;">
            <div id="tl-scroll" style="overflow:auto;max-height:calc(100vh - 285px);">
                <table style="border-collapse:collapse;table-layout:fixed;min-width:100%;">
                    <thead style="position:sticky;top:0;z-index:20;">
                        <tr>${monthHdr}</tr>
                        <tr>
                            <th style="width:${ROOM_W}px;min-width:${ROOM_W}px;
                                position:sticky;left:0;z-index:31;background:#e8f5f5;
                                border-right:2px solid #c0dede;border-bottom:2px solid #c8e6e6;
                                padding:6px 14px;"></th>
                            ${dayHdr}
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        </div>

        <div style="margin-top:10px;display:flex;justify-content:space-between;
            font-size:11px;color:#9ab;padding:0 2px;">
            <span>${rooms.length} camere · ${DAYS} zile afișate</span>
            <span>${reservations.filter(r => r.status !== 'cancelled').length} rezervări active</span>
        </div>
    </div>`;

    // ── Scroll la azi ─────────────────────────────────────────
    const scrollEl = container.querySelector('#tl-scroll');
    const todayIdx = dates.findIndex(d => _cmpDate(d, today) === 0);
    if (todayIdx >= 0 && scrollEl) {
        setTimeout(() => { scrollEl.scrollLeft = Math.max(0, (todayIdx - 2) * COL_W); }, 60);
    }

    // ── Drag & Drop ───────────────────────────────────────────
    const cells = container.querySelectorAll('.tl-empty');

    cells.forEach(cell => {
        cell.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return;
            isDragging = true;
            selStart   = { room: cell.dataset.room, index: +cell.dataset.index };
            selEnd     = { ...selStart };
            _hilite(cells, selStart, selEnd);
        });
        cell.addEventListener('mouseenter', (e) => {
            if (!isDragging || cell.dataset.room !== selStart.room) return;
            selEnd = { room: cell.dataset.room, index: +cell.dataset.index };
            _hilite(cells, selStart, selEnd);
            if (scrollEl) {
                const rect = scrollEl.getBoundingClientRect();
                if      (e.clientX > rect.right - 80)          startScroll('right', scrollEl);
                else if (e.clientX < rect.left + ROOM_W + 20)  startScroll('left',  scrollEl);
                else stopScroll();
            }
        });
    });

    const onUp = () => {
        if (!isDragging) return;
        isDragging = false;
        stopScroll();
        if (!selStart) return;

        const si = Math.min(selStart.index, selEnd.index);
        const ei = Math.max(selStart.index, selEnd.index);

        // FIX DST: _addDays local, nu timestamp + 86400000
        const ciStr = _fmtLocal(dates[si]);
        const coStr = _fmtLocal(_addDays(dates[ei], 1)); // check-out = ziua DUPĂ ultima

        _clearHilite(cells);
        openResModal(null, selStart.room, ciStr, coStr);
    };
    document.addEventListener('mouseup', onUp);

    // ── Butoane ───────────────────────────────────────────────
    container.querySelector('#tl-jump').addEventListener('change', e =>
        renderTimeline(container, callback, e.target.value));
    container.querySelector('#tl-today').addEventListener('click', () =>
        renderTimeline(container, callback, null));
    container.querySelector('#tl-prev').addEventListener('click', () =>
        renderTimeline(container, callback, _fmtLocal(_addDays(baseDate, -15))));
    container.querySelector('#tl-next').addEventListener('click', () =>
        renderTimeline(container, callback, _fmtLocal(_addDays(baseDate, 15))));
    container.querySelector('#tl-new').addEventListener('click', () => {
        _openNewReservationModal_impl();
    });

    container.querySelectorAll('.tl-bar').forEach(bar => {
        bar.addEventListener('click', (e) => {
            e.stopPropagation();
            const res = reservations.find(r => r.id === bar.dataset.resId);
            if (res) openResModal(res, null, null, null);
        });
    });

    container._tlCleanup = () => {
        document.removeEventListener('mouseup', onUp);
        stopScroll();
    };

    if (typeof callback === 'function') callback();
}

// ══════════════════════════════════════════════════════════════
// _buildResMap — FIX DST: comparăm date locale
// ══════════════════════════════════════════════════════════════
function _buildResMap(reservations, rooms, dates) {
    const map = {};
    rooms.forEach(r => { map[String(r.num)] = []; });

    reservations.forEach(res => {
        if (!res.checkIn || !res.checkOut) return;

        // Parsăm LOCAL — nu new Date('YYYY-MM-DD') care e UTC
        const ci = _parseLocal(res.checkIn);
        const co = _parseLocal(res.checkOut);
        if (!ci || !co) return;

        const key = String(res.roomNum || res.room || '');
        if (!map[key]) return;

        // Ultima noapte = ziua anterioară check-out-ului
        const lastNight = _addDays(co, -1);

        dates.forEach((d, di) => {
            // Ziua e activă dacă: ci <= d < co (adică d >= ci AND d < co)
            if (_cmpDate(d, ci) >= 0 && _cmpDate(d, co) < 0) {
                map[key].push({
                    id:        res.id,
                    dayIndex:  di,
                    isStart:   _cmpDate(d, ci) === 0,
                    isEnd:     _cmpDate(d, lastNight) === 0,
                    guestName: res.guestName || '',
                    phone:     res.phone     || '',
                    email:     res.email     || '',
                    status:    res.status    || 'confirmed',
                    checkIn:   res.checkIn,
                    checkOut:  res.checkOut,
                });
            }
        });
    });

    return map;
}

// ══════════════════════════════════════════════════════════════
// MODAL REZERVARE
// ══════════════════════════════════════════════════════════════
function openResModal(existingRes, prefillRoom, prefillCi, prefillCo) {
    document.querySelectorAll('#_resModalOverlay').forEach(el => el.remove());

    const isEdit = !!existingRes;
    const s      = window._hestiaStore || {};
    const rooms  = Array.isArray(s.rooms) ? s.rooms : [];

    const overlay = document.createElement('div');
    overlay.id = '_resModalOverlay';
    overlay.style.cssText = `
        position:fixed;inset:0;background:rgba(0,0,0,0.55);
        display:flex;align-items:center;justify-content:center;
        z-index:9999;padding:16px;box-sizing:border-box;`;
    overlay.addEventListener('mousedown', e => { if (e.target === overlay) overlay.remove(); });

    const prefRoom = isEdit ? String(existingRes.roomNum || '') : String(prefillRoom || '');
    const roomOpts = rooms
        .sort((a,b) => String(a.num).localeCompare(String(b.num), undefined, {numeric:true}))
        .map(r => `<option value="${r.num}" ${String(r.num) === prefRoom ? 'selected' : ''}>
            ${r.num}${r.type ? ' — ' + r.type : ''}
        </option>`).join('');

    const STATUS_OPTS = [
        {v:'confirmed', l:'✅ Confirmat'},
        {v:'pending',   l:'⏳ În așteptare'},
        {v:'checkedin', l:'🏨 Cazat'},
        {v:'cancelled', l:'❌ Anulat'},
    ];

    overlay.innerHTML = `
    <div style="background:white;border-radius:20px;max-width:580px;width:100%;
        box-shadow:0 24px 64px rgba(0,0,0,0.28);max-height:92vh;overflow:hidden;
        display:flex;flex-direction:column;animation:rsFadeIn 0.22s ease;">
    <style>
        @keyframes rsFadeIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        ._ri{width:100%;padding:10px 14px;border:1.5px solid #e0eded;border-radius:10px;
            font-size:13px;color:#1a3a3a;outline:none;transition:border-color 0.2s;
            background:#fcfdfd;font-family:inherit;box-sizing:border-box;}
        ._ri:focus{border-color:#008080;}
        ._rl{display:block;font-size:11px;font-weight:700;color:#4a6060;
            text-transform:uppercase;letter-spacing:0.4px;margin-bottom:5px;}
    </style>

        <div style="background:linear-gradient(135deg,#008080,#005f5f);color:white;
            padding:20px 24px;border-radius:20px 20px 0 0;flex-shrink:0;
            display:flex;align-items:center;justify-content:space-between;">
            <span style="font-weight:800;font-size:16px;display:flex;align-items:center;gap:10px;">
                <i class="fas fa-${isEdit ? 'edit' : 'plus-circle'}"></i>
                ${isEdit ? 'Editează Rezervare' : 'Rezervare Nouă'}
            </span>
            <button id="_resCl" style="border:none;background:rgba(255,255,255,0.15);
                color:white;width:34px;height:34px;border-radius:50%;
                font-size:20px;cursor:pointer;display:flex;align-items:center;justify-content:center;">
                &times;
            </button>
        </div>

        <div style="overflow-y:auto;padding:24px;flex:1;">

            <div style="font-size:10px;font-weight:800;color:#008080;text-transform:uppercase;
                letter-spacing:0.8px;margin-bottom:12px;display:flex;align-items:center;gap:6px;">
                <i class="fas fa-user"></i> Date client
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:20px;">
                <div style="grid-column:1/-1;">
                    <label class="_rl">Nume complet *</label>
                    <input type="text" id="_resGuest" class="_ri"
                        value="${_ea(isEdit ? existingRes.guestName || '' : '')}"
                        placeholder="ex: Ion Popescu" autocomplete="name">
                </div>
                <div>
                    <label class="_rl">Email</label>
                    <input type="email" id="_resEmail" class="_ri"
                        value="${_ea(isEdit ? existingRes.email || '' : '')}"
                        placeholder="ion@gmail.com">
                </div>
                <div>
                    <label class="_rl">Telefon</label>
                    <input type="tel" id="_resPhone" class="_ri"
                        value="${_ea(isEdit ? existingRes.phone || '' : '')}"
                        placeholder="0722 123 456">
                </div>
                <div style="grid-column:1/-1;">
                    <label class="_rl">Adresă</label>
                    <input type="text" id="_resAddress" class="_ri"
                        value="${_ea(isEdit ? existingRes.address || '' : '')}"
                        placeholder="Str. Exemplu nr. 5, București">
                </div>
            </div>

            <div style="font-size:10px;font-weight:800;color:#008080;text-transform:uppercase;
                letter-spacing:0.8px;margin-bottom:12px;display:flex;align-items:center;gap:6px;">
                <i class="fas fa-bed"></i> Detalii rezervare
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:20px;">
                <div>
                    <label class="_rl">Cameră *</label>
                    <select id="_resRoom" class="_ri">
                        <option value="">— Selectează —</option>${roomOpts}
                    </select>
                </div>
                <div>
                    <label class="_rl">Status</label>
                    <select id="_resSt" class="_ri">
                        ${STATUS_OPTS.map(o =>
                            `<option value="${o.v}" ${isEdit && existingRes.status === o.v ? 'selected' : ''}>${o.l}</option>`
                        ).join('')}
                    </select>
                </div>
                <div>
                    <label class="_rl">Check-in *</label>
                    <input type="date" id="_resCi" class="_ri"
                        value="${isEdit ? existingRes.checkIn || '' : prefillCi || ''}">
                </div>
                <div>
                    <label class="_rl">Check-out *</label>
                    <input type="date" id="_resCo" class="_ri"
                        value="${isEdit ? existingRes.checkOut || '' : prefillCo || ''}">
                </div>
                <div>
                    <label class="_rl">Adulți</label>
                    <input type="number" id="_resAdults" class="_ri" min="1" max="20"
                        value="${isEdit ? existingRes.adults || 1 : 1}">
                </div>
                <div>
                    <label class="_rl">Copii</label>
                    <input type="number" id="_resKids" class="_ri" min="0" max="20"
                        value="${isEdit ? existingRes.kids || 0 : 0}">
                </div>
                <div style="grid-column:1/-1;">
                    <label class="_rl">Preț total (RON)</label>
                    <input type="number" id="_resPrice" class="_ri" min="0" step="0.01"
                        value="${isEdit ? existingRes.totalPrice || '' : ''}"
                        placeholder="ex: 450.00">
                </div>
            </div>

            <div style="margin-bottom:20px;">
                <label class="_rl">Observații / Cerințe speciale</label>
                <textarea id="_resNotes" class="_ri" rows="3" style="resize:vertical;"
                    placeholder="Preferințe cameră, alergii, ora sosirii, etc.">${isEdit ? _eh(existingRes.notes || '') : ''}</textarea>
            </div>

            <div id="_resErr" style="display:none;color:#c0392b;font-size:12px;
                padding:10px 14px;background:#fdecea;border-radius:8px;
                border-left:4px solid #e74c3c;margin-bottom:14px;">
                <i class="fas fa-exclamation-circle"></i>
                <span id="_resErrMsg"></span>
            </div>

            <div style="display:flex;gap:10px;flex-wrap:wrap;">
                ${isEdit ? `<button id="_resDelete"
                    style="padding:12px 18px;border:none;border-radius:10px;
                    background:#fdecea;color:#e74c3c;font-size:13px;font-weight:700;
                    cursor:pointer;display:flex;align-items:center;gap:6px;font-family:inherit;">
                    <i class="fas fa-trash"></i> Șterge
                </button>` : ''}
                <button id="_resCancel"
                    style="flex:1;padding:12px;border:1.5px solid #ddd;border-radius:10px;
                    background:white;color:#666;font-size:13px;cursor:pointer;font-family:inherit;">
                    Anulează
                </button>
                <button id="_resSave"
                    style="flex:2;padding:12px;border:none;border-radius:10px;
                    background:linear-gradient(135deg,#008080,#005f5f);color:white;
                    font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;
                    display:flex;align-items:center;justify-content:center;gap:8px;
                    box-shadow:0 4px 14px rgba(0,128,128,0.35);">
                    <i class="fas fa-${isEdit ? 'save' : 'check-circle'}"></i>
                    ${isEdit ? 'Salvează modificările' : 'Confirmă Rezervarea'}
                </button>
            </div>
        </div>
    </div>`;

    document.body.appendChild(overlay);
    setTimeout(() => overlay.querySelector('#_resGuest')?.focus(), 60);

    const showErr = msg => {
        overlay.querySelector('#_resErrMsg').textContent = msg;
        overlay.querySelector('#_resErr').style.display = 'block';
    };
    const hideErr = () => { overlay.querySelector('#_resErr').style.display = 'none'; };

    overlay.querySelector('#_resCl').onclick     = () => overlay.remove();
    overlay.querySelector('#_resCancel').onclick  = () => overlay.remove();
    const escH = e => { if (e.key === 'Escape') { overlay.remove(); document.removeEventListener('keydown', escH); } };
    document.addEventListener('keydown', escH);

    overlay.querySelector('#_resDelete')?.addEventListener('click', () => {
        if (!confirm(`Ștergeți rezervarea pentru "${existingRes.guestName}"?`)) return;
        const s = window._hestiaStore || {};
        s.reservations = (s.reservations || []).filter(r => r.id !== existingRes.id);
        window._hestiaStore = s;
        if (typeof window._hestiaSaveStore        === 'function') window._hestiaSaveStore(s);
        if (typeof window._hestiaRefreshDashboard === 'function') window._hestiaRefreshDashboard();
        overlay.remove();
        const tlC = document.getElementById('dynamicContent');
        if (tlC && tlC.querySelector('#tl-root')) renderTimeline(tlC, null);
    });

    overlay.querySelector('#_resSave').onclick = async () => {
        hideErr();
        const guestName  = overlay.querySelector('#_resGuest').value.trim();
        const roomNum    = overlay.querySelector('#_resRoom').value;
        const checkIn    = overlay.querySelector('#_resCi').value;
        const checkOut   = overlay.querySelector('#_resCo').value;
        const status     = overlay.querySelector('#_resSt').value;
        const email      = overlay.querySelector('#_resEmail').value.trim();
        const phone      = overlay.querySelector('#_resPhone').value.trim();
        const address    = overlay.querySelector('#_resAddress').value.trim();
        const notes      = overlay.querySelector('#_resNotes').value.trim();
        const adults     = parseInt(overlay.querySelector('#_resAdults').value)   || 1;
        const kids       = parseInt(overlay.querySelector('#_resKids').value)     || 0;
        const totalPrice = parseFloat(overlay.querySelector('#_resPrice').value)  || 0;

        if (!guestName)          { showErr('Introduceți numele clientului.'); return; }
        if (!roomNum)            { showErr('Selectați camera.'); return; }
        if (!checkIn)            { showErr('Selectați data de check-in.'); return; }
        if (!checkOut)           { showErr('Selectați data de check-out.'); return; }
        if (checkIn >= checkOut) { showErr('Check-out trebuie să fie după check-in.'); return; }

        const data = {
            id: isEdit
                ? existingRes.id
                : 'res_' + Date.now() + '_' + Math.random().toString(36).slice(2,7),
            guestName, email, phone, address, notes,
            roomNum, status, checkIn, checkOut,
            adults, kids, totalPrice,
            updatedAt: new Date().toISOString(),
            createdAt: isEdit
                ? (existingRes.createdAt || new Date().toISOString())
                : new Date().toISOString(),
        };

        const s = window._hestiaStore || {};
        if (!Array.isArray(s.reservations)) s.reservations = [];

        if (isEdit) {
            const idx = s.reservations.findIndex(r => r.id === existingRes.id);
            if (idx >= 0) s.reservations[idx] = data;
            else s.reservations.push(data);
        } else {
            s.reservations.push(data);
        }

        window._hestiaStore = s;
        if (typeof window._hestiaSaveStore        === 'function') window._hestiaSaveStore(s);
        if (typeof window._hestiaRefreshDashboard === 'function') window._hestiaRefreshDashboard();

        overlay.remove();
        const tlC = document.getElementById('dynamicContent');
        if (tlC && tlC.querySelector('#tl-root')) renderTimeline(tlC, null);
    };
}

// ── Helpers ───────────────────────────────────────────────────
function _resColor(s) {
    return {confirmed:'#27ae60',checkedin:'#3498db',pending:'#f39c12',cancelled:'#e74c3c'}[s] || '#27ae60';
}
function _statusLbl(s) {
    return {confirmed:'Confirmat',checkedin:'Cazat',pending:'În așteptare',cancelled:'Anulat'}[s] || s;
}
function _fmtShort(str) {
    if (!str) return '—';
    const d = _parseLocal(str);
    if (!d) return str;
    return `${d.getDate()} ${['Ian','Feb','Mar','Apr','Mai','Iun','Iul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()]}`;
}
function _eh(str) {
    return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function _ea(str) {
    return String(str || '').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function _hilite(cells, start, end) {
    const si = Math.min(start.index, end.index);
    const ei = Math.max(start.index, end.index);
    cells.forEach(c => {
        const idx = +c.dataset.index;
        const ok  = c.dataset.room === start.room && idx >= si && idx <= ei;
        c.classList.toggle('tl-sel',  ok);
        c.classList.toggle('tl-edge', ok && (idx === si || idx === ei));
    });
}
function _clearHilite(cells) {
    cells.forEach(c => { c.classList.remove('tl-sel', 'tl-edge'); });
}