// -------------------------------------------------------------
// AEGIS INSTITUTE MANAGEMENT SYSTEM - MAIN APP ENGINE
// -------------------------------------------------------------
import { getSettings } from './db.js';

// Global Application State
export const AppState = {
  activeView: 'dashboard',
  settings: {},
  currentUser: null,
  currentModalCallback: null
};

// Start the Application
async function initApp() {
  console.log('Aegis IMS Engine Booting...');
  
  // 0. Setup Theme
  initTheme();

  // 1. Fetch settings from DB
  await refreshSettings();
  
  // 2. Setup Time tick
  initClock();

  // 3. Bind Navigation Listeners
  initNavigation();

  // 4. Bind Modal click-to-close overlay
  const overlay = document.getElementById('modal-overlay');
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      closeModal();
    }
  });

  // 5. Bind Login & Logout Listeners
  initAuthListeners();

  // 6. Check existing session
  const storedUser = localStorage.getItem('currentUser');
  if (storedUser) {
    try {
      AppState.currentUser = JSON.parse(storedUser);
      applyUserSession();
      document.getElementById('login-overlay').classList.remove('active');
      const initialHash = window.location.hash.slice(1) || 'dashboard';
      navigateTo(initialHash);
    } catch (e) {
      localStorage.removeItem('currentUser');
      showLoginScreen();
    }
  } else {
    showLoginScreen();
  }
}

function showLoginScreen() {
  document.getElementById('login-overlay').classList.add('active');
  document.getElementById('login-username').value = '';
  document.getElementById('login-password').value = '';
}

function initAuthListeners() {
  const loginForm = document.getElementById('login-form');
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = document.getElementById('login-username').value.trim();
    const pass = document.getElementById('login-password').value;

    if (!user || !pass) return;

    try {
      const res = await window.api.login(user, pass);
      if (res.success) {
        AppState.currentUser = res.user;
        localStorage.setItem('currentUser', JSON.stringify(res.user));
        applyUserSession();
        document.getElementById('login-overlay').classList.remove('active');
        showToast('Login successful. Welcome back!');
        const initialHash = window.location.hash.slice(1) || 'dashboard';
        navigateTo(initialHash);
      } else {
        showToast(res.error || 'Invalid credentials', 'error');
      }
    } catch (err) {
      showToast('Authentication error: ' + err.message, 'error');
    }
  });

  const logoutBtn = document.getElementById('btn-logout');
  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('currentUser');
    AppState.currentUser = null;
    showLoginScreen();
    showToast('You have been logged out.');
  });
}

// Fetch settings from DB and cache them
export async function refreshSettings() {
  try {
    AppState.settings = await getSettings();
    
    // Update sidebar brand name and print templates
    const brandName = AppState.settings.institute_name || 'Alpha Institute';
    document.getElementById('sidebar-inst-name').textContent = brandName;
  } catch (err) {
    console.error('Failed to load settings:', err);
    showToast('Failed to load institute settings.', 'error');
  }
}

// Navigation & Router Logic
function initNavigation() {
  const menuItems = document.querySelectorAll('.menu-item');
  menuItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const viewName = item.getAttribute('data-view');
      window.location.hash = viewName;
    });
  });

  // Handle browser back/forward and initial hashes
  window.addEventListener('hashchange', () => {
    const viewName = window.location.hash.slice(1) || 'dashboard';
    navigateTo(viewName);
  });
}

// Render view dynamically
export async function navigateTo(viewName) {
  // Guard Route: If not logged in, block view loading
  if (!AppState.currentUser) {
    showLoginScreen();
    return;
  }

  const appContent = document.getElementById('app-content');
  const headerTitle = document.getElementById('header-title');
  
  // 1. Highlight active menu item
  document.querySelectorAll('.menu-item').forEach(item => {
    if (item.getAttribute('data-view') === viewName) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  // 2. Format Header breadcrumb
  const formattedTitle = viewName.charAt(0).toUpperCase() + viewName.slice(1).replace('-', ' & ');
  headerTitle.textContent = formattedTitle;
  AppState.activeView = viewName;

  // 3. Render View
  try {
    appContent.innerHTML = `
      <div style="display: flex; justify-content: center; align-items: center; height: 200px;">
        <div style="border: 3px solid rgba(255,255,255,0.1); border-top-color: var(--secondary); border-radius: 50%; width: 36px; height: 36px; animation: spin 1s linear infinite;"></div>
      </div>
      <style>
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      </style>
    `;

    // Dynamically import view renderer module
    const viewModule = await import(`./views/${viewName}.js`);
    await viewModule.render(appContent);
  } catch (error) {
    console.error(`Failed to load view [${viewName}]:`, error);
    appContent.innerHTML = `
      <div class="glass-card" style="border-color: var(--danger); margin-top: 20px; text-align: center; padding: 40px;">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="2" style="margin-bottom: 16px;">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <h3 style="font-family: var(--font-title); font-size: 1.25rem; margin-bottom: 8px;">View Loading Failed</h3>
        <p style="color: var(--text-muted); font-size: 0.9rem; margin-bottom: 16px;">${error.message}</p>
        <button class="btn btn-secondary" onclick="window.location.reload()">Reload Application</button>
      </div>
    `;
  }
}

// Clock tick in header
function initClock() {
  const clockEl = document.getElementById('current-time');
  const updateClock = () => {
    const now = new Date();
    clockEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' | ' + now.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  };
  updateClock();
  setInterval(updateClock, 1000);
}

// --- Global Toast Notification system ---
export function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let iconSvg = '';
  if (type === 'success') {
    iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--success)" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  } else if (type === 'error') {
    iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`;
  } else {
    iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--warning)" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`;
  }

  toast.innerHTML = `
    ${iconSvg}
    <span>${message}</span>
  `;

  container.appendChild(toast);

  // Automatically remove toast after 3.5 seconds
  setTimeout(() => {
    toast.style.animation = 'fadeIn 0.2s ease-out reverse';
    setTimeout(() => {
      if (toast.parentNode === container) {
        container.removeChild(toast);
      }
    }, 200);
  }, 3500);
}

// --- Global Modal Window controls ---
export function openModal(title, bodyHtml, footerHtml = '', onOpen = null) {
  const overlay = document.getElementById('modal-overlay');
  const box = document.getElementById('modal-box');
  
  box.innerHTML = `
    <div class="modal-header">
      <h3 class="modal-title">${title}</h3>
      <button class="modal-close" id="close-modal-btn">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    </div>
    <div class="modal-body">
      ${bodyHtml}
    </div>
    ${footerHtml ? `<div class="modal-footer" style="margin-top:24px; display:flex; justify-content:flex-end; gap:12px;">${footerHtml}</div>` : ''}
  `;

  // Bind close buttons
  document.getElementById('close-modal-btn').addEventListener('click', closeModal);
  const cancelBtn = box.querySelector('.btn-cancel');
  if (cancelBtn) {
    cancelBtn.addEventListener('click', closeModal);
  }

  overlay.classList.add('active');
  
  if (onOpen) {
    onOpen(box);
  }
}

export function closeModal() {
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('active');
}

// Apply User Profile UI details
export function applyUserSession() {
  if (!AppState.currentUser) return;
  const name = AppState.currentUser.name || 'User';
  const role = AppState.currentUser.role || 'Admin';
  
  document.getElementById('user-display-name').textContent = name;
  document.getElementById('user-display-role').textContent = role;

  const initials = name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  document.getElementById('user-avatar-initials').textContent = initials;
}

// Theme Management Logic
function initTheme() {
  const storedTheme = localStorage.getItem('theme') || 'dark';
  applyTheme(storedTheme);

  const themeBtn = document.getElementById('btn-theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const currentTheme = document.body.classList.contains('light-theme') ? 'light' : 'dark';
      const nextTheme = currentTheme === 'light' ? 'dark' : 'light';
      localStorage.setItem('theme', nextTheme);
      applyTheme(nextTheme);
      showToast(`Switched to ${nextTheme} theme`);
    });
  }
}

function applyTheme(theme) {
  const themeIcon = document.getElementById('theme-icon');
  if (!themeIcon) return;

  if (theme === 'light') {
    document.body.classList.add('light-theme');
    themeIcon.innerHTML = `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>`;
  } else {
    document.body.classList.remove('light-theme');
    themeIcon.innerHTML = `
      <circle cx="12" cy="12" r="5"></circle>
      <line x1="12" y1="1" x2="12" y2="3"></line>
      <line x1="12" y1="21" x2="12" y2="23"></line>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
      <line x1="1" y1="12" x2="3" y2="12"></line>
      <line x1="21" y1="12" x2="23" y2="12"></line>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
    `;
  }
}

// Trigger initial boot when DOM ready
document.addEventListener('DOMContentLoaded', initApp);
