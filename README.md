# Aegis Institute Management System

A premium, offline-first Desktop application built using **Electron**, Node's native **SQLite** (`node:sqlite`), and **Vanilla CSS** glassmorphism styling.

## Core Features
- **User Authentication**: Secure local SHA-256 password login portal protecting the dashboard.
- **Light & Dark Theme Switcher**: Toggle theme designs dynamically from the header.
- **Indian Client Localizations**: Rupee (`₹`) default symbols, UPI/NEFT local banking channels, student admission Roll Numbers, and customizable CGST/SGST Tax Invoice generation with GSTIN details.
- **Student Directory**: Detailed profile registries, tabbed payments/attendance lists, and batch enrollment wizards.
- **Batches & Curriculums**: Pricing schemas, course slot configurations, and teacher assignments.
- **Faculty Registry**: Staff contract forms and monthly payroll calculators.
- **Daily Attendance**: Class roll selectors with color-coded status toggles.
- **Financial Ledger**: Cashflow records separating collections from operating expenses, with printable tax receipts.
- **Sync & Maintenance**: Database property audits, manual `.db` file exports/imports, and sync pipeline simulation.

## How to Run

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Launch Application**:
   ```bash
   npm start
   ```

*Note: On your very first launch, log in with username `admin` and password `admin123`. Then click the **Populate Mock Data** button on the Dashboard to seed realistic records for quick validation.*
