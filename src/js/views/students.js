// -------------------------------------------------------------
// AEGIS IMS - STUDENTS DIRECTORY & ENROLLMENT VIEW
// -------------------------------------------------------------
import { query, execute } from '../db.js';
import { AppState, showToast, openModal, closeModal } from '../app.js';

let allStudents = [];
let filteredStudents = [];

export async function render(container) {
  await fetchStudents();
  
  // Render main layout
  renderLayout(container);
  
  // Bind top actions
  bindEvents(container);
}

async function fetchStudents() {
  try {
    allStudents = await query(`
      SELECT s.*, 
             (SELECT COUNT(*) FROM enrollments e WHERE e.student_id = s.id) as enrollments_count
      FROM students s 
      ORDER BY s.name ASC
    `);
    filteredStudents = [...allStudents];
  } catch (err) {
    console.error('Failed to load students:', err);
    showToast('Failed to load student records', 'error');
  }
}

function renderLayout(container) {
  container.innerHTML = `
    <div class="view-header">
      <h2>Students Directory</h2>
      <p>Manage registrations, view profiles, and process class enrollments.</p>
    </div>

    <!-- Actions Bar -->
    <div class="actions-bar">
      <div class="search-input-wrapper">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <input type="text" class="input-glass" id="student-search" placeholder="Search student by name, phone, or email...">
      </div>
      <button class="btn btn-primary" id="btn-add-student">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></svg>
        Register Student
      </button>
    </div>

    <!-- Students Table -->
    <div class="table-container">
      <table class="data-table" id="students-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Contact Details</th>
            <th>Guardian</th>
            <th>Enrollments</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody id="students-tbody">
          ${renderTableRows()}
        </tbody>
      </table>
    </div>
  `;
}

function renderTableRows() {
  if (filteredStudents.length === 0) {
    return `
      <tr>
        <td colspan="7" style="text-align: center; color: var(--text-muted); padding: 40px;">
          No student records found.
        </td>
      </tr>
    `;
  }

  return filteredStudents.map(student => `
    <tr>
      <td style="font-family: var(--font-title); font-weight:600;">#${student.id}</td>
      <td>
        <div style="font-weight:600; color:var(--text-primary);">${escapeHtml(student.name)}</div>
        ${student.roll_number ? `<div style="font-size:0.75rem; color:var(--secondary); font-weight:500;">Roll No: ${escapeHtml(student.roll_number)}</div>` : ''}
        <div style="font-size:0.75rem; color:var(--text-muted);">Joined: ${student.joining_date}</div>
      </td>
      <td>
        <div>${escapeHtml(student.email || 'N/A')}</div>
        <div style="font-size:0.8rem; color:var(--text-secondary);">${escapeHtml(student.phone)}</div>
      </td>
      <td>
        <div>${escapeHtml(student.guardian_name || 'N/A')}</div>
        <div style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(student.guardian_phone || '')}</div>
      </td>
      <td>
        <span class="badge-status" style="background: rgba(6, 182, 212, 0.08); color: var(--secondary); border: 1px solid rgba(6, 182, 212, 0.2);">
          ${student.enrollments_count} Active
        </span>
      </td>
      <td>
        <span class="badge-status ${student.status.toLowerCase()}">${student.status}</span>
      </td>
      <td>
        <div class="table-actions">
          <button class="btn btn-secondary btn-sm btn-icon-only btn-view-profile" data-id="${student.id}" title="Profile Details">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          <button class="btn btn-secondary btn-sm btn-icon-only btn-enroll-student" data-id="${student.id}" title="Enroll in Course">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
          </button>
          <button class="btn btn-secondary btn-sm btn-icon-only btn-edit-student" data-id="${student.id}" title="Edit Student">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="btn btn-danger btn-sm btn-icon-only btn-delete-student" data-id="${student.id}" title="Delete Student">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </div>
      </td>
    </tr>
  `);
}

function bindEvents(container) {
  // Search filter
  const searchInput = container.querySelector('#student-search');
  searchInput.addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase().trim();
    if (!term) {
      filteredStudents = [...allStudents];
    } else {
      filteredStudents = allStudents.filter(s => 
        s.name.toLowerCase().includes(term) ||
        s.phone.includes(term) ||
        (s.email && s.email.toLowerCase().includes(term))
      );
    }
    container.querySelector('#students-tbody').innerHTML = renderTableRows();
    bindRowActions(container);
  });

  // Open Register Form Modal
  container.querySelector('#btn-add-student').addEventListener('click', () => {
    openStudentFormModal();
  });

  // Bind row actions initially
  bindRowActions(container);
}

function bindRowActions(container) {
  // View Details profile
  container.querySelectorAll('.btn-view-profile').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      viewStudentProfile(id);
    });
  });

  // Enroll course
  container.querySelectorAll('.btn-enroll-student').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      openEnrollStudentModal(id);
    });
  });

  // Edit details
  container.querySelectorAll('.btn-edit-student').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      openStudentFormModal(id);
    });
  });

  // Delete Record
  container.querySelectorAll('.btn-delete-student').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      confirmDeleteStudent(id);
    });
  });
}

// Student Edit/Register Modal Form
async function openStudentFormModal(studentId = null) {
  const isEdit = !!studentId;
  let student = { name: '', email: '', phone: '', dob: '', address: '', guardian_name: '', guardian_phone: '', status: 'Active', roll_number: '' };

  if (isEdit) {
    try {
      const rows = await query("SELECT * FROM students WHERE id = ?", [studentId]);
      if (rows.length > 0) student = rows[0];
    } catch (err) {
      showToast('Error loading student details', 'error');
      return;
    }
  }

  const formHtml = `
    <form id="student-form" class="form-grid">
      <div class="form-group col-span-2">
        <label class="form-label">Full Name *</label>
        <input type="text" class="input-glass" id="stud-name" required value="${escapeHtml(student.name)}">
      </div>
      <div class="form-group">
        <label class="form-label">Roll / Admission Number</label>
        <input type="text" class="input-glass" id="stud-roll" placeholder="e.g. AD-2026-001" value="${escapeHtml(student.roll_number || '')}">
      </div>
      <div class="form-group">
        <label class="form-label">Email Address</label>
        <input type="email" class="input-glass" id="stud-email" value="${escapeHtml(student.email || '')}">
      </div>
      <div class="form-group">
        <label class="form-label">Phone Number *</label>
        <input type="text" class="input-glass" id="stud-phone" required value="${escapeHtml(student.phone)}">
      </div>
      <div class="form-group">
        <label class="form-label">Date of Birth</label>
        <input type="date" class="input-glass" id="stud-dob" value="${escapeHtml(student.dob || '')}">
      </div>
      <div class="form-group">
        <label class="form-label">Status</label>
        <select class="input-glass" id="stud-status">
          <option value="Active" ${student.status === 'Active' ? 'selected' : ''}>Active</option>
          <option value="Suspended" ${student.status === 'Suspended' ? 'selected' : ''}>Suspended</option>
          <option value="Completed" ${student.status === 'Completed' ? 'selected' : ''}>Completed</option>
        </select>
      </div>
      <div class="form-group col-span-2">
        <label class="form-label">Residential Address</label>
        <textarea class="input-glass" id="stud-address" rows="2" style="resize:none;">${escapeHtml(student.address || '')}</textarea>
      </div>
      
      <div class="section-divider col-span-2">Guardian Contact Information</div>
      
      <div class="form-group">
        <label class="form-label">Guardian's Name</label>
        <input type="text" class="input-glass" id="stud-guardian-name" value="${escapeHtml(student.guardian_name || '')}">
      </div>
      <div class="form-group">
        <label class="form-label">Guardian's Phone</label>
        <input type="text" class="input-glass" id="stud-guardian-phone" value="${escapeHtml(student.guardian_phone || '')}">
      </div>
    </form>
  `;

  const footerHtml = `
    <button class="btn btn-secondary btn-cancel">Cancel</button>
    <button class="btn btn-primary" id="btn-save-student">Save Student</button>
  `;

  openModal(
    isEdit ? 'Update Student Record' : 'Register New Student', 
    formHtml, 
    footerHtml,
    (modalBox) => {
      modalBox.querySelector('#btn-save-student').addEventListener('click', async (e) => {
        e.preventDefault();
        
        const name = modalBox.querySelector('#stud-name').value.trim();
        const roll = modalBox.querySelector('#stud-roll').value.trim();
        const email = modalBox.querySelector('#stud-email').value.trim();
        const phone = modalBox.querySelector('#stud-phone').value.trim();
        const dob = modalBox.querySelector('#stud-dob').value;
        const status = modalBox.querySelector('#stud-status').value;
        const address = modalBox.querySelector('#stud-address').value.trim();
        const gName = modalBox.querySelector('#stud-guardian-name').value.trim();
        const gPhone = modalBox.querySelector('#stud-guardian-phone').value.trim();

        if (!name || !phone) {
          showToast('Name and Phone are mandatory fields', 'error');
          return;
        }

        try {
          if (isEdit) {
            await execute(
              `UPDATE students 
               SET name = ?, email = ?, phone = ?, dob = ?, address = ?, guardian_name = ?, guardian_phone = ?, status = ?, roll_number = ?, updated_at = CURRENT_TIMESTAMP
               WHERE id = ?`,
              [name, email, phone, dob, address, gName, gPhone, status, roll, studentId]
            );
            showToast('Student details updated successfully.');
          } else {
            await execute(
              `INSERT INTO students (name, email, phone, dob, address, guardian_name, guardian_phone, status, roll_number) 
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [name, email, phone, dob, address, gName, gPhone, status, roll]
            );
            showToast('Student registered successfully.');
          }
          closeModal();
          // Reload view data
          const appContent = document.getElementById('app-content');
          await render(appContent);
        } catch (err) {
          showToast('Failed to save student record: ' + err.message, 'error');
        }
      });
    }
  );
}

// Enroll Student Modal
async function openEnrollStudentModal(studentId) {
  let studentName = '';
  let batches = [];
  try {
    const s = await query("SELECT name FROM students WHERE id = ?", [studentId]);
    if (s.length > 0) studentName = s[0].name;

    batches = await query(`
      SELECT b.id, b.name as batch_name, b.timings, c.name as course_name, c.fee_amount
      FROM batches b
      JOIN courses c ON b.course_id = c.id
      WHERE b.status = 'Active'
    `);
  } catch (err) {
    showToast('Failed to load batch list', 'error');
    return;
  }

  if (batches.length === 0) {
    showToast('No active batches available. Setup courses & batches first.', 'warning');
    return;
  }

  const formHtml = `
    <div style="margin-bottom: 16px; color: var(--text-secondary);">
      Enrolling student <strong>${escapeHtml(studentName)}</strong> into a learning batch.
    </div>
    <form id="enroll-form" style="display:flex; flex-direction:column; gap:16px;">
      <div class="form-group">
        <label class="form-label">Select Course Batch *</label>
        <select class="input-glass" id="enroll-batch-id" required>
          <option value="" disabled selected>Select a class batch...</option>
          ${batches.map(b => `
            <option value="${b.id}" data-fee="${b.fee_amount}">
              ${escapeHtml(b.course_name)} - ${escapeHtml(b.batch_name)} (${escapeHtml(b.timings)})
            </option>
          `).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Agreed Tuition Fee (${AppState.settings.currency_symbol || '$'}) *</label>
        <input type="number" step="0.01" class="input-glass" id="enroll-fee" required placeholder="0.00">
      </div>
    </form>
  `;

  const footerHtml = `
    <button class="btn btn-secondary btn-cancel">Cancel</button>
    <button class="btn btn-primary" id="btn-submit-enroll">Confirm Enrollment</button>
  `;

  openModal(`Course Enrollment`, formHtml, footerHtml, (modalBox) => {
    const selectBatch = modalBox.querySelector('#enroll-batch-id');
    const inputFee = modalBox.querySelector('#enroll-fee');

    // Auto-fill course base price on select
    selectBatch.addEventListener('change', () => {
      const selectedOption = selectBatch.options[selectBatch.selectedIndex];
      const baseFee = selectedOption.getAttribute('data-fee');
      inputFee.value = baseFee;
    });

    modalBox.querySelector('#btn-submit-enroll').addEventListener('click', async (e) => {
      e.preventDefault();
      const batchId = selectBatch.value;
      const fee = parseFloat(inputFee.value);

      if (!batchId || isNaN(fee)) {
        showToast('Please select a batch and input a valid fee amount.', 'error');
        return;
      }

      try {
        await execute(
          "INSERT INTO enrollments (student_id, batch_id, agreed_fee, status) VALUES (?, ?, ?, 'Active')",
          [studentId, batchId, fee]
        );
        showToast('Student enrolled successfully.');
        closeModal();
        // Refresh active list view
        const appContent = document.getElementById('app-content');
        await render(appContent);
      } catch (err) {
        if (err.message.includes('UNIQUE constraint')) {
          showToast('This student is already enrolled in this batch.', 'warning');
        } else {
          showToast('Enrollment failed: ' + err.message, 'error');
        }
      }
    });
  });
}

// Student Detailed Profile (Tabbed Modal)
async function viewStudentProfile(studentId) {
  let student = null;
  let enrollments = [];
  let payments = [];
  let attendance = [];

  try {
    const s = await query("SELECT * FROM students WHERE id = ?", [studentId]);
    if (s.length > 0) student = s[0];
    
    enrollments = await query(`
      SELECT e.id as enrollment_id, e.agreed_fee, e.enrollment_date, e.status as enroll_status, b.name as batch_name, c.name as course_name,
             (SELECT COALESCE(SUM(amount_paid), 0) FROM fee_payments p WHERE p.enrollment_id = e.id) as paid_amount
      FROM enrollments e
      JOIN batches b ON e.batch_id = b.id
      JOIN courses c ON b.course_id = c.id
      WHERE e.student_id = ?
    `, [studentId]);

    payments = await query(`
      SELECT p.*, b.name as batch_name
      FROM fee_payments p
      JOIN enrollments e ON p.enrollment_id = e.id
      JOIN batches b ON e.batch_id = b.id
      WHERE p.student_id = ?
      ORDER BY p.id DESC
    `, [studentId]);

    attendance = await query(`
      SELECT a.date, a.status, a.remarks, b.name as batch_name
      FROM attendance a
      JOIN batches b ON a.batch_id = b.id
      WHERE a.student_id = ?
      ORDER BY a.date DESC LIMIT 10
    `, [studentId]);

  } catch (err) {
    showToast('Failed to load profile details', 'error');
    return;
  }

  const currency = AppState.settings.currency_symbol || '$';

  const bodyHtml = `
    <div class="details-header">
      <div class="details-avatar">${student.name.charAt(0)}</div>
      <div class="details-meta">
        <h3>${escapeHtml(student.name)}</h3>
        ${student.roll_number ? `<span style="font-size:0.8rem; color:var(--secondary); font-weight:600; display:block; margin-bottom:4px;">Roll No: ${escapeHtml(student.roll_number)}</span>` : ''}
        <span class="badge-status ${student.status.toLowerCase()}">${student.status}</span>
      </div>
    </div>

    <!-- Student Bio Grid -->
    <div class="details-grid">
      <div class="details-item">
        <span class="details-label">Email Address</span>
        <span class="details-val">${escapeHtml(student.email || 'N/A')}</span>
      </div>
      <div class="details-item">
        <span class="details-label">Phone Number</span>
        <span class="details-val">${escapeHtml(student.phone)}</span>
      </div>
      <div class="details-item">
        <span class="details-label">Date of Birth</span>
        <span class="details-val">${escapeHtml(student.dob || 'N/A')}</span>
      </div>
      <div class="details-item">
        <span class="details-label">Address</span>
        <span class="details-val">${escapeHtml(student.address || 'N/A')}</span>
      </div>
      <div class="details-item">
        <span class="details-label">Guardian Contact</span>
        <span class="details-val">${escapeHtml(student.guardian_name || 'N/A')} (${escapeHtml(student.guardian_phone || 'N/A')})</span>
      </div>
      <div class="details-item">
        <span class="details-label">Joined Date</span>
        <span class="details-val">${escapeHtml(student.joining_date)}</span>
      </div>
    </div>

    <!-- Course Enrollments Section -->
    <div class="section-divider">Current Enrollments</div>
    <div class="table-container" style="margin-bottom:20px;">
      <table class="data-table" style="font-size:0.8rem;">
        <thead>
          <tr>
            <th>Course/Batch</th>
            <th>Agreed Fee</th>
            <th>Paid</th>
            <th>Balance</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${enrollments.length === 0 ? `
            <tr><td colspan="5" style="text-align:center; color:var(--text-muted);">No active enrollments</td></tr>
          ` : enrollments.map(e => {
            const balance = e.agreed_fee - e.paid_amount;
            return `
              <tr>
                <td>
                  <strong>${escapeHtml(e.course_name)}</strong>
                  <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(e.batch_name)}</div>
                </td>
                <td>${currency}${e.agreed_fee.toFixed(2)}</td>
                <td style="color:var(--success); font-weight:500;">${currency}${e.paid_amount.toFixed(2)}</td>
                <td style="color:${balance > 0 ? 'var(--warning)' : 'var(--success)'}; font-weight:500;">
                  ${currency}${balance.toFixed(2)}
                </td>
                <td><span class="badge-status ${e.enroll_status.toLowerCase()}">${e.enroll_status}</span></td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>

    <!-- Recent Payments Section -->
    <div class="section-divider">Payment Ledger (Last 5)</div>
    <div class="table-container" style="margin-bottom:20px;">
      <table class="data-table" style="font-size:0.8rem;">
        <thead>
          <tr>
            <th>Date</th>
            <th>Receipt</th>
            <th>Method</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          ${payments.length === 0 ? `
            <tr><td colspan="4" style="text-align:center; color:var(--text-muted);">No payments recorded</td></tr>
          ` : payments.map(p => `
            <tr>
              <td>${p.payment_date}</td>
              <td style="font-family:var(--font-title); font-weight:500;">${p.receipt_no}</td>
              <td>${p.payment_method}</td>
              <td style="color:var(--success); font-weight:600;">${currency}${p.amount_paid.toFixed(2)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <!-- Recent Attendance Section -->
    <div class="section-divider">Attendance Records (Last 10 Days)</div>
    <div class="table-container">
      <table class="data-table" style="font-size:0.8rem;">
        <thead>
          <tr>
            <th>Date</th>
            <th>Batch</th>
            <th>Status</th>
            <th>Remarks</th>
          </tr>
        </thead>
        <tbody>
          ${attendance.length === 0 ? `
            <tr><td colspan="4" style="text-align:center; color:var(--text-muted);">No attendance recorded yet</td></tr>
          ` : attendance.map(a => `
            <tr>
              <td>${a.date}</td>
              <td>${escapeHtml(a.batch_name)}</td>
              <td><span class="badge-status ${a.status.toLowerCase()}">${a.status}</span></td>
              <td style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(a.remarks || '')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  const footerHtml = `
    <button class="btn btn-secondary btn-cancel">Close Profile</button>
  `;

  openModal(`Student Profile Details`, bodyHtml, footerHtml);
}

// Confirm Delete Dialog
function confirmDeleteStudent(studentId) {
  const bodyHtml = `
    <div style="color: var(--text-secondary); margin-bottom: 16px;">
      Are you sure you want to permanently delete this student record? This action will:
      <ul style="margin-left: 20px; margin-top: 8px; color: var(--danger); font-size: 0.85rem;">
        <li>Delete all Course Enrollments for this student</li>
        <li>Delete all Fee Receipts associated with this student</li>
        <li>Delete all daily Attendance sheets for this student</li>
      </ul>
      This action is <strong>irreversible</strong>.
    </div>
  `;
  const footerHtml = `
    <button class="btn btn-secondary btn-cancel">Cancel</button>
    <button class="btn btn-danger" id="btn-confirm-delete">Permanently Delete</button>
  `;

  openModal('Warning: Delete Student Record', bodyHtml, footerHtml, (modalBox) => {
    modalBox.querySelector('#btn-confirm-delete').addEventListener('click', async () => {
      try {
        await execute("DELETE FROM students WHERE id = ?", [studentId]);
        showToast('Student records and dependencies purged.');
        closeModal();
        const appContent = document.getElementById('app-content');
        await render(appContent);
      } catch (err) {
        showToast('Purge failed: ' + err.message, 'error');
      }
    });
  });
}

// Small Utility to escape html strings
function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
