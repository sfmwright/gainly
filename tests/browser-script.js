import { readFileSync } from 'node:fs';

// Give scripts evaluated in jsdom their original URL for V8 coverage and stack traces.
export function browserScript(path) {
  const url = new URL('../' + path, import.meta.url);
  return readFileSync(url, 'utf8') + '\n//# sourceURL=' + url.href;
}
