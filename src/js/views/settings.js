// -------------------------------------------------------------
// AEGIS IMS - GENERAL SYSTEM CONFIGURATION VIEW
// -------------------------------------------------------------
import { getSettings, saveSettings, execute } from '../db.js';
import { AppState, showToast, refreshSettings, navigateTo, openModal, closeModal } from '../app.js';

export async function render(container) {
  renderLayout(container);
  bindEvents(container);
}

function renderLayout(container) {
  const currentSettings = AppState.settings;

  container.innerHTML = `
    <div class="view-header">
      <h2>General System Settings</h2>
      <p>Configure institute info, transaction currency symbols, and perform database sanitization.</p>
    </div>

    <div style="display: grid; grid-template-columns: 1.2fr 1fr; gap: 28px;">
      
      <!-- General configuration fields -->
      <div class="glass-card">
        <h3 class="chart-title" style="margin-bottom:20px; border-bottom:1px solid var(--border-glass); padding-bottom:10px;">
          Institute Properties
        </h3>
        
        <form id="settings-form" style="display:flex; flex-direction:column; gap:16px;">
          <div class="form-group">
            <label class="form-label">Institute Name *</label>
            <input type="text" class="input-glass" id="set-inst-name" required value="${escapeHtml(currentSettings.institute_name || '')}">
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Base Currency Symbol *</label>
              <input type="text" class="input-glass" id="set-currency" required placeholder="e.g. $, €, ₹, £" value="${escapeHtml(currentSettings.currency_symbol || '$')}">
            </div>
            <div class="form-group">
              <label class="form-label">Support Phone No *</label>
              <input type="text" class="input-glass" id="set-phone" required value="${escapeHtml(currentSettings.phone || '')}">
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Support Email Address</label>
            <input type="email" class="input-glass" id="set-email" value="${escapeHtml(currentSettings.email || '')}">
          </div>
          <div class="form-group">
            <label class="form-label">Physical Address</label>
            <textarea class="input-glass" id="set-address" rows="2" style="resize:none;">${escapeHtml(currentSettings.address || '')}</textarea>
          </div>
          
          <div class="section-divider">GST Configuration (Indian Clients)</div>
          
          <div class="form-group">
            <label class="form-label">GSTIN (GST Identification Number)</label>
            <input type="text" class="input-glass" id="set-gstin" placeholder="e.g. 27AAAAA1111A1Z1" value="${escapeHtml(currentSettings.gstin || '')}">
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">CGST Rate (%)</label>
              <input type="number" step="0.1" class="input-glass" id="set-cgst" value="${currentSettings.cgst_rate || '9'}">
            </div>
            <div class="form-group">
              <label class="form-label">SGST Rate (%)</label>
              <input type="number" step="0.1" class="input-glass" id="set-sgst" value="${currentSettings.sgst_rate || '9'}">
            </div>
          </div>
          
          <div style="display:flex; justify-content:flex-end; margin-top:10px;">
            <button class="btn btn-primary" id="btn-save-settings">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
              Save Configuration
            </button>
          </div>
        </form>
      </div>

      <!-- Database Maintenance Controls -->
      <div style="display:flex; flex-direction:column; gap:20px;">
        <div class="glass-card" style="border-color: rgba(239, 68, 68, 0.2);">
          <h3 class="chart-title" style="margin-bottom:12px; color: var(--danger);">
            Database Maintenance
          </h3>
          <p style="color:var(--text-secondary); font-size:0.85rem; line-height:1.4; margin-bottom:20px;">
            Perform system diagnostics and sanitization operations. Warning: purging database tables deletes active students, schedules, transactions, and logs permanently!
          </p>

          <div style="display:flex; flex-direction:column; gap:12px;">
            <button class="btn btn-secondary" id="btn-reload-app" style="justify-content:center;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
              Reload Application Windows
            </button>
            <button class="btn btn-danger" id="btn-clear-db" style="justify-content:center;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
              Factory Reset Database
            </button>
          </div>
        </div>

        <div class="glass-card" style="text-align: center; color: var(--text-muted); font-size: 0.8rem; padding: 20px;">
          <strong>Aegis Institute Management System</strong><br>
          Local Desktop Build v1.0.0 (Release Candidate)<br>
          Runs on Chrome V8 v24.1.3 & SQLite Sync
        </div>
      </div>

    </div>
  `;
}

function bindEvents(container) {
  // Save settings form submission
  container.querySelector('#btn-save-settings').addEventListener('click', async (e) => {
    e.preventDefault();
    const instName = container.querySelector('#set-inst-name').value.trim();
    const currency = container.querySelector('#set-currency').value.trim();
    const phone = container.querySelector('#set-phone').value.trim();
    const email = container.querySelector('#set-email').value.trim();
    const address = container.querySelector('#set-address').value.trim();
    const gstin = container.querySelector('#set-gstin').value.trim().toUpperCase();
    const cgst = container.querySelector('#set-cgst').value.trim();
    const sgst = container.querySelector('#set-sgst').value.trim();

    if (!instName || !currency || !phone) {
      showToast('Name, Currency Symbol, and Phone Number are required.', 'error');
      return;
    }

    try {
      await saveSettings({
        institute_name: instName,
        currency_symbol: currency,
        phone: phone,
        email: email,
        address: address,
        gstin: gstin,
        cgst_rate: cgst,
        sgst_rate: sgst
      });

      // Refresh cache state globally
      await refreshSettings();
      showToast('Settings saved successfully.');
      navigateTo('settings');
    } catch (err) {
      showToast('Failed to save settings: ' + err.message, 'error');
    }
  });

  // Reload window helper
  container.querySelector('#btn-reload-app').addEventListener('click', () => {
    window.location.reload();
  });

  // Clear Database trigger
  container.querySelector('#btn-clear-db').addEventListener('click', () => {
    confirmDatabaseReset();
  });
}

// Reset Double Confirmation
function confirmDatabaseReset() {
  const bodyHtml = `
    <div style="color:var(--text-secondary); line-height:1.4;">
      This action will delete all registered students, courses,batches, teachers, attendance logs, and fee ledger logs. Only core settings will remain.<br><br>
      Type <strong style="color:var(--danger);">FACTORY RESET</strong> below to confirm.
      <input type="text" class="input-glass" id="reset-verify-input" style="margin-top:12px;" placeholder="Type FACTORY RESET here...">
    </div>
  `;
  const footerHtml = `
    <button class="btn btn-secondary btn-cancel">Cancel</button>
    <button class="btn btn-danger" id="btn-execute-reset" disabled>Purge System Data</button>
  `;

  openModal('Warning: Hard System Reset', bodyHtml, footerHtml, (modalBox) => {
    const input = modalBox.querySelector('#reset-verify-input');
    const executeBtn = modalBox.querySelector('#btn-execute-reset');

    input.addEventListener('input', (e) => {
      if (e.target.value.trim() === 'FACTORY RESET') {
        executeBtn.disabled = false;
      } else {
        executeBtn.disabled = true;
      }
    });

    executeBtn.addEventListener('click', async () => {
      try {
        // Execute schema clear (Delete from tables)
        await execute("DELETE FROM attendance");
        await execute("DELETE FROM fee_payments");
        await execute("DELETE FROM enrollments");
        await execute("DELETE FROM batches");
        await execute("DELETE FROM teachers");
        await execute("DELETE FROM students");
        await execute("DELETE FROM courses");
        await execute("DELETE FROM expenses");

        showToast('Database purged to default clean state.');
        closeModal();
        navigateTo('dashboard');
      } catch (err) {
        showToast('Purge failed: ' + err.message, 'error');
      }
    });
  });
}

function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
