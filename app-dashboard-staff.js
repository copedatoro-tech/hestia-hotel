// ============================================================
// HESTIA HMS — app-dashboard-staff.js
// Dynamic Dashboard per Department/Role
// ============================================================

import {
    getCurrentSession,
    getAllDepartments,
    getDepartmentInfo
} from './app-staff-auth.js';

import {
    hasModuleAccess,
    canViewOtherDepartments,
    isSuperAdmin,
    isDepartmentAdmin,
    getPermissionReport
} from './app-permissions.js';

// ── Entry Point ─────────────────────────────────────────────
export function renderStaffDashboard(dynamicContent) {
    // Check permission
    if (!hasModuleAccess('dashboard')) {
        dynamicContent.innerHTML = `
            <div style="text-align:center;padding:60px 20px;color:#c0392b;">
                <i class="fas fa-lock" style="font-size:60px;margin-bottom:20px;display:block;"></i>
                <h3>Acces Interzis</h3>
                <p>Nu aveți permisiunea să accesați această pagină.</p>
            </div>`;
        return;
    }

    const session = getCurrentSession();

    let html = `
        <div style="margin-bottom:24px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
                <div>
                    <h2 style="color:#008080;margin:0;margin-bottom:6px;">
                        <i class="fas fa-chart-pie"></i> Dashboard
                    </h2>
                    <p style="color:#888;margin:0;font-size:13px;">Bine ai venit, <strong>${session.name}</strong>!</p>
                </div>
                <div style="text-align:right;">
                    <div style="background:${getDepartmentInfo(session.dept)?.color}22;color:${getDepartmentInfo(session.dept)?.color};padding:10px 16px;border-radius:10px;border:2px solid ${getDepartmentInfo(session.dept)?.color};">
                        <strong>${getDepartmentInfo(session.dept)?.label}</strong><br>
                        <small>${getRoleLabel(session.role)}</small>
                    </div>
                </div>
            </div>
        </div>`;

    // Route to appropriate dashboard
    if (session.dept === 'receptie') {
        html += renderReceptionDashboard();
    } else if (session.dept === 'camere') {
        html += renderHousekeepingDashboard();
    } else if (session.dept === 'bucatarie' || session.dept === 'restaurant') {
        html += renderKitchenRestaurantDashboard();
    } else if (session.dept === 'intretinere') {
        html += renderMaintenanceDashboard();
    } else if (session.dept === 'hr') {
        html += renderHRDashboard();
    } else if (session.dept === 'management') {
        html += renderManagementDashboard();
    } else {
        html += renderGenericDashboard();
    }

    dynamicContent.innerHTML = html;

    // Aplicăm logica de tooltips după randare
    setupTooltips();
}

// ══════════════════════════════════════════════════════════════
// RECEPTION DASHBOARD
// ══════════════════════════════════════════════════════════════
function renderReceptionDashboard() {
    const store = JSON.parse(localStorage.getItem('store') || '{}');
    const rooms = store.rooms || [];
    const reservations = store.reservations || [];
    const staff = getAllStaff();

    const occupiedRooms = rooms.filter(r => r.status === 'occupied').length;
    const availableRooms = rooms.filter(r => r.status === 'available').length;
    const todayCheckouts = reservations.filter(r => {
        const checkoutDate = new Date(r.checkOut);
        const today = new Date();
        return checkoutDate.toDateString() === today.toDateString();
    }).length;

    const allCheckouts = JSON.parse(localStorage.getItem('staffCheckouts') || '[]');
    const pendingCheckouts = allCheckouts.filter(co => co.status === 'pending').length;

    const allTasks = JSON.parse(localStorage.getItem('staffTasks') || '[]');
    const pendingTasks = allTasks.filter(t => t.status === 'pending').length;
    const inProgressTasks = allTasks.filter(t => t.status === 'in_progress').length;

    const allMessages = JSON.parse(localStorage.getItem('staffMessages') || '[]');
    const unreadMessages = allMessages.filter(m => 
        m.targetDept === 'receptie' && !m.read
    ).length;

    let html = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:24px;">
            <div class="kpi-card" style="background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Camere Ocupate</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${occupiedRooms}</h2>
                    </div>
                    <i class="fas fa-door-open" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#3498db 0%,#2980b9 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Camere Disponibile</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${availableRooms}</h2>
                    </div>
                    <i class="fas fa-check-circle" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#f39c12 0%,#e67e22 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Check-out Azi</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${todayCheckouts}</h2>
                    </div>
                    <i class="fas fa-sign-out-alt" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#c0392b 0%,#a93226 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Check-out Pending</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${pendingCheckouts}</h2>
                    </div>
                    <i class="fas fa-hourglass-half" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;margin-bottom:24px;">
            <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;">
                <h3 style="color:#008080;margin-bottom:16px;">
                    <i class="fas fa-tasks"></i> Task-uri (${pendingTasks + inProgressTasks})
                </h3>
                <div style="display:flex;flex-direction:column;gap:10px;">
                    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px;background:#f0f8f8;border-radius:8px;">
                        <span style="color:#666;">Pending</span>
                        <strong style="color:#f39c12;font-size:18px;">${pendingTasks}</strong>
                    </div>
                    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px;background:#f5f5f5;border-radius:8px;">
                        <span style="color:#666;">În Progres</span>
                        <strong style="color:#3498db;font-size:18px;">${inProgressTasks}</strong>
                    </div>
                </div>
                <button title="Vezi toate task-urile alocate receptiei" style="width:100%;padding:10px;margin-top:12px;background:var(--hestia-green);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:13px;">
                    <i class="fas fa-arrow-right"></i> Vezi Toate
                </button>
            </div>

            <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;">
                <h3 style="color:#008080;margin-bottom:16px;">
                    <i class="fas fa-comments"></i> Comunicare
                </h3>
                <div style="display:flex;align-items:center;justify-content:space-between;padding:15px;background:#f0f8f8;border-radius:8px;border-left:4px solid #008080;">
                    <div>
                        <small style="color:#888;display:block;margin-bottom:4px;">Mesaje Necitite</small>
                        <strong style="color:#008080;font-size:18px;">${unreadMessages}</strong>
                    </div>
                    <i class="fas fa-envelope" style="font-size:32px;opacity:0.3;"></i>
                </div>
                <button title="Deschide mesageria internă" style="width:100%;padding:10px;margin-top:12px;background:var(--hestia-green);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:13px;">
                    <i class="fas fa-arrow-right"></i> Deschide Chat
                </button>
            </div>
        </div>

        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;margin-bottom:24px;">
            <h3 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-calendar-day"></i> Activitate Astăzi
            </h3>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:12px;">
                <div style="background:#d5f4e6;border-left:4px solid #27ae60;padding:12px;border-radius:8px;">
                    <strong style="color:#27ae60;display:block;margin-bottom:4px;">Check-in Previzionali</strong>
                    <p style="margin:0;color:#155724;font-size:13px;">Verificare oaspeți noi și înregistrare camere</p>
                </div>
                <div style="background:#fff3cd;border-left:4px solid #f39c12;padding:12px;border-radius:8px;">
                    <strong style="color:#f39c12;display:block;margin-bottom:4px;">Check-out Previzionali</strong>
                    <p style="margin:0;color:#856404;font-size:13px;">${todayCheckouts} camere vor fi eliberate</p>
                </div>
                <div style="background:#d1ecf1;border-left:4px solid #0c5460;padding:12px;border-radius:8px;">
                    <strong style="color:#0c5460;display:block;margin-bottom:4px;">Task-uri Active</strong>
                    <p style="margin:0;color:#0c5460;font-size:13px;">${pendingTasks + inProgressTasks} task-uri în curs</p>
                </div>
            </div>
        </div>

        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;">
            <h3 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-users"></i> Status Personal (${staff.filter(s => s.active).length} Activi)
            </h3>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;">
                ${getAllDepartments().map(dept => {
                    const deptStaff = getStaffByDepartment(dept.id);
                    return `
                        <div style="background:white;border:2px solid ${dept.color};border-radius:8px;padding:12px;">
                            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
                                <i class="fas ${dept.icon}" style="color:${dept.color};font-size:16px;"></i>
                                <strong style="color:${dept.color};">${dept.label}</strong>
                            </div>
                            <div style="font-size:13px;color:#888;">
                                <div style="margin-bottom:4px;">👥 ${deptStaff.length} angajați</div>
                                <div>✅ ${deptStaff.filter(s => s.active).length} activi</div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>`;

    return html;
}

// ══════════════════════════════════════════════════════════════
// HOUSEKEEPING DASHBOARD
// ══════════════════════════════════════════════════════════════
function renderHousekeepingDashboard() {
    const store = JSON.parse(localStorage.getItem('store') || '{}');
    const rooms = store.rooms || [];
    const allTasks = JSON.parse(localStorage.getItem('staffTasks') || '[]');
    const session = getCurrentSession();

    const assignedRooms = rooms.length; 
    const cleanedRooms = rooms.filter(r => r.status === 'available').length;
    const occupiedRooms = rooms.filter(r => r.status === 'occupied').length;

    const myTasks = allTasks.filter(t => t.assignedDept === session.dept);
    const pendingTasks = myTasks.filter(t => t.status === 'pending').length;
    const inProgressTasks = myTasks.filter(t => t.status === 'in_progress').length;

    const allCheckouts = JSON.parse(localStorage.getItem('staffCheckouts') || '[]');
    const pendingCheckouts = allCheckouts.filter(co => co.status === 'pending').length;

    let html = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:24px;">
            <div class="kpi-card" style="background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Camere Curățate</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${cleanedRooms}/${assignedRooms}</h2>
                    </div>
                    <i class="fas fa-broom" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#3498db 0%,#2980b9 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Camere Ocupate</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${occupiedRooms}</h2>
                    </div>
                    <i class="fas fa-door-open" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#f39c12 0%,#e67e22 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Task-uri Pending</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${pendingTasks}</h2>
                    </div>
                    <i class="fas fa-tasks" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#9b59b6 0%,#8e44ad 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Check-out Pending</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${pendingCheckouts}</h2>
                    </div>
                    <i class="fas fa-hourglass-half" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>
        </div>

        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;margin-bottom:24px;">
            <h3 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-list-check"></i> Task-urile Mele (${pendingTasks + inProgressTasks})
            </h3>
            ${myTasks.length === 0 ? `
                <p style="color:#bbb;text-align:center;padding:20px;">Niciun task asignat.</p>
            ` : `
                <div style="display:flex;flex-direction:column;gap:10px;">
                    ${myTasks.slice(0, 5).map(task => `
                        <div style="background:${task.status === 'pending' ? '#fff3cd' : '#d1ecf1'};border-left:4px solid ${task.status === 'pending' ? '#f39c12' : '#0c5460'};padding:12px;border-radius:8px;display:flex;justify-content:space-between;align-items:center;">
                            <div>
                                <strong style="display:block;color:#333;">${task.title}</strong>
                                <small style="color:#888;">${task.description.substring(0, 50)}...</small>
                            </div>
                            <span style="background:${task.priority === 'urgent' ? '#f8d7da' : '#d1ecf1'};color:${task.priority === 'urgent' ? '#721c24' : '#0c5460'};padding:4px 8px;border-radius:4px;font-size:11px;font-weight:bold;">${task.priority}</span>
                        </div>
                    `).join('')}
                </div>
                <button title="Vezi lista completă de curățenie și mentenanță" style="width:100%;padding:10px;margin-top:12px;background:var(--hestia-green);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:13px;">
                    <i class="fas fa-arrow-right"></i> Vezi Toate Task-urile
                </button>
            `}
        </div>

        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;">
            <h3 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-door-open"></i> Status Camere
            </h3>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;">
                ${rooms.slice(0, 8).map(room => `
                    <div style="background:white;border:2px solid ${getRoomStatusColor(room.status)};border-radius:8px;padding:12px;text-align:center;">
                        <strong style="display:block;color:#008080;margin-bottom:6px;">Camera ${room.num}</strong>
                        <div style="background:${getRoomStatusColor(room.status)}22;color:${getRoomStatusColor(room.status)};padding:6px;border-radius:6px;font-size:12px;font-weight:bold;">
                            ${room.status === 'available' ? '✅ Liber' : room.status === 'occupied' ? '🔴 Ocupat' : '⚙️ Întreținere'}
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>`;

    return html;
}

// ══════════════════════════════════════════════════════════════
// KITCHEN/RESTAURANT DASHBOARD
// ══════════════════════════════════════════════════════════════
function renderKitchenRestaurantDashboard() {
    const allTasks = JSON.parse(localStorage.getItem('staffTasks') || '[]');
    const session = getCurrentSession();

    const myTasks = allTasks.filter(t => t.assignedDept === session.dept);
    const foodOrders = myTasks.filter(t => t.type === 'food_order');
    const pendingOrders = foodOrders.filter(t => t.status === 'pending').length;
    const completedToday = myTasks.filter(t => t.status === 'completed').length;

    let html = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:24px;">
            <div class="kpi-card" style="background:linear-gradient(135deg,#e74c3c 0%,#c0392b 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Comenzi Pending</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${pendingOrders}</h2>
                    </div>
                    <i class="fas fa-utensils" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Finalizate Astăzi</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${completedToday}</h2>
                    </div>
                    <i class="fas fa-check-circle" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#3498db 0%,#2980b9 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Total Task-uri</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${myTasks.length}</h2>
                    </div>
                    <i class="fas fa-tasks" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>
        </div>

        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;">
            <h3 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-list-check"></i> Comenzi Active
            </h3>
            ${foodOrders.filter(t => t.status !== 'completed').length === 0 ? `
                <p style="color:#bbb;text-align:center;padding:20px;">Nicio comandă activă.</p>
            ` : `
                <div style="display:flex;flex-direction:column;gap:10px;">
                    ${foodOrders.filter(t => t.status !== 'completed').slice(0, 5).map(task => `
                        <div style="background:#fff3cd;border-left:4px solid #f39c12;padding:12px;border-radius:8px;">
                            <strong style="display:block;color:#333;margin-bottom:4px;">${task.title}</strong>
                            <small style="color:#888;display:block;margin-bottom:8px;">${task.description}</small>
                            <div style="display:flex;justify-content:space-between;">
                                <span style="background:${task.priority === 'urgent' ? '#f8d7da' : '#d1ecf1'};color:${task.priority === 'urgent' ? '#721c24' : '#0c5460'};padding:4px 8px;border-radius:4px;font-size:11px;font-weight:bold;">${task.priority}</span>
                                <button title="Marchează comanda ca fiind gata de servire" style="background:var(--hestia-green);color:white;border:none;border-radius:4px;padding:4px 10px;cursor:pointer;font-size:11px;font-weight:bold;">✓ Gata</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `}
        </div>`;

    return html;
}

// ══════════════════════════════════════════════════════════════
// MAINTENANCE DASHBOARD
// ══════════════════════════════════════════════════════════════
function renderMaintenanceDashboard() {
    const allTasks = JSON.parse(localStorage.getItem('staffTasks') || '[]');
    const session = getCurrentSession();

    const myTasks = allTasks.filter(t => t.assignedDept === session.dept);
    const urgentTasks = myTasks.filter(t => t.priority === 'urgent' && t.status !== 'completed').length;
    const pendingTasks = myTasks.filter(t => t.status === 'pending').length;
    const inProgressTasks = myTasks.filter(t => t.status === 'in_progress').length;

    let html = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:24px;">
            <div class="kpi-card" style="background:linear-gradient(135deg,#c0392b 0%,#a93226 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Task-uri Urgente</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${urgentTasks}</h2>
                    </div>
                    <i class="fas fa-exclamation-triangle" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#f39c12 0%,#e67e22 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Pending</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${pendingTasks}</h2>
                    </div>
                    <i class="fas fa-clock" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#3498db 0%,#2980b9 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">În Progres</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${inProgressTasks}</h2>
                    </div>
                    <i class="fas fa-hammer" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>
        </div>

        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;">
            <h3 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-wrench"></i> Task-uri de Reparație
            </h3>
            ${myTasks.length === 0 ? `
                <p style="color:#bbb;text-align:center;padding:20px;">Nicio reparație asignată.</p>
            ` : `
                <div style="display:flex;flex-direction:column;gap:10px;">
                    ${myTasks.slice(0, 5).map(task => `
                        <div style="background:${task.priority === 'urgent' ? '#f8d7da' : task.status === 'pending' ? '#fff3cd' : '#d1ecf1'};border-left:4px solid ${task.priority === 'urgent' ? '#c0392b' : task.status === 'pending' ? '#f39c12' : '#0c5460'};padding:12px;border-radius:8px;">
                            <strong style="display:block;color:#333;margin-bottom:4px;">${task.title}</strong>
                            <small style="color:#666;display:block;margin-bottom:8px;">${task.description}</small>
                            <div style="display:flex;justify-content:space-between;align-items:center;">
                                <span style="font-size:11px;color:#888;">${task.createdAt ? new Date(task.createdAt).toLocaleDateString('ro-RO') : 'N/A'}</span>
                                <span style="background:${task.priority === 'urgent' ? '#c0392b' : '#f39c12'};color:white;padding:4px 8px;border-radius:4px;font-size:11px;font-weight:bold;">${task.priority}</span>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `}
        </div>`;

    return html;
}

// ══════════════════════════════════════════════════════════════
// HR DASHBOARD
// ══════════════════════════════════════════════════════════════
function renderHRDashboard() {
    const staff = getAllStaff();
    const activeStaff = staff.filter(s => s.active).length;
    const inactiveStaff = staff.filter(s => !s.active).length;
    const departments = getAllDepartments();

    let html = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:24px;">
            <div class="kpi-card" style="background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Angajați Activi</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${activeStaff}</h2>
                    </div>
                    <i class="fas fa-users" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#c0392b 0%,#a93226 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Inactivi</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${inactiveStaff}</h2>
                    </div>
                    <i class="fas fa-ban" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#3498db 0%,#2980b9 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Departamente</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${departments.length}</h2>
                    </div>
                    <i class="fas fa-building" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>
        </div>

        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;">
            <h3 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-chart-pie"></i> Distribuție Personal
            </h3>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;">
                ${departments.map(dept => {
                    const deptStaff = getStaffByDepartment(dept.id);
                    return `
                        <div style="background:white;border:2px solid ${dept.color};border-radius:8px;padding:14px;text-align:center;">
                            <i class="fas ${dept.icon}" style="color:${dept.color};font-size:24px;margin-bottom:8px;display:block;"></i>
                            <strong style="color:${dept.color};display:block;margin-bottom:8px;">${dept.label}</strong>
                            <div style="background:${dept.color}22;color:${dept.color};padding:8px;border-radius:6px;">
                                <div style="font-size:18px;font-weight:bold;">${deptStaff.length}</div>
                                <div style="font-size:11px;">Angajați</div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>`;

    return html;
}

// ══════════════════════════════════════════════════════════════
// MANAGEMENT DASHBOARD
// ══════════════════════════════════════════════════════════════
function renderManagementDashboard() {
    const store = JSON.parse(localStorage.getItem('store') || '{}');
    const rooms = store.rooms || [];
    const reservations = store.reservations || [];
    const staff = getAllStaff();
    const allTasks = JSON.parse(localStorage.getItem('staffTasks') || '[]');

    const occupancyRate = rooms.length > 0 
        ? ((rooms.filter(r => r.status === 'occupied').length / rooms.length) * 100).toFixed(1)
        : 0;

    const avgReservationValue = reservations.length > 0
        ? (reservations.reduce((sum, r) => sum + (r.totalPrice || 0), 0) / reservations.length).toFixed(2)
        : 0;

    let html = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:24px;">
            <div class="kpi-card" style="background:linear-gradient(135deg,#2ecc71 0%,#27ae60 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Ocupare</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${occupancyRate}%</h2>
                    </div>
                    <i class="fas fa-chart-line" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#3498db 0%,#2980b9 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Total Rezervări</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${reservations.length}</h2>
                    </div>
                    <i class="fas fa-calendar-check" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#f39c12 0%,#e67e22 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Avg. Rezervare</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${avgReservationValue} RON</h2>
                    </div>
                    <i class="fas fa-money-bill-wave" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>

            <div class="kpi-card" style="background:linear-gradient(135deg,#9b59b6 0%,#8e44ad 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <div style="display:flex;justify-content:space-between;align-items:start;">
                    <div>
                        <small style="opacity:0.8;display:block;margin-bottom:6px;">Personal Activ</small>
                        <h2 style="margin:0;font-size:32px;font-weight:bold;">${staff.filter(s => s.active).length}</h2>
                    </div>
                    <i class="fas fa-user-shield" style="font-size:28px;opacity:0.5;"></i>
                </div>
            </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;margin-bottom:24px;">
            <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;">
                <h3 style="color:#008080;margin-bottom:16px;">
                    <i class="fas fa-tasks"></i> Status Task-uri Globale
                </h3>
                <div style="display:flex;flex-direction:column;gap:10px;">
                    <div style="display:flex;justify-content:space-between;padding:10px;background:#fff3cd;border-radius:8px;">
                        <span>Pending</span>
                        <strong>${allTasks.filter(t => t.status === 'pending').length}</strong>
                    </div>
                    <div style="display:flex;justify-content:space-between;padding:10px;background:#d1ecf1;border-radius:8px;">
                        <span>În Progres</span>
                        <strong>${allTasks.filter(t => t.status === 'in_progress').length}</strong>
                    </div>
                    <div style="display:flex;justify-content:space-between;padding:10px;background:#d5f4e6;border-radius:8px;">
                        <span>Completate</span>
                        <strong>${allTasks.filter(t => t.status === 'completed').length}</strong>
                    </div>
                </div>
            </div>

            <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;">
                <h3 style="color:#008080;margin-bottom:16px;">
                    <i class="fas fa-door-open"></i> Inventar Camere
                </h3>
                <div style="display:flex;flex-direction:column;gap:10px;">
                    <div style="display:flex;justify-content:space-between;padding:10px;background:#d5f4e6;border-radius:8px;">
                        <span>Disponibile</span>
                        <strong>${rooms.filter(r => r.status === 'available').length}</strong>
                    </div>
                    <div style="display:flex;justify-content:space-between;padding:10px;background:#fadbd8;border-radius:8px;">
                        <span>Ocupate</span>
                        <strong>${rooms.filter(r => r.status === 'occupied').length}</strong>
                    </div>
                    <div style="display:flex;justify-content:space-between;padding:10px;background:#f8d7da;border-radius:8px;">
                        <span>Întreținere</span>
                        <strong>${rooms.filter(r => r.status === 'maintenance').length}</strong>
                    </div>
                </div>
            </div>
        </div>`;

    return html;
}

// ══════════════════════════════════════════════════════════════
// GENERIC DASHBOARD (Fallback)
// ══════════════════════════════════════════════════════════════
function renderGenericDashboard() {
    return `
        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:40px;text-align:center;">
            <i class="fas fa-chart-pie" style="font-size:60px;color:#008080;margin-bottom:20px;display:block;"></i>
            <h3 style="color:#008080;">Panou de Control</h3>
            <p style="color:#666;margin-bottom:20px;">
                Aveți acces la modulele: <strong>${getAvailableModules().map(m => m.label).join(', ')}</strong>
            </p>
            <p style="color:#bbb;font-size:13px;">
                Pentru a vedea mai multe detalii, accesați secțiunile disponibile din meniul lateral.
            </p>
        </div>`;
}

// ── Helper Functions ────────────────────────────────────────
function getRoleLabel(role) {
    const labels = {
        'super_admin': 'Super Administrator',
        'department_admin': 'Șef Departament',
        'staff': 'Angajat',
        'viewer': 'Vizionator'
    };
    return labels[role] || 'User';
}

function getRoomStatusColor(status) {
    const colors = {
        'available': '#27ae60',
        'occupied': '#c0392b',
        'maintenance': '#e74c3c',
        'cleaning': '#3498db'
    };
    return colors[status] || '#888';
}

function getAvailableModules() {
    const session = getCurrentSession();
    if (!session) return [];
    return Object.entries(session.moduleAccess || {})
        .filter(([, access]) => access === true)
        .map(([moduleId]) => ({
            id: moduleId,
            label: moduleId.replace(/_/g, ' ').toUpperCase()
        }));
}

function getStaffByDepartment(deptId) {
    const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');
    return (staffConfig.staff || []).filter(s => s.dept === deptId && s.active);
}

function getAllStaff() {
    const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');
    return staffConfig.staff || [];
}

/**
 * Logica pentru Tooltip-uri si Pop-up-uri (conform cerintei de uniformitate)
 */
function setupTooltips() {
    const buttons = document.querySelectorAll('button[title], div[title], i[title]');
    
    // Eliminăm orice tooltip vechi
    const existingTooltips = document.querySelectorAll('.hestia-custom-tooltip');
    existingTooltips.forEach(t => t.remove());

    buttons.forEach(btn => {
        btn.addEventListener('mouseenter', (e) => {
            const title = btn.getAttribute('title');
            if (!title) return;
            
            const tooltip = document.createElement('div');
            tooltip.className = 'hestia-custom-tooltip';
            tooltip.style.cssText = `
                position: fixed;
                background: #333;
                color: #fff;
                padding: 5px 10px;
                border-radius: 4px;
                font-size: 12px;
                z-index: 9999;
                pointer-events: none;
                box-shadow: 0 2px 5px rgba(0,0,0,0.2);
            `;
            tooltip.innerText = title;
            document.body.appendChild(tooltip);
            
            const rect = btn.getBoundingClientRect();
            tooltip.style.left = rect.left + (rect.width / 2) - (tooltip.offsetWidth / 2) + 'px';
            tooltip.style.top = rect.top - tooltip.offsetHeight - 8 + 'px';
        });
        
        btn.addEventListener('mouseleave', () => {
            const t = document.querySelector('.hestia-custom-tooltip');
            if (t) t.remove();
        });
    });

    // Regula pentru pop-up-uri: inchidere la click in exterior
    document.addEventListener('mousedown', (e) => {
        const popups = document.querySelectorAll('.popup-overlay, .modal-backdrop');
        popups.forEach(pop => {
            if (e.target === pop) {
                pop.style.display = 'none';
            }
        });
    });
}