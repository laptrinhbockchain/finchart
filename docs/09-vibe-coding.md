# Vibe coding guide

## Assigning work

Assign one task at a time with clear acceptance criteria. The agent reads AGENTS.md, the relevant module documentation, and current code before editing. Afterward, run relevant tests and report results and remaining work.

## Example prompt

> Read README.md, AGENTS.md, and docs/05-charts.md. Implement visible time-range synchronization between two charts using sample data. Keep shared contracts in packages/domain. Add tests for feedback-loop prevention and mapping between different timeframes. Report the commands run and their results.

## Steps per iteration

1. Identify the task, expected files, and acceptance criteria.
2. Make a small change that follows the agreed TypeScript contracts.
3. Run relevant tests and fix failures within scope.
4. Review the diff for credentials and sensitive data.
5. Report results, limitations, and the next task.

## Handling blockers

If an API is inaccessible, record the error code and continue independent work using authorized fixtures. Do not claim live data works when only fixtures were tested. If the architecture changes, update the decision documentation before expanding the code.
