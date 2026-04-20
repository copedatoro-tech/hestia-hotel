// ============================================================
// HESTIA HMS — app-payments.js
// Payment Processing with Stripe Integration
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

// ── Stripe Config ───────────────────────────────────────────
const STRIPE_PUBLIC_KEY = 'pk_live_YOUR_STRIPE_PUBLIC_KEY_HERE';
let stripe = null;
let stripeLoaded = false;

export async function initializeStripe() {
    if (stripeLoaded) return stripe;
    return new Promise((resolve) => {
        const script = document.createElement('script');
        script.src = 'https://js.stripe.com/v3/';
        script.onload = () => {
            stripe = window.Stripe(STRIPE_PUBLIC_KEY);
            stripeLoaded = true;
            console.log('[Payments] ✅ Stripe initialized');
            resolve(stripe);
        };
        script.onerror = () => {
            console.error('[Payments] ❌ Failed to load Stripe');
            resolve(null);
        };
        document.head.appendChild(script);
    });
}

// ── Payment Methods ────────────────────────────────────────
export const PAYMENT_METHODS = {
    'card':          { id: 'card',          name: 'Card Credit/Debit', icon: 'fa-credit-card', color: '#3498db', description: 'Visa, Mastercard, American Express' },
    'paypal':        { id: 'paypal',        name: 'PayPal',            icon: 'fa-paypal',      color: '#003087', description: 'PayPal account' },
    'bank_transfer': { id: 'bank_transfer', name: 'Bank Transfer',     icon: 'fa-university',  color: '#34495e', description: 'Direct bank transfer' },
    'apple_pay':     { id: 'apple_pay',     name: 'Apple Pay',         icon: 'fa-apple',       color: '#000',    description: 'Apple Pay' },
    'google_pay':    { id: 'google_pay',    name: 'Google Pay',        icon: 'fa-google',      color: '#4285f4', description: 'Google Pay' }
};

// ── Payment Status ────────────────────────────────────────
export const PAYMENT_STATUS = {
    'pending':    { label: 'Pending',    color: '#f39c12', icon: 'fa-hourglass-half' },
    'processing': { label: 'Processing', color: '#3498db', icon: 'fa-spinner' },
    'completed':  { label: 'Completed',  color: '#27ae60', icon: 'fa-check-circle' },
    'failed':     { label: 'Failed',     color: '#c0392b', icon: 'fa-times-circle' },
    'refunded':   { label: 'Refunded',   color: '#e74c3c', icon: 'fa-undo' }
};

// ── Create Payment Intent ──────────────────────────────────
export async function createPaymentIntent(paymentData) {
    try {
        const user = auth.currentUser;
        if (!user) return { success: false, message: 'Niciun utilizator autentificat' };

        const response = await fetch('/api/create-payment-intent', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${await user.getIdToken()}`
            },
            body: JSON.stringify({
                amount: Math.round(paymentData.amount * 100),
                currency: paymentData.currency || 'RON',
                description: paymentData.description,
                metadata: {
                    planId: paymentData.planId,
                    billingCycle: paymentData.billingCycle,
                    userId: user.uid
                }
            })
        });

        const data = await response.json();

        if (data.clientSecret) {
            return { success: true, clientSecret: data.clientSecret, paymentIntentId: data.paymentIntentId };
        }
        return { success: false, message: data.error || 'Failed to create payment intent' };

    } catch (error) {
        console.error('[Payments] Error creating payment intent:', error);
        return { success: false, message: `Eroare: ${error.message}` };
    }
}

// ── Confirm Payment ────────────────────────────────────────
export async function confirmPayment(paymentIntentId, paymentMethod) {
    try {
        if (!stripe) return { success: false, message: 'Stripe not initialized' };

        const result = await stripe.confirmCardPayment(paymentIntentId, {
            payment_method: {
                card: paymentMethod,
                billing_details: { name: 'Customer', email: auth.currentUser?.email }
            }
        });

        if (result.error) {
            return { success: false, message: result.error.message };
        }
        return { success: true, message: 'Plată realizată cu succes', paymentIntentId: result.paymentIntent.id };

    } catch (error) {
        console.error('[Payments] Error confirming payment:', error);
        return { success: false, message: `Eroare: ${error.message}` };
    }
}

// ── Process Subscription Payment ───────────────────────────
export async function processSubscriptionPayment(planId, billingCycle, paymentMethodId) {
    try {
        const user = auth.currentUser;
        if (!user) return { success: false, message: 'Niciun utilizator autentificat' };

        const response = await fetch('/api/process-subscription', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${await user.getIdToken()}`
            },
            body: JSON.stringify({ planId, billingCycle, paymentMethodId })
        });

        const data = await response.json();

        if (data.success) {
            await recordPayment({
                planId,
                amount: data.amount,
                currency: 'RON',
                billingCycle,
                paymentMethod: 'stripe_card',
                status: 'completed',
                transactionId: data.transactionId
            });
            return { success: true, message: 'Plată pentru abonament realizată cu succes', transactionId: data.transactionId };
        }
        return { success: false, message: data.error || 'Payment failed' };

    } catch (error) {
        console.error('[Payments] Error processing subscription payment:', error);
        return { success: false, message: `Eroare: ${error.message}` };
    }
}

// ── Record Payment ─────────────────────────────────────────
export async function recordPayment(paymentData) {
    try {
        const user = auth.currentUser;
        if (!user) return { success: false, message: 'Niciun utilizator autentificat' };

        const payment = {
            id: Date.now(),
            userId: user.uid,
            amount: paymentData.amount,
            currency: paymentData.currency || 'RON',
            planId: paymentData.planId,
            billingCycle: paymentData.billingCycle,
            paymentMethod: paymentData.paymentMethod,
            status: paymentData.status || 'completed',
            transactionId: paymentData.transactionId,
            description: paymentData.description || '',
            createdAt: new Date().toISOString(),
            metadata: paymentData.metadata || {}
        };

        await set(ref(database, `payments/${user.uid}/${payment.id}`), payment);

        const payments = JSON.parse(localStorage.getItem('paymentHistory') || '[]');
        payments.push(payment);
        localStorage.setItem('paymentHistory', JSON.stringify(payments));

        console.log('[Payments] ✅ Payment recorded:', payment.id);
        return { success: true, message: 'Plată înregistrată', payment };

    } catch (error) {
        console.error('[Payments] Error recording payment:', error);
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
        console.error('[Payments] Error getting payment history:', error);
        return [];
    }
}

// ── Get Payment Details ────────────────────────────────────
export async function getPaymentDetails(paymentId, userId = null) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return null;

        const snapshot = await get(ref(database, `payments/${targetUserId}/${paymentId}`));
        if (snapshot.exists()) return snapshot.val();

        const payments = JSON.parse(localStorage.getItem('paymentHistory') || '[]');
        return payments.find(p => p.id === parseInt(paymentId));

    } catch (error) {
        console.error('[Payments] Error getting payment details:', error);
        return null;
    }
}

// ── Refund Payment ─────────────────────────────────────────
export async function refundPayment(paymentId, reason = '', userId = null) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return { success: false, message: 'Niciun utilizator autentificat' };

        const payment = await getPaymentDetails(paymentId, targetUserId);
        if (!payment) return { success: false, message: 'Plată nu a fost găsită' };
        if (payment.status === 'refunded') return { success: false, message: 'Plată este deja refundată' };

        const response = await fetch('/api/refund-payment', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${await user.getIdToken()}`
            },
            body: JSON.stringify({ transactionId: payment.transactionId, amount: payment.amount, reason })
        });

        const data = await response.json();

        if (data.success) {
            await update(ref(database, `payments/${targetUserId}/${paymentId}`), {
                status: 'refunded',
                refundedAt: new Date().toISOString(),
                refundReason: reason,
                refundTransactionId: data.refundId
            });
            return { success: true, message: 'Plată refundată cu succes', refundId: data.refundId };
        }
        return { success: false, message: data.error || 'Refund failed' };

    } catch (error) {
        console.error('[Payments] Error refunding payment:', error);
        return { success: false, message: `Eroare: ${error.message}` };
    }
}

// ── Calculate Invoice Amount ───────────────────────────────
export function calculateInvoiceAmount(planPrice, billingCycle, discountCode = null) {
    let amount = planPrice;
    const discounts = { 'SAVE10': 0.10, 'SAVE20': 0.20, 'YEARLY15': 0.15 };
    const discount = discountCode ? (discounts[discountCode] || 0) : 0;
    amount = amount * (1 - discount);
    return {
        originalAmount: planPrice,
        discountedAmount: amount,
        discountPercent: discountCode ? ((planPrice - amount) / planPrice * 100).toFixed(1) : 0,
        currency: 'RON'
    };
}

// ── Validate Card ──────────────────────────────────────────
export async function validateCard(cardElement) {
    try {
        if (!stripe) return { valid: false, message: 'Stripe not initialized' };
        const { error, paymentMethod } = await stripe.createPaymentMethod({ type: 'card', card: cardElement });
        if (error) return { valid: false, message: error.message };
        return { valid: true, paymentMethod };
    } catch (error) {
        console.error('[Payments] Error validating card:', error);
        return { valid: false, message: error.message };
    }
}

// ── Generate Invoice ───────────────────────────────────────
export function generateInvoiceData(payment, plan) {
    const invoiceDate = new Date(payment.createdAt);
    const dueDate = new Date(invoiceDate);
    if (payment.billingCycle === 'yearly') {
        dueDate.setFullYear(dueDate.getFullYear() + 1);
    } else {
        dueDate.setMonth(dueDate.getMonth() + 1);
    }
    return {
        invoiceNumber: `INV-${payment.id}`,
        invoiceDate: invoiceDate.toLocaleDateString('ro-RO'),
        dueDate: dueDate.toLocaleDateString('ro-RO'),
        planName: plan.name,
        amount: payment.amount,
        currency: payment.currency,
        billingCycle: payment.billingCycle === 'yearly' ? 'Anual' : 'Lunar',
        paymentMethod: PAYMENT_METHODS[payment.paymentMethod]?.name || payment.paymentMethod,
        status: PAYMENT_STATUS[payment.status]?.label || 'Unknown',
        transactionId: payment.transactionId,
        description: payment.description
    };
}

// ── Send Invoice Email ─────────────────────────────────────
export async function sendInvoiceEmail(paymentId, userEmail, userId = null) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return { success: false, message: 'Niciun utilizator autentificat' };

        const payment = await getPaymentDetails(paymentId, targetUserId);
        if (!payment) return { success: false, message: 'Plată nu a fost găsită' };

        const response = await fetch('/api/send-invoice-email', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${await user.getIdToken()}`
            },
            body: JSON.stringify({ paymentId, email: userEmail || auth.currentUser?.email })
        });

        const data = await response.json();
        if (data.success) return { success: true, message: 'Invoice trimis pe email' };
        return { success: false, message: data.error || 'Failed to send email' };

    } catch (error) {
        console.error('[Payments] Error sending invoice email:', error);
        return { success: false, message: `Eroare: ${error.message}` };
    }
}

// ── Get Payment Stats ──────────────────────────────────────
export async function getPaymentStats(userId = null) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return null;

        const payments = await getPaymentHistory(targetUserId);
        const stats = { totalPayments: payments.length, totalAmount: 0, completedPayments: 0, failedPayments: 0, refundedPayments: 0, refundedAmount: 0, averageAmount: 0 };

        payments.forEach(p => {
            stats.totalAmount += p.amount || 0;
            if (p.status === 'completed') stats.completedPayments++;
            else if (p.status === 'failed') stats.failedPayments++;
            else if (p.status === 'refunded') { stats.refundedPayments++; stats.refundedAmount += p.amount || 0; }
        });

        stats.averageAmount = stats.totalPayments > 0 ? (stats.totalAmount / stats.totalPayments).toFixed(2) : 0;
        return stats;

    } catch (error) {
        console.error('[Payments] Error getting payment stats:', error);
        return null;
    }
}

console.log('[Payments] ✅ Module loaded successfully');