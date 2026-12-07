# Ursa Labs — CUB pipetting station

> **Generated** by `build/score_device.py` from `devices/*.yml`. Do not edit by hand.
> Grades are a contributor assessment, not an endorsement.

Interface: SiLA 2 (optional CubOS appliance service) · C1 architecture: Vendor edge-controller · Category: Liquid handling workstation · Group: Sample handling and preparation · Tasks: pipetting, liquid transfer · Interfaces offered: REST + OpenAPI, SiLA 2 (optional CubOS appliance service) · Deployment: standalone · Evidence: vendor-docs · Evaluator: Ursa Labs (public-documentation assessment; no new hands-on validation) · Date: 2026-12-07 · Scorecard version: 1.0.0 · Verified: no

- **Standalone total (C1–C18):** 18.5 / 46
- **Floors:** Critical floor ✗, Important floor ✗ → **not eligible** (totals rank eligible devices; floors decide eligibility)

| # | Criterion | Tier | Weight | Grade | Notes |
|---|---|---|---|---|---|
| C1 | Orchestrator-reachable programmatic control | Critical | 3 | Partial | Station-side service and recovery by known run ID documented; controller lifecycle and full reconnect evidence not established. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C2 | Strong typing with units and constraints | Critical | 3 | Fail | Preset contract is typed; physical quantities in result artifacts lack a verified machine-readable units and precision contract. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C3 | Structured error reporting | Critical | 3 | Partial | Declared error types and messages; full structured context and time-source guarantees not established. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C4 | Open API access | Critical | 6 | Pass | Public MIT implementation and integration guide; no paid API access required for this interface. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/LICENSE)) |
| C5 | Control-accessible result retrieval | Critical | 3 | Fail | API retrieves results by run ID; minimum execution-bound instrument identity and version metadata not established. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C6 | Runtime self-description | Important | 2 | Partial | Runtime introspection and preset list documented; complete module-scoped capability coverage not established. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C7 | Observable command and property state | Important | 2 | Partial | Observable progress and run lookup documented; concurrent response bounds not established. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C8 | Reference client implementation | Important | 2 | Partial | Public reference client and worked offline example; no independent station validation in this review. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C9 | Concurrent-access discipline | Important | 2 | Partial | Busy and conflicting requests distinguished; full ownership and lock lifecycle not established. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C10 | Machine-readable device and readiness state | Important | 2 | Partial | Machine-readable connection and per-run state; global readiness and recovery transitions not established. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C11 | Result addressability and durability | Important | 2 | Partial | Results retrievable by run ID after client or service interruption with API still online; power-cycle and interrupted output recovery not established. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C12 | Instrument self-state | Important | 2 | Fail | Calibration, usage and qualification status not established through this interface. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C13 | Versioning discipline | Important | 2 | Partial | Features and releases are versioned; full deprecation and compatibility policy not verified. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C14 | Simulation or emulation mode | Important | 3 | Partial | Same API and protocol engine with mock hardware; configurable fault injection not established. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C15 | Control-loss observability and safe-state support | Important | 3 | Fail | Client disconnect behavior is documented, but a control-loss signal and validated physical safe-state behavior were not established. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C16 | Error recovery taxonomy | Important | 2 | Fail | Typed errors exist; machine-readable recovery taxonomy and physical-motion flags not established. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C17 | Conformance and certification | Important | 2 | Fail | No version-tied SiLA conformance report or certification verified; mock demo is not certification. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C18 | Operating-system independence | Important | 2 | Partial | OS-neutral headless client interface; full supported host and dependency windows not established. ([evidence](https://github.com/Ursa-Laboratories/CubOS/blob/v0.1.511/docs/sila.md)) |
| C19 | Automated load/unload | Cell-integration | 2 | N/A | Standalone evaluation; machine load/unload not evaluated. |
| C20 | Access and motion-readiness coordination | Cell-integration | 2 | N/A | Standalone evaluation; workcell access coordination not evaluated. |
| C21 | Safety-event participation | Cell-integration | 2 | N/A | Standalone evaluation; workcell safety-event integration not evaluated. |

