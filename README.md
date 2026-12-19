<div align="center">

# Recurly — Smart Subscription & Billing Manager (`MonetizeApp`)

**A production-grade, cross-platform mobile application for tracking recurring subscriptions, forecasting monthly/yearly expenses, and managing renewal lifecycles — built with Expo, React Native, TypeScript, NativeWind v5, Clerk Auth, and a Spring Boot + MongoDB backend.**

[![Expo SDK](https://img.shields.io/badge/Expo-SDK%2058-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9%20Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![NativeWind](https://img.shields.io/badge/NativeWind-v5%20%2B%20Tailwind%20v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://www.nativewind.dev)
[![Clerk](https://img.shields.io/badge/Auth-Clerk%20v4%20(JWT)-6C47FF?style=for-the-badge&logo=clerk&logoColor=white)](https://clerk.com)
[![Backend Repo](https://img.shields.io/badge/Backend-Spring%20Boot%204.2%20%2B%20MongoDB-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)](https://github.com/NhatTien1114/Monetize_Backend)

**[Backend Repository (`Monetize_Backend`)](https://github.com/NhatTien1114/Monetize_Backend)** · **[Architecture](#system-architecture)** · **[API Integration](#backend-api-integration)** · **[Getting Started](#getting-started)**

</div>

---

## Table of Contents

1. [Overview](#overview)
2. [Key Features](#key-features)
3. [System Architecture](#system-architecture)
4. [Engineering Highlights & Production Hardening](#engineering-highlights--production-hardening)
5. [Tech Stack](#tech-stack)
6. [Project Structure](#project-structure)
7. [Backend API Integration](#backend-api-integration)
8. [Design System](#design-system)
9. [Getting Started](#getting-started)
10. [Quality & Verification](#quality--verification)
11. [Roadmap](#roadmap)
12. [Author](#author)

---

## Overview

**Recurly (`MonetizeApp`)** helps individuals and developers stay on top of recurring SaaS, media, and utility bills before renewals hit their cards.

Rather than relying on static mock data or prebuilt auth drop-ins, this project implements a **full-stack, end-to-end mobile architecture**:

- **Custom, brand-native authentication** built directly on `@clerk/expo` v4 signal hooks with zero third-party branding leakage.
- **Declarative, race-safe routing** via Expo Router `<Stack.Protected>` across signed-out, pending-session-task, and active-session states.
- **Live REST + RS256 JWT integration** with the companion **[Monetize_Backend](https://github.com/NhatTien1114/Monetize_Backend)** Spring Boot 4.2 + MongoDB service, isolating all subscription records strictly per authenticated user.

---

## Key Features

### Authentication & Account Security
- **Custom Sign In & Sign Up**: Brand-native screens with client-side validation, live 4-segment password strength indicator, password visibility toggles, keyboard focus chaining, and haptic feedback.
- **6-Digit OTP Verification**: Custom segmented `CodeInput` supporting OS autofill (`oneTimeCode`) and formatted paste normalization (e.g. `123-456` or `123 456`), auto-submit on the 6th digit, and 30-second resend cooldowns.
- **Multi-Factor & Device Trust**: Full handling for Clerk Core 3 `needs_client_trust`, email second-factor verification, TOTP authenticator codes, and first-factor email codes.
- **3-Step Password Recovery**: Complete Forgot Password flow (`sendCode` → `verifyCode` → `submitPassword`) displaying masked `safeIdentifier` hints.
- **Pending Session Tasks**: Dedicated route (`app/session-tasks/[task].tsx`) wired to `ClerkProvider.taskUrls` for `reset-password`, `setup-mfa`, and `choose-organization` — seamlessly resuming across app restarts.
- **Encrypted Native Storage**: Session JWTs persisted via `expo-secure-store` (`@clerk/expo/token-cache`) on iOS and Android.

### Subscription Management & Analytics
- **Home Dashboard (`/(tabs)`)**: Live monthly spend hero card, active plan count, next renewal date, horizontal 30-day upcoming renewals carousel, expandable subscription cards, pull-to-refresh, and one-tap subscription creation.
- **Subscriptions Directory (`/(tabs)/subscriptions`)**: Debounced full-text search (name, plan, category, payment method) plus status (`All`, `Active`, `Paused`, `Cancelled`) and billing-cycle (`Weekly`, `Monthly`, `Quarterly`, `Yearly`) filters backed directly by backend query parameters.
- **Monthly & Yearly Insights (`/(tabs)/insights`)**: Custom interactive 7-weekday `InsightsBarChart` (no heavy chart dependencies) with dynamic Y-axis scaling, tappable bars, floating white tooltip badge, toggleable Monthly/Yearly expense card, and color-coded billing history cards.
- **Subscription Details (`/subscriptions/[id]`)**: Full metadata view with **Edit** bottom-sheet modal, **Pause / Resume**, **Cancel**, and confirmed permanent **Delete** (cross-platform `Alert` on native and `window.confirm` on web).
- **Reusable Create / Edit Modal**: Bottom-sheet modal supporting 10 service icons, VND (`đ`) / `USD` currencies, billing cycles, category chips, hex color accents, and inline server `fieldErrors` mapping.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Mobile["Expo / React Native Client (MonetizeApp)"]
        UI["Expo Router Screens (Auth, Tabs, Details, Session Tasks)"]
        CTX["SubscriptionsProvider (Account-Scoped State + Generation Guards)"]
        API["Typed API Client (lib/api.ts: HTTPS Policy + Timeout)"]
        CLERK_SDK["@clerk/expo v4 + SecureStore"]
    end

    subgraph Identity["Clerk Identity Platform"]
        JWKS["JWKS (RS256 Public Keys)"]
        AUTH_API["Auth & Session API"]
    end

    subgraph Backend["Spring Boot 4.2 + MongoDB (Monetize_Backend)"]
        SEC["Spring Security OAuth2 Resource Server (RS256 + ClerkJwtValidator)"]
        CTRL["REST Controllers (/health, /auth/me, /subscriptions)"]
        SVC["SubscriptionService"]
        DB[("MongoDB (subscriptions)")]
    end

    UI --> CTX
    UI --> CLERK_SDK
    CTX --> API
    CLERK_SDK <--> AUTH_API
    API -- "Authorization: Bearer JWT" --> SEC
    SEC -. "Verify RS256 signature" .-> JWKS
    SEC --> CTRL
    CTRL --> SVC
    SVC --> DB
```

---

## Engineering Highlights & Production Hardening

Built with attention to real-world mobile edge cases that often break production apps:

| Area | Implementation Detail |
|---|---|
| **Cross-Account Data Isolation** | `SubscriptionsProvider` binds every refresh to an `activeUserIdRef` and monotonically increasing `refreshGenerationRef`, rejecting late responses from retired sessions on sign-out or account switch. Detail views also evict cached records on `401`/`403`/`404`. |
| **Stale-Response & Race Protection** | Filtered queries (`requestIdRef`) and subscription detail fetches (`requestVersionRef`) invalidate superseded reads whenever filters change or a mutation begins, preventing out-of-order network responses from overwriting newer UI state. |
| **Committed-Write Reconciliation** | Mutations (`create`, `update`, `updateStatus`, `cancel`, `delete`) immediately reconcile acknowledged changes into local state before triggering a background summary/upcoming refresh — avoiding stale lists if a follow-up readback fails. |
| **Transport & Timeout Safety** | `isAllowedApiBaseUrl()` enforces `https://` in distributed builds (`!__DEV__`) before attaching Bearer tokens, while permitting local HTTP (`localhost`, `10.0.2.2`, RFC1918 LAN) strictly in `__DEV__`. `AbortController` deadlines cover both headers and `response.text()` body consumption. |
| **Startup Resilience** | `RootLayout` holds the native splash screen until fonts and auth state load, with a 10-second fallback recovery UI and retry trigger so offline startups never freeze indefinitely while keeping protected routes strictly guarded. |
| **Modal Draft & Dismissal Integrity** | `SubscriptionFormModal` blocks backdrop and hardware-back dismissal during active requests and keys draft initialization on `(visible, subscriptionId)` so background re-renders never wipe unsaved edits. |
| **Accessible Brand Design** | Custom NativeWind v5 `@theme` tokens, WCAG AA button contrast (`6.55:1` `#081126` on `#ea7a53`), and sanitized error messages free of raw provider jargon. |

---

## Tech Stack

### Frontend — `MonetizeApp` (This Repository)
| Layer | Technology |
|---|---|
| Framework | Expo `^58.1.1` · React Native `0.88.1` · React `19.3.0` (React Compiler enabled) |
| Language | TypeScript `~5.9.2` (`strict: true`, Expo Typed Routes) |
| Navigation | Expo Router `~58.0.34` (`Stack.Protected`, file-based routing) |
| Styling | NativeWind `5.0.0-rc.0` · Tailwind CSS `4.1.12` · `clsx` |
| Authentication | `@clerk/expo` `^4.18.8` · `expo-secure-store` `~58.0.4` |
| Utilities & UX | `dayjs`, `expo-haptics`, `expo-font` (`PlusJakartaSans`), `@expo/vector-icons` |
| Tooling | ESLint 9 (`eslint-config-expo`), TypeScript compiler (`tsc --noEmit`) |

### Backend — [`Monetize_Backend`](https://github.com/NhatTien1114/Monetize_Backend)
| Layer | Technology |
|---|---|
| Framework | Spring Boot `4.2.0` · Java `21` · Maven Wrapper |
| Security | Spring Security OAuth2 Resource Server (RS256 JWKS + custom `ClerkJwtValidator`) |
| Database | MongoDB 7 (Docker Compose, compound user/status/renewal indexes) |
| Validation & Errors | Jakarta Bean Validation + centralized `GlobalExceptionHandler` (`ApiErrorResponse`) |
| Testing | JUnit 5, Spring Security Test, MockMvc (14 passing unit & security tests) |

---

## Project Structure

```text
MonetizeApp/
├── app/
│   ├── _layout.tsx                 # Root ClerkProvider, SubscriptionsProvider, Stack.Protected guards
│   ├── (auth)/
│   │   ├── _layout.tsx             # Auth stack layout & active/pending redirects
│   │   ├── sign-in.tsx             # Sign in, MFA / Device Trust, 3-step password reset
│   │   └── sign-up.tsx             # Sign up, password strength meter, 6-digit email verification
│   ├── (tabs)/
│   │   ├── _layout.tsx             # Floating pill bottom tab bar
│   │   ├── index.tsx               # Home dashboard (monthly spend, upcoming, subscriptions)
│   │   ├── subscriptions.tsx       # Searchable & filterable subscriptions directory
│   │   ├── insights.tsx            # Monthly/Yearly insights, bar chart, billing history
│   │   └── settings.tsx            # User profile card & cross-platform sign-out
│   ├── session-tasks/
│   │   └── [task].tsx              # Pending session task handler (reset-password, setup-mfa, choose-org)
│   └── subscriptions/
│       └── [id].tsx                # Subscription details, edit, pause/resume, cancel, delete
├── components/
│   ├── auth/                       # AuthShell, AuthInput, AuthButton, AuthBanner, CodeInput, PasswordStrengthMeter
│   ├── InsightsBarChart.tsx        # Interactive 7-day bar chart with floating tooltip
│   ├── SubscriptionFormModal.tsx   # Reusable create/edit bottom-sheet modal
│   ├── SubscriptionCard.tsx        # Expandable subscription card
│   ├── UpComingSubscriptionCard.tsx
│   └── ListHeading.tsx
├── contexts/
│   └── SubscriptionsContext.tsx    # Account-scoped reactive store & mutation orchestration
├── lib/
│   ├── api.ts                      # Typed REST client, Bearer JWT injection, HTTPS & timeout guards
│   ├── auth.ts                     # Validators, password scoring, error sanitization, session task URLs
│   └── utils.ts                    # Currency formatting (VND/USD), date formatting, icon resolution
├── constants/                      # Theme tokens, icon registry, image assets
├── assets/                         # Plus Jakarta Sans fonts, service icons, images
├── global.css                      # Tailwind v4 @theme & NativeWind v5 @layer components
├── .env.example                    # Safe environment variable template
└── app.json                        # Expo configuration & plugins
```

---

## Backend API Integration

This app connects to **[`NhatTien1114/Monetize_Backend`](https://github.com/NhatTien1114/Monetize_Backend)**. Every protected request attaches `Authorization: Bearer <Clerk JWT>` and is scoped to `jwt.getSubject()`.

| Method | Endpoint | Auth | Client Function (`lib/api.ts`) | Used In |
|---|---|---|---|---|
| `GET` | `/api/v1/health` | Public | `checkBackendHealth` | Backend health diagnostics |
| `GET` | `/api/v1/auth/me` | Bearer JWT | `fetchBackendCurrentUser` | JWT verification |
| `GET` | `/api/v1/subscriptions` | Bearer JWT | `fetchSubscriptions` | Home, Subscriptions (search & filters) |
| `GET` | `/api/v1/subscriptions/upcoming?days=30` | Bearer JWT | `fetchUpcomingSubscriptions` | Home carousel, Insights bar chart |
| `GET` | `/api/v1/subscriptions/summary` | Bearer JWT | `fetchSubscriptionSummary` | Home spend card, Insights expenses |
| `GET` | `/api/v1/subscriptions/{id}` | Bearer JWT | `fetchSubscriptionById` | Subscription Details |
| `POST` | `/api/v1/subscriptions` | Bearer JWT | `createSubscriptionApi` | Add Subscription Modal |
| `PUT` | `/api/v1/subscriptions/{id}` | Bearer JWT | `replaceSubscriptionApi` | Full replacement helper |
| `PATCH` | `/api/v1/subscriptions/{id}` | Bearer JWT | `updateSubscriptionApi` | Edit Subscription Modal |
| `PATCH` | `/api/v1/subscriptions/{id}/status` | Bearer JWT | `updateSubscriptionStatusApi` | Pause / Resume actions |
| `PATCH` | `/api/v1/subscriptions/{id}/cancel` | Bearer JWT | `cancelSubscriptionApi` | Cancel subscription actions |
| `DELETE` | `/api/v1/subscriptions/{id}` | Bearer JWT | `deleteSubscriptionApi` | Permanent delete in Details |

---

## Design System

| Token | Hex / Value | Usage |
|---|---|---|
| `background` | `#fff9e3` | Warm cream canvas |
| `card` | `#fff8e7` | Elevated card surfaces |
| `muted` | `#f6eecf` | Chart canvas, subtle badges, secondary containers |
| `primary` | `#081126` | Deep navy headings, primary text, floating tab bar, bar chart default |
| `accent` | `#ea7a53` | Coral CTAs, active tab pill, balance hero card, selected chart bar |
| `subscription` | `#8fd1bd` | Mint green expanded subscription cards & verified badges |
| `Typography` | `Plus Jakarta Sans` | 6 bundled weights (`Light` → `ExtraBold`) |

---

## Getting Started

### Prerequisites
- **Node.js** `>= 20.9.0` & **npm**
- **Java 21** & **Docker** (for running the backend + MongoDB)
- **Expo Go** (iOS/Android), Android Emulator, or iOS Simulator
- A **Clerk** application (publishable key + matching JWKS/Issuer URI)

### 1. Run the Backend ([`Monetize_Backend`](https://github.com/NhatTien1114/Monetize_Backend))

```bash
git clone https://github.com/NhatTien1114/Monetize_Backend.git
cd Monetize_Backend

# Start MongoDB 7 via Docker Compose
docker compose up -d

# Run the Spring Boot API on port 8080
./mvnw spring-boot:run   # On Windows PowerShell: .\mvnw.cmd spring-boot:run
```

Verify the server is healthy: `http://localhost:8080/api/v1/health` → `{"status":"UP",...}`.

> Make sure `CLERK_ISSUER_URI` and `CLERK_JWKS_URI` in the backend match the Clerk instance used by your frontend `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`, and that your system clock is synced to UTC (Clerk session JWTs have a 60-second lifetime).

### 2. Configure & Run the Mobile App (`MonetizeApp`)

```bash
git clone https://github.com/NhatTien1114/MonetizeApp.git
cd MonetizeApp

npm install
cp .env.example .env
```

Edit `.env` with your Clerk publishable key (and optional backend URL):

```env
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_your_publishable_key

# Optional in local dev:
# - Omit to auto-detect LAN IP on Expo Go, 10.0.2.2 on Android Emulator, or localhost on iOS Simulator/Web
# - Set explicitly when using a specific LAN IP, ngrok tunnel, or production HTTPS API
# EXPO_PUBLIC_API_URL=http://192.168.1.x:8080
```

Start the Expo dev server:

```bash
npx expo start -c
```

> **Testing on a physical phone via Expo Go:** Keep your phone and development machine on the same Wi-Fi network, and allow inbound TCP port `8080` through your OS firewall (or expose port `8080` via an HTTPS tunnel such as `ngrok http 8080` and set `EXPO_PUBLIC_API_URL`).

---

## Quality & Verification

```bash
# Strict TypeScript type-checking
npx tsc --noEmit

# ESLint (Expo flat config)
npx expo lint

# Backend unit & Spring Security test suite (in Monetize_Backend)
./mvnw test
```

---

## Roadmap

- [ ] Push notification reminders ahead of upcoming renewals (`expo-notifications`)
- [ ] Multi-currency exchange rate normalization across mixed VND/USD portfolios
- [ ] Social OAuth sign-in (Google / Apple) alongside email & password
- [ ] Export monthly expense statements to CSV / PDF
- [ ] Automated E2E tests with Maestro & CI pipeline via GitHub Actions + EAS Build

---

## Author

**Nhat Tien (TeaTea)**  
- GitHub: [@NhatTien1114](https://github.com/NhatTien1114)  
- Frontend Repository: [NhatTien1114/MonetizeApp](https://github.com/NhatTien1114/MonetizeApp)  
- Backend Repository: [NhatTien1114/Monetize_Backend](https://github.com/NhatTien1114/Monetize_Backend)
