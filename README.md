# NightShift Crew — Autonomous Overnight Repo Health & Documentation Janitor

> **Built with Tirion · Powered by Future AGI Omega (`@future-agi/omega-core`) · Verified by SonarQube Cloud (`Quality Gate: Passed`)**

**NightShift Crew** is a crash-resilient, multi-agent TypeScript system designed to audit repositories, resolve missing docstrings and code quality issues, verify live static analysis gates, and produce a clean morning handover report (`MORNING_REPORT.md`) while developers sleep.

---

## Architecture & Multi-Agent Pipeline

1. **Scanner Agent (`src/scanner.ts`)**: Audits workspace source and documentation files for missing module docstrings, untyped `any` annotations, and missing Markdown headers.
2. **Fixer Agent (`src/fixer.ts`)**: Uses **Omega (`runAgent`)** with tool execution (`write_fixed_file`) and a deterministic fallback analyzer to apply safe, clean fixes without crashing on API rate limits.
3. **Verifier Agent (`src/verifier.ts`)**: Queries **SonarQube Cloud's live Quality Gate & Metrics API** (`ivy-goat_nightshift-crew`) alongside Omega verification to guarantee `0 Bugs`, `0 Vulnerabilities`, `0 Code Smells`, and `0.0% Duplications`.
4. **Crash-Recovery Checkpointing (`src/checkpoint.ts`)**: Persists step-level state (`SCAN -> FIX -> VERIFY -> REPORT`) to `state/checkpoint.json` so power loss or `Ctrl + C` resumes immediately from the exact interrupted step (`[RESUME]`).

---

## Verified Proof Artifacts

* **6.25-Hour Unattended Run Log**: [`logs/nightshift_6hr_unattended.log`](logs/nightshift_6hr_unattended.log) — 121 continuous cycles (`15:22:12Z` to `21:37:11Z`) with zero crashes.
* **Automated Morning Report**: [`MORNING_REPORT_6HR.md`](MORNING_REPORT_6HR.md) — Generated automatically upon shift completion.
* **SonarQube Cloud Quality Gate**: **Passed** (`0 Issues`, `0.0% Duplications` on `ivy-goat_nightshift-crew`).

---

## Quick Start

```bash
# Run a fast single-cycle demo (test pull-the-plug recovery with Ctrl+C and restart)
node --experimental-strip-types src/index.ts --demo

# Run a full 6+ hour unattended overnight shift
node --experimental-strip-types src/index.ts --hours 6.2
```
