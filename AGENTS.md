# Gainly testing

- Add permanent automated regression coverage for every applicable feature and bug fix. For a bug, reproduce it with a failing test first where feasible.
- Use Vitest for application logic such as music theory, timing and sequencing. Exercise production code and assert observable results. Avoid duplicating the implementation in tests.
- Use Playwright for browser interactions, rendering, persistence and Web Audio integration. Keep browser regression tests in `e2e/`. Each test runs in an isolated profile against the local `index.html`.
- Install development dependencies with `pnpm install --frozen-lockfile`. Run `pnpm test:all` before submitting changes. Use `pnpm test` for Vitest alone. Use `pnpm test:watch` during development.
- Report checks and results in the pull request, including any skipped checks and why. If a change cannot reasonably be automated, document repeatable manual verification steps.
- Keep the app usable by opening `index.html` directly. Test tooling must stay development-only.

## Coverage and continuous integration

- Use Node.js 24 and the pnpm version specified in `package.json`. Run `pnpm test:coverage` to run the suite and generate the V8 report. Open `coverage/index.html` for line-by-line results.
- Coverage includes `practice.js` and JavaScript under `assets/`, including untested files. Inline scripts in `index.html` are outside the report. Keep browser scripts loaded by jsdom identifiable using `tests/browser-script.js`.
- GitHub Actions runs the suite on pull requests and pushes to `master`. Playwright runs as a separate Chromium job and uploads the `gainly-browser-failures` report with screenshots and traces on test failure. The Vitest job summary lists coverage metrics. Download and extract the `gainly-coverage` artifact for the full report. Coverage is informational, with no minimum percentage enforced.

## Browser checks

- Windows uses installed Microsoft Edge. On other systems install Chromium once with `pnpm exec playwright install chromium`. Repeat the install after Playwright upgrades.
- Run `pnpm test:e2e` for Playwright alone or `pnpm test:e2e --headed` to watch the browser. Open the last HTML report with `pnpm exec playwright show-report`.
- Keep fixtures synthetic. Web Audio scheduling checks do not assess sound quality or physical microphone input.
