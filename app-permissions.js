// ============================================================
// HESTIA HMS — app-permissions.js
// Permission & Access Control System
// ============================================================

import { getCurrentSession, getAllDepartments, getAllStaff, getDepartmentInfo } from './app-staff-auth.js';

// ── Module Definitions ──────────────────────────────────────
const MODULES = {
    'dashboard': {
        id: 'dashboard',
        label: 'Dashboard',
        icon: 'fa-chart-pie',
        description: 'Vizualizarea datelor generale'
    },
    'rooms': {
        id: 'rooms',
        label: 'Gestionare Camere',
        icon: 'fa-door-open',
        description: 'Gestionarea și monitorizarea camerelor'
    },
    'reservations': {
        id: 'reservations',
        label: 'Rezervări',
        icon: 'fa-calendar-alt',
        description: 'Creare și gestionare rezervări'
    },
    'services': {
        id: 'services',
        label: 'Servicii',
        icon: 'fa-concierge-bell',
        description: 'Gestionare servicii speciale'
    },
    'messages': {
        id: 'messages',
        label: 'Comunicare',
        icon: 'fa-comments',
        description: 'Chat și mesaje între departamente'
    },
    'tasks': {
        id: 'tasks',
        label: 'Task Management',
        icon: 'fa-tasks',
        description: 'Gestionare task-uri și comenzi'
    },
    'staff_management': {
        id: 'staff_management',
        label: 'Gestionare Personal',
        icon: 'fa-users',
        description: 'Adaugă, editează, dezactivează angajați'
    },
    'checkout_workflow': {
        id: 'checkout_workflow',
        label: 'Workflow Check-out',
        icon: 'fa-sign-out-alt',
        description: 'Procesul de check-out din hotel'
    },
    'reports': {
        id: 'reports',
        label: 'Rapoarte',
        icon: 'fa-chart-bar',
        description: 'Rapoarte și statistici'
    },
    'settings': {
        id: 'settings',
        label: 'Setări Hotel',
        icon: 'fa-cog',
        description: 'Configurare hotel și departamente'
    }
};

// ── Action Permissions ──────────────────────────────────────
const ACTION_PERMISSIONS = {
    // Dashboard actions
    'view_dashboard': { module: 'dashboard', level: 'view' },
    'view_dashboard_full': { module: 'dashboard', level: 'admin' },
    'view_dashboard_own': { module: 'dashboard', level: 'own' },

    // Room actions
    'view_rooms': { module: 'rooms', level: 'view' },
    'view_rooms_assigned': { module: 'rooms', level: 'own' },
    'edit_room': { module: 'rooms', level: 'edit' },
    'mark_room_ready': { module: 'checkout_workflow', level: 'use' },

    // Reservation actions
    'view_reservations': { module: 'reservations', level: 'view' },
    'create_reservation': { module: 'reservations', level: 'create' },
    'edit_reservation': { module: 'reservations', level: 'edit' },
    'cancel_reservation': { module: 'reservations', level: 'delete' },

    // Service actions
    'view_services': { module: 'services', level: 'view' },
    'create_service': { module: 'services', level: 'create' },
    'edit_service': { module: 'services', level: 'edit' },
    'delete_service': { module: 'services', level: 'delete' },

    // Messaging actions
    'send_message': { module: 'messages', level: 'use' },
    'view_messages': { module: 'messages', level: 'view' },
    'view_all_messages': { module: 'messages', level: 'admin' },
    'delete_message': { module: 'messages', level: 'admin' },

    // Task actions
    'view_tasks': { module: 'tasks', level: 'view' },
    'view_tasks_assigned': { module: 'tasks', level: 'own' },
    'create_task': { module: 'tasks', level: 'create' },
    'complete_task': { module: 'tasks', level: 'use' },
    'view_all_tasks': { module: 'tasks', level: 'admin' },

    // Staff management actions
    'view_staff': { module: 'staff_management', level: 'view' },
    'add_staff': { module: 'staff_management', level: 'create' },
    'edit_staff': { module: 'staff_management', level: 'edit' },
    'delete_staff': { module: 'staff_management', level: 'delete' },
    'reset_password': { module: 'staff_management', level: 'admin' },
    'manage_permissions': { module: 'staff_management', level: 'admin' },

    // Checkout workflow actions
    'request_checkout': { module: 'checkout_workflow', level: 'use' },
    'verify_payment': { module: 'checkout_workflow', level: 'admin' },
    'confirm_checkout': { module: 'checkout_workflow', level: 'admin' },

    // Report actions
    'view_reports': { module: 'reports', level: 'view' },
    'export_reports': { module: 'reports', level: 'edit' },

    // Settings actions
    'view_settings': { module: 'settings', level: 'view' },
    'edit_settings': { module: 'settings', level: 'edit' },
    'manage_departments': { module: 'settings', level: 'admin' }
};

// ── Check if user has module access ─────────────────────────
export function hasModuleAccess(moduleName) {
    const session = getCurrentSession();
    if (!session) return false;

    // Super admin access to everything
    if (session.role === 'super_admin') return true;

    // Check module access from session
    return session.moduleAccess?.[moduleName] === true;
}

// ── Check if user has specific action permission ────────────
export function hasActionPermission(actionName) {
    const session = getCurrentSession();
    if (!session) return false;

    // Super admin access to everything
    if (session.role === 'super_admin') return true;

    // Find action definition
    const actionDef = ACTION_PERMISSIONS[actionName];
    if (!actionDef) {
        console.warn(`[Permissions] Unknown action: ${actionName}`);
        return false;
    }

    // Check if user has access to the module
    const hasModuleAccess = session.moduleAccess?.[actionDef.module] === true;
    if (!hasModuleAccess) return false;

    // Check permission level based on role
    return checkRolePermission(session.role, actionDef.level);
}

// ── Check role-based permission level ───────────────────────
function checkRolePermission(role, level) {
    const roleHierarchy = {
        'super_admin': ['view', 'own', 'use', 'create', 'edit', 'delete', 'admin'],
        'department_admin': ['view', 'own', 'use', 'create', 'edit', 'admin'],
        'staff': ['view', 'own', 'use', 'complete'],
        'viewer': ['view']
    };

    const allowed = roleHierarchy[role] || [];
    return allowed.includes(level);
}

// ── Get available modules for current user ──────────────────
export function getAvailableModules() {
    const session = getCurrentSession();
    if (!session) return [];

    // Super admin gets all modules
    if (session.role === 'super_admin') {
        return Object.values(MODULES);
    }

    // Filter modules based on session access
    return Object.values(MODULES).filter(mod => {
        return session.moduleAccess?.[mod.id] === true;
    });
}

// ── Get module by ID ────────────────────────────────────────
export function getModule(moduleName) {
    return MODULES[moduleName] || null;
}

// ── Get all modules ────────────────────────────────────────
export function getAllModules() {
    return Object.values(MODULES);
}

// ── Check if user is department admin ───────────────────────
export function isDepartmentAdmin() {
    const session = getCurrentSession();
    return session?.role === 'department_admin' || session?.role === 'super_admin';
}

// ── Check if user is super admin ────────────────────────────
export function isSuperAdmin() {
    const session = getCurrentSession();
    return session?.role === 'super_admin';
}

// ── Check if user can manage staff ──────────────────────────
export function canManageStaff() {
    const session = getCurrentSession();
    if (!session) return false;
    
    // Only super admin, HR, or department admin in reception
    const isHR = session.dept === 'hr';
    const isReceptionAdmin = session.dept === 'receptie' && session.role === 'department_admin';
    const isSuperAdmin = session.role === 'super_admin';
    
    return isSuperAdmin || isHR || isReceptionAdmin;
}

// ── Check if user can view other departments ────────────────
export function canViewOtherDepartments() {
    const session = getCurrentSession();
    if (!session) return false;
    
    return session.role === 'super_admin' || 
           session.dept === 'receptie' || 
           session.dept === 'management';
}

// ── Check if user can manage department permissions ────────
export function canManageDepartmentPermissions() {
    const session = getCurrentSession();
    if (!session) return false;
    
    return session.role === 'super_admin' || session.dept === 'management';
}

// ── Get restricted data for user ────────────────────────────
export function getRestrictedRooms(allRooms) {
    const session = getCurrentSession();
    if (!session) return [];

    // Super admin și receptie pot vedea toate camerele
    if (session.role === 'super_admin' || session.dept === 'receptie') {
        return allRooms;
    }

    // Housekeeping vede doar camerele asignate
    if (session.dept === 'camere') {
        return allRooms.filter(room => 
            room.assignedTo === session.userId || !room.assignedTo
        );
    }

    // Others can't view rooms
    return [];
}

// ── Get restricted tasks for user ───────────────────────────
export function getRestrictedTasks(allTasks) {
    const session = getCurrentSession();
    if (!session) return [];

    // Super admin și receptie pot vedea toate task-urile
    if (session.role === 'super_admin' || session.dept === 'receptie') {
        return allTasks;
    }

    // Staff sees only their department tasks
    return allTasks.filter(task => 
        task.assignedDept === session.dept || 
        task.createdDept === session.dept
    );
}

// ── Get restricted messages for user ────────────────────────
export function getRestrictedMessages(allMessages) {
    const session = getCurrentSession();
    if (!session) return [];

    // Super admin can see all messages
    if (session.role === 'super_admin') {
        return allMessages;
    }

    // Users see messages where they are sender, receiver, or department is involved
    return allMessages.filter(msg => 
        msg.senderUserId === session.userId ||
        msg.senderDept === session.dept ||
        msg.targetDept === session.dept ||
        msg.targetDept === 'all'
    );
}

// ── Log permission check (for debugging) ────────────────────
export function logPermissionCheck(action, result) {
    const session = getCurrentSession();
    console.log(`[Permission] Action: "${action}" | User: "${session?.name}" | Result: ${result ? '✅ ALLOWED' : '❌ DENIED'}`);
}

// ── Build permission report for user ────────────────────────
export function getPermissionReport() {
    const session = getCurrentSession();
    if (!session) return null;

    const availableModules = getAvailableModules();
    const allowedActions = Object.entries(ACTION_PERMISSIONS)
        .filter(([action]) => hasActionPermission(action))
        .map(([action]) => action);

    return {
        user: {
            id: session.userId,
            name: session.name,
            username: session.username,
            dept: session.dept,
            deptLabel: session.deptLabel,
            role: session.role,
            roleLabel: session.roleLabel
        },
        modules: availableModules.map(m => ({
            id: m.id,
            label: m.label,
            icon: m.icon,
            access: true
        })),
        actions: allowedActions,
        canManageStaff: canManageStaff(),
        isDepartmentAdmin: isDepartmentAdmin(),
        isSuperAdmin: isSuperAdmin(),
        canViewOtherDepartments: canViewOtherDepartments(),
        canManageDepartmentPermissions: canManageDepartmentPermissions()
    };
}

// ── Validate and grant permission ──────────────────────────
export function validatePermission(actionName) {
    const hasPermission = hasActionPermission(actionName);
    logPermissionCheck(actionName, hasPermission);
    
    if (!hasPermission) {
        throw new Error(`❌ Acces interzis: ${actionName}`);
    }
    
    return true;
}

// ── Update module permissions for department ──────────────────
export function updateDepartmentModulePermissions(deptId, modulePermissions, updatedBy) {
    try {
        const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');
        const deptIdx = staffConfig.departments.findIndex(d => d.id === deptId);

        if (deptIdx === -1) {
            return { success: false, message: 'Departament nu găsit!' };
        }

        // Update module permissions
        staffConfig.departments[deptIdx].modules = modulePermissions;
        staffConfig.departments[deptIdx].permissionsUpdatedAt = new Date().toISOString();
        staffConfig.departments[deptIdx].permissionsUpdatedBy = updatedBy;

        localStorage.setItem('staffConfig', JSON.stringify(staffConfig));

        return {
            success: true,
            message: '✅ Permisiuni departament actualizate!',
            department: staffConfig.departments[deptIdx]
        };
    } catch (err) {
        console.error('[Permissions] Error updating department permissions:', err);
        return { success: false, message: `Eroare: ${err.message}` };
    }
}

// ── Grant temporary permission for action ───────────────────
export function grantTemporaryPermission(userId, action, durationMinutes = 60) {
    try {
        const tempPermissions = JSON.parse(localStorage.getItem('tempPermissions') || '{}');
        
        if (!tempPermissions[userId]) {
            tempPermissions[userId] = [];
        }

        const expireAt = new Date(Date.now() + durationMinutes * 60 * 1000).toISOString();
        
        tempPermissions[userId].push({
            action,
            grantedAt: new Date().toISOString(),
            expiresAt: expireAt
        });

        localStorage.setItem('tempPermissions', JSON.stringify(tempPermissions));

        return {
            success: true,
            message: `✅ Permisiune temporară acordată pentru ${durationMinutes} minute!`,
            expiresAt: expireAt
        };
    } catch (err) {
        console.error('[Permissions] Error granting temporary permission:', err);
        return { success: false, message: `Eroare: ${err.message}` };
    }
}

// ── Check temporary permission ──────────────────────────────
export function hasTemporaryPermission(userId, action) {
    try {
        const tempPermissions = JSON.parse(localStorage.getItem('tempPermissions') || '{}');
        const userPerms = tempPermissions[userId] || [];

        const validPerm = userPerms.find(perm => 
            perm.action === action && 
            new Date() < new Date(perm.expiresAt)
        );

        return !!validPerm;
    } catch (err) {
        console.error('[Permissions] Error checking temporary permission:', err);
        return false;
    }
}

// ── Revoke temporary permission ─────────────────────────────
export function revokeTemporaryPermission(userId, action) {
    try {
        const tempPermissions = JSON.parse(localStorage.getItem('tempPermissions') || '{}');
        
        if (tempPermissions[userId]) {
            tempPermissions[userId] = tempPermissions[userId].filter(
                perm => perm.action !== action
            );
        }

        localStorage.setItem('tempPermissions', JSON.stringify(tempPermissions));

        return { success: true, message: '✅ Permisiune revocată!' };
    } catch (err) {
        console.error('[Permissions] Error revoking temporary permission:', err);
        return { success: false, message: `Eroare: ${err.message}` };
    }
}

// ── Generate access control middleware ───────────────────────
export function requirePermission(actionName) {
    return function(callback) {
        return function(...args) {
            try {
                validatePermission(actionName);
                return callback(...args);
            } catch (err) {
                console.error('[Permissions] Access denied:', err.message);
                alert(err.message);
                return null;
            }
        };
    };
}

// ── Log all user permissions (debug) ────────────────────────
export function logAllPermissions() {
    const report = getPermissionReport();
    console.log('=== PERMISSION REPORT ===');
    console.table(report.user);
    console.log('Available Modules:', report.modules.map(m => m.label));
    console.log('Allowed Actions:', report.actions);
    console.log('==============================');
}