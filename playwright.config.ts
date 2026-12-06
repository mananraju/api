import { defineConfig } from '@playwright/test';
import { environment } from './config/environment';

// Log API calls automatically when a specific file/folder/test name is requested on the command line.
// LOG_API=true|false (env or .env) overrides this. Workers inherit the value set here.
const VALUE_FLAGS = new Set(['-g', '--grep', '--grep-invert', '--reporter', '-j', '--workers', '--project', '--retries', '--repeat-each']);

function isFocusedRun(): boolean {
  const args = process.argv.slice(2).filter((arg) => arg !== 'test');
  return args.some((arg, index) => {
    const previous = args[index - 1] ?? '';
    if (arg === '-g' || arg === '--grep') return !(args[index + 1] ?? '').startsWith('@');
    if (arg.startsWith('-') || VALUE_FLAGS.has(previous)) return false;
    return arg !== 'tests' && arg !== './tests';
  });
}

process.env.LOG_API ??= String(isFocusedRun());

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // One retry absorbs rare hiccups on the shared demo API; Playwright still reports such tests as "flaky".
  retries: 1,
  // The public demo API is shared and slow to respond under load, so keep concurrency modest.
  workers: process.env.CI ? 2 : 4,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: environment.baseUrl,
    extraHTTPHeaders: { Accept: 'application/json' },
    trace: 'retain-on-failure',
  },
});
