// -------------------------------------------------------------
// AEGIS IMS - DATABASE BACKUP & CLOUD SYNC CONFIGURATION VIEW
// -------------------------------------------------------------
import { query, getDbPath, exportDatabase, importDatabase } from '../db.js';
import { AppState, showToast } from '../app.js';

export async function render(container) {
  let dbLocation = 'Locating database...';
  let counts = {
    students: 0,
    courses: 0,
    batches: 0,
    payments: 0,
    expenses: 0
  };

  try {
    dbLocation = await getDbPath();
    
    const studentsRes = await query("SELECT COUNT(*) as count FROM students");
    const coursesRes = await query("SELECT COUNT(*) as count FROM courses");
    const batchesRes = await query("SELECT COUNT(*) as count FROM batches");
    const paymentsRes = await query("SELECT COUNT(*) as count FROM fee_payments");
    const expensesRes = await query("SELECT COUNT(*) as count FROM expenses");

    counts = {
      students: studentsRes[0]?.count || 0,
      courses: coursesRes[0]?.count || 0,
      batches: batchesRes[0]?.count || 0,
      payments: paymentsRes[0]?.count || 0,
      expenses: expensesRes[0]?.count || 0
    };
  } catch (err) {
    console.error('Failed to audit database for sync info:', err);
  }

  const totalRecords = Object.values(counts).reduce((a, b) => a + b, 0);

  container.innerHTML = `
    <div class="view-header">
      <h2>Cloud Sync & Offline Database</h2>
      <p>Manage local SQLite backups, inspect record states, and configure future cloud database sync.</p>
    </div>

    <div style="display: grid; grid-template-columns: 1.2fr 1fr; gap: 28px;">
      
      <!-- Left side: Cloud sync config -->
      <div style="display:flex; flex-direction:column; gap:20px;">
        <div class="glass-card">
          <div class="chart-header" style="margin-bottom:12px;">
            <h3 class="chart-title">Cloud Integration Engine</h3>
            <span class="badge-status upcoming">Development Phase 2</span>
          </div>
          
          <div style="color:var(--text-secondary); font-size:0.88rem; line-height:1.4; margin-bottom:20px;">
            Aegis IMS operates in <strong>Offline-First Mode</strong>. All data is saved on your local hard drive. Below is a simulation of the Cloud Sync Engine. You can test the synchronization pipeline or configure target endpoints.
          </div>

          <div style="background: rgba(0,0,0,0.2); border:1px solid var(--border-glass); border-radius:var(--radius-md); padding:16px; margin-bottom:20px; font-size:0.82rem;">
            <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
              <span style="color:var(--text-muted);">Sync Protocol:</span>
              <strong style="color:var(--secondary);">HTTPS / REST JSON API</strong>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
              <span style="color:var(--text-muted);">Local Schema Version:</span>
              <strong>v1.0.2-offline</strong>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
              <span style="color:var(--text-muted);">Unsynchronized Mutations:</span>
              <strong style="color:var(--warning);">${totalRecords > 0 ? totalRecords : 0} Rows</strong>
            </div>
            <div style="display:flex; justify-content:space-between;">
              <span style="color:var(--text-muted);">Cloud Status:</span>
              <span style="color:var(--warning); font-weight:600;">Standalone Client</span>
            </div>
          </div>

          <!-- Progress Bar Mock -->
          <div id="sync-progress-container" style="display:none; margin-bottom:20px;">
            <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:var(--text-secondary); margin-bottom:4px;">
              <span id="sync-progress-label">Uploading students...</span>
              <span id="sync-progress-pct">0%</span>
            </div>
            <div style="width:100%; height:6px; background:rgba(255,255,255,0.05); border-radius:var(--radius-full); overflow:hidden;">
              <div id="sync-progress-bar" style="width:0%; height:100%; background:linear-gradient(90deg, var(--primary), var(--secondary)); transition: width 0.4s ease; box-shadow: var(--shadow-primary);"></div>
            </div>
          </div>

          <div style="display:flex; gap:12px;">
            <button class="btn btn-primary" id="btn-sync-now" ${totalRecords === 0 ? 'disabled' : ''}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
              Simulate Cloud Sync
            </button>
            <button class="btn btn-secondary" id="btn-configure-endpoint">
              Configure Target URL
            </button>
          </div>
        </div>

        <!-- Target Endpoint Configuration Box (Hidden initially) -->
        <div class="glass-card" id="endpoint-card" style="display:none;">
          <h3 class="chart-title" style="margin-bottom:16px;">Configure Remote Cloud REST API</h3>
          <div class="form-group" style="margin-bottom:12px;">
            <label class="form-label">Cloud Target URL Endpoint</label>
            <input type="url" class="input-glass" id="sync-endpoint-url" placeholder="https://api.yourdomain.com/v1/sync">
          </div>
          <div class="form-group" style="margin-bottom:16px;">
            <label class="form-label">API Access Secret / Token Bearer</label>
            <input type="password" class="input-glass" id="sync-endpoint-token" placeholder="Bearer aes_token_...">
          </div>
          <div style="display:flex; justify-content:flex-end; gap:12px;">
            <button class="btn btn-secondary btn-sm" id="btn-close-endpoint">Close</button>
            <button class="btn btn-primary btn-sm" id="btn-save-endpoint">Save Configuration</button>
          </div>
        </div>
      </div>

      <!-- Right side: Database Backup & Audits -->
      <div style="display:flex; flex-direction:column; gap:20px;">
        <!-- DB Path Card -->
        <div class="glass-card">
          <h3 class="chart-title" style="margin-bottom:12px;">Offline Database Properties</h3>
          <div style="font-size:0.8rem; color:var(--text-muted); line-height:1.4; word-break:break-all; background:rgba(0,0,0,0.3); padding:10px; border-radius:var(--radius-sm); border:1px solid var(--border-glass); font-family:monospace; margin-bottom:16px;">
            <strong>SQLite Connection URI:</strong><br>
            ${escapeHtml(dbLocation)}
          </div>

          <h4 style="font-family:var(--font-title); font-size:0.9rem; font-weight:600; color:var(--text-secondary); margin-bottom:10px;">Database Records Summary</h4>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; font-size:0.8rem; margin-bottom:20px;">
            <div style="padding:10px; background:rgba(255,255,255,0.01); border:1px solid var(--border-glass); border-radius:var(--radius-sm);">
              <span style="color:var(--text-muted); display:block;">Registered Students:</span>
              <strong style="font-size:1.1rem; color:var(--secondary);">${counts.students}</strong>
            </div>
            <div style="padding:10px; background:rgba(255,255,255,0.01); border:1px solid var(--border-glass); border-radius:var(--radius-sm);">
              <span style="color:var(--text-muted); display:block;">Courses Defined:</span>
              <strong style="font-size:1.1rem; color:var(--secondary);">${counts.courses}</strong>
            </div>
            <div style="padding:10px; background:rgba(255,255,255,0.01); border:1px solid var(--border-glass); border-radius:var(--radius-sm);">
              <span style="color:var(--text-muted); display:block;">Batches Created:</span>
              <strong style="font-size:1.1rem; color:var(--secondary);">${counts.batches}</strong>
            </div>
            <div style="padding:10px; background:rgba(255,255,255,0.01); border:1px solid var(--border-glass); border-radius:var(--radius-sm);">
              <span style="color:var(--text-muted); display:block;">Logged Transactions:</span>
              <strong style="font-size:1.1rem; color:var(--success);">${counts.payments + counts.expenses}</strong>
            </div>
          </div>

          <!-- Export/Import buttons -->
          <div style="display:flex; flex-direction:column; gap:10px;">
            <button class="btn btn-secondary" id="btn-export-db" style="justify-content:center;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
              Export DB Backup File (.db)
            </button>
            <button class="btn btn-secondary" id="btn-import-db" style="justify-content:center;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Restore DB Backup File (.db)
            </button>
          </div>
        </div>
      </div>

    </div>
  `;
}

function bindEvents(container) {
  // Export Database trigger
  container.querySelector('#btn-export-db').addEventListener('click', async () => {
    try {
      const res = await exportDatabase();
      if (res.success) {
        showToast('Database exported successfully: ' + res.filePath);
      } else if (res.message !== 'Cancelled') {
        showToast('Database export failed: ' + res.error, 'error');
      }
    } catch (error) {
      showToast('Export error: ' + error.message, 'error');
    }
  });

  // Import Database trigger
  container.querySelector('#btn-import-db').addEventListener('click', async () => {
    try {
      const res = await importDatabase();
      if (res.success) {
        showToast('Database restored and reloaded successfully.');
        // Electron window automatically reloaded inside main.js
      } else if (res.message !== 'Cancelled') {
        showToast('Database restore failed: ' + res.error, 'error');
      }
    } catch (error) {
      showToast('Import error: ' + error.message, 'error');
    }
  });

  // Toggle Remote configuration UI
  const configBtn = container.querySelector('#btn-configure-endpoint');
  const configCard = container.querySelector('#endpoint-card');
  const closeConfigBtn = container.querySelector('#btn-close-endpoint');
  const saveConfigBtn = container.querySelector('#btn-save-endpoint');

  configBtn.addEventListener('click', () => {
    configCard.style.display = 'block';
    
    // Auto-fill values from config if stored
    if (localStorage.getItem('sync_url')) {
      container.querySelector('#sync-endpoint-url').value = localStorage.getItem('sync_url');
      container.querySelector('#sync-endpoint-token').value = localStorage.getItem('sync_token');
    }
  });

  closeConfigBtn.addEventListener('click', () => {
    configCard.style.display = 'none';
  });

  saveConfigBtn.addEventListener('click', () => {
    const url = container.querySelector('#sync-endpoint-url').value.trim();
    const token = container.querySelector('#sync-endpoint-token').value.trim();
    
    if (url) {
      localStorage.setItem('sync_url', url);
      localStorage.setItem('sync_token', token);
      showToast('Cloud target configurations updated.');
      configCard.style.display = 'none';
    } else {
      showToast('Please enter a valid URL endpoint.', 'error');
    }
  });

  // Simulate Cloud Sync logic
  const syncBtn = container.querySelector('#btn-sync-now');
  if (syncBtn) {
    syncBtn.addEventListener('click', () => {
      syncBtn.disabled = true;
      const progressContainer = container.querySelector('#sync-progress-container');
      const progressLabel = container.querySelector('#sync-progress-label');
      const progressPct = container.querySelector('#sync-progress-pct');
      const progressBar = container.querySelector('#sync-progress-bar');
      
      progressContainer.style.display = 'block';
      progressBar.style.width = '0%';
      
      // Update badge in header
      const syncBadge = document.querySelector('.sync-badge');
      const syncBadgeText = document.getElementById('sync-status-text');

      const steps = [
        { label: 'Initializing network sync handshake...', pct: 15 },
        { label: 'Analyzing local transaction history...', pct: 35 },
        { label: 'Uploading student roster metadata...', pct: 60 },
        { label: 'Syncing course enrollments & collections...', pct: 85 },
        { label: 'Finalizing database replication...', pct: 100 }
      ];

      let currentStep = 0;
      const interval = setInterval(() => {
        if (currentStep < steps.length) {
          const s = steps[currentStep];
          progressLabel.textContent = s.label;
          progressPct.textContent = s.pct + '%';
          progressBar.style.width = s.pct + '%';
          currentStep++;
        } else {
          clearInterval(interval);
          
          // Finish sync simulation
          showToast('Data synchronized with cloud target.');
          progressContainer.style.display = 'none';
          syncBtn.disabled = false;

          // Toggle header badge visually to Online
          syncBadge.className = 'sync-badge online';
          syncBadgeText.textContent = 'Cloud Synced';
          
          // Revert visual badge back to Offline Mode indicator after 10 seconds
          setTimeout(() => {
            syncBadge.className = 'sync-badge offline';
            syncBadgeText.textContent = 'Offline Mode';
          }, 10000);
        }
      }, 1200);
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
