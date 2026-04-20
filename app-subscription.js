// ============================================================
// HESTIA HMS — app-subscription.js
// Subscription & Trial Period Management
// ============================================================
// IMPORTANT: Nu inițializăm Firebase aici.
// auth și database vin din app-core.js (sursa unică)
// ============================================================

import { auth, database } from './app-core.js';
import {
    ref,
    set,
    get,
    update,
    remove
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// ── Subscription Plans ──────────────────────────────────────
export const SUBSCRIPTION_PLANS = {
    'free': {
        id: 'free',
        name: 'Free',
        monthlyPrice: 0,
        yearlyPrice: 0,
        description: 'Perfect pentru a testa HESTIA',
        features: [
            '✅ Dashboard Bază',
            '✅ Gestionare 5 Camere',
            '✅ Rezervări Simple',
            '❌ Chat Inter-departamente',
            '❌ Task Management',
            '❌ Checkout Workflow',
            '❌ Backup Automat',
            '❌ Rapoarte Avansate'
        ],
        maxRooms: 5, maxUsers: 1, maxReservations: 50,
        hasBackup: false, hasAdvancedReports: false, hasCheckoutWorkflow: false,
        hasMessaging: false, hasTasks: false, trialDays: 14, color: '#95a5a6'
    },
    'starter': {
        id: 'starter',
        name: 'Starter',
        monthlyPrice: 49,
        yearlyPrice: 490,
        description: 'Pentru mici hoteluri cu 1-2 angajați',
        features: [
            '✅ Dashboard Complet',
            '✅ Gestionare 20 Camere',
            '✅ Rezervări Avansate',
            '✅ Chat Inter-departamente',
            '✅ Task Management Bază',
            '❌ Checkout Workflow Complet',
            '❌ Backup Automat în Cloud',
            '❌ Rapoarte Avansate'
        ],
        maxRooms: 20, maxUsers: 3, maxReservations: 500,
        hasBackup: false, hasAdvancedReports: false, hasCheckoutWorkflow: false,
        hasMessaging: true, hasTasks: true, trialDays: 14, color: '#3498db'
    },
    'professional': {
        id: 'professional',
        name: 'Professional',
        monthlyPrice: 99,
        yearlyPrice: 990,
        description: 'Pentru hoteluri medii cu departamente',
        features: [
            '✅ Dashboard Complet',
            '✅ Gestionare 50 Camere',
            '✅ Rezervări Avansate',
            '✅ Chat Inter-departamente',
            '✅ Task Management Complet',
            '✅ Checkout Workflow Bază',
            '✅ Backup Automat (Zilnic)',
            '✅ Rapoarte Avansate'
        ],
        maxRooms: 50, maxUsers: 10, maxReservations: 2000,
        hasBackup: true, hasAdvancedReports: true, hasCheckoutWorkflow: true,
        hasMessaging: true, hasTasks: true, trialDays: 30, color: '#27ae60'
    },
    'enterprise': {
        id: 'enterprise',
        name: 'Enterprise',
        monthlyPrice: 199,
        yearlyPrice: 1990,
        description: 'Pentru lanțuri de hoteluri și resorturi mari',
        features: [
            '✅ Toate Caracteristicile',
            '✅ Gestionare Nelimitată de Camere',
            '✅ Utilizatori Nelimitați',
            '✅ Chat Inter-departamente Avansat',
            '✅ Task Management Avansat',
            '✅ Checkout Workflow Complet',
            '✅ Backup Automat (Orar)',
            '✅ Rapoarte Personalizate',
            '✅ API Access',
            '✅ Support Prioritar 24/7'
        ],
        maxRooms: 999999, maxUsers: 999999, maxReservations: 999999,
        hasBackup: true, hasAdvancedReports: true, hasCheckoutWorkflow: true,
        hasMessaging: true, hasTasks: true, hasAPI: true, hasPremiumSupport: true,
        trialDays: 30, color: '#c0392b'
    }
};

// ── Get Current Subscription ────────────────────────────────
export async function getCurrentSubscription(userId = null) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;

        if (!targetUserId) {
            return {
                planId: 'free', status: 'active',
                startDate: new Date().toISOString(), endDate: null,
                trialActive: true, trialStartDate: new Date().toISOString(),
                trialDaysRemaining: 14, features: SUBSCRIPTION_PLANS['free']
            };
        }

        const snapshot = await get(ref(database, `subscriptions/${targetUserId}`));

        if (snapshot.exists()) {
            const subscription = snapshot.val();

            if (subscription.trialActive && subscription.trialStartDate) {
                const trialStart = new Date(subscription.trialStartDate);
                const trialDays = SUBSCRIPTION_PLANS[subscription.planId]?.trialDays || 14;
                const trialEnd = new Date(trialStart);
                trialEnd.setDate(trialEnd.getDate() + trialDays);
                const daysRemaining = Math.ceil((trialEnd - new Date()) / (1000 * 60 * 60 * 24));
                subscription.trialDaysRemaining = Math.max(0, daysRemaining);
                subscription.trialActive = daysRemaining > 0;
            }

            return subscription;
        } else {
            const defaultSub = {
                planId: 'free', status: 'active',
                startDate: new Date().toISOString(), endDate: null,
                trialActive: true, trialStartDate: new Date().toISOString(),
                trialDaysRemaining: 14, createdAt: new Date().toISOString()
            };
            await set(ref(database, `subscriptions/${targetUserId}`), defaultSub);
            return defaultSub;
        }

    } catch (error) {
        console.error('[Subscription] Error getting subscription:', error);
        return { planId: 'free', status: 'active', trialActive: true, trialDaysRemaining: 14 };
    }
}

// ── Upgrade Subscription ────────────────────────────────────
export async function upgradeSubscription(newPlanId, billingCycle = 'monthly', userId = null) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return { success: false, message: 'Niciun utilizator autentificat' };
        if (!SUBSCRIPTION_PLANS[newPlanId]) return { success: false, message: 'Plan invalid' };

        const plan = SUBSCRIPTION_PLANS[newPlanId];
        const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
        const startDate = new Date();
        const endDate = new Date();
        if (billingCycle === 'yearly') endDate.setFullYear(endDate.getFullYear() + 1);
        else endDate.setMonth(endDate.getMonth() + 1);

        const subscription = {
            planId: newPlanId, status: 'active', billingCycle, price,
            startDate: startDate.toISOString(), endDate: endDate.toISOString(),
            trialActive: false, trialStartDate: null, trialDaysRemaining: 0,
            autoRenew: true, lastPaymentDate: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        await set(ref(database, `subscriptions/${targetUserId}`), subscription);
        localStorage.setItem('subscriptionInfo', JSON.stringify(subscription));

        console.log('[Subscription] ✅ Upgraded to:', newPlanId);
        return { success: true, message: `Upgrade la ${plan.name} realizat cu succes!`, subscription };

    } catch (error) {
        console.error('[Subscription] Error upgrading subscription:', error);
        return { success: false, message: `Eroare: ${error.message}` };
    }
}

// ── Downgrade Subscription ──────────────────────────────────
export async function downgradeSubscription(newPlanId, userId = null) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return { success: false, message: 'Niciun utilizator autentificat' };
        if (!SUBSCRIPTION_PLANS[newPlanId]) return { success: false, message: 'Plan invalid' };

        const plan = SUBSCRIPTION_PLANS[newPlanId];
        const currentDate = new Date();
        const endDate = new Date();
        endDate.setMonth(endDate.getMonth() + 1);

        const subscription = {
            planId: newPlanId, status: 'active', billingCycle: 'monthly',
            price: plan.monthlyPrice, startDate: currentDate.toISOString(),
            endDate: endDate.toISOString(), trialActive: false, autoRenew: true,
            downgradedAt: currentDate.toISOString(), updatedAt: currentDate.toISOString()
        };

        await set(ref(database, `subscriptions/${targetUserId}`), subscription);
        localStorage.setItem('subscriptionInfo', JSON.stringify(subscription));

        return { success: true, message: `Downgrade la ${plan.name} realizat cu succes!`, subscription };

    } catch (error) {
        console.error('[Subscription] Error downgrading subscription:', error);
        return { success: false, message: `Eroare: ${error.message}` };
    }
}

// ── Cancel Subscription ────────────────────────────────────
export async function cancelSubscription(userId = null) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return { success: false, message: 'Niciun utilizator autentificat' };

        const snapshot = await get(ref(database, `subscriptions/${targetUserId}`));
        if (snapshot.exists()) {
            const subscription = snapshot.val();
            subscription.status = 'cancelled';
            subscription.cancelledAt = new Date().toISOString();
            subscription.autoRenew = false;
            await set(ref(database, `subscriptions/${targetUserId}`), subscription);
            localStorage.setItem('subscriptionInfo', JSON.stringify(subscription));
            return { success: true, message: 'Abonament anulat cu succes', subscription };
        }
        return { success: false, message: 'Niciun abonament activ' };

    } catch (error) {
        console.error('[Subscription] Error cancelling subscription:', error);
        return { success: false, message: `Eroare: ${error.message}` };
    }
}

// ── Extend Trial Period ────────────────────────────────────
export async function extendTrialPeriod(userId = null, extraDays = 7) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return { success: false, message: 'Niciun utilizator autentificat' };

        const snapshot = await get(ref(database, `subscriptions/${targetUserId}`));
        if (snapshot.exists()) {
            const subscription = snapshot.val();
            if (subscription.trialActive && subscription.trialStartDate) {
                const trialStart = new Date(subscription.trialStartDate);
                const currentTrialDays = SUBSCRIPTION_PLANS[subscription.planId]?.trialDays || 14;
                const newTrialEnd = new Date(trialStart);
                newTrialEnd.setDate(newTrialEnd.getDate() + currentTrialDays + extraDays);
                const daysRemaining = Math.ceil((newTrialEnd - new Date()) / (1000 * 60 * 60 * 24));

                subscription.trialDaysRemaining = daysRemaining;
                subscription.trialExtendedAt = new Date().toISOString();
                await set(ref(database, `subscriptions/${targetUserId}`), subscription);
                localStorage.setItem('subscriptionInfo', JSON.stringify(subscription));

                return { success: true, message: `Perioada de probă extinsă cu ${extraDays} zile!`, subscription };
            }
        }
        return { success: false, message: 'Perioada de probă nu este activă' };

    } catch (error) {
        console.error('[Subscription] Error extending trial:', error);
        return { success: false, message: `Eroare: ${error.message}` };
    }
}

// ── Check Feature Access ────────────────────────────────────
export async function hasFeatureAccess(featureName, userId = null) {
    try {
        const subscription = await getCurrentSubscription(userId);
        const plan = SUBSCRIPTION_PLANS[subscription.planId];
        if (!plan) return false;

        const featureMap = {
            'messaging': plan.hasMessaging,
            'tasks': plan.hasTasks,
            'checkout': plan.hasCheckoutWorkflow,
            'backup': plan.hasBackup,
            'reports': plan.hasAdvancedReports,
            'api': plan.hasAPI,
            'premium_support': plan.hasPremiumSupport
        };
        return featureMap[featureName] || false;

    } catch (error) {
        console.error('[Subscription] Error checking feature access:', error);
        return false;
    }
}

// ── Check Room Limit ────────────────────────────────────────
export async function checkRoomLimit(currentRoomCount, userId = null) {
    try {
        const subscription = await getCurrentSubscription(userId);
        const plan = SUBSCRIPTION_PLANS[subscription.planId];
        if (!plan) return { allowed: false, message: 'Plan nu a putut fi încărcat' };

        if (currentRoomCount >= plan.maxRooms) {
            return {
                allowed: false,
                message: `Limita de ${plan.maxRooms} camere atinsă. Upgrade-ați pentru mai multe camere.`,
                limit: plan.maxRooms, current: currentRoomCount
            };
        }
        return { allowed: true, limit: plan.maxRooms, current: currentRoomCount, remaining: plan.maxRooms - currentRoomCount };

    } catch (error) {
        console.error('[Subscription] Error checking room limit:', error);
        return { allowed: true };
    }
}

// ── Check User Limit ────────────────────────────────────────
export async function checkUserLimit(currentUserCount, userId = null) {
    try {
        const subscription = await getCurrentSubscription(userId);
        const plan = SUBSCRIPTION_PLANS[subscription.planId];
        if (!plan) return { allowed: false, message: 'Plan nu a putut fi încărcat' };

        if (currentUserCount >= plan.maxUsers) {
            return {
                allowed: false,
                message: `Limita de ${plan.maxUsers} utilizatori atinsă. Upgrade-ați pentru mai mulți utilizatori.`,
                limit: plan.maxUsers, current: currentUserCount
            };
        }
        return { allowed: true, limit: plan.maxUsers, current: currentUserCount, remaining: plan.maxUsers - currentUserCount };

    } catch (error) {
        console.error('[Subscription] Error checking user limit:', error);
        return { allowed: true };
    }
}

// ── Get Subscription Status ────────────────────────────────
export async function getSubscriptionStatus(userId = null) {
    try {
        const subscription = await getCurrentSubscription(userId);
        const plan = SUBSCRIPTION_PLANS[subscription.planId];

        const status = {
            plan, subscription,
            isActive: subscription.status === 'active',
            isTrialActive: subscription.trialActive && subscription.trialDaysRemaining > 0,
            trialDaysRemaining: subscription.trialDaysRemaining,
            daysUntilRenewal: null
        };

        if (subscription.endDate) {
            const daysRemaining = Math.ceil((new Date(subscription.endDate) - new Date()) / (1000 * 60 * 60 * 24));
            status.daysUntilRenewal = Math.max(0, daysRemaining);
        }

        return status;

    } catch (error) {
        console.error('[Subscription] Error getting subscription status:', error);
        return null;
    }
}

// ── Create Payment Record ──────────────────────────────────
export async function createPaymentRecord(paymentData, userId = null) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return { success: false, message: 'Niciun utilizator autentificat' };

        const payment = {
            id: Date.now(),
            userId: targetUserId,
            planId: paymentData.planId,
            amount: paymentData.amount,
            currency: paymentData.currency || 'RON',
            billingCycle: paymentData.billingCycle,
            paymentMethod: paymentData.paymentMethod,
            status: 'completed',
            transactionId: paymentData.transactionId,
            createdAt: new Date().toISOString()
        };

        await set(ref(database, `payments/${targetUserId}/${payment.id}`), payment);

        const payments = JSON.parse(localStorage.getItem('paymentHistory') || '[]');
        payments.push(payment);
        localStorage.setItem('paymentHistory', JSON.stringify(payments));

        return { success: true, message: 'Plată înregistrată cu succes', payment };

    } catch (error) {
        console.error('[Subscription] Error creating payment record:', error);
        return { success: false, message: `Eroare: ${error.message}` };
    }
}

// ── Get Payment History ────────────────────────────────────
export async function getPaymentHistory(userId = null) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return [];

        const snapshot = await get(ref(database, `payments/${targetUserId}`));
        if (snapshot.exists()) {
            const payments = [];
            snapshot.forEach(child => payments.push(child.val()));
            return payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        }
        return JSON.parse(localStorage.getItem('paymentHistory') || '[]');

    } catch (error) {
        console.error('[Subscription] Error getting payment history:', error);
        return [];
    }
}

// ── Generate Invoice ───────────────────────────────────────
export function generateInvoice(payment, subscription) {
    const plan = SUBSCRIPTION_PLANS[subscription.planId];
    return {
        invoiceNumber: `INV-${payment.id}`,
        invoiceDate: new Date(payment.createdAt).toLocaleDateString('ro-RO'),
        planName: plan.name,
        planPrice: payment.amount,
        billingCycle: payment.billingCycle === 'yearly' ? 'Anual' : 'Lunar',
        currency: payment.currency,
        transactionId: payment.transactionId,
        paymentStatus: 'Plătit',
        dueDate: new Date(new Date(payment.createdAt).getTime() + (payment.billingCycle === 'yearly' ? 365 : 30) * 24 * 60 * 60 * 1000).toLocaleDateString('ro-RO')
    };
}

console.log('[Subscription] ✅ Module loaded successfully');