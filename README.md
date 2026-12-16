# RecycleX – Monorepo

A waste collection and recycling platform built with a **Flutter** multi-role mobile app (`frontend/`), a **Node.js / Express / TypeScript / MongoDB** REST API (`backend/`), and a **React / TypeScript / Vite / Tailwind CSS** administration portal (`admin-frontend/`).

```text
Recycle_X/
├── frontend/         <- Flutter mobile app (Customer, Kebele Collector, Community Collector, Company)
├── backend/          <- Node.js + Express + TypeScript + MongoDB REST API
├── admin-frontend/   <- React + Vite + Tailwind Admin Web Portal (Admin only)
└── README.md
```

---

## 1. Backend (`backend/`)

**Technology:** Node.js · Express.js · TypeScript · MongoDB · Mongoose · Zod · JWT · Argon2id

### Requirements
- Node.js ≥ 22
- npm ≥ 10
- MongoDB ≥ 7 (running locally on `127.0.0.1:27017` or MongoDB Atlas)

### Setup & Run

```bash
cd backend
npm install
cp .env.example .env
```

Minimum `.env` values:

```env
NODE_ENV=development
HOST=0.0.0.0
PORT=5000
API_PREFIX=/api/v1
MONGO_URI=mongodb://127.0.0.1:27017/recyclex_db
JWT_ACCESS_SECRET=replace_with_at_least_32_char_random_access_secret
JWT_REFRESH_SECRET=replace_with_another_32_char_random_refresh_secret
```

```bash
# Development server (hot-reload, binds 0.0.0.0:5000 and logs local + LAN URLs)
npm run dev

# Seed initial Admin account (set INITIAL_ADMIN_* in .env first)
npm run seed:admin

# Typecheck, tests & production build
npm run typecheck
npm test
npm run build
npm start
```

Health check: `GET http://localhost:5000/api/v1/health`  
Swagger API docs: `http://localhost:5000/api/v1/docs`

---

## 2. Mobile App (`frontend/`)

**Technology:** Flutter · Dart · Provider · `flutter_secure_storage`

### Centralized Backend URL Configuration (`lib/core/network/api_endpoints.dart`)
`ApiEndpoints` automatically picks the right development base URL unless overridden:

| Target Platform | Default Base URL | Notes |
|---|---|---|
| Android Emulator | `http://10.0.2.2:5000/api/v1` | Reaches PC `localhost:5000` automatically |
| Flutter Web / Windows / macOS / Linux / iOS | `http://localhost:5000/api/v1` | Same machine |
| Physical Android Phone (Wi-Fi LAN) | Override via `--dart-define` | Use PC LAN IPv4 printed by backend |

### Running Flutter

```bash
cd frontend
flutter pub get

# 1. Android Emulator, Web, or Windows desktop (uses platform defaults automatically):
flutter run

# 2. Physical Android phone on the same Wi-Fi network:
#    Check the LAN URL printed when `npm run dev` starts in backend/ (e.g. http://192.168.x.x:5000/api/v1)
flutter run --dart-define=API_BASE_URL=http://<YOUR_PC_LAN_IP>:5000/api/v1

# Or copy env.example.json -> env.json (git-ignored) and pass:
flutter run --dart-define-from-file=env.json

# Run static analysis and tests
flutter analyze --no-pub
flutter test --no-pub
```

#### Windows Firewall Note for Physical Phones on Wi-Fi
If your Windows Wi-Fi network is set to **Public**, Windows Defender Firewall blocks inbound connections to `node.exe` by default. To allow physical phone connections over Wi-Fi on port `5000`, run PowerShell as Administrator once:

```powershell
New-NetFirewallRule -DisplayName "RecycleX Backend Port 5000" -Direction Inbound -Protocol TCP -LocalPort 5000 -Action Allow -Profile Private,Public
```

(Alternatively, if connected via USB debugging, you can tunnel port 5000 over USB with `adb reverse tcp:5000 tcp:5000` and `--dart-define=API_BASE_URL=http://localhost:5000/api/v1`.)

---

## 3. Admin Web Portal (`admin-frontend/`)

**Technology:** React 18 · TypeScript · Vite · Tailwind CSS · React Router · Vitest

```bash
cd admin-frontend
npm install
cp .env.example .env

# Run development server (http://localhost:5173)
npm run dev

# Run tests, typecheck & production build
npm test
npm run typecheck
npm run build
```

> Only `admin` role accounts may access `admin-frontend/`. Mobile `admin` logins are rejected safely in Flutter.

---

## Security Notes

- Passwords hashed with **Argon2id**
- Short-lived **JWT access tokens** + hashed **refresh-token rotation**
- Server-side **RBAC** (`CUSTOMER`, `KEBELE_COLLECTOR`, `COMMUNITY_COLLECTOR`, `COMPANY`, `ADMIN`)
- `.env` and `frontend/env.json` files are git-ignored — never commit secrets or personal LAN IPs

---

*RecycleX — Addis Ababa Science and Technology University | Computer System Security Project*
