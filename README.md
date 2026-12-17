# JGA Enterprise OS - BRICS Architecture (Prototype)

> Part of **Jay's Graphic Arts**: this is the Jay's Graphic Arts copilot. Related: [Jays-Graphic-Arts](https://github.com/jgaos2026-gif/Jays-Graphic-Arts) · [jays-graphic-arts-store](https://github.com/jgaos2026-gif/jays-graphic-arts-store).

A Next.js/TypeScript **prototype** of a modular enterprise platform built on the **Modular BRICS** (Boundedly Resilient Integrity-layered Coordinated Services) design: API handlers, an orchestrator, signed checkpoints with corruption detection and restore, replicas, and an owners room.

**Status: prototype, not deployed.** `npx vitest run` → **102 passed, 22 skipped** (13 test files run; 2026-12-17, Node 22). Run all tests with `npm run test:run`.

> **Scope and limits.** Nothing here has been deployed or verified at production scale. "Raft" replication calls an external Raft service only if one is configured; otherwise it falls back to local in-process replicas. The Kubernetes manifests in `k8s/` and the Dockerfile are untested templates. Revenue, launch-date and load figures in the linked planning docs are projections, not measurements.

---

## 📋 Quick Links

| Role | Start Here | Time |
|------|-----------|------|
| **Executive** | [EXECUTIVE_SUMMARY.md](./EXECUTIVE_SUMMARY.md) | 15 min |
| **Infrastructure** | [QUICK_START.md](./QUICK_START.md) | 2-16 hours |
| **Engineer** | [SYSTEM_README.md](./SYSTEM_README.md) | 30 min |
| **Operations** | [LAUNCH_CHECKLIST.md](./LAUNCH_CHECKLIST.md) | 1 hour |
| **New to Project?** | [00-READ-ME-FIRST.md](./00-READ-ME-FIRST.md) | 5 min |

---

## 🖥️ macOS Onboarding — VS Code + GitHub + Supabase

Complete setup from a fresh Mac. Run each block in order.

### 1. Install prerequisites

```bash
# Install Homebrew (skip if already installed)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install toolchain
brew install git gh node supabase/tap/supabase

# Install VS Code (skip if already installed)
brew install --cask visual-studio-code

# Verify
git --version && gh --version && node --version && supabase --version && code --version
```

### 2. Authenticate with GitHub

```bash
gh auth login
# Choose: GitHub.com → HTTPS → Login with a web browser
```

Set your Git identity (one-time):

```bash
git config --global user.name  "Your Name"
git config --global user.email "you@example.com"
```

### 3. Clone and open the repo

```bash
gh repo clone jgaos2026-gif/jga_copilot_pack
cd jga_copilot_pack
npm install
code .
```

When VS Code opens it will prompt **"Install recommended extensions?"** — click **Install All**.
This installs GitHub Copilot, Supabase, ESLint, Prettier, Vitest, and more.

### 4. Configure environment variables

```bash
cp .env.example .env.local
# Open .env.local and fill in your Supabase URL, anon key, and service-role key.
# See docs/ENVIRONMENT.md for a full description of every variable.
```

> **Never commit `.env.local`** — it is listed in `.gitignore`.

### 5. Authenticate with Supabase CLI

```bash
supabase login          # opens browser, copies token automatically
supabase projects list  # confirm you can see your projects
```

### 6. Link repo to your Supabase project

> **TODO (human step):** Pick the correct project when prompted — avoid accidentally linking to your production Supabase project during local dev. You can run `supabase projects list` first to confirm the right project ID.

```bash
supabase link           # interactive: pick your project from the list
```

(Optional) Pull the remote schema into local migration files:

```bash
supabase db pull
```

### 7. Start the local Supabase stack (Docker required)

Docker Desktop must be running before this step.

```bash
bash scripts/supabase-dev.sh start
# Prints Studio URL (http://localhost:54323) and local API keys
```

Other helper commands:

| Command | What it does |
|---------|-------------|
| `bash scripts/supabase-dev.sh stop` | Stop local stack |
| `bash scripts/supabase-dev.sh reset` | Replay all migrations on a clean DB |
| `bash scripts/supabase-dev.sh migration <name>` | Create a new migration file |
| `supabase db push` | Push local migrations to your remote project |

### 8. Run the app

```bash
npm run dev             # http://localhost:3000
```

In VS Code you can also use **Terminal › Run Task → dev: start Next.js**.

### 9. Run tests and lint

```bash
npm run test:run        # run all unit tests once
npm run lint            # ESLint check
npm run type-check      # TypeScript strict check
```

### Common commands cheatsheet

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build |
| `npm run test:run` | Run all tests once |
| `npm test` | Watch mode |
| `npm run lint` | Lint TypeScript/TSX |
| `npm run lint:fix` | Auto-fix lint issues |
| `npm run type-check` | TypeScript type check |
| `bash scripts/supabase-dev.sh start` | Start local Supabase |

### Troubleshooting

| Symptom | Fix |
|---------|-----|
| `supabase: command not found` | `brew install supabase/tap/supabase` |
| Docker not running | Open Docker Desktop and wait for it to start |
| `npm ci` fails | Delete `node_modules` and run `npm install` |
| VS Code extensions not showing | Reload window: ⇧⌘P → `Developer: Reload Window` |
| GitHub Copilot not authenticated | Click the Accounts icon (bottom-left) and sign in |
| `supabase link` fails or can't find projects | Run `supabase login` first to authenticate |
| Local API returns 401 | Check `.env.local` — ensure `NEXT_PUBLIC_SUPABASE_ANON_KEY` matches `supabase status` output |

---

## What the tests in this repository show (2026-12-17)

Only what a test run in a clean sandbox (Linux, Node 22, `npx vitest run`) demonstrated is listed here. Result: **102 passed, 22 skipped, 0 failed** on branch `hark/harden-2026-12-17`. The 22 skipped tests are the Supabase integration suite (`__tests__/integration.test.ts`), which runs only when a live Supabase project is configured; it was not run.

| Behaviour | Test that shows it |
|---|---|
| Signed checkpoints: a bit flip in a replica is detected, the replica is restored from a checkpoint, and the replicas agree again (in-process, local replicas) | `brics/demo/corrupt-heal.test.ts` (DEMO.1–6), `tests/sovereign-stitch*.test.ts` |
| Policy engine deny-by-default decisions | `tests/policy-engine.test.ts` |
| Inter-BRIC RPC and event bus behaviour (in-process) | `tests/inter-bric-rpc.test.ts`, `tests/event-system.test.ts` |
| Pricing and billing calculations | `tests/pricing*.test.ts`, `tests/billing.test.ts` |
| Payment-link creation refuses unauthenticated and forged-token callers | `tests/payment-auth.test.ts` (Stripe and Supabase mocked) |

## Design intent (not verified by any test here)

The design describes seven layers (Public, System B, Spine, State BRICs, Owners Room, Overseer, Compliance) and eight system laws (public boundary, no customer data in Spine, metadata-only System B, per-state isolation, MFA + dual-auth for owners, compliance gate, Stitch corruption healing, zero-trust inter-BRIC calls). These are goals of the architecture. Except for the rows in the table above, no test in this repository demonstrates them.

## Not yet proven

- Deployment of any kind (Vercel, Docker, Kubernetes manifests in `k8s/`); none has been run.
- Performance or load figures (latency, healing time, concurrency); `npm run load-test` was not run and no measurement is recorded.
- Supabase-backed behaviour, row-level security, MFA, dual-auth, per-state key isolation.
- Real Raft replication (only the local in-process fallback is exercised).
- Middleware authentication: it checks only that a session cookie is present. Routes that write data must verify the token themselves (see `lib/auth/require-user.ts`); only the payment-link route does so today.
- Results of `npm run security-audit`, `npm run launch` and `npm run go-live`; not run.

## 📁 Project Structure

```
jga-os/
├── brics/                          # 7-layer BRICS architecture
│   ├── orchestrator.ts             # Unified initialization
│   ├── public/index.ts             # Public API (stateless)
│   ├── system-b/index.ts           # Lead capture & provisioning
│   ├── spine/                      # 8 laws enforcement
│   │   ├── index.ts
│   │   ├── bric-contract.ts        # Zero-trust PermissionChecker
│   │   ├── compliance-agent.ts     # NIST/OWASP gate
│   │   └── overseer.ts             # Incident detection
│   ├── state-bric-template/        # Per-state isolation (CA, TX)
│   ├── owners-room/                # MFA + dual-auth
│   ├── demo/
│   │   └── corrupt-heal.test.ts    # 6-scenario corrupt/heal demo suite
│   └── ARCH.md                     # 2,000+ line architecture spec
│
├── lib/sovereignStitch/
│   └── store.ts                    # Stitch brick (integrity layer)
│
├── scripts/
│   ├── load-test.ts                # 1k concurrent contractor stress test
│   ├── security-audit.ts           # 5-phase security validation
│   ├── go-live.ts                  # Final orchestration
│   └── launch.ts                   # Pre-flight checks
│
├── k8s/
│   └── deployment.yaml             # 450+ lines K8s manifests
│
├── Documentation/                  # 10 comprehensive guides, 30,000+ words
│   ├── 00-READ-ME-FIRST.md         # 60-sec overview + start here
│   ├── SYSTEM_README.md            # Complete overview
│   ├── EXECUTIVE_SUMMARY.md        # Business case, ROI, timeline
│   ├── QUICK_START.md              # 16-hour step-by-step deployment
│   ├── DEPLOYMENT.md               # 11-step enterprise deployment
│   ├── LAUNCH_CHECKLIST.md         # 38-day countdown
│   ├── DNS.md                      # Domain, TLS, CDN configuration
│   ├── INDEX.md                    # Role-based navigation
│   ├── PRODUCTION_READINESS.md     # Final validation report
│   └── DELIVERY_SUMMARY.md         # Complete inventory
│
├── Dockerfile                      # Alpine Node.js 18
├── package.json                    # npm scripts + deps
├── tsconfig.json                   # TypeScript config
├── vitest.config.ts                # Test config
└── .gitignore                      # Git ignore rules
```

---

## 📚 Documentation (10 Files)

1. **[00-READ-ME-FIRST.md](./00-READ-ME-FIRST.md)** - Start here (5 min)
2. **[EXECUTIVE_SUMMARY.md](./EXECUTIVE_SUMMARY.md)** - Business case, ROI, timeline
3. **[SYSTEM_README.md](./SYSTEM_README.md)** - Complete overview
4. **[QUICK_START.md](./QUICK_START.md)** - 16-hour deployment guide
5. **[DEPLOYMENT.md](./DEPLOYMENT.md)** - 11-step enterprise process
6. **[LAUNCH_CHECKLIST.md](./LAUNCH_CHECKLIST.md)** - 38-day countdown
7. **[DNS.md](./DNS.md)** - Domain, TLS, CDN setup
8. **[INDEX.md](./INDEX.md)** - Role-based navigation
9. **[PRODUCTION_READINESS.md](./PRODUCTION_READINESS.md)** - Final validation
10. **[DELIVERY_SUMMARY.md](./DELIVERY_SUMMARY.md)** - Delivered inventory

**Total:** 30,000+ words, all roles covered.

---

## 🎯 Getting Started (Pick Your Path)

### Path A: Demo (15 min)
```bash
npm install --legacy-peer-deps
npm run test:demo
```
Runs the 6 demo scenarios

### Path B: Validation (45 min)
```bash
npm install --legacy-peer-deps
npm run test:demo
npm run security-audit
npm run load-test
```

### Path C: Deployment (planned, not yet done)
See [QUICK_START.md](./QUICK_START.md):
- Day 1: AWS setup (8 hours)
- Day 2: Kubernetes deployment (8 hours)

Then execute [LAUNCH_CHECKLIST.md](./LAUNCH_CHECKLIST.md) for 38-day countdown to April 27 launch.

---

## 📞 By Role

- **Executive:** Read [EXECUTIVE_SUMMARY.md](./EXECUTIVE_SUMMARY.md) (15 min)
  - Business case and projections (not validated)
  
- **Infrastructure:** Read [QUICK_START.md](./QUICK_START.md) (30 min)
  - 16-hour step-by-step AWS + Kubernetes deployment

- **Operations:** Read [LAUNCH_CHECKLIST.md](./LAUNCH_CHECKLIST.md) (1 hour)
  - 38-day countdown to April 27 launch

- **Engineering:** Read [brics/ARCH.md](./brics/ARCH.md) (1 hour)
  - 2,000+ line architecture specification + code details

---

## 🚀 Next Steps

1. ✅ **Verify it works:** `npm run test:run` (102 passed, 22 skipped)
2. 🔍 **Review architecture:** Read [brics/ARCH.md](./brics/ARCH.md) (2,000+ lines)
3. 💼 **Executive approval:** See [EXECUTIVE_SUMMARY.md](./EXECUTIVE_SUMMARY.md)
4. 🏗️ **Infrastructure:** Follow [QUICK_START.md](./QUICK_START.md) (16 hours)
5. 📅 **Countdown:** Execute [LAUNCH_CHECKLIST.md](./LAUNCH_CHECKLIST.md) (38 days)
6. 🚀 Go live (no date set; the April 27, 2026 target in older docs has passed)

---

## 📄 License

Proprietary. All rights reserved © 2026 JGA Enterprise.

---

## 👥 Contributing

This is a closed-source enterprise project. For team contributions, follow change management in [LAUNCH_CHECKLIST.md](./LAUNCH_CHECKLIST.md).

---

**Version:** 1.0.0 | **Updated:** March 20, 2026 | **Status:** Prototype (README revised 2026-12-17)
