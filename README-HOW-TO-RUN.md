# Veltech Mini AMS — How to Run

> Developed by Vel Tech Students · A student-built companion for Vel Tech Rangarajan Dr. Sagunthala R&D Institute of Science and Technology, Avadi, Chennai.

---

## What Is This?

**Veltech Mini AMS** is a full-stack student companion app that connects to the official Vel Tech AMS portal and provides:

- 📊 **Live attendance** — polled every 5 seconds while you're online
- 📅 **Timetable & schedules** — your personal class schedule
- 📝 **Results & marks** — displayed with Year · Semester labels (e.g. "Year 2 · Sem 1")
- 🎬 **Reels & community** — campus social feed with admin reel publishing
- 🔔 **Notifications** — absence alerts, event updates, campus notices
- 🎓 **Logo splash animation** — animated Vel Tech branded splash screen on launch

---

## Architecture

```
veltech-ams-mini/
├── frontend/           React + Vite PWA (student web app)
├── services/academic/  Python FastAPI (AMS scraper + attendance API)
├── services/campus/    Node.js Express (social, events, users)
├── android/            WebView APK wrapper
├── shared/             Shared JS modules (admin-access, etc.)
└── compose.yaml        Docker Compose (all services)
```

---

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| **Docker Desktop** | Latest (with Compose v2) | Run all backend services |
| **Node.js** | 20+ | Frontend dev / Android build scripts |
| **PowerShell** | 7+ (Windows) | Setup & start scripts |
| **Android Studio** *(optional)* | Hedgehog+ | Build the APK |
| **Java JDK** *(optional)* | 17+ | Required for APK build |

---

## Quick Start (Recommended — Full Stack)

### 1. First-time Setup

```powershell
cd P:\Final_Year_Project\claud\ams\veltech-ams-mini
.\Setup.ps1
```

This will:
- Generate private config & encryption keys in `.private/`
- Build Docker images for all services
- Create the first administrator account (you'll be prompted)
- Start all services

### 2. Start the App (after setup)

```powershell
.\Start.ps1
```

Then open **http://localhost:4100** in your browser.

### 3. Stop the App

```powershell
.\Stop.ps1
```

---

## Running Individual Services (Dev Mode)

### Frontend Only (React Dev Server)

```powershell
cd frontend
npm install
npm run dev
```
Opens at **http://localhost:5173** (points to backend at port 4100).

### Academic Service Only (FastAPI)

```powershell
cd services/academic
pip install -r requirements.txt
python run.py
```
Runs at **http://localhost:8001**

### Campus Service Only (Node.js)

```powershell
cd services/campus
npm install
node server.js
```
Runs at **http://localhost:4100**

---

## Environment Variables

The setup script generates these automatically. For manual setup, copy `.env.example`:

```env
CAMPUS_PUBLIC_PORT=4100          # Port the app runs on
```

For `.private/campus.env` and `.private/academic.env` — run `.\Setup.ps1` to generate these with proper secrets. **Never commit `.private/` to git.**

---

## Student Login

1. Open the app at `http://localhost:4100`
2. The splash screen shows the Vel Tech logo animation
3. Click **Sign in**
4. For first time: use **"First time? Verify AMS account"** to link your university AMS account
5. For returning users: use your saved app password (no CAPTCHA needed)
6. If AMS requires verification, a CAPTCHA challenge will appear inline — enter it and continue

---

## Admin Login

1. Use the admin credentials you set during `.\Setup.ps1`
2. Go to **Management** in the sidebar
3. Admin features:
   - Publish exam schedules, events, notices
   - Publish **Reels** (via "Publish reel" in the Publishing nav)
   - Manage users and roles
   - View audit logs, moderation

---

## Settings Overview

| Setting | Location | What it does |
|---------|----------|-------------|
| **Live Sync** | Settings → Live Sync | Control AMS poll interval (5s / 30s / 1min / manual) |
| **Notifications** | Settings → Notifications | Absence alerts, sound, quiet hours |
| **Appearance** | Settings → Appearance & alerts | Light/dark, text size, animation |
| **University records** | Settings → University records | Reconnect AMS, force sync |
| **Academic alerts** | Settings → Academic alerts | Push notifications for academic updates |
| **Device permissions** | Settings → Device permissions | Camera (event QR scan), location, notifications |
| **Feed & privacy** | Settings → Feed & privacy | Reel quality, show stories, autoplay |
| **Your activity** | Settings → Your activity | Your posts, saved, liked, archive |
| **Android app** | Settings → Android app & updates | Download APK, check for updates |

---

## Building the Android APK

### Prerequisites
- Android Studio (Hedgehog or later)
- JDK 17+
- Android SDK 34

### Steps

```powershell
# 1. Build the frontend first
cd frontend
npm run build

# 2. Run the Android build script
cd ..
node android-build.mjs

# 3. OR open in Android Studio:
#    File > Open > android/native-template
#    Build > Generate Signed APK
```

The APK output goes to `android/native-template/app/build/outputs/apk/`

### Install on Android Device

```bash
adb install app-release.apk
```

Or transfer the APK to your phone and open it in Files.

---

## Live AMS Data Polling

The app polls the AMS data every **5 seconds** (configurable in Settings → Live Sync) while:
- You are signed in with a connected university account
- The page/tab is visible (pauses in background)
- You are online

The polling calls `/portal/live-data` which reads the latest synced data from the database — no additional AMS login needed during polling.

---

## Troubleshooting

### "Setup.ps1 not found"
Make sure you're in the project root: `cd P:\Final_Year_Project\claud\ams\veltech-ams-mini`

### Docker containers not starting
```powershell
docker compose logs   # Check which service failed
docker compose down   # Stop all
.\Start.ps1           # Restart
```

### "Unable to validate your login" on AMS
This is the AMS portal's response. The app will show a CAPTCHA challenge if required. Enter it and try again.

### Port 4100 already in use
Edit `.env` and change `CAMPUS_PUBLIC_PORT=4100` to another port, then restart.

### Frontend not showing updates
```powershell
cd frontend
npm run build  # Rebuild
# Then restart Docker: .\Stop.ps1 && .\Start.ps1
```

---

## Project Links

- **Official AMS Portal**: https://ams.veltech.edu.in
- **Vel Tech University**: https://www.veltech.edu.in
- **GitHub**: https://github.com/mprem27/Veltech-AMS-Mini

---

*Veltech Mini AMS — Developed by Vel Tech Students*  
*Not affiliated with the official Vel Tech university portal.*
