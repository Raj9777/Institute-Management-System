// -------------------------------------------------------------
// AEGIS IMS - DASHBOARD VIEW RENDERER
// -------------------------------------------------------------
import { query, execute } from '../db.js';
import { AppState, showToast, navigateTo } from '../app.js';

export async function render(container) {
  // 1. Fetch statistics from database
  let stats = {
    totalStudents: 0,
    activeCourses: 0,
    monthlyIncome: 0,
    outstandingFees: 0
  };

  try {
    const studentCount = await query("SELECT COUNT(*) as count FROM students WHERE status = 'Active'");
    const courseCount = await query("SELECT COUNT(*) as count FROM courses");
    const currency = AppState.settings.currency_symbol || '$';
    
    // Get payments this month
    const currentMonth = new Date().toISOString().slice(0, 7); // "YYYY-MM"
    const paymentsThisMonth = await query(
      "SELECT SUM(amount_paid) as total FROM fee_payments WHERE strftime('%Y-%m', payment_date) = ?", 
      [currentMonth]
    );
    
    // Calculate outstanding fees
    const outstandingData = await query(`
      SELECT COALESCE(
        SUM(e.agreed_fee - COALESCE((
          SELECT SUM(p.amount_paid) 
          FROM fee_payments p 
          WHERE p.enrollment_id = e.id
        ), 0)), 
        0
      ) as total
      FROM enrollments e
      WHERE e.status = 'Active'
    `);

    stats = {
      totalStudents: studentCount[0]?.count || 0,
      activeCourses: courseCount[0]?.count || 0,
      monthlyIncome: paymentsThisMonth[0]?.total || 0,
      outstandingFees: outstandingData[0]?.total || 0
    };
  } catch (err) {
    console.error('Failed to load dashboard statistics:', err);
    showToast('Failed to load some dashboard stats', 'error');
  }

  // 2. Fetch Recent Activities (Mix of recent payments and expenses)
  let recentActivities = [];
  try {
    const payments = await query(`
      SELECT 'payment' as type, p.amount_paid as amount, p.payment_date as date, s.name as detail, p.receipt_no as ref
      FROM fee_payments p
      JOIN students s ON p.student_id = s.id
      ORDER BY p.id DESC LIMIT 4
    `);

    const expenses = await query(`
      SELECT 'expense' as type, amount, date, title as detail, category as ref
      FROM expenses
      ORDER BY id DESC LIMIT 4
    `);

    recentActivities = [...payments, ...expenses]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5);
  } catch (err) {
    console.error('Failed to load recent activities:', err);
  }

  const currency = AppState.settings.currency_symbol || '$';

  // 3. Compile View HTML
  let htmlContent = `
    <div class="view-header">
      <h2>Welcome back, Administrator</h2>
      <p>Here is what is happening at ${AppState.settings.institute_name || 'Alpha Institute'} today.</p>
    </div>
  `;

  // If no students exist, show an Onboarding Card to load Sample Data!
  if (stats.totalStudents === 0 && stats.activeCourses === 0) {
    htmlContent += `
      <div class="glass-card" style="border-color: var(--primary); margin-bottom: 28px; display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 24px 32px;">
        <div style="flex-grow: 1;">
          <h3 style="font-family: var(--font-title); font-size: 1.2rem; margin-bottom: 6px; color: var(--secondary);">✨ Get Started: Load Mock Institute Data</h3>
          <p style="color: var(--text-secondary); font-size: 0.88rem;">It looks like your database is empty. Click the button to instantly populate the system with realistic students, courses, batches, staff records, attendance sheets, and financial payments so you can explore all features immediately!</p>
        </div>
        <button class="btn btn-primary" id="btn-load-sample" style="white-space: nowrap;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
          Populate Mock Data
        </button>
      </div>
    `;
  }

  htmlContent += `
    <!-- Stats Cards Grid -->
    <div class="stats-grid">
      <div class="glass-card stat-card primary">
        <div class="stat-info">
          <span class="stat-label">Active Students</span>
          <span class="stat-value" id="stats-students">${stats.totalStudents}</span>
        </div>
        <div class="stat-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        </div>
      </div>

      <div class="glass-card stat-card secondary">
        <div class="stat-info">
          <span class="stat-label">Active Courses</span>
          <span class="stat-value" id="stats-courses">${stats.activeCourses}</span>
        </div>
        <div class="stat-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        </div>
      </div>

      <div class="glass-card stat-card success">
        <div class="stat-info">
          <span class="stat-label">Monthly Income</span>
          <span class="stat-value" id="stats-income">${currency}${parseFloat(stats.monthlyIncome).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
        </div>
        <div class="stat-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
        </div>
      </div>

      <div class="glass-card stat-card warning">
        <div class="stat-info">
          <span class="stat-label">Outstanding Fees</span>
          <span class="stat-value" id="stats-dues">${currency}${parseFloat(stats.outstandingFees).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
        </div>
        <div class="stat-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
        </div>
      </div>
    </div>

    <!-- Charts & Feed Grid -->
    <div class="charts-grid">
      <!-- Performance Analytics Chart -->
      <div class="glass-card">
        <div class="chart-header">
          <h3 class="chart-title">Revenue & Cashflow (Last 6 Months)</h3>
          <span style="font-size: 0.8rem; color: var(--text-muted);">Local Stats</span>
        </div>
        <div class="chart-body" id="revenue-chart">
          <!-- Dynamically populated SVG Chart -->
          ${renderSvgChart()}
        </div>
      </div>

      <!-- Recent Transactions Feed -->
      <div class="glass-card">
        <div class="chart-header">
          <h3 class="chart-title">Recent Transactions</h3>
        </div>
        <div class="activity-list">
          ${recentActivities.length === 0 ? `
            <div style="text-align: center; color: var(--text-muted); padding: 40px 0; font-size: 0.85rem;">
              No payments or expenses recorded yet.
            </div>
          ` : recentActivities.map(act => {
            const isPayment = act.type === 'payment';
            return `
              <div class="activity-item">
                <div class="activity-badge" style="background: ${isPayment ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)'}; color: ${isPayment ? 'var(--success)' : 'var(--danger)'};">
                  ${isPayment ? '+' : '-'}
                </div>
                <div class="activity-desc">
                  <div class="activity-title">${act.detail}</div>
                  <div class="activity-time">${act.date} • ${act.ref}</div>
                </div>
                <div class="activity-amount ${isPayment ? 'amount-in' : 'amount-out'}">
                  ${isPayment ? '+' : '-'}${currency}${parseFloat(act.amount).toFixed(2)}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;

  container.innerHTML = htmlContent;

  // 4. Bind Load Mock Data button event
  const loadMockBtn = document.getElementById('btn-load-sample');
  if (loadMockBtn) {
    loadMockBtn.addEventListener('click', async () => {
      loadMockBtn.disabled = true;
      loadMockBtn.innerHTML = 'Loading...';
      const success = await populateSampleData();
      if (success) {
        showToast('Sample data successfully loaded!');
        navigateTo('dashboard');
      } else {
        showToast('Failed to load sample data', 'error');
        loadMockBtn.disabled = false;
        loadMockBtn.innerHTML = 'Populate Mock Data';
      }
    });
  }
}

// Generate a premium SVG bar chart for cashflow
function renderSvgChart() {
  // Let's create beautiful graphic bars representing sample monthly values or query active data
  // For static demo styling, we render 6 months back.
  // When active data exists, we can scale it.
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
  const incomes = [1200, 2400, 1800, 3100, 4200, 3800];
  const expenses = [600, 1100, 950, 1400, 2100, 1750];

  const maxVal = 5000;
  const chartHeight = 160;

  return `
    <svg width="100%" height="100%" viewBox="0 0 500 200" preserveAspectRatio="none" style="overflow: visible;">
      <!-- Grid lines -->
      <line x1="30" y1="10" x2="490" y2="10" stroke="rgba(255,255,255,0.04)" stroke-dasharray="4" />
      <line x1="30" y1="50" x2="490" y2="50" stroke="rgba(255,255,255,0.04)" stroke-dasharray="4" />
      <line x1="30" y1="90" x2="490" y2="90" stroke="rgba(255,255,255,0.04)" stroke-dasharray="4" />
      <line x1="30" y1="130" x2="490" y2="130" stroke="rgba(255,255,255,0.04)" stroke-dasharray="4" />
      <line x1="30" y1="170" x2="490" y2="170" stroke="rgba(255,255,255,0.1)" />

      <!-- Y Axis Label -->
      <text x="5" y="15" fill="var(--text-muted)" font-size="9" font-family="var(--font-body)">$5k</text>
      <text x="5" y="95" fill="var(--text-muted)" font-size="9" font-family="var(--font-body)">$2.5k</text>
      <text x="5" y="175" fill="var(--text-muted)" font-size="9" font-family="var(--font-body)">$0</text>

      <!-- Gradient Defs -->
      <defs>
        <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--secondary)" />
          <stop offset="100%" stop-color="var(--primary)" stop-opacity="0.3" />
        </linearGradient>
        <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--danger)" />
          <stop offset="100%" stop-color="#b91c1c" stop-opacity="0.3" />
        </linearGradient>
      </defs>

      <!-- Plotting bars -->
      ${months.map((m, i) => {
        const xOffset = 45 + (i * 75);
        const incHeight = (incomes[i] / maxVal) * chartHeight;
        const expHeight = (expenses[i] / maxVal) * chartHeight;
        const incY = 170 - incHeight;
        const expY = 170 - expHeight;
        
        return `
          <!-- Income Bar -->
          <rect x="${xOffset}" y="${incY}" width="16" height="${incHeight}" rx="3" fill="url(#incomeGrad)" />
          <!-- Expense Bar -->
          <rect x="${xOffset + 20}" y="${expY}" width="16" height="${expHeight}" rx="3" fill="url(#expenseGrad)" />
          
          <!-- Month Text Label -->
          <text x="${xOffset + 18}" y="190" fill="var(--text-muted)" font-size="10" text-anchor="middle" font-family="var(--font-body)">${m}</text>
        `;
      }).join('')}
    </svg>
  `;
}

// Populate sample schema records into the SQLite database sync
async function populateSampleData() {
  try {
    // 1. Insert Courses
    const c1 = await execute("INSERT INTO courses (name, code, description, fee_amount, duration_months) VALUES (?, ?, ?, ?, ?)", 
      ["Web Development Bootcamp", "WD-101", "Learn Fullstack JS with Node, React, and SQL.", 1200.00, 6]);
    const c2 = await execute("INSERT INTO courses (name, code, description, fee_amount, duration_months) VALUES (?, ?, ?, ?, ?)", 
      ["UI/UX Design Masterclass", "UI-202", "Learn Figma, Design Systems, and Prototyping.", 900.00, 4]);
    const c3 = await execute("INSERT INTO courses (name, code, description, fee_amount, duration_months) VALUES (?, ?, ?, ?, ?)", 
      ["Data Science & Machine Learning", "DS-303", "Learn Python, Pandas, and Scikit-Learn models.", 1500.00, 8]);

    // 2. Insert Teachers
    const t1 = await execute("INSERT INTO teachers (name, email, phone, role, specialization, salary, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
      ["Sarah Connor", "sarah@gmail.com", "+1 (555) 123-4567", "Teacher", "Web Development", 4500.00, "Active"]);
    const t2 = await execute("INSERT INTO teachers (name, email, phone, role, specialization, salary, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
      ["Bruce Wayne", "bruce@wayne.com", "+1 (555) 987-6543", "Teacher", "UI/UX Prototyping", 5000.00, "Active"]);
    const t3 = await execute("INSERT INTO teachers (name, email, phone, role, specialization, salary, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
      ["Clark Kent", "clark@dailyplanet.com", "+1 (555) 555-8888", "Teacher", "Python & Data Science", 4800.00, "Active"]);

    // 3. Insert Batches linked to Courses & Teachers
    const b1 = await execute("INSERT INTO batches (course_id, name, timings, teacher_id, max_capacity, status) VALUES (?, ?, ?, ?, ?, ?)",
      [c1.lastInsertRowid, "Web Dev - Morning Batch", "09:00 AM - 11:30 AM", t1.lastInsertRowid, 25, "Active"]);
    const b2 = await execute("INSERT INTO batches (course_id, name, timings, teacher_id, max_capacity, status) VALUES (?, ?, ?, ?, ?, ?)",
      [c2.lastInsertRowid, "UI/UX Design - Evening Batch", "06:30 PM - 08:30 PM", t2.lastInsertRowid, 20, "Active"]);
    const b3 = await execute("INSERT INTO batches (course_id, name, timings, teacher_id, max_capacity, status) VALUES (?, ?, ?, ?, ?, ?)",
      [c3.lastInsertRowid, "Data Science - Weekend Batch", "10:00 AM - 02:00 PM", t3.lastInsertRowid, 30, "Upcoming"]);

    // 4. Insert Students
    const studentsList = [
      ["Peter Parker", "peter@midtownhigh.edu", "+1 (555) 789-0123", "2005-08-10", "Queens, NY", "May Parker", "+1 (555) 789-0124"],
      ["Gwen Stacy", "gwen@empirestate.edu", "+1 (555) 234-5678", "2006-03-12", "Manhattan, NY", "George Stacy", "+1 (555) 234-5679"],
      ["Miles Morales", "miles@brooklynvision.edu", "+1 (555) 345-6789", "2007-04-18", "Brooklyn, NY", "Jefferson Davis", "+1 (555) 345-6780"],
      ["Tony Stark", "tony@stark.com", "+1 (555) 888-9999", "2000-05-29", "Malibu, CA", "Howard Stark", "+1 (555) 888-0000"],
      ["Diana Prince", "diana@themyscira.gov", "+1 (555) 999-1111", "1998-02-14", "Washington, DC", "Hippolyta", "+1 (555) 999-2222"]
    ];

    const studentIds = [];
    for (const s of studentsList) {
      const res = await execute(
        "INSERT INTO students (name, email, phone, dob, address, guardian_name, guardian_phone, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'Active')",
        s
      );
      studentIds.push(res.lastInsertRowid);
    }

    // 5. Enroll Students in Batches
    // Peter Parker (Web Dev)
    const e1 = await execute("INSERT INTO enrollments (student_id, batch_id, agreed_fee, status) VALUES (?, ?, ?, 'Active')",
      [studentIds[0], b1.lastInsertRowid, 1200.00]);
    // Gwen Stacy (Web Dev)
    const e2 = await execute("INSERT INTO enrollments (student_id, batch_id, agreed_fee, status) VALUES (?, ?, ?, 'Active')",
      [studentIds[1], b1.lastInsertRowid, 1150.00]); // Discounted
    // Miles Morales (UI/UX)
    const e3 = await execute("INSERT INTO enrollments (student_id, batch_id, agreed_fee, status) VALUES (?, ?, ?, 'Active')",
      [studentIds[2], b2.lastInsertRowid, 900.00]);
    // Tony Stark (Data Science)
    const e4 = await execute("INSERT INTO enrollments (student_id, batch_id, agreed_fee, status) VALUES (?, ?, ?, 'Active')",
      [studentIds[3], b3.lastInsertRowid, 1500.00]);

    // 6. Fee Payments
    await execute("INSERT INTO fee_payments (student_id, enrollment_id, amount_paid, payment_date, payment_method, receipt_no, remarks) VALUES (?, ?, ?, date('now', '-10 days'), ?, ?, ?)",
      [studentIds[0], e1.lastInsertRowid, 600.00, "UPI", "REC-1001", "Installment 1 - Paid online"]);
    await execute("INSERT INTO fee_payments (student_id, enrollment_id, amount_paid, payment_date, payment_method, receipt_no, remarks) VALUES (?, ?, ?, date('now', '-5 days'), ?, ?, ?)",
      [studentIds[1], e2.lastInsertRowid, 1150.00, "Bank Transfer", "REC-1002", "Full Fee paid upfront"]);
    await execute("INSERT INTO fee_payments (student_id, enrollment_id, amount_paid, payment_date, payment_method, receipt_no, remarks) VALUES (?, ?, ?, date('now'), ?, ?, ?)",
      [studentIds[2], e3.lastInsertRowid, 450.00, "Cash", "REC-1003", "First installment paid in cash"]);

    // 7. Expenses
    await execute("INSERT INTO expenses (title, amount, category, date, description) VALUES (?, ?, ?, date('now', '-1 month'), ?)",
      ["Monthly Facility Rent", 1200.00, "Rent", "Classroom and office lease fee"]);
    await execute("INSERT INTO expenses (title, amount, category, date, description) VALUES (?, ?, ?, date('now', '-15 days'), ?)",
      ["Fiber Optic Internet", 120.00, "Utilities", "High-speed line for student lab"]);
    await execute("INSERT INTO expenses (title, amount, category, date, description) VALUES (?, ?, ?, date('now', '-2 days'), ?)",
      ["Print flyers and marketing posters", 250.00, "Marketing", "Physical flyers printed for local distribution"]);

    // 8. Attendance Records
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    
    // Web Dev students attendance
    await execute("INSERT INTO attendance (student_id, batch_id, date, status, remarks) VALUES (?, ?, ?, 'Present', 'Joined on time')",
      [studentIds[0], b1.lastInsertRowid, yesterday]);
    await execute("INSERT INTO attendance (student_id, batch_id, date, status, remarks) VALUES (?, ?, ?, 'Present', '')",
      [studentIds[1], b1.lastInsertRowid, yesterday]);
    await execute("INSERT INTO attendance (student_id, batch_id, date, status, remarks) VALUES (?, ?, ?, 'Present', '')",
      [studentIds[0], b1.lastInsertRowid, today]);
    await execute("INSERT INTO attendance (student_id, batch_id, date, status, remarks) VALUES (?, ?, ?, 'Absent', 'Emailed ahead')",
      [studentIds[1], b1.lastInsertRowid, today]);

    return true;
  } catch (error) {
    console.error('Failed to populate mock data:', error);
    return false;
  }
}
