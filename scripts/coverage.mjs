import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeScriptCovs } from '@bcoe/v8-coverage';
import { createCoverageMap } from '@vitest/istanbul-lib-coverage';
import { createAsync, createContext } from '@vitest/istanbul-lib-report';
import convert from 'ast-v8-to-istanbul';
import { parseAstAsync } from 'vitest/node';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const combined = createCoverageMap(read('coverage/unit.json'));
const browser = createCoverageMap({});
const htmlPath = resolve('index.html');
// Chromium normalizes line endings when parsing inline scripts.
const html = readFileSync(htmlPath, 'utf8').replaceAll('\r\n', '\n');
const groups = new Map();

for (const file of globSync('test-results/*/browser-coverage.json')) {
  for (const entry of read(file)) {
    const path = fileURLToPath(entry.url);
    if (path !== htmlPath && !combined.files().includes(path)) continue;
    const source = entry.source;
    const offset = path === htmlPath ? html.indexOf(source) : 0;
    if (offset < 0 || (path === htmlPath && html.lastIndexOf(source) !== offset)) {
      throw new Error('Cannot uniquely locate inline script in index.html');
    }
    const key = path + ':' + offset;
    if (!groups.has(key)) groups.set(key, {path, offset, source, scripts: []});
    groups.get(key).scripts.push(entry);
  }
}

// Merge repeated navigations and test contexts before converting each script once.
// Use the same AST converter as Vitest so matching statements share one denominator.
for (const {path, offset, source, scripts} of groups.values()) {
  const coverage = mergeScriptCovs(scripts);
  coverage.url = pathToFileURL(path).href;
  // Blank the preceding markup but keep its line and column positions. V8 offsets
  // start at the script body, so subtract the prefix when looking up hit counts.
  const code = html.slice(0, offset).replace(/[^\n]/g, ' ') + source;
  const ast = await parseAstAsync(code);
  browser.merge(await convert({ast, code, coverage, wrapperLength: -offset}));
}

if (!browser.files().includes(htmlPath)) throw new Error('Missing browser coverage for index.html');
combined.merge(browser);
const context = createContext({dir: resolve('coverage'), coverageMap: combined});
for (const name of ['text', 'html', 'json-summary']) {
  const report = await createAsync(name, {projectRoot: process.cwd()});
  report.execute(context);
}
