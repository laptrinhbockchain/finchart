# Design

## Context

FinChart already has deterministic unit, mocked provider, and Playwright tests. The root scripts expose these checks separately. Public Spot market/history endpoints are reachable from this environment; SSI is intentionally blocked without verified credentials and entitlements.

## Goals / Non-Goals

**Goals:** Make the full local verification sequence reproducible, map acceptance IDs to evidence or a blocked manual check, measure a small stable browser fixture, and document setup and known constraints.

**Non-Goals:** Change product behavior, introduce a CI provider account, or claim fixture coverage proves live exchange or equity behavior.

## Decisions

- Keep individual scripts and add one `verify` script that runs unit tests, TypeScript checks, production build, then configured Playwright tests.
- Add browser smoke cases for keyboard focus, narrow layout, invalid backup error, chart cleanup, and a four-chart deterministic fixture.
- Record environment, fixture size, build bundle warning, actual public provider smoke results, and test-to-acceptance mapping in docs. Mark unavailable SSI qualification separately.
- Keep `.env` ignored and document shell loading of `.env.example`; do not add credentials or provider secrets.

## Risks / Trade-offs

- [Provider availability can change] → Treat live smoke evidence as a dated snapshot and keep deterministic adapter tests as the repeatable check.
- [Startup measurements vary with the host] → Record browser, OS, fixture size, measured run, and avoid claiming a universal performance budget.
