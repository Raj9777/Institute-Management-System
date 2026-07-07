// Client-side Database API Helper Module
// Exposes helper functions that wrap the Electron IPC database bridge

export async function query(sql, params = []) {
  try {
    const response = await window.api.dbQuery(sql, params);
    if (!response.success) {
      console.error('Database query failed:', response.error, 'SQL:', sql, 'Params:', params);
      throw new Error(response.error);
    }
    return response.data;
  } catch (error) {
    throw error;
  }
}

export async function execute(sql, params = []) {
  try {
    const response = await window.api.dbExecute(sql, params);
    if (!response.success) {
      console.error('Database execution failed:', response.error, 'SQL:', sql, 'Params:', params);
      throw new Error(response.error);
    }
    return {
      lastInsertRowid: response.lastInsertRowid,
      changes: response.changes
    };
  } catch (error) {
    throw error;
  }
}

// System Database Utilities
export async function getDbPath() {
  return await window.api.getDbPath();
}

export async function exportDatabase() {
  return await window.api.exportDb();
}

export async function importDatabase() {
  return await window.api.importDb();
}

// --- High-Level Settings Helper ---
export async function getSettings() {
  const rows = await query('SELECT key, value FROM settings');
  const config = {};
  rows.forEach(row => {
    config[row.key] = row.value;
  });
  return config;
}

export async function saveSettings(settingsObject) {
  for (const [key, value] of Object.entries(settingsObject)) {
    await execute('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, String(value)]);
  }
  return true;
}
