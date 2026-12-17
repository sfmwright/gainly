# Gainly testing

- Add permanent automated regression coverage for every applicable feature and bug fix. For a bug, reproduce it with a failing test first where feasible.
- Use Vitest for application logic such as music theory, timing and sequencing. Exercise production code and assert observable results. Avoid duplicating the implementation in tests.
- Use Playwright for browser interactions, rendering, persistence and Web Audio integration. Keep browser regression tests in `e2e/`. Each test runs in an isolated profile against the local `index.html`.
- Install development dependencies with `pnpm install --frozen-lockfile`. Run `pnpm test:all` before submitting changes. Use `pnpm test` for Vitest alone. Use `pnpm test:watch` during development.
- Report checks and results in the pull request, including any skipped checks and why. If a change cannot reasonably be automated, document repeatable manual verification steps.
- Keep the app usable by opening `index.html` directly. Test tooling must stay development-only.

## Coverage and continuous integration

- Use Node.js 24 and the pnpm version specified in `package.json`. Run `pnpm test:coverage` to run both suites, merge their V8 data and check minimums. Open `coverage/index.html` for line-by-line results or read `coverage/coverage-summary.json` for totals.
- Coverage includes `practice.js`, JavaScript under `assets/` and inline scripts in `index.html`. Use `tests/browser-script.js` for jsdom scripts and the shared `e2e/gainly.mjs` fixture for browser tests. Keep the original URLs so both suites map to the same files.
- GitHub Actions runs Vitest and Playwright on pull requests and pushes to `master`. The Combined coverage job checks the merged report and uploads `gainly-coverage` for 14 days. Browser failures upload `gainly-browser-failures` with screenshots and traces.
- Minimums in `scripts/check-coverage.mjs` are 75% lines, 59% branches, 70% statements and 73% functions. Music theory requires 100% on all four metrics. Raise the minimums as coverage improves toward 80% lines and 70% branches.

## Browser checks

- Windows uses installed Microsoft Edge. On other systems install Chromium once with `pnpm exec playwright install chromium`. Repeat the install after Playwright upgrades.
- Run `pnpm test:e2e` for Playwright alone or `pnpm test:e2e --headed` to watch the browser. Open the last HTML report with `pnpm exec playwright show-report`.
- Keep fixtures synthetic. Web Audio scheduling checks do not assess sound quality or physical microphone input.
