import { browserScript } from './browser-script.js';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { afterEach, beforeEach, vi } from 'vitest';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

// Load the real controls and only the feature scripts under test.
export function usePracticePage(...features) {
  const scripts = ['storage', ...features].map(name =>
    browserScript('assets/' + name + '.js'));
  let win;
  const errors = [];
  const $ = selector => win.document.querySelector(selector);
  const all = selector => Array.from(win.document.querySelectorAll(selector));
  function set(selector, value, event = 'change') {
    const input = $(selector);
    input.value = value;
    input.dispatchEvent(new win.Event(event, {bubbles: true}));
  }

  beforeEach(() => {
    vi.useFakeTimers();
    win = new JSDOM(html, {url: 'https://gainly.test/', runScripts: 'outside-only', pretendToBeVisual: true}).window;
    for (const key of ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout']) {
      win[key] = globalThis[key];
    }
    // jsdom does not implement native dialog methods.
    win.HTMLDialogElement.prototype.close ??= function() { this.open = false; };
    win.HTMLDialogElement.prototype.showModal ??= function() { this.open = true; };
    win.performance.now = () => performance.now();
    win.addEventListener('error', event => {
      errors.push(event.error);
      event.preventDefault();
    });
    for (const script of scripts) win.eval(script);
  });

  afterEach(() => {
    win.close();
    vi.useRealTimers();
    if (errors.length) throw errors.splice(0)[0];
  });

  return {get window() { return win; }, $, all, set};
}
