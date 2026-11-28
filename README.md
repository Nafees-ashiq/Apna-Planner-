# 🎓 Apna Planner — University Student Task Management Application

**Apna Planner** is a modern, responsive web-based academic task management and productivity platform designed specifically for university students to organize their coursework, lab reports, semester projects, exam schedules, and personal goals in one unified workspace.

Built as a **BS Software Engineering / Computer Science** semester project using **HTML5**, **CSS3**, **Bootstrap 5**, **Vanilla JavaScript (ES6+)**, **D3.js (v7)**, **Node.js / Express**, **Local Storage**, and **Cloud Firestore**.

---

## ✨ Key Features

### 🔐 1. Authentication, Session Management & Multi-User Isolation
- **Landing-First Visitor Flow:** First-time and logged-out visitors land on the public **Landing Page** and can freely browse **Home**, **About**, and **Customer Support** without any forced or automatic login.
- **Strict Access Control & Route Guards:** All task-related pages and actions (**Dashboard**, **All Tasks**, **Today's Tasks**, **Upcoming**, **Completed**, **Schedule Report / PDF**, **User Profile**, and task creation/editing/deletion/search) are protected—including direct URL hashes (`#dashboard`, `#profile`, `#report`) and browser back/forward navigation.
- **Sign Up → Login → Dashboard Workflow:** Visitors without an account are guided to **Sign Up**, redirected to **Login** upon registration, and taken directly to their **Dashboard** after authentication.
- **Dynamic Navigation:** Automatically displays **Login** and **Sign Up** when logged out, and **Dashboard**, **All Tasks**, **Report / PDF**, **Profile**, and **Logout** when logged in.
- **Per-User Task Storage:** Every registered user receives a unique `userId`, and their tasks and profile data are stored separately (`apna_planner_tasks_v1_<userId>`).
- **Persistent Login & Clean Logout:** Active sessions persist across page refreshes (`apna_planner_auth_session_v1`), while clicking **Logout** clears the session and returns the user to the Landing Page.

### 📋 2. Academic Task & Deadline Management
- **Full CRUD Operations:** Create, view, edit, complete/reopen, and delete tasks with validation.
- **5 University Categories:** `University`, `Assignments`, `Projects`, `Exams`, and `Personal`.
- **3 Priority Tiers:** `High`, `Medium`, and `Low` priority badges with smart sorting.
- **Real-Time Filtering & Search:** Instant search across titles, descriptions, and categories; filter by view (`Dashboard`, `All Tasks`, `Today's Tasks`, `Upcoming`, `Completed`), category, or priority; sort by due date, priority, title, or creation date.

### 🔔 3. Smart Deadline & Overdue Toast Notifications
- **Immediate High-Priority Alerts:** Adding or updating a `High` priority task triggers an immediate warning toast notification with its due date.
- **Overdue Detection Engine:** Automatically detects tasks whose due date has passed (`dueDate < today`) and triggers urgent overdue deadline alerts without duplicate spam.

### 📊 4. Live Workload Analytics & D3.js Visualizations
- **Real-Time KPI Cards:** Tracks **Total Tasks**, **Completed**, **Pending**, **Overdue**, and overall **Completion Rate (%)**.
- **Interactive D3.js Charts:**
  - **Tasks by Priority (D3.js Donut Chart):** Proportional breakdown across High, Medium, and Low priority deliverables.
  - **Tasks by Category (D3.js Grouped Bar Chart):** Compares Completed vs. Pending tasks across all 5 university categories.

### 🖨️ 5. Printable Semester Schedule & PDF Report View
- **Dedicated Report View:** Generates a formal university-style **Semester Task & Deadline Schedule Report** displaying student metadata (Name, Roll Number, Department, Semester, University), KPI summary, Category Workload table, and Chronological Task Schedule.
- **Scope Filtering:** Filter report output by *All Semester Tasks*, *Pending & Overdue Only*, *High Priority Deadlines*, or *Completed Deliverables*.
- **Print / Save as PDF & Standalone HTML Export:** One-click browser print/PDF dialog (`@media print` optimized) or offline standalone `.html` report download.

### 💾 6. Offline JSON Backup (Export & Import)
- **Export to JSON:** Download all user tasks to a timestamped `.json` backup file (`apna-planner-tasks-YYYY-MM-DD.json`).
- **Import & Validate:** Restore tasks from a JSON backup file with schema validation and duplicate ID protection.

### 🎨 7. Customizable Appearance Themes
- **3 Built-in Themes:** Switch seamlessly between **Default** (*Academic Blue & Slate*), **Light** (*Crisp Daylight Paper*), and **Dark** (*Midnight Slate*) from the top header bar or User Profile preferences.
- **Theme Persistence:** Automatically saves the selected theme in Local Storage and dynamically adapts UI cards, modals, and D3.js SVG chart palettes.

### 🤖 8. Academic Assistant & Student Support Portal
- **Multi-Role Academic Assistant:** Context-aware study coach supporting *Semester Study Coach*, *SE Viva & Exam Mentor*, and *Fast Deadline Triage* modes with offline Local Storage fallback.
- **Customer Support & Campus Contact:** Built-in FAQ accordion, support ticket submission & history tracker, and direct campus contact details (*Department of Software Computer Science, Arid BIS, Computer Lab 01*).

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend Structure** | HTML5 (Semantic Sections, Modals, ARIA Accessibility) |
| **Styling & Layout** | CSS3 Custom Properties, Bootstrap 5.3, Bootstrap Icons |
| **Client Logic** | Vanilla JavaScript (ES6+ Modules), D3.js v7 |
| **Client Persistence** | Browser `localStorage` (Per-User Scoped Keys & Session Persistence) |
| **Backend & Cloud Sync** | Node.js, Express, Vite Dev Middleware, Firebase Auth & Cloud Firestore |
| **Unit Testing** | Node.js Built-in Test Runner (`node:test`, `node:assert/strict`) |

---

## 📁 Project Structure (Multi-Page Architecture)

```text
apna-planner/
├── index.html               # Public Landing Page (Hero, Features, How It Works, Benefits, CTA, Footer)
├── features.html            # Public Product Features & Architecture Specification Page
├── about.html               # Public About Project & BS Software Engineering Academic Context
├── support.html             # Public Student Help Center, Campus Contact & Support Ticket Portal
├── login.html               # Public Student Sign-In Page
├── signup.html              # Public Student Registration Page
├── dashboard.html           # Authenticated Executive Academic Dashboard & Printable Schedule Report
├── tasks.html               # Authenticated Complete Academic Task Directory
├── today.html               # Authenticated Today's Tasks Focus View
├── upcoming.html            # Authenticated Upcoming Deadlines Horizon View
├── calendar.html            # Authenticated Monthly Semester Calendar Grid & Daily Agenda Inspector
├── completed.html           # Authenticated Completed Deliverables Archive
├── profile.html             # Authenticated Student Academic Profile & Record Editor
├── settings.html            # Authenticated Workspace Appearance, JSON Backup & Session Preferences
├── css/
│   └── style.css            # Shared academic editorial design system, theme tokens, and @media print styles
├── js/
│   ├── app.js               # Shared multi-page controller, route guards, CRUD, calendar, D3 charts & pure logic
│   ├── firebase-db.js       # Firebase Authentication & Firestore cloud synchronization module
│   └── app.test.ts          # Unit tests for statistics, validation, auth access control, multi-page routing & calendar
├── server.ts                # Express backend server (/api/auth/*, /api/tasks/*, /api/chat) & clean URL support
├── firestore.rules          # Cloud Firestore security rules
├── package.json             # Project scripts and dependencies
└── SECURITY.md              # Security policy and vulnerability reporting guidelines
```

---

## 🚀 Getting Started (Local Setup)

### Prerequisites
- **Node.js** (v18+ recommended) and **npm** installed on your system.
- Or any static web server (such as **VS Code Live Server**) for pure client-side Local Storage mode.

### 1. Clone the Repository
```bash
git clone https://github.com/your-username/apna-planner.git
cd apna-planner
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Start the Application
```bash
npm run dev
```
Then open **[http://localhost:3000](http://localhost:3000)** in your browser.

### 4. Run Unit Tests & Type Check
```bash
npx tsx --test js/app.test.ts
npm run lint
```

---

## 🔑 Demo Credentials

You can register a brand-new student account via the **Sign Up** page, or use the built-in demo account on the **Login** page (click **"Fill Demo Student Credentials"**):

- **Email:** `student@apnaplanner.edu.pk`
- **Password:** `Student@123`

---

## 🏛️ Campus & Project Contact

- **Department:** Department of Software Computer Science, Arid BIS, Computer Lab 01
- **Support Email:** `support@apnaplanner.edu.pk`
- **Support Hours:** Monday – Friday, 09:00 AM – 05:00 PM

---

## 📄 License

This project is developed for academic and educational purposes under the **MIT License**.
