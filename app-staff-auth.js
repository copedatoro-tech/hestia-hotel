// ============================================================
// HESTIA HMS — app-staff-auth.js (v2.0)
// Staff Authentication + Role Management + Permissions
// ============================================================

// CryptoJS import
const CryptoJS = window.CryptoJS || {};

// ── Default Staff Configuration (MASTER) ────────────────────
const DEFAULT_STAFF_CONFIG = {
    // DEPARTAMENTE CU PERMISIUNI PE MODULE
    departments: [
        {
            id: 'receptie',
            label: 'Recepție',
            icon: 'fa-bell',
            color: '#008080',
            order: 1,
            defaultRole: 'department_admin',
            modules: {
                'dashboard': true,
                'rooms': true,
                'reservations': true,
                'services': true,
                'messages': true,
                'tasks': true,
                'staff_management': true,
                'checkout_workflow': true,
                'reports': true,
                'settings': true
            }
        },
        {
            id: 'camere',
            label: 'Camere (Housekeeping)',
            icon: 'fa-door-open',
            color: '#2d6a6a',
            order: 2,
            defaultRole: 'staff',
            modules: {
                'dashboard': true,
                'rooms': true,
                'messages': true,
                'tasks': true,
                'checkout_workflow': true
            }
        },
        {
            id: 'bucatarie',
            label: 'Bucătărie',
            icon: 'fa-utensils',
            color: '#d4a574',
            order: 3,
            defaultRole: 'staff',
            modules: {
                'dashboard': true,
                'messages': true,
                'tasks': true
            }
        },
        {
            id: 'restaurant',
            label: 'Restaurant',
            icon: 'fa-wine-glass-alt',
            color: '#8b4513',
            order: 4,
            defaultRole: 'staff',
            modules: {
                'dashboard': true,
                'messages': true,
                'tasks': true
            }
        },
        {
            id: 'intretinere',
            label: 'Întreținere',
            icon: 'fa-tools',
            color: '#555',
            order: 5,
            defaultRole: 'staff',
            modules: {
                'dashboard': true,
                'messages': true,
                'tasks': true
            }
        },
        {
            id: 'hr',
            label: 'HR / Personal',
            icon: 'fa-users',
            color: '#6c5ce7',
            order: 6,
            defaultRole: 'department_admin',
            modules: {
                'dashboard': true,
                'messages': true,
                'staff_management': true,
                'reports': true
            }
        },
        {
            id: 'management',
            label: 'Management',
            icon: 'fa-chart-line',
            color: '#006666',
            order: 7,
            defaultRole: 'viewer',
            modules: {
                'dashboard': true,
                'messages': true,
                'reports': true,
                'settings': true
            }
        }
    ],

    // ANGAJATI CU ROLURI ASIGNATE
    staff: [
        // ── SUPER ADMIN (Director + IT) ──────────────────────
        {
            id: 0,
            name: 'Director Hotel',
            dept: 'management',
            username: 'DH000',
            password: hashPassword('Hestia@2025'),
            role: 'super_admin',
            firstLogin: true,
            active: true,
            createdAt: new Date().toISOString(),
            permissions: {} // Super admin are acces la TOTUL
        },

        // ── RECEPTIE ─────────────────────────────────────────
        {
            id: 1,
            name: 'Ana Popescu',
            dept: 'receptie',
            username: 'AP001',
            password: hashPassword('Hestia@2025'),
            role: 'department_admin',
            firstLogin: true,
            active: true,
            createdAt: new Date().toISOString()
        },
        {
            id: 2,
            name: 'Ion Vasile',
            dept: 'receptie',
            username: 'IV002',
            password: hashPassword('Hestia@2025'),
            role: 'staff',
            firstLogin: true,
            active: true,
            createdAt: new Date().toISOString()
        },

        // ── CAMERE ───────────────────────────────────────────
        {
            id: 3,
            name: 'Maria Gheorghe',
            dept: 'camere',
            username: 'MG003',
            password: hashPassword('Hestia@2025'),
            role: 'staff',
            firstLogin: true,
            active: true,
            createdAt: new Date().toISOString()
        },
        {
            id: 4,
            name: 'Elena Stoian',
            dept: 'camere',
            username: 'ES004',
            password: hashPassword('Hestia@2025'),
            role: 'staff',
            firstLogin: true,
            active: true,
            createdAt: new Date().toISOString()
        },

        // ── BUCATARIE ────────────────────────────────────────
        {
            id: 5,
            name: 'Gheorghe Rus',
            dept: 'bucatarie',
            username: 'GR005',
            password: hashPassword('Hestia@2025'),
            role: 'staff',
            firstLogin: true,
            active: true,
            createdAt: new Date().toISOString()
        },

        // ── RESTAURANT ───────────────────────────────────────
        {
            id: 6,
            name: 'Petru Ionescu',
            dept: 'restaurant',
            username: 'PI006',
            password: hashPassword('Hestia@2025'),
            role: 'staff',
            firstLogin: true,
            active: true,
            createdAt: new Date().toISOString()
        },

        // ── INTRETINERE ──────────────────────────────────────
        {
            id: 7,
            name: 'Vasile Mircea',
            dept: 'intretinere',
            username: 'VM007',
            password: hashPassword('Hestia@2025'),
            role: 'staff',
            firstLogin: true,
            active: true,
            createdAt: new Date().toISOString()
        },

        // ── HR ───────────────────────────────────────────────
        {
            id: 8,
            name: 'Cristina Ionescu',
            dept: 'hr',
            username: 'CI008',
            password: hashPassword('Hestia@2025'),
            role: 'department_admin',
            firstLogin: true,
            active: true,
            createdAt: new Date().toISOString()
        }
    ],

    nextStaffId: 9
};

// ── ROLE DESCRIPTIONS & BASIC PERMISSIONS ──────────────────
const ROLE_CONFIG = {
    'super_admin': {
        label: 'Super Administrator',
        color: '#c0392b',
        permissions: ['*'], // Wildcard = toate permisiunile
        canManageAll: true
    },
    'department_admin': {
        label: 'Șef Departament',
        color: '#008080',
        permissions: [
            'view_own_department',
            'manage_own_department',
            'send_messages',
            'view_tasks',
            'manage_own_tasks'
        ]
    },
    'staff': {
        label: 'Angajat',
        color: '#27ae60',
        permissions: [
            'view_own_department',
            'send_messages',
            'view_tasks',
            'complete_own_tasks'
        ]
    },
    'viewer': {
        label: 'Vizionator',
        color: '#95a5a6',
        permissions: [
            'view_dashboard',
            'view_messages'
        ]
    }
};

// ── Hash Password Function ──────────────────────────────────
function hashPassword(password) {
    // Fallback dacă CryptoJS nu e disponibil
    if (typeof CryptoJS !== 'undefined' && CryptoJS.SHA256) {
        return CryptoJS.SHA256(password).toString();
    }
    // Simple hash fallback (nu e criptografic sigur, dar e OK local)
    return btoa(password);
}

// ── Generate Username ───────────────────────────────────────
function generateUsername(firstName, lastName, id) {
    const initials = (firstName.charAt(0) + lastName.charAt(0)).toUpperCase();
    return `${initials}${String(id).padStart(3, '0')}`;
}

// ── Initialize Staff Configuration ──────────────────────────
export async function initStaffAuth() {
    const existing = localStorage.getItem('staffConfig');
    if (!existing) {
        // Precompute usernames for default staff
        DEFAULT_STAFF_CONFIG.staff = DEFAULT_STAFF_CONFIG.staff.map(s => ({
            ...s,
            username: s.username || generateUsername(
                s.name.split(' ')[0],
                s.name.split(' ')[1],
                s.id
            )
        }));
        
        localStorage.setItem('staffConfig', JSON.stringify(DEFAULT_STAFF_CONFIG));
        console.log('[StaffAuth] ✅ Initialized default staff configuration');
    }
}

// ── Login Staff Member ──────────────────────────────────────
export async function loginStaff(deptId, userId, password) {
    try {
        const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');
        const user = staffConfig.staff.find(s => s.id === userId && s.dept === deptId);

        if (!user) {
            return { success: false, message: 'Utilizator nu găsit!' };
        }

        if (!user.active) {
            return { success: false, message: 'Utilizator inactiv!' };
        }

        const hashedPassword = hashPassword(password);
        if (user.password !== hashedPassword) {
            return { success: false, message: 'Parolă incorectă!' };
        }

        // Get department info
        const dept = staffConfig.departments.find(d => d.id === deptId);
        const roleInfo = ROLE_CONFIG[user.role] || ROLE_CONFIG.staff;

        // Create session
        const session = {
            userId: user.id,
            name: user.name,
            username: user.username,
            dept: user.dept,
            deptLabel: dept.label,
            deptColor: dept.color,
            deptIcon: dept.icon,
            role: user.role,
            roleLabel: roleInfo.label,
            roleColor: roleInfo.color,
            permissions: roleInfo.permissions,
            moduleAccess: dept.modules,
            firstLogin: user.firstLogin || false,
            loggedInAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString()
        };

        localStorage.setItem('staffSession', JSON.stringify(session));
        console.log('[StaffAuth] ✅ User logged in:', {
            name: session.name,
            dept: session.deptLabel,
            role: session.roleLabel
        });

        return { success: true, message: 'Autentificare reușită!', session };
    } catch (err) {
        console.error('[StaffAuth] ❌ Login error:', err);
        return { success: false, message: `Eroare: ${err.message}` };
    }
}

// ── Get Current Session ─────────────────────────────────────
export function getCurrentSession() {
    const session = localStorage.getItem('staffSession');
    if (!session) return null;

    const parsed = JSON.parse(session);
    
    // Check if session expired
    if (new Date() > new Date(parsed.expiresAt)) {
        localStorage.removeItem('staffSession');
        return null;
    }

    return parsed;
}

// ── Logout Staff Member ─────────────────────────────────────
export function logoutStaff() {
    localStorage.removeItem('staffSession');
    window.location.href = 'login-staff.html';
}

// ── Check if user has module access ─────────────────────────
export function hasModuleAccess(moduleName) {
    const session = getCurrentSession();
    if (!session) return false;
    
    // Super admin la toate
    if (session.role === 'super_admin') return true;
    
    // Check module access
    return session.moduleAccess?.[moduleName] === true;
}

// ── Check if user has permission ────────────────────────────
export function hasPermission(action) {
    const session = getCurrentSession();
    if (!session) return false;
    
    // Super admin la toate
    if (session.permissions?.includes('*')) return true;
    
    return session.permissions?.includes(action) || false;
}

// ── Change Password ─────────────────────────────────────────
export function changeStaffPassword(userId, oldPassword, newPassword) {
    try {
        const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');
        const userIdx = staffConfig.staff.findIndex(s => s.id === userId);

        if (userIdx === -1) {
            return { success: false, message: 'Utilizator nu găsit!' };
        }

        const user = staffConfig.staff[userIdx];
        const hashedOld = hashPassword(oldPassword);

        if (user.password !== hashedOld) {
            return { success: false, message: 'Parola veche incorectă!' };
        }

        if (newPassword.length < 6) {
            return { success: false, message: 'Parola trebuie să aibă minimum 6 caractere!' };
        }

        // Update password
        staffConfig.staff[userIdx].password = hashPassword(newPassword);
        staffConfig.staff[userIdx].lastPasswordChange = new Date().toISOString();
        staffConfig.staff[userIdx].firstLogin = false; // Mark first login as done
        localStorage.setItem('staffConfig', JSON.stringify(staffConfig));

        // Update session
        const session = getCurrentSession();
        if (session) {
            session.firstLogin = false;
            localStorage.setItem('staffSession', JSON.stringify(session));
        }

        return { success: true, message: '✅ Parolă schimbată cu succes!' };
    } catch (err) {
        console.error('[StaffAuth] ❌ Change password error:', err);
        return { success: false, message: `Eroare: ${err.message}` };
    }
}

// ── Add New Staff Member (HR/Super Admin only) ──────────────
export function addStaffMember(name, dept, addedBy) {
    try {
        const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');

        if (!name || !dept) {
            return { success: false, message: 'Completați toate câmpurile!' };
        }

        // Find department
        const department = staffConfig.departments.find(d => d.id === dept);
        if (!department) {
            return { success: false, message: 'Departament nevalid!' };
        }

        const newId = staffConfig.nextStaffId++;
        const [firstName, ...lastNameParts] = name.trim().split(' ');
        const lastName = lastNameParts.join(' ') || 'User';
        const username = generateUsername(firstName, lastName, newId);
        const tempPassword = `Hestia@${new Date().getFullYear()}`;

        const newStaff = {
            id: newId,
            name,
            dept,
            username,
            password: hashPassword(tempPassword),
            role: department.defaultRole || 'staff',
            active: true,
            firstLogin: true, // Force password change
            createdAt: new Date().toISOString(),
            createdBy: addedBy
        };

        staffConfig.staff.push(newStaff);
        localStorage.setItem('staffConfig', JSON.stringify(staffConfig));

        return {
            success: true,
            message: '✅ Angajat adăugat cu succes!',
            staff: {
                ...newStaff,
                tempPassword // Return temp password for display only
            }
        };
    } catch (err) {
        console.error('[StaffAuth] ❌ Add staff error:', err);
        return { success: false, message: `Eroare: ${err.message}` };
    }
}

// ── Reset Staff Password (HR/Super Admin only) ──────────────
export function resetStaffPassword(userId, resetBy) {
    try {
        const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');
        const userIdx = staffConfig.staff.findIndex(s => s.id === userId);

        if (userIdx === -1) {
            return { success: false, message: 'Utilizator nu găsit!' };
        }

        const tempPassword = `Hestia@${new Date().getFullYear()}`;

        staffConfig.staff[userIdx].password = hashPassword(tempPassword);
        staffConfig.staff[userIdx].firstLogin = true; // Force password change
        staffConfig.staff[userIdx].lastPasswordReset = new Date().toISOString();
        staffConfig.staff[userIdx].resetBy = resetBy;

        localStorage.setItem('staffConfig', JSON.stringify(staffConfig));

        return {
            success: true,
            message: '✅ Parolă resetată cu succes!',
            tempPassword
        };
    } catch (err) {
        console.error('[StaffAuth] ❌ Reset password error:', err);
        return { success: false, message: `Eroare: ${err.message}` };
    }
}

// ── Deactivate Staff Member (HR/Super Admin only) ──────────
export function deactivateStaffMember(userId, deactivatedBy) {
    try {
        const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');
        const userIdx = staffConfig.staff.findIndex(s => s.id === userId);

        if (userIdx === -1) {
            return { success: false, message: 'Utilizator nu găsit!' };
        }

        staffConfig.staff[userIdx].active = false;
        staffConfig.staff[userIdx].deactivatedAt = new Date().toISOString();
        staffConfig.staff[userIdx].deactivatedBy = deactivatedBy;

        localStorage.setItem('staffConfig', JSON.stringify(staffConfig));

        return { success: true, message: '✅ Angajat dezactivat!' };
    } catch (err) {
        console.error('[StaffAuth] ❌ Deactivate staff error:', err);
        return { success: false, message: `Eroare: ${err.message}` };
    }
}

// ── Reactivate Staff Member (HR/Super Admin only) ───────────
export function reactivateStaffMember(userId, reactivatedBy) {
    try {
        const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');
        const userIdx = staffConfig.staff.findIndex(s => s.id === userId);

        if (userIdx === -1) {
            return { success: false, message: 'Utilizator nu găsit!' };
        }

        staffConfig.staff[userIdx].active = true;
        staffConfig.staff[userIdx].reactivatedAt = new Date().toISOString();
        staffConfig.staff[userIdx].reactivatedBy = reactivatedBy;

        localStorage.setItem('staffConfig', JSON.stringify(staffConfig));

        return { success: true, message: '✅ Angajat reactivat!' };
    } catch (err) {
        console.error('[StaffAuth] ❌ Reactivate staff error:', err);
        return { success: false, message: `Eroare: ${err.message}` };
    }
}

// ── Get All Staff Members ───────────────────────────────────
export function getAllStaff() {
    const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');
    return staffConfig.staff || [];
}

// ── Get Staff by Department ────────────────────────────────
export function getStaffByDepartment(deptId) {
    return getAllStaff().filter(s => s.dept === deptId && s.active);
}

// ── Get Department Info ────────────────────────────────────
export function getDepartmentInfo(deptId) {
    const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');
    return staffConfig.departments.find(d => d.id === deptId);
}

// ── Get All Departments ────────────────────────────────────
export function getAllDepartments() {
    const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');
    return (staffConfig.departments || []).sort((a, b) => (a.order || 0) - (b.order || 0));
}

// ── Get Role Config ────────────────────────────────────────
export function getRoleConfig(role) {
    return ROLE_CONFIG[role] || ROLE_CONFIG.staff;
}

// ── Update Staff Member (HR/Super Admin only) ──────────────
export function updateStaffMember(userId, updates, updatedBy) {
    try {
        const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');
        const userIdx = staffConfig.staff.findIndex(s => s.id === userId);

        if (userIdx === -1) {
            return { success: false, message: 'Utilizator nu găsit!' };
        }

        staffConfig.staff[userIdx] = {
            ...staffConfig.staff[userIdx],
            ...updates,
            updatedAt: new Date().toISOString(),
            updatedBy
        };

        localStorage.setItem('staffConfig', JSON.stringify(staffConfig));

        return {
            success: true,
            message: '✅ Angajat actualizat!',
            staff: staffConfig.staff[userIdx]
        };
    } catch (err) {
        console.error('[StaffAuth] ❌ Update staff error:', err);
        return { success: false, message: `Eroare: ${err.message}` };
    }
}