# IPTI Site — Documentation

Simple guide for **users (admins & learners)** and **developers** working on the **Institute of Professional Training & Innovation (IPTI)** web platform.

---

## 1. What This Site Includes

| Page / Portal | URL Path | Who Uses It | Main Purpose |
| :--- | :--- | :--- | :--- |
| **Public Website** | `/` (`index.html`) | Visitors & Students | Browse programs, read FAQs, and submit admission enquiries |
| **Learner Portal** | `/learner` (`learner.html`) | Enrolled Students | Log in with **Student ID** + password to view profile, attendance, fees, and certificates |
| **Certificate Verification** | `/verify` (`verify.html`) | Employers & Students | Verify a certificate using the unique **Student ID** |
| **Admin Portal** | `/admin` (`admin.html`) | Institute Staff | Manage enquiries, convert candidates, manage programs/categories, and issue certificates |
| **Legal Pages** | `/privacy-policy`, `/terms-and-conditions` | Everyone | Privacy policy and terms |

---

## 2. Quick Guide for Users & Admins

### Student Enquiry Flow
1. A visitor fills out the **Apply Now / Enquiry** form on the homepage (`/`).
2. The site generates a tracking ID (e.g., `IPTI-YYYY-XXXX`) and saves the enquiry in the Admin CRM.

### Admin Workflow (`/admin`)
1. **Sign In:** Open `/admin` and log in with the admin credentials configured in `.env`.
2. **Enquiries:** View incoming enquiries, update status, or click **Convert to Candidate** (this auto-generates a unique, locked **Student ID**).
3. **Converted Candidates:** Enter the Candidates section password to view/manage enrolled learners, fee records, and attendance.
4. **Programs & Categories:** Add, edit, or remove programs and categories. Changes automatically update the homepage `#programs` section and footer links.
5. **Certificates:** Issue and manage student certificates (linked to the locked **Student ID**).

### Learner Portal (`/learner`)
- Students sign in using their **Student ID** and **Password**.
- Inside the portal, students can view their attendance, fee receipts, and certificate, upload/remove their profile photo, and change their password.

### Certificate Verification (`/verify` or `/verify-certificate`)
- Enter a student's unique **Student ID** to verify certificate authenticity.

---

## 3. Developer Overview

### Tech Stack
- **Frontend:** Vanilla HTML, CSS, and JavaScript (`index.html`, `admin.html`, `learner.html`, `verify.html`, plus matching `.js` and `.css` files)
- **Backend:** Node.js + Express (`server.js`, ES Modules)
- **Database:** MongoDB Atlas via Mongoose (`ipti_db`), with automatic local JSON fallback in `data/` (or `/tmp/ipti_data` on Vercel)

### Project Structure
```text
IPTI site/
├── index.html, style.css, app.js         # Public homepage
├── admin.html, admin.css, admin.js       # Admin CRM & management portal
├── learner.html, learner.css, learner.js # Student portal
├── verify.html, verify.css, verify.js    # Certificate verification page
├── privacy-policy.html                   # Privacy policy
├── terms-and-conditions.html             # Terms & conditions
├── config.js                             # API base URL router (local / Vercel / Render / Hostinger)
├── server.js                             # Express API server & MongoDB connection
├── api/index.js                          # Vercel serverless entry point
├── data/                                 # Local JSON fallback storage
├── .htaccess                             # Clean URLs & security rules for Hostinger
├── vercel.json                           # Routing config for Vercel
├── test-suite.js                         # Automated test suite (53 tests)
└── package.json                          # Dependencies & npm scripts
```

---

## 4. Local Setup & Testing

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the project root with your own values:
```env
PORT=3000
NODE_ENV=development
ADMIN_USERNAME=your_admin_username
ADMIN_PASSWORD=your_admin_password
ADMIN_SECRET_KEY=your_admin_secret
LEARNER_SECRET_KEY=your_learner_secret
MONGODB_URI=your_mongodb_connection_string
INSTITUTE_NAME=IPTI
INSTITUTE_EMAIL=info@example.com
INSTITUTE_PHONE=
```
> **Note:** Never commit `.env` or live database credentials to GitHub.

### 3. Run the Server
```bash
npm start
```
For auto-reload during development:
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

### 4. Run Tests
To run the automated test suite safely against local `data/` without touching the live MongoDB database:
```powershell
$env:MONGODB_URI="disabled"; node test-suite.js
```

---

## 5. Deployment Architecture

- **Backend (Render):** Runs `npm install` and `node server.js` at `https://ipti.onrender.com`.
- **Frontend (Hostinger):** Static frontend files (`*.html`, `*.css`, `*.js`, `.htaccess`, assets) are uploaded to `public_html`.
  - `.htaccess` enables clean URLs (`/admin`, `/learner`, `/verify`, etc.) and blocks access to sensitive files.
  - `config.js` automatically routes `/api/` and `/uploads/` requests to `https://ipti.onrender.com` when hosted on an external domain, and uses relative paths (`''`) on `localhost`, `127.0.0.1`, `ipti.onrender.com`, or `*.vercel.app`.
- **Alternative (Vercel):** `vercel.json` + `api/index.js` can host both frontend and API together.
