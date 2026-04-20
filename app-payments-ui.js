// ============================================================
// HESTIA HMS — app-payments-ui.js
// Payment UI & Checkout Management
// ============================================================

import {
    initializeStripe,
    PAYMENT_METHODS,
    PAYMENT_STATUS,
    createPaymentIntent,
    confirmPayment,
    processSubscriptionPayment,
    getPaymentHistory,
    getPaymentDetails,
    refundPayment,
    getPaymentStats,
    recordPayment,
    calculateInvoiceAmount,
    validateCard,
    generateInvoiceData,
    sendInvoiceEmail
} from './app-payments.js';

import { SUBSCRIPTION_PLANS } from './app-subscription.js';
import { auth } from './app-core.js';
import { getCurrentSession } from './app-staff-auth.js';

// ── Render Checkout Page ────────────────────────────────────
export async function renderCheckoutPage(dynamicContent, planId, billingCycle = 'monthly') {
    const user = auth.currentUser;

    if (!user) {
        dynamicContent.innerHTML = `
            <div style="text-align:center;padding:60px 20px;color:#c0392b;">
                <i class="fas fa-lock" style="font-size:60px;margin-bottom:20px;display:block;"></i>
                <h3>Acces Interzis</h3>
                <p>Trebuie să fiți autentificat pentru a efectua o plată.</p>
            </div>`;
        return;
    }

    const plan = SUBSCRIPTION_PLANS[planId];

    if (!plan) {
        dynamicContent.innerHTML = `
            <div style="text-align:center;padding:60px 20px;color:#c0392b;">
                <h3>Plan Negasit</h3>
            </div>`;
        return;
    }

    // Initialize Stripe
    await initializeStripe();

    const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
    const billingText = billingCycle === 'yearly' ? 'anual' : 'lunar';

    let html = `
        <div style="max-width:900px;margin:0 auto;">
            <div style="margin-bottom:24px;">
                <h2 style="color:#008080;margin-bottom:16px;">
                    <i class="fas fa-credit-card"></i> Plată Securizată
                </h2>
                <p style="color:#666;font-size:14px;">Completați detaliile de plată pentru a vă activa abonamentul</p>
            </div>

            <!-- Order Summary -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:24px;">
                <!-- Left: Order Details -->
                <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;order:2;">
                    <h3 style="color:#008080;margin-bottom:16px;">
                        <i class="fas fa-receipt"></i> Rezumat Comandă
                    </h3>

                    <div style="background:${plan.color}22;border-radius:8px;padding:16px;margin-bottom:16px;">
                        <h4 style="color:${plan.color};margin:0 0 8px 0;font-size:18px;">
                            ${plan.name}
                        </h4>
                        <p style="margin:0;color:#888;font-size:13px;">
                            ${plan.description}
                        </p>
                    </div>

                    <!-- Price Breakdown -->
                    <div style="margin-bottom:16px;padding-bottom:16px;border-bottom:2px solid #eee;">
                        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
                            <span style="color:#666;">Plan (${billingText}):</span>
                            <strong style="color:#333;">${price} RON</strong>
                        </div>
                        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
                            <span style="color:#666;">Impozit (0%):</span>
                            <strong style="color:#333;">0 RON</strong>
                        </div>
                    </div>

                    <!-- Total -->
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                        <span style="color:#008080;font-weight:bold;font-size:16px;">TOTAL:</span>
                        <div style="text-align:right;">
                            <div style="font-size:28px;font-weight:bold;color:${plan.color};">
                                ${price}
                            </div>
                            <small style="color:#888;">RON / ${billingText}</small>
                        </div>
                    </div>

                    <!-- Features -->
                    <div style="margin-top:16px;padding-top:16px;border-top:2px solid #eee;">
                        <h4 style="color:#008080;margin:0 0 10px 0;font-size:13px;">INCLUS ÎN PLAN:</h4>
                        <ul style="list-style:none;padding:0;margin:0;font-size:12px;">
                            ${plan.features.slice(0, 5).map(feature => `
                                <li style="color:${feature.includes('✅') ? '#27ae60' : '#c0392b'};margin-bottom:4px;">
                                    ${feature}
                                </li>
                            `).join('')}
                            <li style="color:#888;margin-top:8px;font-size:11px;">+ mai mult...</li>
                        </ul>
                    </div>
                </div>

                <!-- Right: Payment Form -->
                <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;order:1;">
                    <h3 style="color:#008080;margin-bottom:16px;">
                        <i class="fas fa-lock"></i> Detalii de Plată
                    </h3>

                    <form id="paymentForm" style="display:flex;flex-direction:column;gap:16px;">
                        <!-- Email -->
                        <div>
                            <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                                Email
                            </label>
                            <input type="email" id="emailInput" value="${user.email}" readonly
                                style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;background:#f9f9f9;font-size:14px;cursor:not-allowed;">
                        </div>

                        <!-- Card Element -->
                        <div>
                            <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                                Detalii Card
                            </label>
                            <div id="cardElement" style="border:2px solid #ddd;border-radius:8px;padding:12px;background:white;min-height:40px;">
                                <!-- Stripe Card Element will be inserted here -->
                            </div>
                            <div id="cardErrors" style="color:#c0392b;margin-top:6px;font-size:13px;"></div>
                        </div>

                        <!-- Cardholder Name -->
                        <div>
                            <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                                Nume Titular Card
                            </label>
                            <input type="text" id="cardholderName" placeholder="Introduceți numele"
                                style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                        </div>

                        <!-- Billing Address -->
                        <div>
                            <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                                Țară
                            </label>
                            <select id="countrySelect" 
                                style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                                <option value="">-- Selectați --</option>
                                <option value="RO" selected>România</option>
                                <option value="HU">Ungaria</option>
                                <option value="BG">Bulgaria</option>
                                <option value="RS">Serbia</option>
                                <option value="MD">Moldova</option>
                                <option value="UA">Ucraina</option>
                                <option value="PL">Polonia</option>
                                <option value="CZ">Cehia</option>
                                <option value="SK">Slovacia</option>
                                <option value="DE">Germania</option>
                            </select>
                        </div>

                        <!-- Payment Methods -->
                        <div>
                            <label style="display:block;color:#008080;font-weight:bold;margin-bottom:8px;">
                                Alte Metode de Plată
                            </label>
                            <div style="display:flex;gap:8px;flex-wrap:wrap;">
                                <button type="button" class="payment-method-btn" data-method="paypal"
                                    style="flex:1;min-width:100px;padding:10px;background:white;color:#003087;border:2px solid #003087;border-radius:8px;cursor:pointer;font-weight:bold;font-size:12px;">
                                    <i class="fab fa-paypal"></i> PayPal
                                </button>
                                <button type="button" class="payment-method-btn" data-method="bank_transfer"
                                    style="flex:1;min-width:100px;padding:10px;background:white;color:#34495e;border:2px solid #34495e;border-radius:8px;cursor:pointer;font-weight:bold;font-size:12px;">
                                    <i class="fas fa-university"></i> Transfer
                                </button>
                            </div>
                        </div>

                        <!-- Error Message -->
                        <div id="paymentError" style="color:#c0392b;background:#fadbd8;padding:10px;border-radius:8px;border-left:4px solid #c0392b;display:none;font-size:13px;"></div>

                        <!-- Submit Button -->
                        <button type="submit" id="submitPaymentBtn" 
                            style="width:100%;padding:12px;background:linear-gradient(135deg,${plan.color} 0%,${plan.color}dd 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:14px;">
                            <i class="fas fa-lock"></i> Plătesc ${price} RON
                        </button>

                        <!-- Secure Badge -->
                        <div style="text-align:center;font-size:11px;color:#888;margin-top:8px;">
                            <i class="fas fa-shield-alt"></i> Plată securizată cu Stripe
                        </div>
                    </form>
                </div>
            </div>

            <!-- Terms & Conditions -->
            <div style="background:#f0f8f8;border-left:4px solid #008080;padding:16px;border-radius:8px;margin-bottom:24px;">
                <h4 style="color:#008080;margin:0 0 8px 0;font-size:14px;">
                    <i class="fas fa-info-circle"></i> Termeni Important
                </h4>
                <ul style="margin:0;padding-left:20px;color:#666;font-size:12px;line-height:1.8;">
                    <li>Abonamentul se reînnuiește automat la fim perioadei</li>
                    <li>Puteți anula oricând din setări, fără penalități</li>
                    <li>Se oferă garantia "Bani Înapoi" 30 de zile</li>
                    <li>Datele cardului dvs. sunt criptate și sigure</li>
                </ul>
            </div>
        </div>
    `;

    dynamicContent.innerHTML = html;

    // Setup payment form
    await setupPaymentForm(plan, billingCycle);
}

// ── Setup Payment Form ──────────────────────────────────────
async function setupPaymentForm(plan, billingCycle) {
    let stripe;
    let elements;
    let cardElement;

    try {
        stripe = window.Stripe;
        if (!stripe) {
            console.error('[PaymentUI] Stripe not loaded');
            return;
        }

        // This would need Stripe Elements loaded
        // For now, we'll use a simpler approach

        const form = document.getElementById('paymentForm');
        const submitBtn = document.getElementById('submitPaymentBtn');
        const errorDiv = document.getElementById('paymentError');

        // Payment method buttons
        document.querySelectorAll('.payment-method-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const method = btn.getAttribute('data-method');
                handleAlternativePayment(method, plan, billingCycle);
            });
        });

        // Form submission
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const cardholderName = document.getElementById('cardholderName').value.trim();
            const country = document.getElementById('countrySelect').value;

            if (!cardholderName) {
                errorDiv.textContent = '❌ Introduceți numele titular cardului';
                errorDiv.style.display = 'block';
                return;
            }

            if (!country) {
                errorDiv.textContent = '❌ Selectați o țară';
                errorDiv.style.display = 'block';
                return;
            }

            // Disable button
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Se procesează...';

            try {
                // Process payment
                const result = await processSubscriptionPayment(
                    plan.id,
                    billingCycle,
                    'card' // In a real app, this would be the actual payment method ID
                );

                if (result.success) {
                    errorDiv.style.display = 'none';
                    alert('✅ ' + result.message + '\n\nTransaction ID: ' + result.transactionId);
                    
                    // Redirect to dashboard
                    setTimeout(() => {
                        window._switchPage('dashboard');
                    }, 2000);
                } else {
                    errorDiv.textContent = '❌ ' + result.message;
                    errorDiv.style.display = 'block';
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fas fa-lock"></i> Plătesc ' + plan.monthlyPrice + ' RON';
                }

            } catch (error) {
                errorDiv.textContent = '❌ Eroare: ' + error.message;
                errorDiv.style.display = 'block';
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-lock"></i> Plătesc ' + plan.monthlyPrice + ' RON';
            }
        });

    } catch (error) {
        console.error('[PaymentUI] Error setting up payment form:', error);
    }
}

// ── Handle Alternative Payment Methods ──────────────────────
function handleAlternativePayment(method, plan, billingCycle) {
    const methodName = PAYMENT_METHODS[method]?.name || method;
    const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;

    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;justify-content:center;align-items:center;z-index:2000;padding:20px;';

    if (method === 'paypal') {
        modal.innerHTML = `
            <div style="background:white;border-radius:16px;padding:30px;max-width:500px;width:100%;">
                <h2 style="color:#003087;margin-bottom:20px;">
                    <i class="fab fa-paypal"></i> PayPal Checkout
                </h2>

                <div style="background:#f0f8f8;border-left:4px solid #008080;padding:16px;border-radius:8px;margin-bottom:20px;">
                    <div style="margin-bottom:8px;">
                        <strong style="color:#008080;">Plan:</strong> ${plan.name}
                    </div>
                    <div style="margin-bottom:8px;">
                        <strong style="color:#008080;">Sumă:</strong> ${price} RON
                    </div>
                    <div>
                        <strong style="color:#008080;">Ciclu:</strong> ${billingCycle === 'yearly' ? 'Anual' : 'Lunar'}
                    </div>
                </div>

                <p style="color:#666;margin-bottom:20px;font-size:13px;">
                    Veți fi redirecționat(ă) la PayPal pentru a completa plata în siguranță.
                </p>

                <div style="display:flex;gap:10px;">
                    <button onclick="alert('PayPal integration coming soon'); this.closest('div').parentElement.remove();" 
                        style="flex:1;padding:12px;background:#003087;color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                        <i class="fab fa-paypal"></i> Continuă cu PayPal
                    </button>
                    <button onclick="this.closest('div').parentElement.remove();" 
                        style="flex:1;padding:12px;background:#ccc;color:#333;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                        Anulează
                    </button>
                </div>
            </div>
        `;
    } else if (method === 'bank_transfer') {
        modal.innerHTML = `
            <div style="background:white;border-radius:16px;padding:30px;max-width:500px;width:100%;">
                <h2 style="color:#34495e;margin-bottom:20px;">
                    <i class="fas fa-university"></i> Transfer Bancar
                </h2>

                <div style="background:#f0f8f8;border-left:4px solid #008080;padding:16px;border-radius:8px;margin-bottom:20px;">
                    <div style="margin-bottom:8px;">
                        <strong style="color:#008080;">Plan:</strong> ${plan.name}
                    </div>
                    <div style="margin-bottom:8px;">
                        <strong style="color:#008080;">Sumă:</strong> ${price} RON
                    </div>
                </div>

                <div style="background:#fff3cd;border-left:4px solid #f39c12;padding:16px;border-radius:8px;margin-bottom:20px;">
                    <h4 style="color:#f39c12;margin:0 0 10px 0;">Date Transfer:</h4>
                    <div style="font-size:13px;color:#333;line-height:2;">
                        <div><strong>Beneficiar:</strong> HESTIA SRL</div>
                        <div><strong>IBAN:</strong> RO12ABCD0000000000000000</div>
                        <div><strong>BIC:</strong> ABCDRO22</div>
                        <div><strong>Suma:</strong> ${price} RON</div>
                        <div><strong>Referință:</strong> HESTIA-${Date.now()}</div>
                    </div>
                </div>

                <p style="color:#666;margin-bottom:20px;font-size:12px;">
                    După efectuarea transferului, vă rugăm să ne contactați la contact@hestia.ro cu dovada plății.
                </p>

                <button onclick="this.closest('div').parentElement.remove();" 
                    style="width:100%;padding:12px;background:#34495e;color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                    Am Efectuat Transferul
                </button>
            </div>
        `;
    }

    document.body.appendChild(modal);
}

// ── Render Payment History ──────────────────────────────────
export async function renderPaymentHistory(dynamicContent) {
    const user = auth.currentUser;

    if (!user) {
        dynamicContent.innerHTML = `
            <div style="text-align:center;padding:60px 20px;color:#c0392b;">
                <h3>Autentificare Necesară</h3>
            </div>`;
        return;
    }

    let html = `
        <div style="margin-bottom:24px;">
            <h2 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-history"></i> Istoric Plăți
            </h2>
            <p style="color:#666;font-size:14px;">Vizualizați și gestionați toate plățile dvs.</p>
        </div>

        <!-- Payment Stats -->
        <div id="paymentStats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:24px;"></div>

        <!-- Payments Table -->
        <div id="paymentsTable" style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;"></div>
    `;

    dynamicContent.innerHTML = html;

    // Load payment data
    const payments = await getPaymentHistory(user.uid);
    const stats = await getPaymentStats(user.uid);

    // Render stats
    if (stats) {
        const statsDiv = document.getElementById('paymentStats');
        statsDiv.innerHTML = `
            <div style="background:linear-gradient(135deg,#3498db 0%,#2980b9 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <small style="opacity:0.8;display:block;margin-bottom:6px;">Plăți Totale</small>
                <h2 style="margin:0;font-size:32px;font-weight:bold;">${stats.totalPayments}</h2>
            </div>
            <div style="background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <small style="opacity:0.8;display:block;margin-bottom:6px;">Plăți Completate</small>
                <h2 style="margin:0;font-size:32px;font-weight:bold;">${stats.completedPayments}</h2>
            </div>
            <div style="background:linear-gradient(135deg,#f39c12 0%,#e67e22 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <small style="opacity:0.8;display:block;margin-bottom:6px;">Sumă Totală</small>
                <h2 style="margin:0;font-size:32px;font-weight:bold;">${stats.totalAmount.toFixed(2)}</h2>
            </div>
            <div style="background:linear-gradient(135deg,#c0392b 0%,#a93226 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                <small style="opacity:0.8;display:block;margin-bottom:6px;">Refundate</small>
                <h2 style="margin:0;font-size:32px;font-weight:bold;">${stats.refundedAmount.toFixed(2)}</h2>
            </div>
        `;
    }

    // Render table
    const tableDiv = document.getElementById('paymentsTable');

    if (payments.length === 0) {
        tableDiv.innerHTML = `
            <p style="color:#bbb;text-align:center;padding:40px;">
                Niciun payment în istoric.
            </p>`;
    } else {
        tableDiv.innerHTML = `
            <div style="overflow-x:auto;">
                <table style="width:100%;border-collapse:collapse;">
                    <thead style="background:#f0f8f8;">
                        <tr>
                            <th style="padding:10px;text-align:left;color:#008080;font-weight:bold;border-bottom:2px solid #ddd;">Data</th>
                            <th style="padding:10px;text-align:left;color:#008080;font-weight:bold;border-bottom:2px solid #ddd;">Plan</th>
                            <th style="padding:10px;text-align:left;color:#008080;font-weight:bold;border-bottom:2px solid #ddd;">Ciclu</th>
                            <th style="padding:10px;text-align:right;color:#008080;font-weight:bold;border-bottom:2px solid #ddd;">Sumă</th>
                            <th style="padding:10px;text-align:center;color:#008080;font-weight:bold;border-bottom:2px solid #ddd;">Status</th>
                            <th style="padding:10px;text-align:center;color:#008080;font-weight:bold;border-bottom:2px solid #ddd;">Acțiuni</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${payments.map((payment, idx) => {
                            const plan = SUBSCRIPTION_PLANS[payment.planId];
                            const date = new Date(payment.createdAt).toLocaleDateString('ro-RO');
                            const billingType = payment.billingCycle === 'yearly' ? 'Anual' : 'Lunar';
                            const status = PAYMENT_STATUS[payment.status];

                            return `
                                <tr style="border-bottom:1px solid #eee;${idx % 2 ? 'background:#f9f9f9;' : ''}">
                                    <td style="padding:10px;">${date}</td>
                                    <td style="padding:10px;"><strong>${plan?.name || 'Unknown'}</strong></td>
                                    <td style="padding:10px;">${billingType}</td>
                                    <td style="padding:10px;text-align:right;"><strong>${payment.amount} RON</strong></td>
                                    <td style="padding:10px;text-align:center;">
                                        <span style="background:${status?.color}22;color:${status?.color};padding:4px 10px;border-radius:4px;font-size:12px;font-weight:bold;">
                                            <i class="fas ${status?.icon}"></i> ${status?.label}
                                        </span>
                                    </td>
                                    <td style="padding:10px;text-align:center;">
                                        <button class="download-invoice-btn" data-payment-id="${payment.id}"
                                            style="background:#3498db;color:white;border:none;border-radius:4px;padding:6px 12px;cursor:pointer;font-size:12px;font-weight:bold;margin-right:4px;">
                                            <i class="fas fa-download"></i> Invoice
                                        </button>
                                        ${payment.status === 'completed' ? `
                                            <button class="refund-btn" data-payment-id="${payment.id}"
                                                style="background:#c0392b;color:white;border:none;border-radius:4px;padding:6px 12px;cursor:pointer;font-size:12px;font-weight:bold;">
                                                <i class="fas fa-undo"></i> Refund
                                            </button>
                                        ` : ''}
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;

        // Setup event listeners
        document.querySelectorAll('.download-invoice-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const paymentId = btn.getAttribute('data-payment-id');
                const payment = payments.find(p => p.id === parseInt(paymentId));
                
                if (payment) {
                    await sendInvoiceEmail(paymentId, user.email, user.uid);
                    alert('✅ Invoice trimis pe email');
                }
            });
        });

        document.querySelectorAll('.refund-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const paymentId = btn.getAttribute('data-payment-id');
                const reason = prompt('Motiv refund:');

                if (reason) {
                    const result = await refundPayment(paymentId, reason, user.uid);
                    alert(result.message);

                    if (result.success) {
                        // Reload page
                        location.reload();
                    }
                }
            });
        });
    }
}

console.log('[PaymentUI] ✅ Module loaded successfully');