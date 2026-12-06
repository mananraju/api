import type { APIRequestContext, APIResponse } from '@playwright/test';

interface LoggedOptions {
  data?: unknown;
  headers?: Record<string, string>;
}

type RequestMethod = (url: string, options?: LoggedOptions) => Promise<APIResponse>;

const LOGGED_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head']);
const MAX_BODY_CHARS = 800;

export function isApiLoggingEnabled(): boolean {
  return process.env.LOG_API === 'true';
}

function maskHeaders(headers: Record<string, string>): Record<string, string> {
  const masked: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    const lower = name.toLowerCase();
    if (lower === 'cookie') masked[name] = value.replace(/token=[^;]*/g, 'token=***');
    else if (lower === 'authorization') masked[name] = value.replace(/^(\w+)\s.*/, '$1 ***');
    else masked[name] = value;
  }
  return masked;
}

function indent(text: string): string {
  return text
    .split('\n')
    .map((line) => `    ${line}`)
    .join('\n');
}

function truncate(text: string): string {
  return text.length > MAX_BODY_CHARS ? `${text.slice(0, MAX_BODY_CHARS)}\n... (${text.length - MAX_BODY_CHARS} more characters)` : text;
}

// Credentials and tokens must never reach the terminal.
function redact(text: string): string {
  return text.replace(/("(?:password|token)"\s*:\s*)"[^"]*"/g, '$1"***"');
}

function formatBody(raw: string, contentType: string): string {
  if (contentType.includes('application/json')) {
    try {
      return truncate(JSON.stringify(JSON.parse(raw), null, 2));
    } catch {
      // fall through to the raw text
    }
  }
  return truncate(raw);
}

async function logCall(method: string, options: LoggedOptions | undefined, response: APIResponse): Promise<void> {
  const url = new URL(response.url());
  const lines = [`\n→ ${method.toUpperCase()} ${url.pathname}${url.search}`];

  const headers = options?.headers ? maskHeaders(options.headers) : {};
  if (Object.keys(headers).length > 0) lines.push(`  request headers: ${JSON.stringify(headers)}`);
  if (options?.data !== undefined) {
    const body = typeof options.data === 'string' ? options.data : JSON.stringify(options.data, null, 2);
    lines.push('  request body:', indent(truncate(redact(body))));
  }

  lines.push(`← ${response.status()} ${response.statusText()}  (${response.headers()['content-type'] ?? 'no content-type'})`);
  const text = await response.text();
  if (text) lines.push('  response body:', indent(formatBody(redact(text), response.headers()['content-type'] ?? '')));

  // One console call per request keeps output readable when tests run in parallel.
  console.log(lines.join('\n'));
}

/** Wraps an APIRequestContext so every call is printed to the terminal. Tokens are masked. */
export function withApiLogging(request: APIRequestContext): APIRequestContext {
  return new Proxy(request, {
    get(target, property) {
      const value: unknown = Reflect.get(target, property, target);
      if (typeof value !== 'function') return value;
      if (typeof property === 'string' && LOGGED_METHODS.has(property)) {
        return async (url: string, options?: LoggedOptions) => {
          const response = await (value as RequestMethod).call(target, url, options);
          await logCall(property, options, response);
          return response;
        };
      }
      return value.bind(target);
    },
  });
}
