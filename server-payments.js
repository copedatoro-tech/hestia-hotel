// ============================================================
// HESTIA HMS — server-payments.js (Backend)
// Stripe Integration & Payment Processing
// Run on: Node.js + Express Backend
// ============================================================

const express = require('express');
const stripe = require('stripe')('sk_live_YOUR_STRIPE_SECRET_KEY_HERE');
const admin = require('firebase-admin');
const router = express.Router();

// Firebase Admin Setup (if not already done)
// admin.initializeApp({ ... });

// ── Create Payment Intent ──────────────────────────────────
router.post('/api/create-payment-intent', async (req, res) => {
    try {
        const { amount, currency, description, metadata } = req.body;
        const userId = req.user.uid; // From Firebase Auth middleware

        if (!amount || amount <= 0) {
            return res.status(400).json({ error: 'Invalid amount' });
        }

        // Create payment intent
        const paymentIntent = await stripe.paymentIntents.create({
            amount: amount,
            currency: currency || 'ron',
            description: description,
            metadata: {
                ...metadata,
                userId: userId
            }
        });

        res.json({
            clientSecret: paymentIntent.client_secret,
            paymentIntentId: paymentIntent.id
        });

    } catch (error) {
        console.error('Error creating payment intent:', error);
        res.status(500).json({ error: error.message });
    }
});

// ── Process Subscription ───────────────────────────────────
router.post('/api/process-subscription', async (req, res) => {
    try {
        const { planId, billingCycle, paymentMethodId } = req.body;
        const userId = req.user.uid;

        // Get plan price
        const plans = {
            'starter': { monthly: 4900, yearly: 49000 },
            'professional': { monthly: 9900, yearly: 99000 },
            'enterprise': { monthly: 19900, yearly: 199000 }
        };

        const planPrices = plans[planId];
        if (!planPrices) {
            return res.status(400).json({ error: 'Invalid plan' });
        }

        const amount = billingCycle === 'yearly' ? planPrices.yearly : planPrices.monthly;

        // Create payment intent
        const paymentIntent = await stripe.paymentIntents.create({
            amount: amount,
            currency: 'ron',
            payment_method: paymentMethodId,
            confirm: true,
            metadata: {
                planId: planId,
                billingCycle: billingCycle,
                userId: userId
            }
        });

        if (paymentIntent.status === 'succeeded') {
            // Update subscription in Firebase
            await admin.database().ref(`subscriptions/${userId}`).set({
                planId: planId,
                billingCycle: billingCycle,
                status: 'active',
                startDate: new Date().toISOString(),
                endDate: new Date(new Date().getTime() + (billingCycle === 'yearly' ? 31536000000 : 2592000000)).toISOString(),
                autoRenew: true,
                lastPaymentDate: new Date().toISOString()
            });

            res.json({
                success: true,
                amount: amount / 100,
                transactionId: paymentIntent.id
            });
        } else {
            res.status(400).json({ error: 'Payment failed' });
        }

    } catch (error) {
        console.error('Error processing subscription:', error);
        res.status(500).json({ error: error.message });
    }
});

// ── Refund Payment ─────────────────────────────────────────
router.post('/api/refund-payment', async (req, res) => {
    try {
        const { transactionId, amount, reason } = req.body;
        const userId = req.user.uid;

        // Create refund
        const refund = await stripe.refunds.create({
            payment_intent: transactionId,
            amount: Math.round(amount * 100),
            reason: reason || 'requested_by_customer'
        });

        if (refund.status === 'succeeded') {
            res.json({
                success: true,
                refundId: refund.id
            });
        } else {
            res.status(400).json({ error: 'Refund failed' });
        }

    } catch (error) {
        console.error('Error refunding payment:', error);
        res.status(500).json({ error: error.message });
    }
});

// ── Send Invoice Email ─────────────────────────────────────
router.post('/api/send-invoice-email', async (req, res) => {
    try {
        const { paymentId, email } = req.body;
        const userId = req.user.uid;

        // Get payment from Firebase
        const paymentSnap = await admin.database().ref(`payments/${userId}/${paymentId}`).once('value');
        const payment = paymentSnap.val();

        if (!payment) {
            return res.status(404).json({ error: 'Payment not found' });
        }

        // Generate invoice HTML
        const invoiceHTML = generateInvoiceHTML(payment);

        // Send email (using nodemailer or similar)
        // await sendEmail(email, `Invoice ${paymentId}`, invoiceHTML);

        res.json({ success: true });

    } catch (error) {
        console.error('Error sending invoice:', error);
        res.status(500).json({ error: error.message });
    }
});

// ── Webhook Handler (Stripe Events) ────────────────────────
router.post('/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = 'whsec_YOUR_WEBHOOK_SECRET';

    let event;

    try {
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err) {
        console.error('Webhook Error:', err.message);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Handle events
    switch (event.type) {
        case 'payment_intent.succeeded':
            console.log('✅ Payment succeeded:', event.data.object.id);
            break;

        case 'payment_intent.payment_failed':
            console.log('❌ Payment failed:', event.data.object.id);
            break;

        case 'charge.refunded':
            console.log('↩️ Charge refunded:', event.data.object.id);
            break;

        default:
            console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
});

// ── Helper: Generate Invoice HTML ──────────────────────────
function generateInvoiceHTML(payment) {
    return `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Invoice ${payment.id}</title>
            <style>
                body { font-family: Arial; margin: 20px; }
                .header { border-bottom: 2px solid #008080; padding: 20px 0; margin-bottom: 20px; }
                table { width: 100%; border-collapse: collapse; }
                th { background: #008080; color: white; padding: 10px; text-align: left; }
                td { padding: 10px; border-bottom: 1px solid #ddd; }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>HESTIA Hotel Management</h1>
                <h2>Invoice #${payment.id}</h2>
            </div>

            <table>
                <tr>
                    <th>Description</th>
                    <th style="text-align: right;">Amount</th>
                </tr>
                <tr>
                    <td>Plan Subscription (${payment.billingCycle})</td>
                    <td style="text-align: right;">${payment.amount} ${payment.currency}</td>
                </tr>
                <tr style="background: #f0f8f8; font-weight: bold;">
                    <td>TOTAL</td>
                    <td style="text-align: right;">${payment.amount} ${payment.currency}</td>
                </tr>
            </table>

            <p>Thank you for your business!</p>
        </body>
        </html>
    `;
}

module.exports = router;