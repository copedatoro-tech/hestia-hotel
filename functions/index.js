const { setGlobalOptions } = require("firebase-functions");
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
const stripe = require("stripe");

admin.initializeApp();
setGlobalOptions({ maxInstances: 10, region: "europe-west1" });

const STRIPE_SECRET = defineSecret("STRIPE_SECRET_KEY");

// ── Prețuri planuri (in EUR, in bani = cents) ─────────────────
const PLANS = {
    basic:    { name: "Hestia Basic",    amount: 2900,  currency: "eur", interval: "month" },
    standard: { name: "Hestia Standard", amount: 5900,  currency: "eur", interval: "month" },
    pro:      { name: "Hestia Pro",      amount: 9900,  currency: "eur", interval: "month" },
};

// ── CORS helper ───────────────────────────────────────────────
function corsHeaders(res) {
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

// ── 1. Creare sesiune Stripe Checkout ─────────────────────────
exports.createCheckoutSession = onRequest(
    { secrets: [STRIPE_SECRET], region: "europe-west1" },
    async (req, res) => {
        corsHeaders(res);
        if (req.method === "OPTIONS") { res.status(204).send(""); return; }

        try {
            const stripeClient = stripe(STRIPE_SECRET.value());
            const { planId, hotelId, email, successUrl, cancelUrl } = req.body;

            if (!PLANS[planId]) {
                res.status(400).json({ error: "Plan invalid." });
                return;
            }

            const plan = PLANS[planId];

            const session = await stripeClient.checkout.sessions.create({
                payment_method_types: ["card"],
                mode: "subscription",
                customer_email: email,
                line_items: [{
                    price_data: {
                        currency: plan.currency,
                        product_data: { name: plan.name },
                        unit_amount: plan.amount,
                        recurring: { interval: plan.interval },
                    },
                    quantity: 1,
                }],
                metadata: { hotelId, planId },
                success_url: successUrl || "http://localhost:5500/index.html?payment=success",
                cancel_url:  cancelUrl  || "http://localhost:5500/index.html?payment=cancel",
            });

            res.json({ sessionId: session.id, url: session.url });
        } catch (err) {
            logger.error("createCheckoutSession error:", err);
            res.status(500).json({ error: err.message });
        }
    }
);

// ── 2. Stripe Webhook — activează abonamentul după plată ──────
exports.stripeWebhook = onRequest(
    { secrets: [STRIPE_SECRET], region: "europe-west1" },
    async (req, res) => {
        corsHeaders(res);

        const stripeClient = stripe(STRIPE_SECRET.value());
        const sig = req.headers["stripe-signature"];

        let event;
        try {
            // În producție adaugă STRIPE_WEBHOOK_SECRET
            event = stripeClient.webhooks.constructEvent(
                req.rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET || ""
            );
        } catch (err) {
            // În test mode acceptăm și fără verificare signature
            try { event = req.body; } catch(e) {
                res.status(400).send(`Webhook Error: ${err.message}`);
                return;
            }
        }

        if (event.type === "checkout.session.completed") {
            const session = event.data.object;
            const { hotelId, planId } = session.metadata || {};

            if (hotelId) {
                const db = admin.database();
                await db.ref(`hotels/${hotelId}/subscription`).set({
                    plan: planId,
                    status: "active",
                    stripeCustomerId: session.customer,
                    stripeSessionId: session.id,
                    activatedAt: Date.now(),
                    expiresAt: Date.now() + (31 * 24 * 60 * 60 * 1000), // +31 zile
                });
                logger.info(`Abonament activat: ${hotelId} → ${planId}`);
            }
        }

        if (event.type === "customer.subscription.deleted") {
            const subscription = event.data.object;
            const db = admin.database();
            const hotelsSnap = await db.ref("hotels").once("value");
            const hotels = hotelsSnap.val() || {};

            for (const [hotelId, hotelData] of Object.entries(hotels)) {
                if (hotelData.subscription?.stripeCustomerId === subscription.customer) {
                    await db.ref(`hotels/${hotelId}/subscription/status`).set("cancelled");
                    logger.info(`Abonament anulat: ${hotelId}`);
                }
            }
        }

        res.json({ received: true });
    }
);

// ── 3. Verificare status abonament ────────────────────────────
exports.checkSubscription = onRequest(
    { region: "europe-west1" },
    async (req, res) => {
        corsHeaders(res);
        if (req.method === "OPTIONS") { res.status(204).send(""); return; }

        try {
            const { hotelId } = req.query;
            if (!hotelId) { res.status(400).json({ error: "hotelId lipsă" }); return; }

            const db = admin.database();
            const snap = await db.ref(`hotels/${hotelId}`).once("value");
            const hotelData = snap.val();

            if (!hotelData) {
                // Hotel nou — perioadă de probă 10 zile
                await db.ref(`hotels/${hotelId}`).set({
                    createdAt: Date.now(),
                    trialEndsAt: Date.now() + (10 * 24 * 60 * 60 * 1000),
                    subscription: { status: "trial", plan: "pro" }
                });
                res.json({ status: "trial", plan: "pro", daysLeft: 10 });
                return;
            }

            const sub = hotelData.subscription || {};
            const now = Date.now();

            if (sub.status === "trial") {
                const trialEndsAt = hotelData.trialEndsAt || 0;
                const daysLeft = Math.ceil((trialEndsAt - now) / (1000 * 60 * 60 * 24));
                if (daysLeft <= 0) {
                    res.json({ status: "trial_expired", plan: null, daysLeft: 0 });
                } else {
                    res.json({ status: "trial", plan: "pro", daysLeft });
                }
                return;
            }

            if (sub.status === "active") {
                res.json({ status: "active", plan: sub.plan, daysLeft: null });
                return;
            }

            res.json({ status: sub.status || "unknown", plan: sub.plan || null, daysLeft: 0 });

        } catch (err) {
            logger.error("checkSubscription error:", err);
            res.status(500).json({ error: err.message });
        }
    }
);