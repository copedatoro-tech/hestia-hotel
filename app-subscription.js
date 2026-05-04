// ============================================================
// HESTIA HMS — app-subscription.js (v2 — i18n complet)
// ============================================================

import { auth, database } from './app-core.js';
import i18n from './i18n.js';
import {
  ref, set, get, update, remove
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const ENTERPRISE_TRIAL_DAYS = 14;
const T = (key, fb) => i18n.t(key) || fb || key;

// ── Subscription Plans ──────────────────────────────────────
// Funcție care returnează planurile cu textele traduse dinamic
export function getSubscriptionPlans() {
  return {
    'free': {
      id: 'free',
      name: T('plan_free_name', 'Free'),
      monthlyPrice: 0,
      yearlyPrice: 0,
      description: T('plan_free_desc', 'Perfect to test HESTIA'),
      features: [
        T('feat_free_1', '✅ Basic Dashboard'),
        T('feat_free_2', '✅ Manage 5 Rooms'),
        T('feat_free_3', '✅ Simple Reservations'),
        T('feat_free_4', '❌ Department Chat'),
        T('feat_free_5', '❌ Task Management'),
        T('feat_free_6', '❌ Checkout Workflow'),
        T('feat_free_7', '❌ Automatic Backup'),
        T('feat_free_8', '❌ Advanced Reports'),
      ],
      maxRooms: 5,
      maxUsers: 1,
      maxReservations: 50,
      hasBackup: false,
      hasAdvancedReports: false,
      hasCheckoutWorkflow: false,
      hasMessaging: false,
      hasTasks: false,
      hasAPI: false,
      hasPremiumSupport: false,
      color: '#95a5a6'
    },
    'starter': {
      id: 'starter',
      name: T('plan_starter_name', 'Starter'),
      monthlyPrice: 49,
      yearlyPrice: 499,
      description: T('plan_starter_desc', 'For small hotels with 1-2 staff'),
      features: [
        T('feat_starter_1', '✅ Full Dashboard'),
        T('feat_starter_2', '✅ Manage 20 Rooms'),
        T('feat_starter_3', '✅ Advanced Reservations'),
        T('feat_starter_4', '✅ Department Chat'),
        T('feat_starter_5', '✅ Basic Task Management'),
        T('feat_starter_6', '❌ Full Checkout Workflow'),
        T('feat_starter_7', '❌ Automatic Cloud Backup'),
        T('feat_starter_8', '❌ Advanced Reports'),
      ],
      maxRooms: 20,
      maxUsers: 3,
      maxReservations: 500,
      hasBackup: false,
      hasAdvancedReports: false,
      hasCheckoutWorkflow: false,
      hasMessaging: true,
      hasTasks: true,
      hasAPI: false,
      hasPremiumSupport: false,
      color: '#3498db'
    },
    'professional': {
      id: 'professional',
      name: T('plan_professional_name', 'Professional'),
      monthlyPrice: 99,
      yearlyPrice: 999,
      description: T('plan_professional_desc', 'For medium hotels with departments'),
      features: [
        T('feat_pro_1', '✅ Full Dashboard'),
        T('feat_pro_2', '✅ Manage 50 Rooms'),
        T('feat_pro_3', '✅ Advanced Reservations'),
        T('feat_pro_4', '✅ Department Chat'),
        T('feat_pro_5', '✅ Full Task Management'),
        T('feat_pro_6', '✅ Basic Checkout Workflow'),
        T('feat_pro_7', '✅ Automatic Backup (Daily)'),
        T('feat_pro_8', '✅ Advanced Reports'),
      ],
      maxRooms: 50,
      maxUsers: 10,
      maxReservations: 2000,
      hasBackup: true,
      hasAdvancedReports: true,
      hasCheckoutWorkflow: true,
      hasMessaging: true,
      hasTasks: true,
      hasAPI: false,
      hasPremiumSupport: false,
      color: '#27ae60'
    },
    'enterprise': {
      id: 'enterprise',
      name: T('plan_enterprise_name', 'Enterprise'),
      monthlyPrice: 199,
      yearlyPrice: 1999,
      description: T('plan_enterprise_desc', 'For hotel chains and large resorts'),
      features: [
        T('feat_ent_1', '✅ All Features'),
        T('feat_ent_2', '✅ Unlimited Room Management'),
        T('feat_ent_3', '✅ Unlimited Users'),
        T('feat_ent_4', '✅ Advanced Department Chat'),
        T('feat_ent_5', '✅ Advanced Task Management'),
        T('feat_ent_6', '✅ Full Checkout Workflow'),
        T('feat_ent_7', '✅ Automatic Backup (Hourly)'),
        T('feat_ent_8', '✅ Custom Reports'),
        T('feat_ent_9', '✅ API Access'),
      ],
      maxRooms: 999999,
      maxUsers: 999999,
      maxReservations: 999999,
      hasBackup: true,
      hasAdvancedReports: true,
      hasCheckoutWorkflow: true,
      hasMessaging: true,
      hasTasks: true,
      hasAPI: true,
      hasPremiumSupport: false,
      color: '#c0392b'
    }
  };
}

// Păstrăm și SUBSCRIPTION_PLANS ca alias static (pentru compatibilitate cu codul existent)
// Dar se recomandă să folosești getSubscriptionPlans() oriunde afișezi text
export const SUBSCRIPTION_PLANS = {
  free:         { id:'free',         monthlyPrice:0,   yearlyPrice:0,    maxRooms:5,      maxUsers:1,      maxReservations:50,    hasBackup:false, hasAdvancedReports:false, hasCheckoutWorkflow:false, hasMessaging:false, hasTasks:false, hasAPI:false, hasPremiumSupport:false, color:'#95a5a6' },
  starter:      { id:'starter',      monthlyPrice:49,  yearlyPrice:499,  maxRooms:20,     maxUsers:3,      maxReservations:500,   hasBackup:false, hasAdvancedReports:false, hasCheckoutWorkflow:false, hasMessaging:true,  hasTasks:true,  hasAPI:false, hasPremiumSupport:false, color:'#3498db' },
  professional: { id:'professional', monthlyPrice:99,  yearlyPrice:999,  maxRooms:50,     maxUsers:10,     maxReservations:2000,  hasBackup:true,  hasAdvancedReports:true,  hasCheckoutWorkflow:true,  hasMessaging:true,  hasTasks:true,  hasAPI:false, hasPremiumSupport:false, color:'#27ae60' },
  enterprise:   { id:'enterprise',   monthlyPrice:199, yearlyPrice:1999, maxRooms:999999, maxUsers:999999, maxReservations:999999,hasBackup:true,  hasAdvancedReports:true,  hasCheckoutWorkflow:true,  hasMessaging:true,  hasTasks:true,  hasAPI:true,  hasPremiumSupport:false, color:'#c0392b' },
};

// ── Get Current Subscription ────────────────────────────────
export async function getCurrentSubscription(userId = null) {
  try {
    const user = auth.currentUser;
    const targetUserId = userId || user?.uid;

    const buildFree = () => ({
      planId: 'free', status: 'active', billingCycle: 'monthly', price: 0,
      startDate: new Date().toISOString(), endDate: null,
      trialActive: false, trialStartDate: null,
      trialDaysRemaining: 0, trialDurationDays: 0,
      autoRenew: false,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    });

    if (!targetUserId) return buildFree();

    const snapRef = ref(database, `subscriptions/${targetUserId}`);
    const snapshot = await get(snapRef);

    if (snapshot.exists()) {
      const subscription = snapshot.val();

      if (subscription.trialActive && subscription.trialStartDate) {
        const trialStart = new Date(subscription.trialStartDate);
        const trialDurationDays = subscription.trialDurationDays || ENTERPRISE_TRIAL_DAYS;
        const trialEnd = new Date(trialStart);
        trialEnd.setDate(trialEnd.getDate() + trialDurationDays);

        const diffMs = trialEnd - new Date();
        const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

        if (daysRemaining > 0) {
          subscription.trialDaysRemaining = daysRemaining;
          subscription.trialActive = true;
        } else {
          const freeSub = buildFree();
          await set(snapRef, freeSub);
          localStorage.setItem('subscriptionInfo', JSON.stringify(freeSub));
          return freeSub;
        }
      }
      return subscription;
    } else {
      const defaultSub = buildFree();
      await set(ref(database, `subscriptions/${targetUserId}`), defaultSub);
      return defaultSub;
    }
  } catch (error) {
    console.error('[Subscription] Error getting subscription:', error);
    return { planId: 'free', status: 'active', trialActive: false, trialDaysRemaining: 0 };
  }
}

// ── Start Enterprise Trial ──────────────────────────────────
export async function startEnterpriseTrial(userId = null) {
  try {
    const user = auth.currentUser;
    const targetUserId = userId || user?.uid;
    if (!targetUserId) return { success: false, message: T('sub_msg_no_user') };

    const now = new Date();
    const subscription = {
      planId: 'enterprise', status: 'active', billingCycle: 'trial', price: 0,
      startDate: now.toISOString(), endDate: null,
      trialActive: true, trialStartDate: now.toISOString(),
      trialDaysRemaining: ENTERPRISE_TRIAL_DAYS,
      trialDurationDays: ENTERPRISE_TRIAL_DAYS,
      autoRenew: false,
      createdAt: now.toISOString(), updatedAt: now.toISOString()
    };

    await set(ref(database, `subscriptions/${targetUserId}`), subscription);
    localStorage.setItem('subscriptionInfo', JSON.stringify(subscription));

    return {
      success: true,
      message: T('sub_msg_trial_activated').replace('{days}', ENTERPRISE_TRIAL_DAYS),
      subscription
    };
  } catch (error) {
    console.error('[Subscription] Error starting Enterprise trial:', error);
    return { success: false, message: `${T('error_occurred')}: ${error.message}` };
  }
}

// ── Upgrade Subscription ────────────────────────────────────
export async function upgradeSubscription(newPlanId, billingCycle = 'monthly', userId = null) {
  try {
    const user = auth.currentUser;
    const targetUserId = userId || user?.uid;
    if (!targetUserId) return { success: false, message: T('sub_msg_no_user') };
    if (!SUBSCRIPTION_PLANS[newPlanId]) return { success: false, message: T('sub_msg_invalid_plan') };

    const plan = SUBSCRIPTION_PLANS[newPlanId];
    const plans = getSubscriptionPlans();
    const planTranslated = plans[newPlanId];
    const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
    const startDate = new Date();
    const endDate = new Date();
    if (billingCycle === 'yearly') endDate.setFullYear(endDate.getFullYear() + 1);
    else endDate.setMonth(endDate.getMonth() + 1);

    const subscription = {
      planId: newPlanId, status: 'active', billingCycle, price,
      startDate: startDate.toISOString(), endDate: endDate.toISOString(),
      trialActive: false, trialStartDate: null,
      trialDaysRemaining: 0, trialDurationDays: 0,
      autoRenew: true,
      lastPaymentDate: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await set(ref(database, `subscriptions/${targetUserId}`), subscription);
    localStorage.setItem('subscriptionInfo', JSON.stringify(subscription));

    return {
      success: true,
      message: T('sub_msg_upgraded').replace('{plan}', planTranslated?.name || newPlanId),
      subscription
    };
  } catch (error) {
    console.error('[Subscription] Error upgrading subscription:', error);
    return { success: false, message: `${T('error_occurred')}: ${error.message}` };
  }
}

// ── Downgrade Subscription ──────────────────────────────────
export async function downgradeSubscription(newPlanId, userId = null) {
  try {
    const user = auth.currentUser;
    const targetUserId = userId || user?.uid;
    if (!targetUserId) return { success: false, message: T('sub_msg_no_user') };
    if (!SUBSCRIPTION_PLANS[newPlanId]) return { success: false, message: T('sub_msg_invalid_plan') };

    const plan = SUBSCRIPTION_PLANS[newPlanId];
    const plans = getSubscriptionPlans();
    const planTranslated = plans[newPlanId];
    const currentDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + 1);

    const subscription = {
      planId: newPlanId, status: 'active', billingCycle: 'monthly',
      price: plan.monthlyPrice,
      startDate: currentDate.toISOString(), endDate: endDate.toISOString(),
      trialActive: false, trialStartDate: null,
      trialDaysRemaining: 0, trialDurationDays: 0,
      autoRenew: true,
      downgradedAt: currentDate.toISOString(),
      updatedAt: currentDate.toISOString()
    };

    await set(ref(database, `subscriptions/${targetUserId}`), subscription);
    localStorage.setItem('subscriptionInfo', JSON.stringify(subscription));

    return {
      success: true,
      message: T('sub_msg_downgraded').replace('{plan}', planTranslated?.name || newPlanId),
      subscription
    };
  } catch (error) {
    console.error('[Subscription] Error downgrading subscription:', error);
    return { success: false, message: `${T('error_occurred')}: ${error.message}` };
  }
}

// ── Cancel Subscription ────────────────────────────────────
export async function cancelSubscription(userId = null) {
  try {
    const user = auth.currentUser;
    const targetUserId = userId || user?.uid;
    if (!targetUserId) return { success: false, message: T('sub_msg_no_user') };

    const snapshot = await get(ref(database, `subscriptions/${targetUserId}`));
    if (snapshot.exists()) {
      const subscription = snapshot.val();
      subscription.status = 'cancelled';
      subscription.cancelledAt = new Date().toISOString();
      subscription.autoRenew = false;
      await set(ref(database, `subscriptions/${targetUserId}`), subscription);
      localStorage.setItem('subscriptionInfo', JSON.stringify(subscription));
      return { success: true, message: T('sub_msg_cancelled'), subscription };
    }
    return { success: false, message: T('sub_msg_no_active_sub') };
  } catch (error) {
    console.error('[Subscription] Error cancelling subscription:', error);
    return { success: false, message: `${T('error_occurred')}: ${error.message}` };
  }
}

// ── Extend Trial Period ────────────────────────────────────
export async function extendTrialPeriod(userId = null, extraDays = 7) {
  try {
    const user = auth.currentUser;
    const targetUserId = userId || user?.uid;
    if (!targetUserId) return { success: false, message: T('sub_msg_no_user') };

    const snapRef = ref(database, `subscriptions/${targetUserId}`);
    const snapshot = await get(snapRef);
    if (snapshot.exists()) {
      const subscription = snapshot.val();
      if (subscription.trialActive && subscription.trialStartDate) {
        const trialStart = new Date(subscription.trialStartDate);
        const baseDuration = subscription.trialDurationDays || ENTERPRISE_TRIAL_DAYS;
        const newTrialEnd = new Date(trialStart);
        const totalDuration = baseDuration + extraDays;
        newTrialEnd.setDate(newTrialEnd.getDate() + totalDuration);
        const daysRemaining = Math.ceil((newTrialEnd - new Date()) / (1000 * 60 * 60 * 24));

        subscription.trialDurationDays = totalDuration;
        subscription.trialDaysRemaining = Math.max(0, daysRemaining);
        subscription.trialExtendedAt = new Date().toISOString();

        await set(snapRef, subscription);
        localStorage.setItem('subscriptionInfo', JSON.stringify(subscription));

        return {
          success: true,
          message: T('sub_msg_trial_extended').replace('{days}', extraDays),
          subscription
        };
      }
    }
    return { success: false, message: T('sub_msg_trial_not_active') };
  } catch (error) {
    console.error('[Subscription] Error extending trial:', error);
    return { success: false, message: `${T('error_occurred')}: ${error.message}` };
  }
}

// ── Check Feature Access ────────────────────────────────────
export async function hasFeatureAccess(featureName, userId = null) {
  try {
    const subscription = await getCurrentSubscription(userId);
    const plan = SUBSCRIPTION_PLANS[subscription.planId];
    if (!plan) return false;
    const featureMap = {
      'messaging': plan.hasMessaging, 'tasks': plan.hasTasks,
      'checkout': plan.hasCheckoutWorkflow, 'backup': plan.hasBackup,
      'reports': plan.hasAdvancedReports, 'api': plan.hasAPI,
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
    if (!plan) return { allowed: false, message: T('sub_msg_plan_loaded_err') };

    if (currentRoomCount >= plan.maxRooms) {
      return {
        allowed: false,
        message: T('sub_room_limit').replace('{max}', plan.maxRooms),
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
    if (!plan) return { allowed: false, message: T('sub_msg_plan_loaded_err') };

    if (currentUserCount >= plan.maxUsers) {
      return {
        allowed: false,
        message: T('sub_user_limit').replace('{max}', plan.maxUsers),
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
      trialDaysRemaining: subscription.trialDaysRemaining || 0,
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
    if (!targetUserId) return { success: false, message: T('sub_msg_no_user') };

    const payment = {
      id: Date.now(), userId: targetUserId,
      planId: paymentData.planId, amount: paymentData.amount,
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

    return { success: true, message: T('sub_msg_payment_ok'), payment };
  } catch (error) {
    console.error('[Subscription] Error creating payment record:', error);
    return { success: false, message: `${T('error_occurred')}: ${error.message}` };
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
  const plans = getSubscriptionPlans();
  const plan = plans[subscription.planId] || SUBSCRIPTION_PLANS[subscription.planId];
  return {
    invoiceNumber: `INV-${payment.id}`,
    invoiceDate: new Date(payment.createdAt).toLocaleDateString(i18n.lang === 'de' ? 'de-DE' : 'ro-RO'),
    planName: plan?.name || subscription.planId,
    planPrice: payment.amount,
    billingCycle: payment.billingCycle === 'yearly' ? T('inv_billing_yearly', 'Annual') : T('inv_billing_monthly', 'Monthly'),
    currency: payment.currency,
    transactionId: payment.transactionId,
    paymentStatus: T('inv_paid', 'Paid'),
    dueDate: new Date(
      new Date(payment.createdAt).getTime() +
      (payment.billingCycle === 'yearly' ? 365 : 30) * 24 * 60 * 60 * 1000
    ).toLocaleDateString(i18n.lang === 'de' ? 'de-DE' : 'ro-RO')
  };
}

console.log('[Subscription] ✅ Module loaded successfully (i18n enabled)');