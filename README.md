# KINETIC Admin 🖥️

> Gym management dashboard — manage members, trainers, bookings, analytics, and services.

![Next.js](https://img.shields.io/badge/Framework-Next.js%2015-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/Language-TypeScript-blue?logo=typescript)
![Firebase](https://img.shields.io/badge/Backend-Firebase-orange?logo=firebase)
![Tailwind](https://img.shields.io/badge/Styling-Tailwind%20CSS-06B6D4?logo=tailwindcss)

---

## ✨ Features

### 👥 Member Management
- Real-time member list with search and filters
- Member detail dialog (tier, join date, attendance)
- Tier management (Basic, Standard, Premium, Elite)
- Pause, extend, renew memberships
- Add new members with onboarding email

### 🏋️ Trainer Management
- Trainer cards with workload visualization
- Client assignment (drag & drop)
- Performance table with sorting
- Add/remove trainers

### 📅 Bookings
- Pending approval queue with approve/reject
- Today's schedule view
- Booking stats (approval rate, capacity)

### 📊 Analytics
- Revenue & MRR charts
- Member growth trends
- Peak hours heatmap (real Firestore data)
- Streak leaderboard (top 10 members)
- Churn tracking
- At-risk member alerts

### ⚙️ Settings
- Gym branding (name, logo, colors)
- Membership tier pricing
- Branch management
- Admin user management

---

## 🏗️ Architecture

```
├── app/
│   ├── (auth)/          # Login page
│   ├── (dashboard)/     # Protected dashboard pages
│   │   ├── analytics/   # Charts, heatmap, leaderboard
│   │   ├── bookings/    # Approve/reject, schedule
│   │   ├── dashboard/   # Overview stats
│   │   ├── entry/       # Attendance check-in
│   │   ├── memberships/ # Member list & management
│   │   ├── services/    # Gym services CRUD
│   │   ├── settings/    # Gym config
│   │   └── trainers/    # Trainer management
│   └── api/auth/        # Session management API routes
├── components/          # Reusable UI (KineticCard, StatCard, dialogs)
├── hooks/               # useGymData, useAuth
├── lib/                 # Firestore queries, session, analytics utils
└── types/               # TypeScript interfaces
```

**Tech Stack:**
- Next.js 15 (App Router)
- TypeScript (strict)
- Tailwind CSS (dark theme)
- Firebase Auth + Firestore (real-time listeners)
- Radix UI (dialogs)
- Lucide React (icons)

---

## 🔒 Security

- CSP with per-request cryptographic nonce
- HttpOnly session cookies (8hr expiry)
- Firebase ID token verification via JWKS
- Role-based access (owner, manager)
- Open redirect protection
- HSTS, X-Frame-Options DENY, nosniff headers

---

## 🚀 Getting Started

```bash
git clone https://github.com/PREETHAM1590/KINETIC-admin.git
cd KINETIC-admin
npm install
```

Create `.env.local`:
```env
NEXT_PUBLIC_FIREBASE_API_KEY=your_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456
NEXT_PUBLIC_FIREBASE_APP_ID=1:123:web:abc
SESSION_SECRET=your_random_32_char_secret
```

Run:
```bash
npm run dev
```

---

## 🔗 Related Repos

| Repo | Description |
|------|-------------|
| [KINETIC](https://github.com/PREETHAM1590/KINETIC) | Member fitness app (Android) |
| [KINETIC-trainer](https://github.com/PREETHAM1590/KINETIC-trainer) | Trainer app (Android) |

---

## 📄 License

Private — All rights reserved.
