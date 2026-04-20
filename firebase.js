// ============================================================
// HESTIA - Firebase Module
// NU inițializăm Firebase aici. Sursa unică este app-core.js
// ============================================================

export { auth, database, storage } from './app-core.js';

import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { ref, set, push, get, onValue, update, remove, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { auth, database } from './app-core.js';

// ── Roluri utilizatori ──────────────────────────────────────
const USER_ROLES = {
    "copedatoro@gmail.com": "admin",
    "receptie@hestia.ro":   "receptie",
    "camerista@hestia.ro":  "camerista"
};

export function getRoleForEmail(email) {
    return USER_ROLES[email.toLowerCase()] || "receptie";
}

// ── Login cu Email și Parolă ────────────────────────────────
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, updateProfile } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

export async function hestiaLogin(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const role = getRoleForEmail(cred.user.email);
    return { user: cred.user, role };
}

// ── Creare cont nou ─────────────────────────────────────────
export async function hestiaSignup(name, email, password, department) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    await set(ref(database, 'users/' + cred.user.uid), {
        fullName: name,
        email: email,
        department: department,
        role: getRoleForEmail(email),
        createdAt: serverTimestamp()
    });
    return { user: cred.user };
}

// ── Login cu Google ─────────────────────────────────────────
export async function hestiaLoginWithGoogle() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    await set(ref(database, 'users/' + cred.user.uid), {
        fullName: cred.user.displayName,
        email: cred.user.email,
        lastLogin: serverTimestamp()
    });
    return { user: cred.user };
}

// ── Logout ──────────────────────────────────────────────────
export async function hestiaLogout() {
    await signOut(auth);
}

// ── Notificări ──────────────────────────────────────────────
export function sendNotification(type, data) {
    const notifRef = ref(database, 'notifications');
    return push(notifRef, {
        type,
        ...data,
        timestamp: serverTimestamp(),
        read: false
    });
}

export function listenNotifications(callback) {
    const notifRef = ref(database, 'notifications');
    return onValue(notifRef, (snapshot) => {
        const data = snapshot.val();
        if (!data) return;
        const list = Object.entries(data)
            .map(([id, val]) => ({ id, ...val }))
            .filter(n => !n.read)
            .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        callback(list);
    });
}

export function markNotificationRead(id) {
    return set(ref(database, `notifications/${id}/read`), true);
}

// ── Camere ──────────────────────────────────────────────────
export function syncRooms(rooms) {
    return set(ref(database, 'rooms'), rooms);
}

export function listenRooms(callback) {
    return onValue(ref(database, 'rooms'), (snapshot) => {
        const data = snapshot.val();
        if (data) callback(data);
    });
}

// ── Re-exporturi utile ──────────────────────────────────────
export { onAuthStateChanged, ref, set, push, get, onValue, update, remove, serverTimestamp };