// -------------------------------------------------------------
// AEGIS IMS - DAILY ATTENDANCE MARKING BOARD
// -------------------------------------------------------------
import { query, execute } from '../db.js';
import { AppState, showToast } from '../app.js';

let batches = [];
let activeBatchId = '';
let activeDate = new Date().toISOString().slice(0, 10); // "YYYY-MM-DD"
let enrolledStudents = [];
let attendanceSheet = {}; // maps studentId -> { status, remarks }

export async function render(container) {
  await fetchBatches();
  
  if (batches.length > 0 && !activeBatchId) {
    activeBatchId = batches[0].id;
  }

  await loadAttendanceSheet();
  renderLayout(container);
  bindEvents(container);
}

async function fetchBatches() {
  try {
    batches = await query("SELECT id, name FROM batches WHERE status = 'Active'");
  } catch (err) {
    console.error('Failed to load batches:', err);
  }
}

async function loadAttendanceSheet() {
  if (!activeBatchId) {
    enrolledStudents = [];
    attendanceSheet = {};
    return;
  }

  try {
    // Get students enrolled in selected batch
    enrolledStudents = await query(`
      SELECT s.id, s.name, s.phone 
      FROM students s
      JOIN enrollments e ON s.id = e.student_id
      WHERE e.batch_id = ? AND e.status = 'Active'
      ORDER BY s.name ASC
    `, [activeBatchId]);

    // Get any existing attendance records for the selected batch and date
    const records = await query(`
      SELECT student_id, status, remarks 
      FROM attendance
      WHERE batch_id = ? AND date = ?
    `, [activeBatchId, activeDate]);

    // Build map of current state
    attendanceSheet = {};
    enrolledStudents.forEach(s => {
      // Default state is Present
      attendanceSheet[s.id] = { status: 'Present', remarks: '' };
    });

    records.forEach(r => {
      if (attendanceSheet[r.student_id]) {
        attendanceSheet[r.student_id].status = r.status;
        attendanceSheet[r.student_id].remarks = r.remarks || '';
      }
    });

  } catch (err) {
    console.error('Error loading attendance details:', err);
    showToast('Failed to load class attendance records', 'error');
  }
}

function renderLayout(container) {
  // Calculate attendance quick statistics
  const total = enrolledStudents.length;
  let present = 0, absent = 0, late = 0, excused = 0;
  
  Object.values(attendanceSheet).forEach(sheet => {
    if (sheet.status === 'Present') present++;
    else if (sheet.status === 'Absent') absent++;
    else if (sheet.status === 'Late') late++;
    else if (sheet.status === 'Excused') excused++;
  });

  const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;

  container.innerHTML = `
    <div class="view-header">
      <h2>Daily Attendance Sheet</h2>
      <p>Select a class batch and mark student daily rolls.</p>
    </div>

    <!-- Attendance Controls Selector Bar -->
    <div class="glass-card" style="margin-bottom: 24px; padding: 18px 24px;">
      <div style="display: flex; gap: 20px; align-items: flex-end; flex-wrap: wrap;">
        <div class="form-group" style="flex-grow: 1; min-width: 250px;">
          <label class="form-label">Active Batch</label>
          <select class="input-glass" id="att-batch-select" style="margin-bottom: 0;">
            ${batches.length === 0 ? '<option value="">No Active Batches Available</option>' : 
              batches.map(b => `<option value="${b.id}" ${b.id == activeBatchId ? 'selected' : ''}>${escapeHtml(b.name)}</option>`).join('')}
          </select>
        </div>
        
        <div class="form-group" style="min-width: 180px;">
          <label class="form-label">Calendar Date</label>
          <input type="date" class="input-glass" id="att-date-select" max="${new Date().toISOString().slice(0, 10)}" value="${activeDate}" style="margin-bottom: 0;">
        </div>

        <button class="btn btn-primary" id="btn-save-attendance" ${total === 0 ? 'disabled' : ''} style="height: 42px;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
          Save Daily Attendance
        </button>
      </div>
    </div>

    ${total === 0 ? `
      <div class="glass-card" style="text-align: center; padding: 50px 20px;">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2" style="margin-bottom: 16px;">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <h4 style="font-family: var(--font-title); font-size:1.1rem; margin-bottom:8px;">No Students Enrolled</h4>
        <p style="color:var(--text-muted); font-size:0.88rem;">There are no active student enrollments inside the selected batch.</p>
      </div>
    ` : `
      <!-- Stats Summary row -->
      <div style="display: flex; gap: 16px; margin-bottom: 20px; font-size: 0.85rem; color: var(--text-secondary);">
        <span class="badge-status present" style="padding: 6px 12px;">Present: ${present}</span>
        <span class="badge-status late" style="padding: 6px 12px;">Late: ${late}</span>
        <span class="badge-status suspended" style="padding: 6px 12px;">Absent: ${absent}</span>
        <span class="badge-status completed" style="padding: 6px 12px;">Excused: ${excused}</span>
        <span style="margin-left: auto; font-weight:600; display:flex; align-items:center;">
          Attendance Rate: <strong style="color: var(--secondary); font-size:1rem; margin-left:6px;">${rate}%</strong>
        </span>
      </div>

      <!-- Attendance List -->
      <div class="attendance-grid">
        <div class="student-attendance-list">
          ${enrolledStudents.map(student => {
            const sheet = attendanceSheet[student.id];
            return `
              <div class="attendance-row" data-student-id="${student.id}">
                <div class="attendance-student-info">
                  <span class="attendance-name">${escapeHtml(student.name)}</span>
                  <span class="attendance-phone">#${student.id} • Phone: ${escapeHtml(student.phone)}</span>
                </div>
                
                <!-- Toggle status buttons -->
                <div class="attendance-options">
                  <button type="button" class="attendance-btn present ${sheet.status === 'Present' ? 'active' : ''}" data-status="Present">Present</button>
                  <button type="button" class="attendance-btn late ${sheet.status === 'Late' ? 'active' : ''}" data-status="Late">Late</button>
                  <button type="button" class="attendance-btn absent ${sheet.status === 'Absent' ? 'active' : ''}" data-status="Absent">Absent</button>
                  <button type="button" class="attendance-btn excused ${sheet.status === 'Excused' ? 'active' : ''}" data-status="Excused">Excused</button>
                </div>

                <!-- Notes remarks -->
                <div style="width: 200px;">
                  <input type="text" class="input-glass att-remarks" style="padding: 6px 12px; margin: 0; font-size: 0.8rem;" placeholder="Remarks (optional)..." value="${escapeHtml(sheet.remarks)}">
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `}
  `;
}

function bindEvents(container) {
  // Dropdown batch change
  const batchSelect = container.querySelector('#att-batch-select');
  if (batchSelect) {
    batchSelect.addEventListener('change', async (e) => {
      activeBatchId = e.target.value;
      await loadAttendanceSheet();
      renderLayout(container);
      bindEvents(container);
    });
  }

  // Date picker change
  const dateSelect = container.querySelector('#att-date-select');
  if (dateSelect) {
    dateSelect.addEventListener('change', async (e) => {
      activeDate = e.target.value;
      await loadAttendanceSheet();
      renderLayout(container);
      bindEvents(container);
    });
  }

  // Attendance Status Toggles
  container.querySelectorAll('.attendance-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const row = btn.closest('.attendance-row');
      const studentId = row.getAttribute('data-student-id');
      const status = btn.getAttribute('data-status');

      // Update active toggle in view
      row.querySelectorAll('.attendance-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Update state
      if (attendanceSheet[studentId]) {
        attendanceSheet[studentId].status = status;
      }
    });
  });

  // Save changes
  const saveBtn = container.querySelector('#btn-save-attendance');
  if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
      saveBtn.disabled = true;
      saveBtn.innerHTML = 'Saving...';
      
      // Update remarks from inputs in layout
      container.querySelectorAll('.attendance-row').forEach(row => {
        const studentId = row.getAttribute('data-student-id');
        const remarks = row.querySelector('.att-remarks').value.trim();
        if (attendanceSheet[studentId]) {
          attendanceSheet[studentId].remarks = remarks;
        }
      });

      try {
        // Save using SQLite transactions (execute sequentially)
        for (const [studentId, info] of Object.entries(attendanceSheet)) {
          await execute(`
            INSERT OR REPLACE INTO attendance (student_id, batch_id, date, status, remarks)
            VALUES (?, ?, ?, ?, ?)
          `, [studentId, activeBatchId, activeDate, info.status, info.remarks]);
        }
        showToast('Daily attendance saved successfully.');
        
        // Refresh stats banner
        await loadAttendanceSheet();
        renderLayout(container);
        bindEvents(container);
      } catch (err) {
        showToast('Failed to save attendance records: ' + err.message, 'error');
        saveBtn.disabled = false;
        saveBtn.innerHTML = 'Save Daily Attendance';
      }
    });
  }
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
