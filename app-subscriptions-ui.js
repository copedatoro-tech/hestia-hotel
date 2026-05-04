// ============================================================
// HESTIA HMS — app-subscription-ui.js
// Subscription Management UI
// ============================================================

import {
  SUBSCRIPTION_PLANS,
  getSubscriptionPlans,
  getCurrentSubscription,
  upgradeSubscription,
  downgradeSubscription,
  cancelSubscription,
  extendTrialPeriod,
  getSubscriptionStatus,
  getPaymentHistory,
  generateInvoice,
  startEnterpriseTrial
} from './app-subscription.js';

import { auth } from './app-core.js';
import { getCurrentSession } from './app-staff-auth.js';

// ── Render Subscription Page ────────────────────────────────
export async function renderSubscriptions(dynamicContent) {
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

  // status pentru a ști dacă trial-ul e activ
  let status = null;
  try {
    status = await getSubscriptionStatus();
  } catch (e) {
    console.error('Eroare la getSubscriptionStatus:', e);
  }

  const isTrialActive = status?.isTrialActive;
  const trialDaysRemaining = status?.trialDaysRemaining || 0;

  // ── Folosim getSubscriptionPlans() care conține și `features` traduse ──
  const plans = getSubscriptionPlans();

  let html = `
    <div style="margin-bottom:24px;">
      <h2 style="color:#008080;margin-bottom:8px;">
        <i class="fas fa-crown"></i> Planuri de Abonament
      </h2>
      <p style="color:#666;font-size:14px;margin:0 0 16px 0;">
        Alegeți planul potrivit pentru hotelul dumneavoastră
      </p>

      <!-- Banner Trial Global Enterprise -->
      <div style="border-radius:12px;padding:16px 20px;background:linear-gradient(135deg,#fdfbfb 0%,#ebedee 100%);border:1px solid #dcdfe3;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;">
        <div style="max-width:480px;">
          <div style="font-weight:bold;color:#c0392b;margin-bottom:4px;font-size:13px;">
            🎁 Perioadă de probă Enterprise
          </div>
          <div style="color:#333;font-size:14px;margin-bottom:4px;">
            Testați HESTIA la capacitate maximă timp de 14 zile cu planul Enterprise.
          </div>
          <div style="color:#777;font-size:12px;">
            Fără card bancar, fără obligații. La final puteți alege Free, Starter, Professional sau Enterprise.
          </div>
        </div>

        <div id="trialCtaZone" style="min-width:220px;text-align:right;">
          ${
            !isTrialActive
              ? `
                <button id="startEnterpriseTrialBtn"
                  style="padding:10px 18px;background:#c0392b;color:white;border:none;border-radius:999px;cursor:pointer;font-weight:bold;font-size:13px;box-shadow:0 4px 10px rgba(192,57,43,0.3);">
                  Activează perioada de probă 14 zile
                </button>
              `
              : `
                <div style="display:inline-block;background:#fff3cd;border-radius:999px;border:1px solid #f1c40f;padding:8px 16px;font-size:12px;color:#8a6d3b;">
                  <strong>Perioadă de probă activă – Enterprise</strong>
                  <span style="margin-left:8px;">${trialDaysRemaining} zile rămase</span>
                </div>
              `
          }
        </div>
      </div>
    </div>

    <div id="currentSubInfo" style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;margin-bottom:24px;">
      <p style="color:#888;">Se încarcă informațiile abonamentului...</p>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px;margin-bottom:24px;">
      ${Object.values(plans).map((plan, idx) => renderPricingCard(plan, idx)).join('')}
    </div>

    <div id="paymentHistorySection" style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;">
      <p style="color:#888;">Se încarcă istoricul plăților...</p>
    </div>
  `;

  dynamicContent.innerHTML = html;

  try {
    await loadCurrentSubscriptionInfo();
    await loadPaymentHistory();
    setupSubscriptionListeners();
  } catch (err) {
    console.error("Eroare la încărcarea datelor de abonament:", err);
  }
}

// ── Render Pricing Card ────────────────────────────────────
function renderPricingCard(plan, idx) {
  const isPopular = plan.id === 'professional';
  // Guard: dacă features lipsește din orice motiv, folosim array gol
  const features = Array.isArray(plan.features) ? plan.features : [];

  return `
    <div style="background:white;border-radius:12px;border:2px solid ${isPopular ? plan.color : '#e0e0e0'};padding:24px;position:relative;transition:all 0.3s;box-shadow:${isPopular ? '0 10px 30px rgba(0,0,0,0.15)' : '0 2px 8px rgba(0,0,0,0.1)'};">
      
      ${isPopular ? `
        <div style="position:absolute;top:-15px;left:50%;transform:translateX(-50%);background:${plan.color};color:white;padding:6px 16px;border-radius:20px;font-size:12px;font-weight:bold;z-index:10;">
          🔥 RECOMANDARE POPULARĂ
        </div>
      ` : ''}

      <div style="margin-bottom:20px;">
        <h3 style="color:${plan.color};margin:0 0 8px 0;font-size:24px;font-weight:bold;">
          ${plan.name}
        </h3>
        <p style="color:#888;margin:0;font-size:13px;height:40px;overflow:hidden;">
          ${plan.description || ''}
        </p>
      </div>

      <div style="background:${plan.color}11;border-radius:8px;padding:16px;margin-bottom:20px;text-align:center;">
        <div style="display:flex;align-items:baseline;justify-content:center;gap:4px;margin-bottom:6px;">
          <span style="font-size:32px;font-weight:bold;color:${plan.color};">${plan.monthlyPrice}</span>
          <span style="color:#888;font-size:14px;">RON/lună</span>
        </div>
        <small style="color:#bbb;">sau ${plan.yearlyPrice} RON/an</small>
      </div>

      <ul style="list-style:none;padding:0;margin:0 0 20px 0;">
        ${features.map(feature => `
          <li style="padding:8px 0;color:${feature.includes('✅') ? '#27ae60' : '#444'};font-size:13px;border-bottom:1px solid #eee;">
            ${feature}
          </li>
        `).join('')}
      </ul>

      <div style="display:flex;flex-direction:column;gap:8px;">
        ${plan.id === 'free' ? `
          <button class="upgrade-btn" data-plan="${plan.id}" 
            style="width:100%;padding:12px;background:linear-gradient(135deg,${plan.color} 0%,${plan.color}dd 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:14px;">
            Rămâi pe planul Free
          </button>
        ` : `
          <button class="upgrade-btn" data-plan="${plan.id}" 
            style="width:100%;padding:12px;background:linear-gradient(135deg,${plan.color} 0%,${plan.color}dd 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:14px;">
            Upgrade la ${plan.name}
          </button>
          <button class="upgrade-yearly-btn" data-plan="${plan.id}" 
            style="width:100%;padding:10px;background:transparent;color:${plan.color};border:2px solid ${plan.color};border-radius:8px;cursor:pointer;font-weight:bold;font-size:13px;">
            Anual (- 15%)
          </button>
        `}
      </div>

      <div style="margin-top:16px;padding-top:16px;border-top:2px solid #eee;font-size:12px;color:#888;">
        <div style="margin-bottom:6px;">
          👥 Utilizatori: <strong>${plan.maxUsers === 999999 ? 'Nelimitați' : plan.maxUsers}</strong>
        </div>
        <div style="margin-bottom:6px;">
          🏠 Camere: <strong>${plan.maxRooms === 999999 ? 'Nelimitate' : plan.maxRooms}</strong>
        </div>
        <div>
          📅 Perioadă de probă: <strong>14 zile (plan Enterprise)</strong>
        </div>
      </div>
    </div>
  `;
}

// ── Current Subscription Info ──────────────────────────────
async function loadCurrentSubscriptionInfo() {
  const user = auth.currentUser;
  if (!user) return;

  const status = await getSubscriptionStatus(user.uid);
  const infoDiv = document.getElementById('currentSubInfo');
  if (!infoDiv) return;

  if (!status || !status.subscription) {
    infoDiv.innerHTML = `<p style="color:#e67e22;margin:0;">Niciun abonament activ găsit. Selectați un plan de mai jos.</p>`;
    return;
  }

  // ── Folosim getSubscriptionPlans() pentru a avea name/color/price traduse ──
  const plans = getSubscriptionPlans();
  const plan = plans[status.subscription.planId] || SUBSCRIPTION_PLANS[status.subscription.planId];
  const subscription = status.subscription;

  if (!plan) {
    infoDiv.innerHTML = `<p style="color:#e67e22;margin:0;">Planul curent nu a putut fi identificat.</p>`;
    return;
  }

  let html = `
    <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:16px;flex-wrap:wrap;gap:15px;">
      <div>
        <h3 style="color:#008080;margin:0 0 6px 0;">Planul Dumneavoastră Curent</h3>
        <p style="margin:0;color:#888;font-size:13px;">
          <i class="fas fa-crown" style="color:${plan.color};margin-right:6px;"></i>
          <strong style="color:${plan.color};">${plan.name}</strong>
        </p>
      </div>
      <div style="text-align:right;">
        <div style="background:${plan.color}22;color:${plan.color};padding:8px 12px;border-radius:8px;font-weight:bold;margin-bottom:8px;display:inline-block;">
          ${subscription.status === 'active' ? '✅ ACTIV' : '❌ INACTIV'}
        </div>
        ${subscription.autoRenew ? `
          <div style="display:block;">
            <button class="cancel-auto-renew-btn" style="background:#c0392b;color:white;border:none;border-radius:6px;padding:6px 12px;cursor:pointer;font-size:12px;font-weight:bold;">
              Anulează Auto-Reînnoire
            </button>
          </div>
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
      </div>`;
  } else if (subscription.endDate) {
    const daysRemaining = status.daysUntilRenewal;
    html += `
      <div style="background:#d1ecf1;border-left:4px solid #0c5460;padding:12px;border-radius:8px;margin-bottom:16px;">
        <strong style="color:#0c5460;">📅 Reînnoire Planificată</strong>
        <p style="margin:6px 0 0 0;color:#0c5460;font-size:13px;">
          ${daysRemaining} zile până la reînnoire (${new Date(subscription.endDate).toLocaleDateString('ro-RO')})
        </p>
      </div>`;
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

  document.querySelector('.cancel-auto-renew-btn')?.addEventListener('click', () => {
    if (confirm('Sigur doriți să anulați auto-reînoirea?')) {
      alert('Auto-reînoirea a fost anulată. (TODO: logica reală de anulare)');
    }
  });
}

// ── Payment History ────────────────────────────────────────
async function loadPaymentHistory() {
  const user = auth.currentUser;
  if (!user) return;

  const payments = await getPaymentHistory(user.uid);
  const section = document.getElementById('paymentHistorySection');
  if (!section) return;

  // Folosim getSubscriptionPlans() pentru nume traduse
  const plans = getSubscriptionPlans();

  let html = `
    <h3 style="color:#008080;margin-bottom:16px;">
      <i class="fas fa-receipt"></i> Istoric Plăți
    </h3>`;

  if (!payments || payments.length === 0) {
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
            ${payments.map((payment, idx) => {
              // Folosim getSubscriptionPlans() pentru nume tradus, cu fallback pe SUBSCRIPTION_PLANS
              const plan = plans[payment.planId] || SUBSCRIPTION_PLANS[payment.planId] || { name: 'Unknown' };
              const date = new Date(payment.createdAt).toLocaleDateString('ro-RO');
              const billingType = payment.billingCycle === 'yearly' ? 'Anual' : 'Lunar';

              return `
                <tr style="border-bottom:1px solid #eee;${idx % 2 ? 'background:#f9f9f9;' : ''}">
                  <td style="padding:10px;">${date}</td>
                  <td style="padding:10px;"><strong>${plan.name}</strong></td>
                  <td style="padding:10px;">${billingType}</td>
                  <td style="padding:10px;text-align:right;"><strong>${payment.amount} ${payment.currency}</strong></td>
                  <td style="padding:10px;text-align:center;">
                    <span style="background:#d5f4e6;color:#27ae60;padding:4px 10px;border-radius:4px;font-size:12px;font-weight:bold;">✅ Plătit</span>
                  </td>
                  <td style="padding:10px;text-align:center;">
                    <button class="download-invoice-btn" data-payment-id="${payment.id}" 
                      style="background:#3498db;color:white;border:none;border-radius:4px;padding:6px 12px;cursor:pointer;font-size:12px;font-weight:bold;">
                      <i class="fas fa-download"></i> Factură
                    </button>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  }

  section.innerHTML = html;

  document.querySelectorAll('.download-invoice-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const paymentId = btn.getAttribute('data-payment-id');
      const payment = payments.find(p => p.id.toString() === paymentId);
      if (payment) {
        const invoice = generateInvoice(payment, { planId: payment.planId });
        downloadInvoicePDF(invoice);
      }
    });
  });
}

// ── Listeners (trial + upgrade) ────────────────────────────
function setupSubscriptionListeners() {
  // Buton global de trial din banner
  const trialBtn = document.getElementById('startEnterpriseTrialBtn');
  if (trialBtn) {
    trialBtn.addEventListener('click', async () => {
      if (!confirm('Doriți să activați perioada de probă de 14 zile pentru planul Enterprise?')) return;

      const result = await startEnterpriseTrial();
      if (result.success) {
        alert(result.message);
        location.reload();
      } else {
        alert(result.message || 'A apărut o eroare la activarea perioadei de probă.');
      }
    });
  }

  // Butoane upgrade
  document.querySelectorAll('.upgrade-btn').forEach(btn => {
    btn.addEventListener('click', () => openUpgradeModal(btn.getAttribute('data-plan'), 'monthly'));
  });

  document.querySelectorAll('.upgrade-yearly-btn').forEach(btn => {
    btn.addEventListener('click', () => openUpgradeModal(btn.getAttribute('data-plan'), 'yearly'));
  });
}

// ── Upgrade Modal ──────────────────────────────────────────
function openUpgradeModal(planId, billingCycle) {
  // Folosim getSubscriptionPlans() pentru nume tradus, cu fallback pe SUBSCRIPTION_PLANS
  const plans = getSubscriptionPlans();
  const plan = plans[planId] || SUBSCRIPTION_PLANS[planId];
  if (!plan) return;

  const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
  const billingText = billingCycle === 'yearly' ? 'anual' : 'lunar';

  const modal = document.createElement('div');
  modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;justify-content:center;align-items:center;z-index:9999;padding:20px;';

  modal.innerHTML = `
    <div style="background:white;border-radius:16px;padding:30px;max-width:500px;width:100%;box-shadow: 0 10px 40px rgba(0,0,0,0.3);">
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
        <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">Metodă de Plată:</label>
        <select id="paymentMethod" style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;">
          <option value="">-- Selectați metodă --</option>
          <option value="card">Card de Credit/Debit</option>
          <option value="bank_transfer">Transfer Bancar</option>
        </select>
      </div>

      <div id="paymentError" style="color:#c0392b;background:#fadbd8;padding:10px;border-radius:8px;border-left:4px solid #c0392b;margin-bottom:16px;display:none;font-size:13px;"></div>

      <div style="display:flex;gap:10px;">
        <button id="confirmUpgradeBtn" style="flex:1;padding:12px;background:linear-gradient(135deg,${plan.color} 0%,${plan.color}dd 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">Continuă cu Plata</button>
        <button id="closeModalBtn" style="flex:1;padding:12px;background:#ccc;color:#333;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">Anulează</button>
      </div>
    </div>`;

  document.body.appendChild(modal);

  document.getElementById('confirmUpgradeBtn').addEventListener('click', async () => {
    const method = document.getElementById('paymentMethod').value;
    if (!method) {
      const err = document.getElementById('paymentError');
      err.textContent = '❌ Selectați o metodă de plată!';
      err.style.display = 'block';
      return;
    }

    const result = await upgradeSubscription(planId, billingCycle);
    if (result.success) {
      alert(result.message);
      modal.remove();
      location.reload();
    } else {
      const err = document.getElementById('paymentError');
      err.textContent = '❌ ' + result.message;
      err.style.display = 'block';
    }
  });

  document.getElementById('closeModalBtn').onclick = () => modal.remove();
  modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
}

// ── Invoice Download ───────────────────────────────────────
function downloadInvoicePDF(invoiceData) {
  const invoiceHTML = `
    <html><body style="font-family:Arial;padding:40px;">
      <h1 style="color:#008080;">Factură HESTIA</h1>
      <p>Nr: ${invoiceData.invoiceNumber}</p>
      <p>Data: ${invoiceData.invoiceDate}</p>
      <hr>
      <p><strong>Produs:</strong> ${invoiceData.planName}</p>
      <p><strong>Total:</strong> ${invoiceData.planPrice} ${invoiceData.currency}</p>
      <p>Mulțumim pentru colaborare!</p>
    </body></html>`;
  const blob = new Blob([invoiceHTML], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Factura_${invoiceData.invoiceNumber}.html`;
  link.click();
}

console.log('[SubscriptionUI] ✅ Module loaded successfully');