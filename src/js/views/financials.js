// -------------------------------------------------------------
// AEGIS IMS - FINANCIAL LEDGER, RECEIPTS & EXPENSES VIEW
// -------------------------------------------------------------
import { query, execute } from '../db.js';
import { AppState, showToast, openModal, closeModal } from '../app.js';

let activeTab = 'collections'; // 'collections' or 'expenses'
let payments = [];
let expenses = [];
let searchPaymentTerm = '';
let searchExpenseTerm = '';

export async function render(container) {
  await fetchFinancialData();
  renderLayout(container);
  bindEvents(container);
}

async function fetchFinancialData() {
  try {
    payments = await query(`
      SELECT p.*, s.name as student_name, s.phone as student_phone, c.name as course_name, b.name as batch_name
      FROM fee_payments p
      JOIN students s ON p.student_id = s.id
      JOIN enrollments e ON p.enrollment_id = e.id
      JOIN batches b ON e.batch_id = b.id
      JOIN courses c ON b.course_id = c.id
      ORDER BY p.id DESC
    `);

    expenses = await query(`
      SELECT * FROM expenses ORDER BY id DESC
    `);
  } catch (err) {
    console.error('Failed to load financial records:', err);
    showToast('Failed to load financial ledger', 'error');
  }
}

function renderLayout(container) {
  const currency = AppState.settings.currency_symbol || '$';
  
  // Calculate summary metrics
  const totalIncome = payments.reduce((sum, p) => sum + p.amount_paid, 0);
  const totalExpense = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netProfit = totalIncome - totalExpense;

  container.innerHTML = `
    <div class="view-header">
      <h2>Financial Ledger</h2>
      <p>Monitor school cashflows, log expenditures, and issue student payment receipts.</p>
    </div>

    <!-- Analytics Banner -->
    <div class="stats-grid" style="margin-bottom: 24px;">
      <div class="glass-card stat-card success">
        <div class="stat-info">
          <span class="stat-label">Total Fee Collections</span>
          <span class="stat-value">${currency}${totalIncome.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
        </div>
        <div class="stat-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
        </div>
      </div>
      <div class="glass-card stat-card warning">
        <div class="stat-info">
          <span class="stat-label">Total Expenses Logged</span>
          <span class="stat-value">${currency}${totalExpense.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
        </div>
        <div class="stat-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
        </div>
      </div>
      <div class="glass-card stat-card primary">
        <div class="stat-info">
          <span class="stat-label">Net Net Surplus</span>
          <span class="stat-value" style="color: ${netProfit >= 0 ? 'var(--success)' : 'var(--danger)'};">
            ${currency}${netProfit.toLocaleString(undefined, {minimumFractionDigits: 2})}
          </span>
        </div>
        <div class="stat-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>
        </div>
      </div>
    </div>

    <!-- Toggle Segment Control Tabs -->
    <div style="display: flex; border-bottom: 1px solid var(--border-glass); margin-bottom: 20px; gap: 8px;">
      <button class="btn ${activeTab === 'collections' ? 'btn-primary' : 'btn-secondary'}" id="tab-collections" style="border-radius: var(--radius-md) var(--radius-md) 0 0; padding: 10px 24px; border-bottom: none; font-family: var(--font-title); font-size: 0.95rem;">
        Income / Fee Payments
      </button>
      <button class="btn ${activeTab === 'expenses' ? 'btn-primary' : 'btn-secondary'}" id="tab-expenses" style="border-radius: var(--radius-md) var(--radius-md) 0 0; padding: 10px 24px; border-bottom: none; font-family: var(--font-title); font-size: 0.95rem;">
        Outgoings / Expenses Log
      </button>
    </div>

    <!-- Sub-Tab Content -->
    <div id="financial-tab-content">
      ${activeTab === 'collections' ? renderCollectionsTab() : renderExpensesTab()}
    </div>
  `;
}

function renderCollectionsTab() {
  const currency = AppState.settings.currency_symbol || '$';
  
  // Filter search terms
  const filtered = payments.filter(p => 
    p.receipt_no.toLowerCase().includes(searchPaymentTerm) ||
    p.student_name.toLowerCase().includes(searchPaymentTerm) ||
    p.course_name.toLowerCase().includes(searchPaymentTerm)
  );

  return `
    <div class="actions-bar">
      <div class="search-input-wrapper">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <input type="text" class="input-glass" id="payment-search" placeholder="Search by student name or receipt number..." value="${escapeHtml(searchPaymentTerm)}">
      </div>
      <button class="btn btn-success" id="btn-collect-fee">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></svg>
        Collect Tuition Fee
      </button>
    </div>

    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>Receipt No</th>
            <th>Student</th>
            <th>Class / Batch</th>
            <th>Date</th>
            <th>Method</th>
            <th>Amount Paid</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.length === 0 ? `
            <tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:40px;">No fee transactions logged.</td></tr>
          ` : filtered.map(p => `
            <tr>
              <td style="font-family:var(--font-title); font-weight:600; color:var(--secondary); cursor:pointer;" class="print-receipt-link" data-id="${p.id}">
                ${p.receipt_no}
              </td>
              <td>
                <div style="font-weight:600; color:var(--text-primary);">${escapeHtml(p.student_name)}</div>
                <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(p.student_phone)}</div>
              </td>
              <td>
                <strong>${escapeHtml(p.course_name)}</strong>
                <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(p.batch_name)}</div>
              </td>
              <td>${p.payment_date}</td>
              <td>
                <span class="badge-status" style="background: rgba(255,255,255,0.03); border:1px solid var(--border-glass);">${p.payment_method}</span>
              </td>
              <td style="font-weight:600; color:var(--success);">${currency}${p.amount_paid.toFixed(2)}</td>
              <td>
                <div class="table-actions">
                  <button class="btn btn-secondary btn-sm btn-icon-only btn-view-receipt" data-id="${p.id}" title="Print Receipt">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                  </button>
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderExpensesTab() {
  const currency = AppState.settings.currency_symbol || '$';
  
  const filtered = expenses.filter(e => 
    e.title.toLowerCase().includes(searchExpenseTerm) ||
    e.category.toLowerCase().includes(searchExpenseTerm)
  );

  return `
    <div class="actions-bar">
      <div class="search-input-wrapper">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <input type="text" class="input-glass" id="expense-search" placeholder="Search expenses by title or category..." value="${escapeHtml(searchExpenseTerm)}">
      </div>
      <button class="btn btn-danger" id="btn-add-expense">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></svg>
        Record Expenditure
      </button>
    </div>

    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Expense Details</th>
            <th>Category</th>
            <th>Date</th>
            <th>Amount Paid</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.length === 0 ? `
            <tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:40px;">No expenses recorded.</td></tr>
          ` : filtered.map(e => `
            <tr>
              <td style="font-family:var(--font-title); font-weight:600;">#${e.id}</td>
              <td>
                <div style="font-weight:600; color:var(--text-primary);">${escapeHtml(e.title)}</div>
                <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(e.description || 'No explanation')}</div>
              </td>
              <td>
                <span class="badge-status" style="background: rgba(239, 68, 68, 0.05); color: var(--danger); border: 1px solid rgba(239, 68, 68, 0.15);">
                  ${e.category}
                </span>
              </td>
              <td>${e.date}</td>
              <td style="font-weight:600; color:var(--danger);">${currency}${e.amount.toFixed(2)}</td>
              <td>
                <div class="table-actions">
                  <button class="btn btn-danger btn-sm btn-icon-only btn-delete-expense" data-id="${e.id}">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                  </button>
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function bindEvents(container) {
  // Tab changes
  container.querySelector('#tab-collections').addEventListener('click', () => {
    activeTab = 'collections';
    render(container);
  });
  container.querySelector('#tab-expenses').addEventListener('click', () => {
    activeTab = 'expenses';
    render(container);
  });

  // Attach search listeners based on sub-tab
  if (activeTab === 'collections') {
    const paySearchInput = container.querySelector('#payment-search');
    paySearchInput.addEventListener('input', (e) => {
      searchPaymentTerm = e.target.value.toLowerCase().trim();
      container.querySelector('#financial-tab-content').innerHTML = renderCollectionsTab();
      bindSubEvents(container);
    });
  } else {
    const expSearchInput = container.querySelector('#expense-search');
    expSearchInput.addEventListener('input', (e) => {
      searchExpenseTerm = e.target.value.toLowerCase().trim();
      container.querySelector('#financial-tab-content').innerHTML = renderExpensesTab();
      bindSubEvents(container);
    });
  }

  bindSubEvents(container);
}

function bindSubEvents(container) {
  // Collection sub-events
  const btnCollect = container.querySelector('#btn-collect-fee');
  if (btnCollect) {
    btnCollect.addEventListener('click', () => openCollectFeeModal());
  }

  container.querySelectorAll('.print-receipt-link').forEach(link => {
    link.addEventListener('click', () => {
      const id = link.getAttribute('data-id');
      viewReceiptSheet(id);
    });
  });

  container.querySelectorAll('.btn-view-receipt').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      viewReceiptSheet(id);
    });
  });

  // Expense sub-events
  const btnAddExp = container.querySelector('#btn-add-expense');
  if (btnAddExp) {
    btnAddExp.addEventListener('click', () => openAddExpenseModal());
  }

  container.querySelectorAll('.btn-delete-expense').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      confirmDeleteExpense(id);
    });
  });
}

// Fee Collection Dialog Form
async function openCollectFeeModal() {
  let studentsList = [];
  try {
    studentsList = await query("SELECT id, name, phone FROM students WHERE status = 'Active' ORDER BY name ASC");
  } catch (err) {
    showToast('Failed to retrieve students', 'error');
    return;
  }

  if (studentsList.length === 0) {
    showToast('Register students first to record fee collections.', 'warning');
    return;
  }

  const formHtml = `
    <form id="collect-fee-form" style="display:flex; flex-direction:column; gap:16px;">
      <div class="form-group">
        <label class="form-label">Select Registered Student *</label>
        <select class="input-glass" id="fee-student-id" required>
          <option value="" disabled selected>Select student...</option>
          ${studentsList.map(s => `<option value="${s.id}">${escapeHtml(s.name)} (ID: ${s.id})</option>`).join('')}
        </select>
      </div>

      <div class="form-group">
        <label class="form-label">Select Enrolled Class / Batch *</label>
        <select class="input-glass" id="fee-enrollment-id" required disabled>
          <option value="">Choose student first...</option>
        </select>
      </div>

      <div class="form-grid">
        <div class="form-group">
          <label class="form-label">Amount Paid (${AppState.settings.currency_symbol || '$'}) *</label>
          <input type="number" step="0.01" class="input-glass" id="fee-amount" required placeholder="0.00">
        </div>
        <div class="form-group">
          <label class="form-label">Payment Method</label>
          <select class="input-glass" id="fee-method">
            <option value="UPI">UPI (Google Pay/PhonePe/Paytm)</option>
            <option value="Net Banking">Net Banking</option>
            <option value="NEFT/RTGS">NEFT / RTGS / IMPS</option>
            <option value="Cash" selected>Cash</option>
            <option value="Card">Credit/Debit Card</option>
            <option value="Cheque">Bank Cheque</option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Payment Date</label>
        <input type="date" class="input-glass" id="fee-date" max="${new Date().toISOString().slice(0, 10)}" value="${new Date().toISOString().slice(0, 10)}">
      </div>

      <div class="form-group">
        <label class="form-label">Transaction Reference / Remarks</label>
        <input type="text" class="input-glass" id="fee-remarks" placeholder="e.g. Online UPI ID, Cheque No, Installment notes">
      </div>
    </form>
  `;

  const footerHtml = `
    <button class="btn btn-secondary btn-cancel">Cancel</button>
    <button class="btn btn-success" id="btn-submit-fee">Process Collection</button>
  `;

  openModal('Collect Tuition Fee Payment', formHtml, footerHtml, (modalBox) => {
    const selectStudent = modalBox.querySelector('#fee-student-id');
    const selectEnroll = modalBox.querySelector('#fee-enrollment-id');
    const inputAmount = modalBox.querySelector('#fee-amount');

    // Trigger update of enrollments on selecting student
    selectStudent.addEventListener('change', async () => {
      const studentId = selectStudent.value;
      if (!studentId) return;

      selectEnroll.disabled = true;
      selectEnroll.innerHTML = '<option>Loading classes...</option>';

      try {
        const enrolls = await query(`
          SELECT e.id as enrollment_id, e.agreed_fee, b.name as batch_name, c.name as course_name,
                 (SELECT COALESCE(SUM(p.amount_paid), 0) FROM fee_payments p WHERE p.enrollment_id = e.id) as total_paid
          FROM enrollments e
          JOIN batches b ON e.batch_id = b.id
          JOIN courses c ON b.course_id = c.id
          WHERE e.student_id = ? AND e.status = 'Active'
        `, [studentId]);

        if (enrolls.length === 0) {
          selectEnroll.innerHTML = '<option value="">No active class enrollments found</option>';
          inputAmount.placeholder = '0.00';
          return;
        }

        selectEnroll.innerHTML = enrolls.map(e => {
          const due = e.agreed_fee - e.total_paid;
          return `<option value="${e.enrollment_id}" data-due="${due}">
            ${escapeHtml(e.course_name)} (${escapeHtml(e.batch_name)}) -- Outstanding: ${AppState.settings.currency_symbol || '$'}${due.toFixed(2)}
          </option>`;
        }).join('');
        
        selectEnroll.disabled = false;

        // Auto-fill amount field with outstanding balance of first enrollment option
        const firstOption = selectEnroll.options[0];
        const dueVal = firstOption.getAttribute('data-due');
        inputAmount.value = parseFloat(dueVal) > 0 ? dueVal : '0.00';

      } catch (err) {
        showToast('Failed to fetch student enrollments', 'error');
      }
    });

    selectEnroll.addEventListener('change', () => {
      const selectedOption = selectEnroll.options[selectEnroll.selectedIndex];
      const dueVal = selectedOption.getAttribute('data-due');
      inputAmount.value = parseFloat(dueVal) > 0 ? dueVal : '0.00';
    });

    modalBox.querySelector('#btn-submit-fee').addEventListener('click', async (e) => {
      e.preventDefault();
      
      const studentId = selectStudent.value;
      const enrollmentId = selectEnroll.value;
      const amount = parseFloat(inputAmount.value);
      const method = modalBox.querySelector('#fee-method').value;
      const date = modalBox.querySelector('#fee-date').value;
      const remarks = modalBox.querySelector('#fee-remarks').value.trim();

      if (!studentId || !enrollmentId || isNaN(amount) || amount <= 0) {
        showToast('Valid Student, Class, and Payment Amount are required.', 'error');
        return;
      }

      try {
        // Generate unique receipt number: REC-[timestamp-seconds]
        const receiptNo = 'REC-' + Math.floor(Date.now() / 1000).toString().slice(-6);

        await execute(
          `INSERT INTO fee_payments (student_id, enrollment_id, amount_paid, payment_date, payment_method, receipt_no, remarks)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [studentId, enrollmentId, amount, date, method, receiptNo, remarks]
        );

        showToast('Transaction logged. Receipt code: ' + receiptNo);
        closeModal();
        render(document.getElementById('app-content'));
      } catch (err) {
        showToast('Failed to process payment: ' + err.message, 'error');
      }
    });
  });
}

// Generate Beautiful Printable Invoice Sheet Modal
async function viewReceiptSheet(paymentId) {
  let p = null;
  try {
    const rows = await query(`
      SELECT p.*, s.name as student_name, s.email as student_email, s.phone as student_phone, s.address as student_address,
             c.name as course_name, c.code as course_code, b.name as batch_name, e.agreed_fee,
             (SELECT COALESCE(SUM(amount_paid), 0) FROM fee_payments WHERE enrollment_id = e.id) as total_paid_to_date
      FROM fee_payments p
      JOIN students s ON p.student_id = s.id
      JOIN enrollments e ON p.enrollment_id = e.id
      JOIN batches b ON e.batch_id = b.id
      JOIN courses c ON b.course_id = c.id
      WHERE p.id = ?
    `, [paymentId]);
    if (rows.length > 0) p = rows[0];
  } catch (err) {
    showToast('Failed to fetch invoice details', 'error');
    return;
  }

  const instName = AppState.settings.institute_name || 'Alpha Institute';
  const instAddr = AppState.settings.address || '123 Education St, Knowledge City';
  const instPhone = AppState.settings.phone || '+1 (555) 019-2834';
  const instEmail = AppState.settings.email || 'contact@alphainstitute.edu';
  const currency = AppState.settings.currency_symbol || '$';

  // GST variables
  const gstin = AppState.settings.gstin || '';
  const cgstRate = parseFloat(AppState.settings.cgst_rate) || 0;
  const sgstRate = parseFloat(AppState.settings.sgst_rate) || 0;
  const totalTaxRate = cgstRate + sgstRate;

  let taxableValue = p.amount_paid;
  let cgstAmount = 0;
  let sgstAmount = 0;

  if (totalTaxRate > 0) {
    taxableValue = p.amount_paid / (1 + totalTaxRate / 100);
    cgstAmount = taxableValue * (cgstRate / 100);
    sgstAmount = taxableValue * (sgstRate / 100);
  }

  const balanceDue = p.agreed_fee - p.total_paid_to_date;

  const receiptHtml = `
    <div class="receipt-sheet">
      <div class="receipt-header-row">
        <div>
          <h2 class="receipt-title" style="font-family:var(--font-title); font-weight:800; color:var(--secondary); font-size:1.5rem;">${escapeHtml(instName)}</h2>
          <div style="font-size:0.8rem; color:var(--text-muted); margin-top:4px;">
            ${escapeHtml(instAddr)}<br>
            Phone: ${escapeHtml(instPhone)} | Email: ${escapeHtml(instEmail)}
            ${gstin ? `<div style="font-weight:600; color:var(--secondary); margin-top:2px;">GSTIN: ${escapeHtml(gstin)}</div>` : ''}
          </div>
        </div>
        <div class="receipt-meta-info">
          <span style="font-family:var(--font-title); font-size:1.15rem; font-weight:700; color:var(--text-primary);">TAX INVOICE</span>
          <span style="font-family:var(--font-title); font-size:1rem; color:var(--secondary); font-weight:600;">${p.receipt_no}</span>
          <span style="font-size:0.75rem; color:var(--text-muted);">Date: ${p.payment_date}</span>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin: 20px 0; border-top:1px solid var(--border-glass); border-bottom:1px solid var(--border-glass); padding:16px 0; font-size:0.82rem;">
        <div>
          <span style="text-transform:uppercase; color:var(--text-muted); font-size:0.7rem; font-weight:600; display:block;">Student Details:</span>
          <strong>${escapeHtml(p.student_name)}</strong> (ID: #${p.student_id})<br>
          Phone: ${escapeHtml(p.student_phone)}<br>
          ${escapeHtml(p.student_address || 'No address logged')}
        </div>
        <div>
          <span style="text-transform:uppercase; color:var(--text-muted); font-size:0.7rem; font-weight:600; display:block;">Course Details:</span>
          <strong>${escapeHtml(p.course_name)}</strong><br>
          Batch: ${escapeHtml(p.batch_name)} (${escapeHtml(p.course_code)})<br>
          Method: ${p.payment_method}
        </div>
      </div>

      <table class="receipt-details-table" style="font-size:0.82rem;">
        <thead>
          <tr>
            <th>Description</th>
            <th style="text-align:right;">Total Fee</th>
            <th style="text-align:right;">Taxable Val</th>
            ${cgstRate > 0 ? `<th style="text-align:right;">CGST (${cgstRate}%)</th>` : ''}
            ${sgstRate > 0 ? `<th style="text-align:right;">SGST (${sgstRate}%)</th>` : ''}
            <th style="text-align:right;">Amount Paid</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Tuition Fee Installment for ${escapeHtml(p.course_name)}</td>
            <td style="text-align:right;">${currency}${p.agreed_fee.toFixed(2)}</td>
            <td style="text-align:right;">${currency}${taxableValue.toFixed(2)}</td>
            ${cgstRate > 0 ? `<td style="text-align:right;">${currency}${cgstAmount.toFixed(2)}</td>` : ''}
            ${sgstRate > 0 ? `<td style="text-align:right;">${currency}${sgstAmount.toFixed(2)}</td>` : ''}
            <td style="text-align:right; font-weight:700; color:var(--success);">${currency}${p.amount_paid.toFixed(2)}</td>
          </tr>
        </tbody>
      </table>

      <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px; margin-top:20px; font-size:0.85rem; border-bottom: 1px solid var(--border-glass); padding-bottom:12px;">
        <div>Base Taxable Amount: <strong>${currency}${taxableValue.toFixed(2)}</strong></div>
        ${cgstRate > 0 ? `<div>CGST Amount (${cgstRate}%): <strong>${currency}${cgstAmount.toFixed(2)}</strong></div>` : ''}
        ${sgstRate > 0 ? `<div>SGST Amount (${sgstRate}%): <strong>${currency}${sgstAmount.toFixed(2)}</strong></div>` : ''}
        <div style="font-size:1.05rem; margin-top:4px;">Total Received (Incl. Tax): <strong style="color:var(--success); font-family:var(--font-title);">${currency}${p.amount_paid.toFixed(2)}</strong></div>
        <div style="color:var(--text-muted); font-size:0.75rem; margin-top:2px;">Remaining Tuition Balance: <strong>${currency}${balanceDue.toFixed(2)}</strong></div>
      </div>

      ${p.remarks ? `
        <div style="font-size:0.75rem; color:var(--text-muted); margin-top:12px; font-style:italic;">
          * Note: ${escapeHtml(p.remarks)}
        </div>
      ` : ''}

      <div class="receipt-footer-msg">
        Thank you for your enrollment. This is a computer-generated GST tax invoice.
      </div>
    </div>
  `;

  const footerHtml = `
    <button class="btn btn-secondary btn-cancel">Close</button>
    <button class="btn btn-primary" id="btn-print-receipt">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
      Print Invoice Receipt
    </button>
  `;

  openModal('Tuition Payment Receipt', receiptHtml, footerHtml, (modalBox) => {
    modalBox.querySelector('#btn-print-receipt').addEventListener('click', () => {
      window.print();
    });
  });
}

// Add Expense Dialog Form
function openAddExpenseModal() {
  const formHtml = `
    <form id="expense-form" style="display:flex; flex-direction:column; gap:16px;">
      <div class="form-group">
        <label class="form-label">Expense Title / Item Name *</label>
        <input type="text" class="input-glass" id="exp-title" required placeholder="e.g. Monthly Electricity Bill">
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label">Amount Paid (${AppState.settings.currency_symbol || '$'}) *</label>
          <input type="number" step="0.01" class="input-glass" id="exp-amount" required placeholder="0.00">
        </div>
        <div class="form-group">
          <label class="form-label">Expense Category</label>
          <select class="input-glass" id="exp-category">
            <option value="Rent">Facility Rent</option>
            <option value="Salaries">Staff Salaries</option>
            <option value="Utilities">Utilities & Water</option>
            <option value="Marketing">Advertising & Marketing</option>
            <option value="Maintenance">Lab & Facility Maintenance</option>
            <option value="Others">Others</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Expense Date</label>
        <input type="date" class="input-glass" id="exp-date" max="${new Date().toISOString().slice(0, 10)}" value="${new Date().toISOString().slice(0, 10)}">
      </div>
      <div class="form-group">
        <label class="form-label">Explanation / Notes</label>
        <textarea class="input-glass" id="exp-desc" rows="3" style="resize:none;" placeholder="Notes on vendor, reference codes, bill IDs..."></textarea>
      </div>
    </form>
  `;

  const footerHtml = `
    <button class="btn btn-secondary btn-cancel">Cancel</button>
    <button class="btn btn-danger" id="btn-submit-expense">Log Expenditure</button>
  `;

  openModal('Record Outgoing Expense', formHtml, footerHtml, (modalBox) => {
    modalBox.querySelector('#btn-submit-expense').addEventListener('click', async (e) => {
      e.preventDefault();
      const title = modalBox.querySelector('#exp-title').value.trim();
      const amount = parseFloat(modalBox.querySelector('#exp-amount').value);
      const category = modalBox.querySelector('#exp-category').value;
      const date = modalBox.querySelector('#exp-date').value;
      const desc = modalBox.querySelector('#exp-desc').value.trim();

      if (!title || isNaN(amount) || amount <= 0) {
        showToast('Valid Title and Expense Amount are required.', 'error');
        return;
      }

      try {
        await execute(
          `INSERT INTO expenses (title, amount, category, date, description) VALUES (?, ?, ?, ?, ?)`,
          [title, amount, category, date, desc]
        );
        showToast('Expense successfully recorded.');
        closeModal();
        render(document.getElementById('app-content'));
      } catch (err) {
        showToast('Log failed: ' + err.message, 'error');
      }
    });
  });
}

// Confirm Delete Expense
function confirmDeleteExpense(expId) {
  const bodyHtml = `<div style="color:var(--text-secondary);">Confirming deletion of this expense record from the ledger. Continue?</div>`;
  const footerHtml = `<button class="btn btn-secondary btn-cancel">Cancel</button><button class="btn btn-danger" id="btn-confirm-del-exp">Delete Record</button>`;
  
  openModal('Confirm Delete Expense', bodyHtml, footerHtml, (box) => {
    box.querySelector('#btn-confirm-del-exp').addEventListener('click', async () => {
      try {
        await execute("DELETE FROM expenses WHERE id = ?", [expId]);
        showToast('Expense log deleted.');
        closeModal();
        render(document.getElementById('app-content'));
      } catch (err) {
        showToast('Deletion failed: ' + err.message, 'error');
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
