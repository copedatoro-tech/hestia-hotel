// ============================================================
// HESTIA HMS — app-subscription-ui.js
// Subscription Management UI
// ============================================================

import {
    SUBSCRIPTION_PLANS,
    getCurrentSubscription,
    upgradeSubscription,
    downgradeSubscription,
    cancelSubscription,
    extendTrialPeriod,
    getSubscriptionStatus,
    getPaymentHistory,
    generateInvoice
} from './app-subscription.js';

import { auth } from './app-core.js';
import { getCurrentSession } from './app-staff-auth.js';

// ── Render Subscription Page ────────────────────────────────
export async function renderSubscriptionManagement(dynamicContent) {
    const session = getCurrentSession();
    const user = auth.currentUser;

    if (!user && !session) {
        dynamicContent.innerHTML = `
            <div style="text-align:center;padding:60px 20px;color:#c0392b;">
                <i class="fas fa-lock" style="font-size:60px;margin-bottom:20px;display:block;"></i>
                <h3>Acces Interzis</h3>
                <p>Trebuie să fiți autentificat.</p>
            </div>`;
        return;
    }

    let html = `
        <div style="margin-bottom:24px;">
            <h2 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-crown"></i> Planuri de Abonament
            </h2>
            <p style="color:#666;font-size:14px;">Alegeți planul potrivit pentru hotelul dumneavoastră</p>
        </div>

        <!-- Current Subscription Info -->
        <div id="currentSubInfo" style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;margin-bottom:24px;"></div>

        <!-- Pricing Cards -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px;margin-bottom:24px;">
            ${Object.values(SUBSCRIPTION_PLANS).map((plan, idx) => renderPricingCard(plan, idx)).join('')}
        </div>

        <!-- Payment History -->
        <div id="paymentHistorySection" style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;"></div>
    `;

    dynamicContent.innerHTML = html;

    // Load current subscription
    await loadCurrentSubscriptionInfo();
    await loadPaymentHistory();

    // Setup event listeners
    setupSubscriptionListeners();
}

// ── Render Pricing Card ────────────────────────────────────
function renderPricingCard(plan, idx) {
    const isPopular = plan.id === 'professional';

    return `
        <div style="background:white;border-radius:12px;border:2px solid ${isPopular ? plan.color : '#e0e0e0'};padding:24px;position:relative;transition:all 0.3s;box-shadow:${isPopular ? '0 10px 30px rgba(0,0,0,0.15)' : '0 2px 8px rgba(0,0,0,0.1)'};transform:${isPopular ? 'scale(1.05)' : 'scale(1)'};">
            
            ${isPopular ? `
                <div style="position:absolute;top:-15px;left:50%;transform:translateX(-50%);background:${plan.color};color:white;padding:6px 16px;border-radius:20px;font-size:12px;font-weight:bold;">
                    🔥 RECOMANDARE POPULARĂ
                </div>
            ` : ''}

            <!-- Plan Header -->
            <div style="margin-bottom:20px;">
                <h3 style="color:${plan.color};margin:0 0 8px 0;font-size:24px;font-weight:bold;">
                    ${plan.name}
                </h3>
                <p style="color:#888;margin:0;font-size:13px;height:30px;">
                    ${plan.description}
                </p>
            </div>

            <!-- Pricing -->
            <div style="background:${plan.color}11;border-radius:8px;padding:16px;margin-bottom:20px;text-align:center;">
                <div style="display:flex;align-items:baseline;justify-content:center;gap:4px;margin-bottom:6px;">
                    <span style="font-size:32px;font-weight:bold;color:${plan.color};">${plan.monthlyPrice}</span>
                    <span style="color:#888;font-size:14px;">RON/lună</span>
                </div>
                <small style="color:#bbb;">sau ${plan.yearlyPrice} RON/an</small>
            </div>

            <!-- Features List -->
            <ul style="list-style:none;padding:0;margin:0 0 20px 0;">
                ${plan.features.map(feature => `
                    <li style="padding:8px 0;color:${feature.includes('✅') ? '#27ae60' : '#c0392b'};font-size:13px;border-bottom:1px solid #eee;">
                        ${feature}
                    </li>
                `).join('')}
            </ul>

            <!-- Buttons -->
            <div style="display:flex;flex-direction:column;gap:8px;">
                ${plan.id === 'free' ? `
                    <button class="start-free-trial-btn" data-plan="${plan.id}" 
                        style="width:100%;padding:12px;background:linear-gradient(135deg,${plan.color} 0%,${plan.color}dd 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:14px;">
                        Începi Perioada de Probă
                    </button>
                ` : `
                    <button class="upgrade-btn" data-plan="${plan.id}" 
                        style="width:100%;padding:12px;background:linear-gradient(135deg,${plan.color} 0%,${plan.color}dd 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:14px;">
                        Upgrade la ${plan.name}
                    </button>
                    <button class="upgrade-yearly-btn" data-plan="${plan.id}" 
                        style="width:100%;padding:10px;background:transparent;color:${plan.color};border:2px solid ${plan.color};border-radius:8px;cursor:pointer;font-weight:bold;font-size:13px;">
                        Anual (- 17%)
                    </button>
                `}
            </div>

            <!-- Plan Info -->
            <div style="margin-top:16px;padding-top:16px;border-top:2px solid #eee;font-size:12px;color:#888;">
                <div style="margin-bottom:6px;">
                    👥 Utilizatori: <strong>${plan.maxUsers === 999999 ? 'Nelimitați' : plan.maxUsers}</strong>
                </div>
                <div style="margin-bottom:6px;">
                    🏠 Camere: <strong>${plan.maxRooms === 999999 ? 'Nelimitate' : plan.maxRooms}</strong>
                </div>
                <div>
                    📅 Probă: <strong>${plan.trialDays} zile</strong>
                </div>
            </div>
        </div>
    `;
}

// ── Load Current Subscription Info ──────────────────────────
async function loadCurrentSubscriptionInfo() {
    const user = auth.currentUser;
    if (!user) return;

    const status = await getSubscriptionStatus(user.uid);
    const infoDiv = document.getElementById('currentSubInfo');

    if (!status) return;

    const plan = status.plan;
    const subscription = status.subscription;

    let html = `
        <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:16px;">
            <div>
                <h3 style="color:#008080;margin:0 0 6px 0;">Planul Dumneavoastră Curent</h3>
                <p style="margin:0;color:#888;font-size:13px;">
                    <i class="fas fa-crown" style="color:${plan.color};margin-right:6px;"></i>
                    <strong style="color:${plan.color};">${plan.name}</strong>
                </p>
            </div>
            <div style="text-align:right;">
                <div style="background:${plan.color}22;color:${plan.color};padding:8px 12px;border-radius:8px;font-weight:bold;margin-bottom:8px;">
                    ${subscription.status === 'active' ? '✅ ACTIV' : '❌ INACTIV'}
                </div>
                ${subscription.autoRenew ? `
                    <button class="cancel-auto-renew-btn" style="background:#c0392b;color:white;border:none;border-radius:6px;padding:6px 12px;cursor:pointer;font-size:12px;font-weight:bold;">
                        Anulează Auto-Reînnoire
                    </button>
                ` : ''}
            </div>
        </div>`;

    if (subscription.trialActive && subscription.trialDaysRemaining > 0) {
        html += `
            <div style="background:#fff3cd;border-left:4px solid #f39c12;padding:12px;border-radius:8px;margin-bottom:16px;">
                <strong style="color:#f39c12;">🎁 Perioada de Probă Activă</strong>
                <p style="margin:6px 0 0 0;color:#856404;font-size:13px;">
                    ${subscription.trialDaysRemaining} zile rămase din perioada de probă
                </p>
            </div>
        `;
    } else if (subscription.endDate) {
        const daysRemaining = status.daysUntilRenewal;
        html += `
            <div style="background:#d1ecf1;border-left:4px solid #0c5460;padding:12px;border-radius:8px;margin-bottom:16px;">
                <strong style="color:#0c5460;">📅 Reînnoire Planificată</strong>
                <p style="margin:6px 0 0 0;color:#0c5460;font-size:13px;">
                    ${daysRemaining} zile până la reînnoire (${new Date(subscription.endDate).toLocaleDateString('ro-RO')})
                </p>
            </div>
        `;
    }

    html += `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;">
            <div style="background:#f0f8f8;padding:12px;border-radius:8px;text-align:center;">
                <small style="color:#888;display:block;margin-bottom:4px;">Plan Curent</small>
                <strong style="color:#008080;font-size:16px;">${plan.name}</strong>
            </div>
            <div style="background:#f0f8f8;padding:12px;border-radius:8px;text-align:center;">
                <small style="color:#888;display:block;margin-bottom:4px;">Preț Lunar</small>
                <strong style="color:#008080;font-size:16px;">${plan.monthlyPrice} RON</strong>
            </div>
            <div style="background:#f0f8f8;padding:12px;border-radius:8px;text-align:center;">
                <small style="color:#888;display:block;margin-bottom:4px;">Camere Disponibile</small>
                <strong style="color:#008080;font-size:16px;">${plan.maxRooms === 999999 ? '∞' : plan.maxRooms}</strong>
            </div>
            <div style="background:#f0f8f8;padding:12px;border-radius:8px;text-align:center;">
                <small style="color:#888;display:block;margin-bottom:4px;">Utilizatori</small>
                <strong style="color:#008080;font-size:16px;">${plan.maxUsers === 999999 ? '∞' : plan.maxUsers}</strong>
            </div>
        </div>
    `;

    infoDiv.innerHTML = html;

    // Setup cancel auto-renew button
    document.querySelector('.cancel-auto-renew-btn')?.addEventListener('click', () => {
        if (confirm('Sigur doriți să anulați auto-reînnirea?')) {
            alert('Auto-reînnirea a fost anulată. Vă vă reamintim că vă vor rămâne cinci zile până la expirare.');
        }
    });
}

// ── Load Payment History ────────────────────────────────────
async function loadPaymentHistory() {
    const user = auth.currentUser;
    if (!user) return;

    const payments = await getPaymentHistory(user.uid);
    const section = document.getElementById('paymentHistorySection');

    let html = `
        <h3 style="color:#008080;margin-bottom:16px;">
            <i class="fas fa-receipt"></i> Istoric Plăți
        </h3>`;

    if (payments.length === 0) {
        html += `<p style="color:#bbb;text-align:center;padding:20px;">Niciun payment în istoric.</p>`;
    } else {
        html += `
            <div style="overflow-x:auto;">
                <table style="width:100%;border-collapse:collapse;">
                    <thead style="background:#f0f8f8;">
                        <tr>
                            <th style="padding:10px;text-align:left;color:#008080;font-weight:bold;border-bottom:2px solid #ddd;">Data</th>
                            <th style="padding:10px;text-align:left;color:#008080;font-weight:bold;border-bottom:2px solid #ddd;">Plan</th>
                            <th style="padding:10px;text-align:left;color:#008080;font-weight:bold;border-bottom:2px solid #ddd;">Tip</th>
                            <th style="padding:10px;text-align:right;color:#008080;font-weight:bold;border-bottom:2px solid #ddd;">Sumă</th>
                            <th style="padding:10px;text-align:center;color:#008080;font-weight:bold;border-bottom:2px solid #ddd;">Status</th>
                            <th style="padding:10px;text-align:center;color:#008080;font-weight:bold;border-bottom:2px solid #ddd;">Acțiuni</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${payments.slice(0, 10).map((payment, idx) => {
                            const plan = SUBSCRIPTION_PLANS[payment.planId];
                            const date = new Date(payment.createdAt).toLocaleDateString('ro-RO');
                            const billingType = payment.billingCycle === 'yearly' ? 'Anual' : 'Lunar';

                            return `
                                <tr style="border-bottom:1px solid #eee;${idx % 2 ? 'background:#f9f9f9;' : ''}">
                                    <td style="padding:10px;">${date}</td>
                                    <td style="padding:10px;"><strong>${plan.name}</strong></td>
                                    <td style="padding:10px;">${billingType}</td>
                                    <td style="padding:10px;text-align:right;"><strong>${payment.amount} ${payment.currency}</strong></td>
                                    <td style="padding:10px;text-align:center;">
                                        <span style="background:#d5f4e6;color:#27ae60;padding:4px 10px;border-radius:4px;font-size:12px;font-weight:bold;">
                                            ✅ Plătit
                                        </span>
                                    </td>
                                    <td style="padding:10px;text-align:center;">
                                        <button class="download-invoice-btn" data-payment-id="${payment.id}" 
                                            style="background:#3498db;color:white;border:none;border-radius:4px;padding:6px 12px;cursor:pointer;font-size:12px;font-weight:bold;">
                                            <i class="fas fa-download"></i> Invoice
                                        </button>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    section.innerHTML = html;

    // Setup download invoice buttons
    document.querySelectorAll('.download-invoice-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const paymentId = btn.getAttribute('data-payment-id');
            const payment = payments.find(p => p.id.toString() === paymentId);
            
            if (payment) {
                const subscription = SUBSCRIPTION_PLANS[payment.planId];
                const invoice = generateInvoice(payment, { planId: payment.planId });
                downloadInvoicePDF(invoice);
            }
        });
    });
}

// ── Setup Subscription Listeners ────────────────────────────
function setupSubscriptionListeners() {
    // Start free trial
    document.querySelectorAll('.start-free-trial-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const planId = btn.getAttribute('data-plan');
            const plan = SUBSCRIPTION_PLANS[planId];
            
            alert(`✅ Bun venit la HESTIA!\n\nAveți ${plan.trialDays} zile de probă gratuită.\nApăsați OK pentru a continua.`);
        });
    });

    // Upgrade plan
    document.querySelectorAll('.upgrade-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const planId = btn.getAttribute('data-plan');
            const plan = SUBSCRIPTION_PLANS[planId];
            
            openUpgradeModal(planId, 'monthly');
        });
    });

    // Upgrade yearly
    document.querySelectorAll('.upgrade-yearly-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const planId = btn.getAttribute('data-plan');
            const plan = SUBSCRIPTION_PLANS[planId];
            
            openUpgradeModal(planId, 'yearly');
        });
    });
}

// ── Open Upgrade Modal ──────────────────────────────────────
function openUpgradeModal(planId, billingCycle) {
    const plan = SUBSCRIPTION_PLANS[planId];
    const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
    const billingText = billingCycle === 'yearly' ? 'anual' : 'lunar';

    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;justify-content:center;align-items:center;z-index:2000;padding:20px;';

    modal.innerHTML = `
        <div style="background:white;border-radius:16px;padding:30px;max-width:500px;width:100%;">
            <h2 style="color:#008080;margin-bottom:20px;">
                <i class="fas fa-crown"></i> Upgrade la ${plan.name}
            </h2>

            <div style="background:${plan.color}22;border-left:4px solid ${plan.color};padding:16px;border-radius:8px;margin-bottom:20px;">
                <strong style="color:${plan.color};display:block;margin-bottom:8px;">Plan: ${plan.name}</strong>
                <div style="color:#333;font-size:13px;line-height:1.8;">
                    <div>💰 Preț: <strong>${price} RON / ${billingText}</strong></div>
                    <div>👥 Utilizatori: ${plan.maxUsers === 999999 ? 'Nelimitați' : plan.maxUsers}</div>
                    <div>🏠 Camere: ${plan.maxRooms === 999999 ? 'Nelimitate' : plan.maxRooms}</div>
                </div>
            </div>

            <div style="margin-bottom:20px;">
                <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                    Metodă de Plată:
                </label>
                <select id="paymentMethod" style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                    <option value="">-- Selectați metodă --</option>
                    <option value="card">Cartă de Credit/Debit</option>
                    <option value="bank_transfer">Transfer Bancar</option>
                    <option value="paypal">PayPal</option>
                    <option value="stripe">Stripe</option>
                </select>
            </div>

            <div id="paymentError" style="color:#c0392b;background:#fadbd8;padding:10px;border-radius:8px;border-left:4px solid #c0392b;margin-bottom:16px;display:none;font-size:13px;"></div>

            <div style="display:flex;gap:10px;">
                <button id="confirmUpgradeBtn" style="flex:1;padding:12px;background:linear-gradient(135deg,${plan.color} 0%,${plan.color}dd 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                    Continuă cu Plata
                </button>
                <button onclick="this.closest('div').parentElement.remove();" style="flex:1;padding:12px;background:#ccc;color:#333;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                    Anulează
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    document.getElementById('confirmUpgradeBtn').addEventListener('click', async () => {
        const paymentMethod = document.getElementById('paymentMethod').value;
        const errorDiv = document.getElementById('paymentError');

        if (!paymentMethod) {
            errorDiv.textContent = '❌ Selectați o metodă de plată!';
            errorDiv.style.display = 'block';
            return;
        }

        // In a real app, here you would integrate with a payment gateway
        // For now, we'll just simulate the upgrade
        const result = await upgradeSubscription(planId, billingCycle);

        if (result.success) {
            alert(result.message);
            modal.remove();
            location.reload();
        } else {
            errorDiv.textContent = '❌ ' + result.message;
            errorDiv.style.display = 'block';
        }
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
}

// ── Download Invoice PDF ────────────────────────────────────
function downloadInvoicePDF(invoiceData) {
    const invoiceHTML = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Invoice ${invoiceData.invoiceNumber}</title>
            <style>
                body { font-family: Arial; margin: 20px; }
                .header { border-bottom: 2px solid #008080; padding-bottom: 20px; margin-bottom: 20px; }
                .invoice-number { color: #008080; font-size: 24px; font-weight: bold; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th { background: #008080; color: white; padding: 10px; text-align: left; }
                td { padding: 10px; border-bottom: 1px solid #ddd; }
                .total { background: #f0f8f8; font-weight: bold; }
                .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; color: #888; font-size: 12px; }
            </style>
        </head>
        <body>
            <div class="header">
                <div class="invoice-number">${invoiceData.invoiceNumber}</div>
                <p>Data: ${invoiceData.invoiceDate}</p>
            </div>

            <table>
                <thead>
                    <tr>
                        <th>Descriere</th>
                        <th style="text-align: right;">Cantitate</th>
                        <th style="text-align: right;">Preț Unitar</th>
                        <th style="text-align: right;">Total</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>${invoiceData.planName} (${invoiceData.billingCycle})</td>
                        <td style="text-align: right;">1</td>
                        <td style="text-align: right;">${invoiceData.planPrice} ${invoiceData.currency}</td>
                        <td style="text-align: right;"><strong>${invoiceData.planPrice} ${invoiceData.currency}</strong></td>
                    </tr>
                    <tr class="total">
                        <td colspan="3" style="text-align: right;">TOTAL:</td>
                        <td style="text-align: right;">${invoiceData.planPrice} ${invoiceData.currency}</td>
                    </tr>
                </tbody>
            </table>

            <div class="footer">
                <p>Status Plată: ${invoiceData.paymentStatus}</p>
                <p>ID Tranzacție: ${invoiceData.transactionId}</p>
                <p>Data scadenței: ${invoiceData.dueDate}</p>
                <p style="margin-top: 20px;">Mulțumim că sunteți client HESTIA!</p>
            </div>
        </body>
        </html>
    `;

    const blob = new Blob([invoiceHTML], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${invoiceData.invoiceNumber}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

console.log('[SubscriptionUI] ✅ Module loaded successfully');