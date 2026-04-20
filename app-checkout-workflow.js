// ============================================================
// HESTIA HMS — app-checkout-workflow.js
// Checkout Workflow System
// Room Ready → Payment Verification → Release Confirmation
// ============================================================

import {
    getCurrentSession,
    getAllDepartments,
    getDepartmentInfo
} from './app-staff-auth.js';

import {
    hasModuleAccess,
    hasActionPermission,
    isSuperAdmin
} from './app-permissions.js';

import { addTask, getAllTasks } from './app-tasks-system.js';

// ── Checkout Status ─────────────────────────────────────────
const CHECKOUT_STATUS = {
    'pending': {
        label: 'În Așteptare',
        color: '#f39c12',
        icon: 'fa-clock',
        description: 'Housekeeping a anunțat că camera este gată'
    },
    'payment_verified': {
        label: 'Plată Verificată',
        color: '#3498db',
        icon: 'fa-check-circle',
        description: 'Receptie a verificat și confirmat plata'
    },
    'released': {
        label: 'Eliberat',
        color: '#27ae60',
        icon: 'fa-door-open',
        description: 'Camera a fost eliberată și este disponibilă'
    },
    'cancelled': {
        label: 'Anulat',
        color: '#c0392b',
        icon: 'fa-ban',
        description: 'Procesul de check-out a fost anulat'
    }
};

// ── Entry Point ─────────────────────────────────────────────
export function renderCheckoutWorkflow(dynamicContent) {
    // Check permission
    if (!hasModuleAccess('checkout_workflow')) {
        dynamicContent.innerHTML = `
            <div style="text-align:center;padding:60px 20px;color:#c0392b;">
                <i class="fas fa-lock" style="font-size:60px;margin-bottom:20px;display:block;"></i>
                <h3>Acces Interzis</h3>
                <p>Nu aveți permisiunea să accesați această pagină.</p>
            </div>`;
        return;
    }

    const session = getCurrentSession();
    const isHousekeeping = session.dept === 'camere';
    const isReception = session.dept === 'receptie';

    let html = `
        <div style="margin-bottom:24px;">
            <h2 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-sign-out-alt"></i> Workflow Check-out
            </h2>
            <p style="color:#666;font-size:14px;">Proces de eliberare camera: Notificare → Verificare Plată → Confirmare</p>
        </div>`;

    if (isHousekeeping) {
        html += renderHousekeepingView();
    } else if (isReception) {
        html += renderReceptionView();
    } else {
        html += `<div style="text-align:center;padding:40px;color:#bbb;background:#f9f9f9;border-radius:12px;">
            <p>Doar Housekeeping și Receptie pot accesa workflow-ul de check-out.</p>
        </div>`;
    }

    dynamicContent.innerHTML = html;

    if (isHousekeeping) {
        setupHousekeepingListeners();
    } else if (isReception) {
        setupReceptionListeners();
    }
}

// ══════════════════════════════════════════════════════════════
// HOUSEKEEPING VIEW - REQUEST ROOM READY
// ══════════════════════════════════════════════════════════════
function renderHousekeepingView() {
    const allCheckouts = getAllCheckouts();
    const session = getCurrentSession();

    // Get rooms from store (assuming store exists)
    const store = JSON.parse(localStorage.getItem('store') || '{}');
    const rooms = store.rooms || [];

    // Get available rooms (either not reserved or reserved for today checkout)
    const relevantRooms = rooms.filter(room => {
        // Check if room has pending checkout request
        const hasPending = allCheckouts.find(co => 
            co.roomNum === room.num && 
            co.status === 'pending'
        );
        return !hasPending;
    });

    let html = `
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;margin-bottom:24px;">`;

    if (relevantRooms.length === 0) {
        html += `<div style="grid-column:1/-1;text-align:center;padding:40px;color:#bbb;background:#f9f9f9;border-radius:12px;">
            <i class="fas fa-door-open" style="font-size:40px;display:block;margin-bottom:10px;"></i>
            <p>Nicio cameră disponibilă pentru check-out.</p>
        </div>`;
    } else {
        relevantRooms.forEach(room => {
            html += `
                <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:16px;display:flex;flex-direction:column;">
                    <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:12px;">
                        <h3 style="color:#008080;margin:0;font-size:18px;">Camera ${room.num}</h3>
                        <span style="background:${getRoomStatusColor(room.status)}22;color:${getRoomStatusColor(room.status)};padding:4px 8px;border-radius:6px;font-size:11px;font-weight:bold;">
                            ${room.status}
                        </span>
                    </div>

                    <div style="background:#f5f5f5;border-radius:8px;padding:10px;margin-bottom:12px;font-size:13px;">
                        <div style="margin-bottom:6px;">
                            <strong>Tip:</strong> ${room.type}
                        </div>
                        <div>
                            <strong>Preț/Noapte:</strong> ${room.price} RON
                        </div>
                    </div>

                    <button class="mark-room-ready-btn" data-room="${room.num}" 
                        style="flex:1;padding:12px;background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;margin-top:auto;">
                        <i class="fas fa-check-circle"></i> Marcheaza Gată
                    </button>
                </div>`;
        });
    }

    html += `</div>`;

    // Pending requests
    html += `
        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;">
            <h3 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-hourglass-half"></i> Cereri în Așteptare (${allCheckouts.filter(co => co.status === 'pending').length})
            </h3>`;

    const pendingCheckouts = allCheckouts.filter(co => co.status === 'pending');

    if (pendingCheckouts.length === 0) {
        html += `<p style="color:#bbb;text-align:center;padding:20px;">Nicio cerere în așteptare.</p>`;
    } else {
        html += `<div style="display:flex;flex-direction:column;gap:12px;">`;

        pendingCheckouts.forEach(checkout => {
            const createdAt = new Date(checkout.createdAt);
            const createdAtStr = createdAt.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
            const statusBadge = getCheckoutStatusBadge(checkout.status);

            html += `
                <div style="background:#f9f9f9;border-left:4px solid #f39c12;border-radius:8px;padding:12px;display:flex;justify-content:space-between;align-items:center;">
                    <div>
                        <strong style="color:#008080;display:block;">Camera ${checkout.roomNum}</strong>
                        <small style="color:#888;">Trimis la ${createdAtStr}</small>
                    </div>
                    <div>${statusBadge}</div>
                </div>`;
        });

        html += `</div>`;
    }

    html += `</div>`;

    return html;
}

function setupHousekeepingListeners() {
    document.querySelectorAll('.mark-room-ready-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const roomNum = parseInt(btn.getAttribute('data-room'));
            markRoomReady(roomNum);
            setTimeout(() => {
                const content = document.getElementById('dynamicContent');
                if (content) renderCheckoutWorkflow(content);
            }, 500);
        });
    });
}

// ══════════════════════════════════════════════════════════════
// RECEPTION VIEW - VERIFY PAYMENT & RELEASE ROOM
// ══════════════════════════════════════════════════════════════
function renderReceptionView() {
    const allCheckouts = getAllCheckouts();
    const allPayments = getAllPayments();
    const store = JSON.parse(localStorage.getItem('store') || '{}');
    const reservations = store.reservations || [];

    let html = `
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(350px,1fr));gap:16px;">`;

    const pendingCheckouts = allCheckouts.filter(co => co.status === 'pending');

    if (pendingCheckouts.length === 0) {
        html += `<div style="grid-column:1/-1;text-align:center;padding:60px 20px;color:#bbb;background:#f9f9f9;border-radius:12px;">
            <i class="fas fa-check-circle" style="font-size:60px;display:block;margin-bottom:20px;"></i>
            <h3>Niciun Check-out în Așteptare</h3>
            <p>Toate camerele au fost procesate.</p>
        </div>`;
    } else {
        pendingCheckouts.forEach(checkout => {
            const reservation = reservations.find(r => r.roomNum === checkout.roomNum);
            const payment = allPayments.find(p => p.checkoutId === checkout.id);
            const createdAt = new Date(checkout.createdAt);
            const createdAtStr = createdAt.toLocaleDateString('ro-RO') + ' ' + createdAt.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });

            const paymentStatus = payment?.verified ? 'Verificată' : 'Nu Verificată';
            const paymentColor = payment?.verified ? '#27ae60' : '#c0392b';

            html += `
                <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;border-left:5px solid #f39c12;padding:16px;">
                    <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:12px;">
                        <h3 style="color:#008080;margin:0;font-size:18px;">Camera ${checkout.roomNum}</h3>
                        <span style="background:#fff3cd;color:#856404;padding:6px 10px;border-radius:6px;font-size:12px;font-weight:bold;">
                            ⏳ În Așteptare
                        </span>
                    </div>

                    <div style="background:#f5f5f5;border-radius:8px;padding:12px;margin-bottom:12px;font-size:13px;">
                        ${reservation ? `
                            <div style="margin-bottom:8px;">
                                <strong style="color:#008080;">Oaspete:</strong> ${reservation.guestName}
                            </div>
                        ` : ''}

                        <div style="margin-bottom:8px;">
                            <strong style="color:#008080;">Status Plată:</strong>
                            <span style="background:${paymentColor}22;color:${paymentColor};padding:2px 6px;border-radius:4px;font-weight:bold;font-size:12px;margin-left:4px;">
                                ${paymentStatus}
                            </span>
                        </div>

                        <div style="margin-bottom:8px;">
                            <strong style="color:#008080;">Anunțat la:</strong> ${createdAtStr}
                        </div>

                        ${payment ? `
                            <div>
                                <strong style="color:#008080;">Plată:</strong> ${payment.amount} RON
                            </div>
                        ` : ''}
                    </div>

                    <div style="display:flex;flex-direction:column;gap:8px;">
                        ${!payment?.verified ? `
                            <button class="verify-payment-btn" data-checkout="${checkout.id}" 
                                style="padding:10px;background:#3498db;color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:13px;">
                                <i class="fas fa-check"></i> Verifică Plată
                            </button>
                        ` : ''}

                        <button class="release-room-btn" data-checkout="${checkout.id}" data-room="${checkout.roomNum}"
                            style="padding:10px;background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:13px;${!payment?.verified ? 'opacity:0.5;cursor:not-allowed;' : ''}">
                            <i class="fas fa-door-open"></i> Confirma Eliberare
                        </button>

                        <button class="cancel-checkout-btn" data-checkout="${checkout.id}"
                            style="padding:10px;background:#c0392b;color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:13px;">
                            <i class="fas fa-times"></i> Anulează
                        </button>
                    </div>
                </div>`;
        });
    }

    html += `</div>`;

    // Completed checkouts history
    html += `
        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;margin-top:24px;">
            <h3 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-history"></i> Istoric Check-out (Ultimele 10)
            </h3>`;

    const completedCheckouts = allCheckouts
        .filter(co => co.status === 'released')
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 10);

    if (completedCheckouts.length === 0) {
        html += `<p style="color:#bbb;text-align:center;padding:20px;">Niciun check-out completat.</p>`;
    } else {
        html += `<div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;">
                <thead style="background:#f5f5f5;">
                    <tr>
                        <th style="padding:10px;text-align:left;border-bottom:2px solid #ddd;color:#008080;font-weight:bold;">Camera</th>
                        <th style="padding:10px;text-align:left;border-bottom:2px solid #ddd;color:#008080;font-weight:bold;">Data</th>
                        <th style="padding:10px;text-align:left;border-bottom:2px solid #ddd;color:#008080;font-weight:bold;">Status</th>
                        <th style="padding:10px;text-align:left;border-bottom:2px solid #ddd;color:#008080;font-weight:bold;">Confirmat de</th>
                    </tr>
                </thead>
                <tbody>`;

        completedCheckouts.forEach(checkout => {
            const releasedAt = new Date(checkout.releasedAt);
            const releasedAtStr = releasedAt.toLocaleDateString('ro-RO') + ' ' + releasedAt.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });

            html += `<tr style="border-bottom:1px solid #eee;">
                <td style="padding:10px;"><strong>${checkout.roomNum}</strong></td>
                <td style="padding:10px;">${releasedAtStr}</td>
                <td style="padding:10px;">
                    <span style="background:#d5f4e6;color:#27ae60;padding:4px 8px;border-radius:6px;font-size:12px;font-weight:bold;">
                        ✅ Eliberat
                    </span>
                </td>
                <td style="padding:10px;">${checkout.releasedBy || 'N/A'}</td>
            </tr>`;
        });

        html += `</tbody></table></div>`;
    }

    html += `</div>`;

    return html;
}

function setupReceptionListeners() {
    // Verify payment
    document.querySelectorAll('.verify-payment-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const checkoutId = parseInt(btn.getAttribute('data-checkout'));
            verifyPayment(checkoutId);
            setTimeout(() => {
                const content = document.getElementById('dynamicContent');
                if (content) renderCheckoutWorkflow(content);
            }, 500);
        });
    });

    // Release room
    document.querySelectorAll('.release-room-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const checkoutId = parseInt(btn.getAttribute('data-checkout'));
            const roomNum = parseInt(btn.getAttribute('data-room'));
            
            if (btn.style.opacity === '0.5') {
                alert('❌ Trebuie să verificați plata înainte de a elibera camera!');
                return;
            }

            if (confirm('Confirmați eliberarea camerei?')) {
                releaseRoom(checkoutId, roomNum);
                setTimeout(() => {
                    const content = document.getElementById('dynamicContent');
                    if (content) renderCheckoutWorkflow(content);
                }, 500);
            }
        });
    });

    // Cancel checkout
    document.querySelectorAll('.cancel-checkout-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const checkoutId = parseInt(btn.getAttribute('data-checkout'));
            if (confirm('Anulați cererea de check-out?')) {
                cancelCheckout(checkoutId);
                setTimeout(() => {
                    const content = document.getElementById('dynamicContent');
                    if (content) renderCheckoutWorkflow(content);
                }, 500);
            }
        });
    });
}

// ══════════════════════════════════════════════════════════════
// CHECKOUT WORKFLOW FUNCTIONS
// ══════════════════════════════════════════════════════════════

// ── Mark Room Ready (Housekeeping) ──────────────────────────
function markRoomReady(roomNum) {
    const session = getCurrentSession();
    const checkout = {
        id: Date.now(),
        roomNum,
        status: 'pending',
        createdAt: new Date().toISOString(),
        createdBy: session.name,
        createdDept: session.dept,
        releasedAt: null,
        releasedBy: null
    };

    addCheckout(checkout);

    // Create task for Housekeeping
    const task = {
        id: Date.now(),
        title: `Camera ${roomNum} - Gată pentru Check-out`,
        description: `${session.name} a anunțat că camera ${roomNum} este gată și așteptă verificarea plății.`,
        type: 'room_ready',
        priority: 'high',
        status: 'pending',
        assignedDept: 'receptie',
        createdDept: 'camere',
        createdBy: session.name,
        createdAt: new Date().toISOString(),
        completedAt: null,
        completedBy: null,
        notes: ''
    };

    // Note: You'll need to import addTask from app-tasks-system.js
    // addTask(task);

    alert(`✅ Camera ${roomNum} marcată ca gată!\nReceptie a fost notificată.`);
}

// ── Verify Payment (Reception) ────────────────────────────
function verifyPayment(checkoutId) {
    const session = getCurrentSession();
    const checkout = getAllCheckouts().find(co => co.id === checkoutId);

    if (!checkout) return;

    // Simulate payment verification
    const payment = {
        checkoutId,
        roomNum: checkout.roomNum,
        amount: 500, // Default amount - should come from reservation
        verified: true,
        verifiedAt: new Date().toISOString(),
        verifiedBy: session.name
    };

    addPayment(payment);
    alert(`✅ Plată verificată pentru camera ${checkout.roomNum}!`);
}

// ── Release Room (Reception) ────────────────────────────────
function releaseRoom(checkoutId, roomNum) {
    const session = getCurrentSession();
    const allCheckouts = getAllCheckouts();
    const checkoutIdx = allCheckouts.findIndex(co => co.id === checkoutId);

    if (checkoutIdx === -1) return;

    allCheckouts[checkoutIdx].status = 'released';
    allCheckouts[checkoutIdx].releasedAt = new Date().toISOString();
    allCheckouts[checkoutIdx].releasedBy = session.name;

    saveCheckouts(allCheckouts);

    // Update room status
    updateRoomStatus(roomNum, 'available');

    alert(`✅ Camera ${roomNum} a fost eliberată și este disponibilă!`);
}

// ── Cancel Checkout ────────────────────────────────────────
function cancelCheckout(checkoutId) {
    const allCheckouts = getAllCheckouts();
    const checkoutIdx = allCheckouts.findIndex(co => co.id === checkoutId);

    if (checkoutIdx === -1) return;

    allCheckouts[checkoutIdx].status = 'cancelled';
    saveCheckouts(allCheckouts);

    alert('❌ Cererea de check-out a fost anulată.');
}

// ══════════════════════════════════════════════════════════════
// STORAGE & UTILITY FUNCTIONS
// ══════════════════════════════════════════════════════════════

function getAllCheckouts() {
    return JSON.parse(localStorage.getItem('staffCheckouts') || '[]');
}

function saveCheckouts(checkouts) {
    localStorage.setItem('staffCheckouts', JSON.stringify(checkouts));
}

function addCheckout(checkout) {
    const allCheckouts = getAllCheckouts();
    allCheckouts.push(checkout);
    saveCheckouts(allCheckouts);
}

function getAllPayments() {
    return JSON.parse(localStorage.getItem('staffPayments') || '[]');
}

function addPayment(payment) {
    const allPayments = getAllPayments();
    allPayments.push(payment);
    localStorage.setItem('staffPayments', JSON.stringify(allPayments));
}

function updateRoomStatus(roomNum, status) {
    const store = JSON.parse(localStorage.getItem('store') || '{}');
    const roomIdx = (store.rooms || []).findIndex(r => r.num === roomNum);

    if (roomIdx !== -1) {
        store.rooms[roomIdx].status = status;
        localStorage.setItem('store', JSON.stringify(store));
    }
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

function getCheckoutStatusBadge(status) {
    const statusConfig = CHECKOUT_STATUS[status];
    if (!statusConfig) return '';

    return `<span style="background:${statusConfig.color}22;color:${statusConfig.color};padding:6px 10px;border-radius:6px;font-size:12px;font-weight:bold;">
        <i class="fas ${statusConfig.icon}"></i> ${statusConfig.label}
    </span>`;
}