import { rooms, hotelServices, formatDateRO } from './config.js';
import { t } from './i18n.js'; // Importăm funcția de traducere

export function renderDashboard(container) {
    container.innerHTML = rooms.map((r, i) => `
        <tr>
            <td><strong>${r.num}</strong> <br><small>${r.type}</small></td>
            <td>${r.guest || '-'}</td>
            <td style="color:${r.status === 'Disponibil' || r.status === 'Available' ? '#2d6a4f' : '#ae2012'}; font-weight:bold;">
                ${t(r.status.toLowerCase())} ${r.checkOut ? `<br><small>${t('until')} ${formatDateRO(r.checkOut)}</small>` : ''}
            </td>
            <td>${r.price}</td>
        </tr>
    `).join('');
}

export function renderServicesModule(container) {
    let html = `<h3>${t('services_config')}</h3>`;
    const occupied = rooms.filter(r => r.status === 'Ocupat' || r.status === 'Occupied');
    
    if (occupied.length === 0) {
        html += `<p>${t('no_guests_for_services')}</p>`;
    }

    occupied.forEach(room => {
        const idx = rooms.indexOf(room);
        html += `
            <div style="border: 1px solid #ddd; padding: 15px; margin-bottom: 10px; border-radius: 8px;">
                <strong>${t('room')} ${room.num} - ${room.guest}</strong>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px;">
                    ${hotelServices.map(s => `
                        <div style="display:flex; align-items:center; gap:10px; background:#f4f4f4; padding:5px; border-radius:5px;">
                            <input type="checkbox" class="svc-check" data-idx="${idx}" value="${s.name}" ${(room.services || []).includes(s.name) ? 'checked' : ''}>
                            <span>${t(s.name.toLowerCase().replace(/\s+/g, '_'))}</span>
                            <input type="number" class="svc-price" data-idx="${idx}" data-service="${s.name}" 
                                   value="${(room.servicePrices && room.servicePrices[s.name]) || ''}" 
                                   placeholder="${t('price')}" style="width:60px;">
                            <small>RON/${t(s.unit)}</small>
                        </div>
                    `).join('')}
                </div>
            </div>`;
    });
    container.innerHTML = html;
}

export function renderRoomsList(container) {
    container.innerHTML = `
        <h3>${t('manage_rooms')}</h3>
        <table class="hestia-table">
            <thead>
                <tr>
                    <th>${t('number_short')}</th>
                    <th>${t('type')}</th>
                    <th>${t('price_per_night')}</th>
                    <th>${t('actions')}</th>
                </tr>
            </thead>
            <tbody>
                ${rooms.map(r => `
                    <tr>
                        <td>${r.num}</td>
                        <td>${t(r.type.toLowerCase().replace(/\s+/g, '_'))}</td>
                        <td>${r.price}</td>
                        <td>
                            <button class="btn-primary" title="${t('edit_room_details')}">
                                ${t('edit')}
                            </button>
                        </td>
                    </tr>`).join('')}
            </tbody>
        </table>`;
}

export function renderScheduleModule(container, scheduleData = []) {
    let html = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
            <h3 style="margin:0;">${t('services_schedule')}</h3>
            <input type="date" id="schedule-date-picker" class="btn-primary" 
                   value="${new Date().toISOString().split('T')[0]}" 
                   title="${t('select_date')}"
                   style="background: white; color: #111; border: 1px solid #087f8c; padding: 5px 10px;">
        </div>
        
        <div class="schedule-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
            <div>
                <h4><i class="fas fa-list"></i> ${t('chronological_list')}</h4>
                <div id="schedule-list">
                    ${scheduleData.length === 0 ? `<div class="alert-info">${t('no_scheduled_services')}</div>` : 
                        scheduleData.map((item, idx) => `
                        <div class="service-card" 
                             style="border-left: 5px solid #087f8c; background: #fff; padding: 10px; margin-bottom: 10px; border-radius: 4px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); cursor:pointer;" 
                             title="${t('click_to_edit')}"
                             onclick="editService(${idx})">
                            <div style="display:flex; justify-content:space-between;">
                                <strong>${item.time} - ${t(item.serviceName.toLowerCase().replace(/\s+/g, '_'))}</strong>
                                <span>${item.price} RON</span>
                            </div>
                            <small>${t('room')} ${item.roomNum} • ${item.guestName}</small>
                            <div style="margin-top:5px; font-style: italic; color: #666;">
                                ${item.details || t('no_extra_details')}
                            </div>
                        </div>
                    `).join('')}
                    <button class="btn-primary" style="width:100%; margin-top:10px;" title="${t('add_new_service_tooltip')}">
                        + ${t('add_new_service')}
                    </button>
                </div>
            </div>

            <div>
                <h4><i class="fas fa-clock"></i> ${t('timeline_hours')}</h4>
                <div class="timeline-container" style="max-height: 500px; overflow-y: auto; border: 1px solid #eee; padding: 10px; border-radius: 8px;">
                    ${Array.from({ length: 24 }, (_, i) => {
                        const hour = i.toString().padStart(2, '0') + ':00';
                        const servicesInHour = scheduleData.filter(s => s.time.startsWith(i.toString().padStart(2, '0')));
                        
                        return `
                            <div class="timeline-slot" style="display:flex; border-bottom: 1px solid #f0f0f0; min-height: 40px; align-items: center;">
                                <div style="width: 50px; font-weight: bold; color: #087f8c;">${hour}</div>
                                <div style="flex-grow: 1; padding-left: 10px;">
                                    ${servicesInHour.map(s => `
                                        <span style="background: #e0f2f1; padding: 2px 8px; border-radius: 10px; font-size: 0.8em; margin-right: 5px; border: 1px solid #087f8c;"
                                              title="${t('service')}: ${s.serviceName}">
                                            ${t(s.serviceName.toLowerCase().replace(/\s+/g, '_'))} (${t('rm')} ${s.roomNum})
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