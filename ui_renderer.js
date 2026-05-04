// ============================================================
// HESTIA HMS — ui_renderer.js (DINAMIC & SINCRONIZAT)
// ============================================================

import { store, formatDateRO, t } from './app-core.js'; 

/**
 * Randează panoul principal (Dashboard) folosind datele din Store
 */
export function renderDashboard(container) {
    if (!container) return;
    
    // Folosim camerele din store, nu din config static
    const roomsToRender = store.rooms || [];
    
    if (roomsToRender.length === 0) {
        container.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:20px;">${t('no_data_available') || 'Nu există camere configurate.'}</td></tr>`;
        return;
    }

    container.innerHTML = roomsToRender.map((r) => {
        const statusKey = (r.status || 'Available').toLowerCase();
        const typeKey = (r.type || 'standard').toLowerCase().replace(/\s+/g, '_');
        
        return `
            <tr>
                <td><strong>${r.num}</strong> <br><small>${t('room_type_' + typeKey) || r.type}</small></td>
                <td>${r.guest || '-'}</td>
                <td style="color:${statusKey === 'disponibil' || statusKey === 'available' ? '#2d6a4f' : '#ae2012'}; font-weight:bold;">
                    ${t(statusKey) || statusKey} 
                    ${r.checkOut ? `<br><small>${t('until') || 'până la'} ${formatDateRO(r.checkOut)}</small>` : ''}
                </td>
                <td>${r.price || 0} ${store.currency || 'RON'}</td>
            </tr>
        `;
    }).join('');
}

/**
 * Randează modulul de servicii pentru camerele ocupate
 */
export function renderServicesModule(container) {
    if (!container) return;
    
    let html = `<h3>${t('page_services_title') || 'Servicii Hotelier'}</h3>`;
    const rooms = store.rooms || [];
    const hotelServices = store.customServices || []; // Folosim serviciile personalizate din setări
    
    const occupied = rooms.filter(r => 
        r.status?.toLowerCase() === 'ocupat' || 
        r.status?.toLowerCase() === 'occupied'
    );
    
    if (occupied.length === 0) {
        html += `<p style="padding:10px; background:#f8f9fa; border-radius:5px;">${t('no_rooms_occupied') || 'Nicio cameră ocupată momentan.'}</p>`;
        container.innerHTML = html;
        return;
    }

    occupied.forEach(room => {
        const idx = rooms.indexOf(room);
        html += `
            <div style="border: 1px solid #ddd; padding: 15px; margin-bottom: 10px; border-radius: 8px; background: #fff;">
                <strong>${t('room') || 'Camera'} ${room.num} - ${room.guest || t('anonymous')}</strong>
                <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; margin-top: 10px;">
                    ${hotelServices.length > 0 ? hotelServices.map(s => `
                        <div style="display:flex; align-items:center; gap:10px; background:#f4f4f4; padding:8px; border-radius:5px;">
                            <input type="checkbox" class="svc-check" data-idx="${idx}" value="${s.name}" ${(room.services || []).includes(s.name) ? 'checked' : ''}>
                            <span style="flex-grow:1;">${s.name}</span>
                            <input type="number" class="svc-price" data-idx="${idx}" data-service="${s.name}" 
                                   value="${(room.servicePrices && room.servicePrices[s.name]) || s.price || ''}" 
                                   placeholder="${t('price') || 'Preț'}" style="width:60px; border:1px solid #ccc; border-radius:4px;">
                            <small>${store.currency || 'RON'}</small>
                        </div>
                    `).join('') : `<p><small>${t('no_services_defined') || 'Definiți servicii în setări.'}</small></p>`}
                </div>
            </div>`;
    });
    container.innerHTML = html;
}

/**
 * Randează lista de camere pentru administrare
 */
export function renderRoomsList(container) {
    if (!container) return;
    
    const rooms = store.rooms || [];
    
    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">
            <h3 style="margin:0;">${t('page_rooms_title') || 'Administrare Camere'}</h3>
        </div>
        <table class="hestia-table" style="width:100%; border-collapse: collapse;">
            <thead>
                <tr style="background:#f4f4f4; text-align:left;">
                    <th style="padding:10px;">${t('number_short') || 'Nr.'}</th>
                    <th style="padding:10px;">${t('type') || 'Tip'}</th>
                    <th style="padding:10px;">${t('price_per_night') || 'Preț/Noapte'}</th>
                    <th style="padding:10px;">${t('actions') || 'Acțiuni'}</th>
                </tr>
            </thead>
            <tbody>
                ${rooms.length > 0 ? rooms.map(r => `
                    <tr style="border-bottom:1px solid #eee;">
                        <td style="padding:10px;">${r.num}</td>
                        <td style="padding:10px;">${t('room_type_' + (r.type || 'standard').toLowerCase().replace(/\s+/g, '_')) || r.type}</td>
                        <td style="padding:10px;">${r.price || 0} ${store.currency || 'RON'}</td>
                        <td style="padding:10px;">
                            <button class="btn-primary" onclick="editRoom('${r.num}')" style="padding:5px 10px; cursor:pointer;" title="${t('click_details') || 'Editează'}">
                                <i class="fas fa-edit"></i> ${t('edit') || 'Editează'}
                            </button>
                        </td>
                    </tr>`).join('') : `<tr><td colspan="4" style="text-align:center; padding:20px;">${t('no_rooms_defined') || 'Nu există camere definite.'}</td></tr>`}
            </tbody>
        </table>`;
}

/**
 * Randează programările (Schedule)
 */
export function renderScheduleModule(container, scheduleData = []) {
    if (!container) return;
    
    // Dacă nu avem date externe, încercăm să le luăm din rezervările din store
    const displayData = scheduleData.length > 0 ? scheduleData : (store.reservations || []);

    let html = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
            <h3 style="margin:0;">${t('page_schedule_title') || 'Programări Servicii'}</h3>
            <input type="date" id="schedule-date-picker" class="btn-primary" 
                   value="${new Date().toISOString().split('T')[0]}" 
                   title="${t('pick_date') || 'Alege data'}"
                   style="background: white; color: #111; border: 1px solid #087f8c; padding: 5px 10px; border-radius:4px;">
        </div>
        
        <div class="schedule-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
            <div>
                <h4><i class="fas fa-list"></i> ${t('chronological_list') || 'Listă Cronologică'}</h4>
                <div id="schedule-list">
                    ${displayData.length === 0 ? `<div class="alert-info" style="padding:15px; background:#e1f5fe; border-radius:4px;">${t('no_schedule') || 'Nicio programare pentru această zi.'}</div>` : 
                        displayData.map((item, idx) => `
                        <div class="service-card" 
                             style="border-left: 5px solid #087f8c; background: #fff; padding: 10px; margin-bottom: 10px; border-radius: 4px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); cursor:pointer;" 
                             title="${t('click_details') || 'Detalii'}"
                             onclick="editService(${idx})">
                            <div style="display:flex; justify-content:space-between;">
                                <strong>${item.time || '--:--'} - ${item.serviceName || t('service')}</strong>
                                <span>${item.price || 0} ${store.currency || 'RON'}</span>
                            </div>
                            <small>${t('room') || 'Cam.'} ${item.roomNum || item.room} • ${item.guestName || item.guest}</small>
                            <div style="margin-top:5px; font-style: italic; color: #666; font-size:0.9em;">
                                ${item.details || item.notes || t('custom_note_hint') || 'Fără detalii suplimentare.'}
                            </div>
                        </div>
                    `).join('')}
                    <button class="btn-primary" style="width:100%; margin-top:10px; padding:10px; cursor:pointer; border-radius:6px;">
                        + ${t('btn_add_service') || 'Adaugă Serviciu'}
                    </button>
                </div>
            </div>

            <div>
                <h4><i class="fas fa-clock"></i> ${t('timeline_title') || 'Timeline'}</h4>
                <div class="timeline-container" style="max-height: 500px; overflow-y: auto; border: 1px solid #eee; padding: 10px; border-radius: 8px; background:#fafafa;">
                    ${Array.from({ length: 24 }, (_, i) => {
                        const hourStr = i.toString().padStart(2, '0');
                        const hourLabel = hourStr + ':00';
                        const servicesInHour = displayData.filter(s => (s.time || '').startsWith(hourStr));
                        
                        return `
                            <div class="timeline-slot" style="display:flex; border-bottom: 1px solid #f0f0f0; min-height: 45px; align-items: center;">
                                <div style="width: 60px; font-weight: bold; color: #087f8c; font-size:0.9em;">${hourLabel}</div>
                                <div style="flex-grow: 1; padding-left: 10px; display:flex; flex-wrap:wrap; gap:5px;">
                                    ${servicesInHour.map(s => `
                                        <span style="background: #e0f2f1; padding: 2px 8px; border-radius: 10px; font-size: 0.75em; border: 1px solid #087f8c; white-space: nowrap;">
                                            ${s.serviceName || 'Svc'} (${t('rm') || 'C'} ${s.roomNum || s.room})
                                        </span>
                                    `).join('')}
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        </div>
    `;
    
    container.innerHTML = html;
}