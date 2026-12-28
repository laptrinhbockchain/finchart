# Tasks

## 1. Set up the npm web workspace

- [x] 1.1 Configure the existing root npm project as a workspace for `apps/web`, add the required React, TypeScript, Vite, and Vitest dependencies, and update the existing lockfile; verify `npm install` succeeds under Node.js 24.
- [x] 1.2 Add root npm scripts for development, build, test, and TypeScript checking, and configure the web workspace entry points; verify the scripts resolve to the `apps/web` project.

## 2. Build and verify the initial page

- [x] 2.1 Implement the simple FinChart home page under `apps/web` without data, auth, or persistence integrations, and add a focused Vitest unit test; verify the test asserts the FinChart page content.
- [x] 2.2 Document the Node.js 24 prerequisite and npm commands in the project README; verify each documented command matches a root script.
- [x] 2.3 Run the complete acceptance checks under Node.js 24: `npm install`, `npm run dev` with a browser check of the home page, `npm run build`, `npm test`, and the TypeScript check; record each result and any environment limitation.
