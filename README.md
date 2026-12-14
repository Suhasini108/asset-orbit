# AssetOrbit — Smart Asset & Software Manager (Web + Android App)

**AssetOrbit** is an easy-to-use website and Android mobile app designed to help colleges, labs, and organizations keep track of all their **computers, lab equipment, and software subscriptions** in one place.

Whether an Admin assigns a laptop from a desktop computer or an employee checks their assigned devices from an Android phone, **everything stays synced automatically across all devices.**

---

## 🌐 Where to Access AssetOrbit

* **Live Website (Works on any Laptop, Tablet, or Phone Browser):**  
  👉 **[https://asset-orbit-app.vercel.app](https://asset-orbit-app.vercel.app)**
* **Android Mobile App (`.APK`):**  
  Generated locally at `android/app/build/outputs/apk/debug/app-debug.apk` (run `build_apk.bat` on Windows to build it).  
  Copy the generated `.apk` file to any Android phone, tap **Install**, and open **AssetOrbit** like a regular mobile app.

---

## 📱 How It Works (In Simple Terms)

### 1. Everything Syncs Across All Devices Automatically
* When an **Admin** or **IT Manager** adds a new computer, assigns a device to a staff member, updates equipment status, or deletes an item, that change is saved to the central cloud server.
* When an **Employee** logs in from any other laptop, browser, or Android phone, they immediately see the exact equipment and software licenses assigned to them — no manual refresh or file sharing needed.
* When an item is assigned to a staff member, their Employee account is automatically ready so they can log in right away.

### 2. Three Clear User Roles (Like a Real Organization)
Every person logs in through their own dedicated role tab on the Login page:

| Role | What They Can Do |
|---|---|
| **Admin** | Full control over the entire system — add, edit, assign, unassign, or delete assets; manage software subscriptions; approve repair/return requests; manage categories, backups, and alerts. |
| **IT Manager** | Manage day-to-day campus lab operations — add/edit/assign assets and subscriptions, inspect lab health, resolve support tickets, issue standby loaners, and escalate reports to Admin. |
| **Employee** | Personal **Self-Service Portal** — see only the equipment assigned to them, view active department software subscriptions, report hardware issues, track pending requests, and view upcoming returns/renewals. |

*(Each role is strictly separated: an Admin cannot accidentally log in under the Employee tab, and an Employee cannot log in as an Admin.)*

---

## ✨ Key Features Included

* **🏢 Department & Lab Tracking:** Organized across departments (such as CSE, ISE, AI&ML, ECE, EEE, Mechanical, Civil, Operations & IT, Administration, and Basic Sciences) with visual lab workstation layouts.
* **📦 Quick Asset Addition & Batch Generator:** Add a single device or an entire lab batch at once (automatically creating sequential Asset IDs, serial numbers, and QR codes), and assign equipment directly to staff by department.
* **📷 QR Code Stickers & Phone Camera Scanner:** Print QR sticker sheets for lab equipment and scan any device using your phone or laptop camera to view details, report an issue, or verify inventory during physical audits.
* **🛠️ Issue Reporting & Support Tickets:** Employees and IT Managers can report faulty hardware with countdown repair timers (SLA), and Admins can review and approve repairs or replacements.
* **🔁 Standby Loaner Devices:** Track temporary replacement laptops/equipment issued while a main device is being repaired.
* **💳 Software Subscription & Renewal Alerts:** Track campus software licenses (like MATLAB and other institutional suites), spot unused licenses, and get alerts before renewals or price increases.
* **🛡️ Security, Audits & Compliance Tools:** Includes Shadow IT detection, Loss & Theft reporting, E-Waste disposal tracking, Asset Depreciation (value over time), Email Alerts, and 1-click JSON Backup & Restore.

---

## 🛠️ For Developers / Technical Setup

### Project Structure
* `src/` — React + Vite + Tailwind CSS web frontend and mobile UI
* `api/` & `server/` — Express backend & Vercel serverless API (`/api/sync`, `/api/auth`, `/api/assets`, etc.)
* `android/` — Native Android project generated with Capacitor (connected to `https://asset-orbit-app.vercel.app/api`)
* `database/schema.sql` — Relational SQL schema (compatible with PostgreSQL / Supabase / Neon / MySQL)

### 1. Run Locally on Your Computer
**Prerequisites:** Node.js `>= 18`
```bash
npm install
npm run dev
```
Or double-click **`start.bat`** on Windows, then open **http://localhost:3000**.

### 2. Deploy Website to Vercel
The repository includes `vercel.json` for automatic deployment from GitHub:
* **Build Command:** `npm run build`
* **Output Directory:** `dist`
* **API Routes:** `/api/*` automatically routes to `api/index.js`

### 3. Rebuild the Android `.APK` After Code Changes
Both the web app and Android app already share the same live cloud data. If you ever change the app's **design or screens** and want a fresh `.APK`:
* Double-click **`build_apk.bat`** (automatically runs `npx cap sync android` and builds `android\app\build\outputs\apk\debug\app-debug.apk`), **or**
* Double-click **`open_android_studio.bat`** to open the native project in Android Studio.

---

## 📄 License
AssetOrbit is licensed under the MIT License.
