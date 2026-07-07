// -------------------------------------------------------------
// AEGIS IMS - STAFF & INSTRUCTORS MANAGEMENT VIEW
// -------------------------------------------------------------
import { query, execute } from '../db.js';
import { AppState, showToast, openModal, closeModal } from '../app.js';

let staffList = [];

export async function render(container) {
  await fetchStaff();
  renderLayout(container);
  bindEvents(container);
}

async function fetchStaff() {
  try {
    staffList = await query("SELECT * FROM teachers ORDER BY role DESC, name ASC");
  } catch (err) {
    console.error('Failed to query teachers/staff:', err);
    showToast('Failed to retrieve staff ledger', 'error');
  }
}

function renderLayout(container) {
  const currency = AppState.settings.currency_symbol || '$';
  
  // Calculate analytics metrics
  const activeStaff = staffList.filter(s => s.status === 'Active');
  const monthlyPayroll = activeStaff.reduce((sum, s) => sum + (s.salary || 0), 0);

  container.innerHTML = `
    <div class="view-header">
      <h2>Teachers & Staff Registry</h2>
      <p>Manage institute faculty records, class schedules, and payroll salary structures.</p>
    </div>

    <!-- Small KPI Banner -->
    <div class="stats-grid" style="margin-bottom: 20px;">
      <div class="glass-card stat-card primary">
        <div class="stat-info">
          <span class="stat-label">Total Staff</span>
          <span class="stat-value">${staffList.length}</span>
        </div>
        <div class="stat-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
        </div>
      </div>
      <div class="glass-card stat-card success">
        <div class="stat-info">
          <span class="stat-label">Monthly Payroll Budget</span>
          <span class="stat-value">${currency}${monthlyPayroll.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
        </div>
        <div class="stat-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
        </div>
      </div>
    </div>

    <!-- Actions Row -->
    <div class="actions-bar">
      <div class="search-input-wrapper">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <input type="text" class="input-glass" id="staff-search" placeholder="Search staff by name, role, or specialization...">
      </div>
      <button class="btn btn-primary" id="btn-add-staff">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></svg>
        Hire Staff
      </button>
    </div>

    <!-- Data Table -->
    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Contact Details</th>
            <th>Role</th>
            <th>Specialization</th>
            <th>Monthly Salary</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="staff-tbody">
          ${renderTableRows(staffList)}
        </tbody>
      </table>
    </div>
  `;
}

function renderTableRows(list) {
  const currency = AppState.settings.currency_symbol || '$';

  if (list.length === 0) {
    return `
      <tr>
        <td colspan="8" style="text-align:center; color:var(--text-muted); padding:40px;">
          No staff records logged.
        </td>
      </tr>
    `;
  }

  return list.map(s => `
    <tr>
      <td style="font-family:var(--font-title); font-weight:600;">#${s.id}</td>
      <td style="font-weight:600; color:var(--text-primary);">${escapeHtml(s.name)}</td>
      <td>
        <div>${escapeHtml(s.email || 'N/A')}</div>
        <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(s.phone)}</div>
      </td>
      <td>
        <span class="badge-status" style="background: rgba(99, 102, 241, 0.08); color: var(--primary); border: 1px solid rgba(99, 102, 241, 0.2);">
          ${s.role}
        </span>
      </td>
      <td>${escapeHtml(s.specialization || 'General Management')}</td>
      <td style="font-weight:600; color:var(--text-secondary);">${currency}${s.salary.toFixed(2)}</td>
      <td>
        <span class="badge-status ${s.status === 'Active' ? 'active' : 'suspended'}">${s.status}</span>
      </td>
      <td>
        <div class="table-actions">
          <button class="btn btn-secondary btn-sm btn-icon-only btn-edit-staff" data-id="${s.id}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="btn btn-danger btn-sm btn-icon-only btn-delete-staff" data-id="${s.id}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function bindEvents(container) {
  // Search filtering
  const searchInput = container.querySelector('#staff-search');
  searchInput.addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase().trim();
    const filtered = staffList.filter(s => 
      s.name.toLowerCase().includes(term) ||
      s.role.toLowerCase().includes(term) ||
      (s.specialization && s.specialization.toLowerCase().includes(term))
    );
    container.querySelector('#staff-tbody').innerHTML = renderTableRows(filtered);
    bindRowActions(container);
  });

  container.querySelector('#btn-add-staff').addEventListener('click', () => openStaffFormModal());
  bindRowActions(container);
}

function bindRowActions(container) {
  container.querySelectorAll('.btn-edit-staff').forEach(btn => {
    btn.addEventListener('click', () => openStaffFormModal(btn.getAttribute('data-id')));
  });

  container.querySelectorAll('.btn-delete-staff').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteStaff(btn.getAttribute('data-id')));
  });
}

// Hire/Update Staff Form Modal
async function openStaffFormModal(staffId = null) {
  const isEdit = !!staffId;
  let staff = { name: '', email: '', phone: '', role: 'Teacher', specialization: '', salary: 0, status: 'Active' };

  if (isEdit) {
    try {
      const rows = await query("SELECT * FROM teachers WHERE id = ?", [staffId]);
      if (rows.length > 0) staff = rows[0];
    } catch (err) {
      showToast('Error fetching staff profile', 'error');
      return;
    }
  }

  const formHtml = `
    <form id="staff-form" class="form-grid">
      <div class="form-group col-span-2">
        <label class="form-label">Full Name *</label>
        <input type="text" class="input-glass" id="st-name" required value="${escapeHtml(staff.name)}">
      </div>
      <div class="form-group">
        <label class="form-label">Email Address</label>
        <input type="email" class="input-glass" id="st-email" value="${escapeHtml(staff.email || '')}">
      </div>
      <div class="form-group">
        <label class="form-label">Phone Number *</label>
        <input type="text" class="input-glass" id="st-phone" required value="${escapeHtml(staff.phone)}">
      </div>
      <div class="form-group">
        <label class="form-label">Employment Role</label>
        <select class="input-glass" id="st-role">
          <option value="Teacher" ${staff.role === 'Teacher' ? 'selected' : ''}>Teacher / Instructor</option>
          <option value="Admin" ${staff.role === 'Admin' ? 'selected' : ''}>Administrator</option>
          <option value="Staff" ${staff.role === 'Staff' ? 'selected' : ''}>Support Staff</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Monthly Salary (${AppState.settings.currency_symbol || '$'}) *</label>
        <input type="number" step="0.01" class="input-glass" id="st-salary" required value="${staff.salary}">
      </div>
      <div class="form-group">
        <label class="form-label">Specialization / Skills</label>
        <input type="text" class="input-glass" id="st-specialization" placeholder="e.g. JavaScript, Design" value="${escapeHtml(staff.specialization || '')}">
      </div>
      <div class="form-group">
        <label class="form-label">Status</label>
        <select class="input-glass" id="st-status">
          <option value="Active" ${staff.status === 'Active' ? 'selected' : ''}>Active</option>
          <option value="Inactive" ${staff.status === 'Inactive' ? 'selected' : ''}>Inactive</option>
        </select>
      </div>
    </form>
  `;

  const footerHtml = `
    <button class="btn btn-secondary btn-cancel">Cancel</button>
    <button class="btn btn-primary" id="btn-save-staff">Save Contract</button>
  `;

  openModal(isEdit ? 'Update Staff Agreement' : 'Hire Faculty Staff', formHtml, footerHtml, (modalBox) => {
    modalBox.querySelector('#btn-save-staff').addEventListener('click', async (e) => {
      e.preventDefault();
      const name = modalBox.querySelector('#st-name').value.trim();
      const email = modalBox.querySelector('#st-email').value.trim();
      const phone = modalBox.querySelector('#st-phone').value.trim();
      const role = modalBox.querySelector('#st-role').value;
      const salary = parseFloat(modalBox.querySelector('#st-salary').value) || 0;
      const specialization = modalBox.querySelector('#st-specialization').value.trim();
      const status = modalBox.querySelector('#st-status').value;

      if (!name || !phone) {
        showToast('Full name and contact phone are required.', 'error');
        return;
      }

      try {
        if (isEdit) {
          await execute(
            `UPDATE teachers 
             SET name = ?, email = ?, phone = ?, role = ?, salary = ?, specialization = ?, status = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [name, email, phone, role, salary, specialization, status, staffId]
          );
          showToast('Staff file updated.');
        } else {
          await execute(
            `INSERT INTO teachers (name, email, phone, role, salary, specialization, status) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [name, email, phone, role, salary, specialization, status]
          );
          showToast('Staff registered to system registry.');
        }
        closeModal();
        render(document.getElementById('app-content'));
      } catch (err) {
        showToast('Saving failed: ' + err.message, 'error');
      }
    });
  });
}

// Confirm Delete Staff
function confirmDeleteStaff(staffId) {
  const bodyHtml = `<div style="color:var(--text-secondary);">Permanently deleting this staff file will unassign them from any active classes/batches! Continue?</div>`;
  const footerHtml = `<button class="btn btn-secondary btn-cancel">Cancel</button><button class="btn btn-danger" id="btn-confirm-del-st">Delete Record</button>`;
  
  openModal('Warning: Delete Staff File', bodyHtml, footerHtml, (box) => {
    box.querySelector('#btn-confirm-del-st').addEventListener('click', async () => {
      try {
        await execute("DELETE FROM teachers WHERE id = ?", [staffId]);
        showToast('Staff file purged.');
        closeModal();
        render(document.getElementById('app-content'));
      } catch (err) {
        showToast('Purging failed: ' + err.message, 'error');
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
