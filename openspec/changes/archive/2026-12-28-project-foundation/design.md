# Design

## Context

The repository has a root npm manifest and lockfile with a Node.js `>=24` engine constraint, but no frontend source or build configuration. The architecture document proposes pnpm; this change follows the explicit npm requirement and limits the initial application to `apps/web`.

## Goals / Non-Goals

**Goals:**
- Keep one root npm install and expose consistent root commands for the web app.
- Make development, production build, unit test, and type-check flows independently runnable.

**Non-Goals:**
- Establish chart, market data, API service, or shared package architecture ahead of their feature changes.

## Decisions

- Use a root npm workspace containing `apps/web`, with dependencies recorded in the existing root `package.json` and `package-lock.json`. This keeps installation reproducible while allowing the app to live in its requested directory. A separate nested package and lockfile would fragment installation; pnpm would conflict with the explicit npm requirement.
- Use React, TypeScript, and Vite in the web workspace. Vite provides the development server and production build for the requested frontend with a small initial configuration.
- Configure Vitest alongside the Vite configuration and keep an initial unit test focused on the home page. This exercises the unit-test command without introducing unrelated test layers.
- Expose root npm scripts for development, build, test, and TypeScript checking, delegating to the web workspace. The type-check command will run separately from the bundler so acceptance can verify it directly.
- Keep the first page static and lightweight, with the FinChart identity and no provider or persistence dependencies.

## Risks / Trade-offs

- [The current environment may use a Node.js version older than 24] → Record Node.js 24 as the project runtime requirement and run acceptance commands under Node.js 24.
- [Vite can bundle successfully while TypeScript errors remain] → Keep a dedicated type-check script and include it in the documented verification commands.

## Migration Plan

No migration is needed. Install from the root npm lockfile, then run the root development, build, test, and type-check scripts. Rollback consists of removing the new workspace configuration and `apps/web` files and restoring the root manifest and lockfile.
