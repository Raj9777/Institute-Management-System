const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const crypto = require('crypto');

let mainWindow;
let db;

// Determine database directory and path
const dbDir = path.join(app.getPath('userData'), 'InstituteManagement');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}
const dbPath = path.join(dbDir, 'institute.db');
console.log('Database path:', dbPath);

// Initialize database connection and run schema migrations
function initDatabase() {
  try {
    db = new DatabaseSync(dbPath);
    
    // Enable foreign keys
    db.exec('PRAGMA foreign_keys = ON;');

    // 1. Settings Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
      );
    `);

    // Insert default settings if not exists
    const checkSettings = db.prepare("SELECT COUNT(*) as count FROM settings").all();
    if (checkSettings[0].count === 0) {
      db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("institute_name", "Aegis Indian Institute");
      db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("currency_symbol", "₹");
      db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("address", "Aegis Tower, Sector 62, Noida, UP, India");
      db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("phone", "+91 98765 43210");
      db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("email", "contact@aegisinstitute.edu.in");
    }

    // Ensure currency symbol is Rupees for Indian institutions
    db.prepare("UPDATE settings SET value = '₹' WHERE key = 'currency_symbol' AND value = '$'").run();

    // Ensure GST configuration fields exist
    const insertSetting = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
    insertSetting.run("gstin", "27AAAAA1111A1Z1");
    insertSetting.run("cgst_rate", "9");
    insertSetting.run("sgst_rate", "9");

    // 1.5. Users Table for Authentication
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT CHECK(role IN ('Admin', 'Staff')) DEFAULT 'Admin',
        name TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Seed default admin user if none exists
    const checkUsers = db.prepare("SELECT COUNT(*) as count FROM users").all();
    if (checkUsers[0].count === 0) {
      const defaultPassHash = crypto.createHash('sha256').update('admin123').digest('hex');
      db.prepare("INSERT INTO users (username, password_hash, role, name) VALUES (?, ?, ?, ?)")
        .run("admin", defaultPassHash, "Admin", "System Administrator");
    }

    // 2. Courses Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS courses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        code TEXT UNIQUE NOT NULL,
        description TEXT,
        fee_amount REAL NOT NULL,
        duration_months INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 3. Teachers/Staff Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS teachers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT,
        phone TEXT NOT NULL,
        role TEXT CHECK(role IN ('Teacher', 'Admin', 'Staff')) DEFAULT 'Teacher',
        specialization TEXT,
        salary REAL DEFAULT 0.0,
        status TEXT CHECK(status IN ('Active', 'Inactive')) DEFAULT 'Active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 4. Batches Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS batches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        course_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        timings TEXT,
        teacher_id INTEGER,
        max_capacity INTEGER DEFAULT 30,
        status TEXT CHECK(status IN ('Active', 'Completed', 'Upcoming')) DEFAULT 'Active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(course_id) REFERENCES courses(id) ON DELETE CASCADE,
        FOREIGN KEY(teacher_id) REFERENCES teachers(id) ON DELETE SET NULL
      );
    `);

    // 5. Students Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS students (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT,
        phone TEXT NOT NULL,
        dob TEXT,
        address TEXT,
        guardian_name TEXT,
        guardian_phone TEXT,
        joining_date TEXT DEFAULT (date('now')),
        status TEXT CHECK(status IN ('Active', 'Suspended', 'Completed')) DEFAULT 'Active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Safe Alter Students Table to add roll_number
    try {
      db.exec("ALTER TABLE students ADD COLUMN roll_number TEXT;");
      console.log("Successfully migrated student table with roll_number column.");
    } catch (e) {
      // Column already exists, ignore
    }

    // 6. Enrollments Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS enrollments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id INTEGER NOT NULL,
        batch_id INTEGER NOT NULL,
        enrollment_date TEXT DEFAULT (date('now')),
        agreed_fee REAL NOT NULL,
        status TEXT CHECK(status IN ('Active', 'Completed', 'Dropped')) DEFAULT 'Active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(student_id) REFERENCES students(id) ON DELETE CASCADE,
        FOREIGN KEY(batch_id) REFERENCES batches(id) ON DELETE CASCADE,
        UNIQUE(student_id, batch_id)
      );
    `);

    // 7. Attendance Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS attendance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id INTEGER NOT NULL,
        batch_id INTEGER NOT NULL,
        date TEXT NOT NULL,
        status TEXT CHECK(status IN ('Present', 'Absent', 'Late', 'Excused')) DEFAULT 'Present',
        remarks TEXT,
        FOREIGN KEY(student_id) REFERENCES students(id) ON DELETE CASCADE,
        FOREIGN KEY(batch_id) REFERENCES batches(id) ON DELETE CASCADE,
        UNIQUE(student_id, batch_id, date)
      );
    `);

    // 8. Fee Payments Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS fee_payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id INTEGER NOT NULL,
        enrollment_id INTEGER NOT NULL,
        amount_paid REAL NOT NULL,
        payment_date TEXT DEFAULT (date('now')),
        payment_method TEXT CHECK(payment_method IN ('Cash', 'Card', 'Bank Transfer', 'UPI', 'Cheque')) DEFAULT 'Cash',
        receipt_no TEXT UNIQUE NOT NULL,
        remarks TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(student_id) REFERENCES students(id) ON DELETE CASCADE,
        FOREIGN KEY(enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE
      );
    `);

    // 9. Expenses Table
    db.exec(`
      CREATE TABLE IF NOT EXISTS expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        amount REAL NOT NULL,
        category TEXT CHECK(category IN ('Rent', 'Salaries', 'Utilities', 'Marketing', 'Maintenance', 'Others')) DEFAULT 'Others',
        date TEXT DEFAULT (date('now')),
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log('Database successfully initialized and migrated.');
  } catch (error) {
    console.error('Failed to initialize database:', error);
  }
}

// Create Electron Window
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 1024,
    minHeight: 700,
    title: 'Institute Management System',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    show: false
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  mainWindow.setMenu(null);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Open external links in default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    require('electron').shell.openExternal(url);
    return { action: 'deny' };
  });
}

// App Lifecycle
app.whenReady().then(() => {
  initDatabase();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (db) {
      db = null; // Close DB connection implicit
    }
    app.quit();
  }
});

// IPC Database Query Handlers
ipcMain.handle('db:query', (event, sql, params = []) => {
  try {
    const stmt = db.prepare(sql);
    const data = stmt.all(...params);
    // Remove prototype markers for safe IPC serialization
    return { success: true, data: JSON.parse(JSON.stringify(data)) };
  } catch (error) {
    console.error('IPC db:query error:', error, 'SQL:', sql, 'Params:', params);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('db:execute', (event, sql, params = []) => {
  try {
    const stmt = db.prepare(sql);
    const result = stmt.run(...params);
    return { success: true, lastInsertRowid: result.lastInsertRowid, changes: result.changes };
  } catch (error) {
    console.error('IPC db:execute error:', error, 'SQL:', sql, 'Params:', params);
    return { success: false, error: error.message };
  }
});

// IPC App System Handlers
ipcMain.handle('app:get-db-path', () => {
  return dbPath;
});

// IPC Authentication Handlers
ipcMain.handle('auth:login', (event, username, password) => {
  try {
    const hash = crypto.createHash('sha256').update(password).digest('hex');
    const user = db.prepare("SELECT id, username, role, name FROM users WHERE username = ? AND password_hash = ?").get(username, hash);
    if (user) {
      return { success: true, user: JSON.parse(JSON.stringify(user)) };
    }
    return { success: false, error: 'Invalid username or password' };
  } catch (error) {
    console.error('IPC auth:login error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('auth:create-user', (event, username, password, role, name) => {
  try {
    const hash = crypto.createHash('sha256').update(password).digest('hex');
    db.prepare("INSERT INTO users (username, password_hash, role, name) VALUES (?, ?, ?, ?)")
      .run(username, hash, role, name);
    return { success: true };
  } catch (error) {
    console.error('IPC auth:create-user error:', error);
    return { success: false, error: error.message };
  }
});

// Backup Database (Export file)
ipcMain.handle('app:export-db', async () => {
  if (!mainWindow) return { success: false, error: 'No active window' };
  
  const { filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Backup Database',
    defaultPath: path.join(app.getPath('downloads'), 'institute_backup.db'),
    filters: [{ name: 'SQLite Database', extensions: ['db'] }]
  });

  if (!filePath) return { success: false, message: 'Cancelled' };

  try {
    fs.copyFileSync(dbPath, filePath);
    return { success: true, filePath };
  } catch (error) {
    console.error('Database export failed:', error);
    return { success: false, error: error.message };
  }
});

// Restore Database (Import file)
ipcMain.handle('app:import-db', async () => {
  if (!mainWindow) return { success: false, error: 'No active window' };

  const { filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: 'Restore Database',
    filters: [{ name: 'SQLite Database', extensions: ['db'] }],
    properties: ['openFile']
  });

  if (!filePaths || filePaths.length === 0) return { success: false, message: 'Cancelled' };

  const importPath = filePaths[0];

  try {
    // Release active DB connection
    db = null;

    // Overwrite database file
    fs.copyFileSync(importPath, dbPath);

    // Re-initialize database
    initDatabase();

    // Reload main window to reflect updated data
    mainWindow.reload();

    return { success: true };
  } catch (error) {
    console.error('Database import failed:', error);
    // Attempt reinitialization of current db path in case of crash
    initDatabase();
    return { success: false, error: error.message };
  }
});
