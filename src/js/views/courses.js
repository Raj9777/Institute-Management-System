// -------------------------------------------------------------
// AEGIS IMS - COURSES & BATCHES CONFIGURATION VIEW
// -------------------------------------------------------------
import { query, execute } from '../db.js';
import { AppState, showToast, openModal, closeModal } from '../app.js';

let courses = [];
let batches = [];
let teachers = [];

export async function render(container) {
  await fetchData();
  renderLayout(container);
  bindEvents(container);
}

async function fetchData() {
  try {
    courses = await query("SELECT * FROM courses ORDER BY name ASC");
    batches = await query(`
      SELECT b.*, c.name as course_name, t.name as teacher_name,
             (SELECT COUNT(*) FROM enrollments e WHERE e.batch_id = b.id AND e.status = 'Active') as active_count
      FROM batches b
      JOIN courses c ON b.course_id = c.id
      LEFT JOIN teachers t ON b.teacher_id = t.id
      ORDER BY c.name ASC, b.name ASC
    `);
    teachers = await query("SELECT id, name FROM teachers WHERE status = 'Active' AND role = 'Teacher'");
  } catch (err) {
    console.error('Failed to load course/batch configuration:', err);
    showToast('Failed to retrieve course data', 'error');
  }
}

function renderLayout(container) {
  const currency = AppState.settings.currency_symbol || '$';
  
  container.innerHTML = `
    <div class="view-header">
      <h2>Courses & Batches Management</h2>
      <p>Configure course pricing schemas, curriculum structures, and classroom timing slots.</p>
    </div>

    <!-- Main Grid split between Courses & Batches -->
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 28px;">
      
      <!-- Courses Column -->
      <div>
        <div class="actions-bar" style="margin-bottom: 16px;">
          <h3 class="chart-title">1. Curriculums / Courses</h3>
          <button class="btn btn-primary btn-sm" id="btn-add-course">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></svg>
            Add Course
          </button>
        </div>

        <div class="table-container">
          <table class="data-table" style="font-size:0.8rem;">
            <thead>
              <tr>
                <th>Code</th>
                <th>Course Name</th>
                <th>Fee</th>
                <th>Duration</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${courses.length === 0 ? `
                <tr><td colspan="5" style="text-align:center; color:var(--text-muted); padding:30px;">No courses defined</td></tr>
              ` : courses.map(c => `
                <tr>
                  <td style="font-family:var(--font-title); font-weight:600; color:var(--secondary);">${escapeHtml(c.code)}</td>
                  <td>
                    <strong>${escapeHtml(c.name)}</strong>
                    <div style="font-size:0.7rem; color:var(--text-muted); max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                      ${escapeHtml(c.description || 'No description')}
                    </div>
                  </td>
                  <td style="font-weight:600;">${currency}${c.fee_amount.toFixed(2)}</td>
                  <td>${c.duration_months} Months</td>
                  <td>
                    <div class="table-actions">
                      <button class="btn btn-secondary btn-sm btn-icon-only btn-edit-course" data-id="${c.id}">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                      </button>
                      <button class="btn btn-danger btn-sm btn-icon-only btn-delete-course" data-id="${c.id}">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Batches Column -->
      <div>
        <div class="actions-bar" style="margin-bottom: 16px;">
          <h3 class="chart-title">2. Batches (Classes)</h3>
          <button class="btn btn-primary btn-sm" id="btn-add-batch">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></svg>
            Create Batch
          </button>
        </div>

        <div class="table-container">
          <table class="data-table" style="font-size:0.8rem;">
            <thead>
              <tr>
                <th>Batch Name</th>
                <th>Course</th>
                <th>Teacher / Timings</th>
                <th>Capacity</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${batches.length === 0 ? `
                <tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:30px;">No batches created</td></tr>
              ` : batches.map(b => `
                <tr>
                  <td><strong>${escapeHtml(b.name)}</strong></td>
                  <td style="color:var(--text-secondary);">${escapeHtml(b.course_name)}</td>
                  <td>
                    <div style="font-weight:500;">${escapeHtml(b.teacher_name || 'Unassigned')}</div>
                    <div style="font-size:0.7rem; color:var(--text-muted);">${escapeHtml(b.timings || 'Flexible')}</div>
                  </td>
                  <td>
                    <span style="font-weight:600; color:${b.active_count >= b.max_capacity ? 'var(--danger)' : 'var(--text-primary)'}">
                      ${b.active_count}
                    </span>/${b.max_capacity}
                  </td>
                  <td>
                    <span class="badge-status ${b.status.toLowerCase()}">${b.status}</span>
                  </td>
                  <td>
                    <div class="table-actions">
                      <button class="btn btn-secondary btn-sm btn-icon-only btn-edit-batch" data-id="${b.id}">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                      </button>
                      <button class="btn btn-danger btn-sm btn-icon-only btn-delete-batch" data-id="${b.id}">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  `;
}

function bindEvents(container) {
  // Course actions
  container.querySelector('#btn-add-course').addEventListener('click', () => openCourseFormModal());
  container.querySelectorAll('.btn-edit-course').forEach(btn => {
    btn.addEventListener('click', () => openCourseFormModal(btn.getAttribute('data-id')));
  });
  container.querySelectorAll('.btn-delete-course').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteCourse(btn.getAttribute('data-id')));
  });

  // Batch actions
  container.querySelector('#btn-add-batch').addEventListener('click', () => openBatchFormModal());
  container.querySelectorAll('.btn-edit-batch').forEach(btn => {
    btn.addEventListener('click', () => openBatchFormModal(btn.getAttribute('data-id')));
  });
  container.querySelectorAll('.btn-delete-batch').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteBatch(btn.getAttribute('data-id')));
  });
}

// Course Creation/Edit Modal
async function openCourseFormModal(courseId = null) {
  const isEdit = !!courseId;
  let course = { name: '', code: '', fee_amount: 0, duration_months: 6, description: '' };

  if (isEdit) {
    try {
      const rows = await query("SELECT * FROM courses WHERE id = ?", [courseId]);
      if (rows.length > 0) course = rows[0];
    } catch (err) {
      showToast('Error fetching course info', 'error');
      return;
    }
  }

  const formHtml = `
    <form id="course-form" style="display:flex; flex-direction:column; gap:16px;">
      <div class="form-group">
        <label class="form-label">Course Name *</label>
        <input type="text" class="input-glass" id="c-name" required value="${escapeHtml(course.name)}">
      </div>
      <div class="form-group">
        <label class="form-label">Course Code (Unique) *</label>
        <input type="text" class="input-glass" id="c-code" required placeholder="e.g. WD-101" value="${escapeHtml(course.code)}">
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label">Base Fee Amount (${AppState.settings.currency_symbol || '$'}) *</label>
          <input type="number" step="0.01" class="input-glass" id="c-fee" required value="${course.fee_amount}">
        </div>
        <div class="form-group">
          <label class="form-label">Duration (Months) *</label>
          <input type="number" class="input-glass" id="c-duration" required value="${course.duration_months}">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Course Description</label>
        <textarea class="input-glass" id="c-desc" rows="3" style="resize:none;">${escapeHtml(course.description || '')}</textarea>
      </div>
    </form>
  `;

  const footerHtml = `
    <button class="btn btn-secondary btn-cancel">Cancel</button>
    <button class="btn btn-primary" id="btn-save-course">Save Course</button>
  `;

  openModal(isEdit ? 'Update Course Details' : 'Create New Course', formHtml, footerHtml, (modalBox) => {
    modalBox.querySelector('#btn-save-course').addEventListener('click', async (e) => {
      e.preventDefault();
      const name = modalBox.querySelector('#c-name').value.trim();
      const code = modalBox.querySelector('#c-code').value.trim().toUpperCase();
      const fee = parseFloat(modalBox.querySelector('#c-fee').value);
      const duration = parseInt(modalBox.querySelector('#c-duration').value);
      const desc = modalBox.querySelector('#c-desc').value.trim();

      if (!name || !code || isNaN(fee) || isNaN(duration)) {
        showToast('Please check form fields, name and code are mandatory.', 'error');
        return;
      }

      try {
        if (isEdit) {
          await execute(
            "UPDATE courses SET name = ?, code = ?, fee_amount = ?, duration_months = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            [name, code, fee, duration, desc, courseId]
          );
          showToast('Course updated.');
        } else {
          await execute(
            "INSERT INTO courses (name, code, fee_amount, duration_months, description) VALUES (?, ?, ?, ?, ?)",
            [name, code, fee, duration, desc]
          );
          showToast('Course registered successfully.');
        }
        closeModal();
        render(document.getElementById('app-content'));
      } catch (err) {
        if (err.message.includes('UNIQUE constraint')) {
          showToast('A course with this code already exists.', 'warning');
        } else {
          showToast('Error saving course: ' + err.message, 'error');
        }
      }
    });
  });
}

// Batch Creation/Edit Modal
async function openBatchFormModal(batchId = null) {
  const isEdit = !!batchId;
  let batch = { course_id: '', name: '', timings: '', teacher_id: '', max_capacity: 30, status: 'Active' };

  if (isEdit) {
    try {
      const rows = await query("SELECT * FROM batches WHERE id = ?", [batchId]);
      if (rows.length > 0) batch = rows[0];
    } catch (err) {
      showToast('Error fetching batch details', 'error');
      return;
    }
  }

  if (courses.length === 0) {
    showToast('You must create a course before setting up batches.', 'warning');
    return;
  }

  const formHtml = `
    <form id="batch-form" style="display:flex; flex-direction:column; gap:16px;">
      <div class="form-group">
        <label class="form-label">Link to Course *</label>
        <select class="input-glass" id="b-course-id" required ${isEdit ? 'disabled' : ''}>
          <option value="" disabled selected>Choose target course...</option>
          ${courses.map(c => `<option value="${c.id}" ${batch.course_id === c.id ? 'selected' : ''}>${escapeHtml(c.name)} (${escapeHtml(c.code)})</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Batch Name *</label>
        <input type="text" class="input-glass" id="b-name" required placeholder="e.g. Evening Batch 2026" value="${escapeHtml(batch.name)}">
      </div>
      <div class="form-group">
        <label class="form-label">Weekly Schedule / Timings</label>
        <input type="text" class="input-glass" id="b-timings" placeholder="e.g. Mon-Wed-Fri, 6:00 PM - 8:00 PM" value="${escapeHtml(batch.timings || '')}">
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label">Assigned Instructor</label>
          <select class="input-glass" id="b-teacher-id">
            <option value="">Unassigned</option>
            ${teachers.map(t => `<option value="${t.id}" ${batch.teacher_id === t.id ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Max Student Capacity</label>
          <input type="number" class="input-glass" id="b-capacity" value="${batch.max_capacity}">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Batch Status</label>
        <select class="input-glass" id="b-status">
          <option value="Active" ${batch.status === 'Active' ? 'selected' : ''}>Active</option>
          <option value="Upcoming" ${batch.status === 'Upcoming' ? 'selected' : ''}>Upcoming</option>
          <option value="Completed" ${batch.status === 'Completed' ? 'selected' : ''}>Completed</option>
        </select>
      </div>
    </form>
  `;

  const footerHtml = `
    <button class="btn btn-secondary btn-cancel">Cancel</button>
    <button class="btn btn-primary" id="btn-save-batch">Save Batch</button>
  `;

  openModal(isEdit ? 'Update Class Batch' : 'Create Class Batch', formHtml, footerHtml, (modalBox) => {
    modalBox.querySelector('#btn-save-batch').addEventListener('click', async (e) => {
      e.preventDefault();
      const courseId = isEdit ? batch.course_id : modalBox.querySelector('#b-course-id').value;
      const name = modalBox.querySelector('#b-name').value.trim();
      const timings = modalBox.querySelector('#b-timings').value.trim();
      const teacherId = modalBox.querySelector('#b-teacher-id').value || null;
      const capacity = parseInt(modalBox.querySelector('#b-capacity').value) || 30;
      const status = modalBox.querySelector('#b-status').value;

      if (!courseId || !name) {
        showToast('Please specify a course link and batch name.', 'error');
        return;
      }

      try {
        if (isEdit) {
          await execute(
            "UPDATE batches SET name = ?, timings = ?, teacher_id = ?, max_capacity = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            [name, timings, teacherId, capacity, status, batchId]
          );
          showToast('Batch details updated.');
        } else {
          await execute(
            "INSERT INTO batches (course_id, name, timings, teacher_id, max_capacity, status) VALUES (?, ?, ?, ?, ?, ?)",
            [courseId, name, timings, teacherId, capacity, status]
          );
          showToast('Batch created.');
        }
        closeModal();
        render(document.getElementById('app-content'));
      } catch (err) {
        showToast('Failed to save batch: ' + err.message, 'error');
      }
    });
  });
}

// Confirm Delete Course
function confirmDeleteCourse(courseId) {
  const bodyHtml = `<div style="color:var(--text-secondary);">Confirming deletion of this course. <strong>Warning:</strong> Deleting a course will purge all linked batches and student enrollments!</div>`;
  const footerHtml = `<button class="btn btn-secondary btn-cancel">Cancel</button><button class="btn btn-danger" id="btn-confirm-del-c">Purge Course</button>`;
  
  openModal('Confirm Delete Course', bodyHtml, footerHtml, (box) => {
    box.querySelector('#btn-confirm-del-c').addEventListener('click', async () => {
      try {
        await execute("DELETE FROM courses WHERE id = ?", [courseId]);
        showToast('Course purged.');
        closeModal();
        render(document.getElementById('app-content'));
      } catch (err) {
        showToast('Deletion failed: ' + err.message, 'error');
      }
    });
  });
}

// Confirm Delete Batch
function confirmDeleteBatch(batchId) {
  const bodyHtml = `<div style="color:var(--text-secondary);">Confirming deletion of this batch. <strong>Warning:</strong> Deleting a batch will drop active student enrollments inside it!</div>`;
  const footerHtml = `<button class="btn btn-secondary btn-cancel">Cancel</button><button class="btn btn-danger" id="btn-confirm-del-b">Delete Batch</button>`;
  
  openModal('Confirm Delete Batch', bodyHtml, footerHtml, (box) => {
    box.querySelector('#btn-confirm-del-b').addEventListener('click', async () => {
      try {
        await execute("DELETE FROM batches WHERE id = ?", [batchId]);
        showToast('Batch deleted.');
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
