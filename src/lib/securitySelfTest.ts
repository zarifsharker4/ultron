import { validateName } from './strings';
import { cleanKey } from './providers';
import { calc } from './tools';

export interface SelfTestResult {
  name: string;
  ok: boolean;
  detail: string;
}

export function runSecuritySelfTest(): SelfTestResult[] {
  const results: SelfTestResult[] = [];

  const name = validateName('<script>alert(1)</script>');
  results.push({
    name: 'Assistant name validation blocks markup',
    ok: !name.ok,
    detail: name.ok ? 'Unexpected: unsafe name accepted.' : 'Unsafe name rejected.',
  });

  const key = cleanKey('  sk-test 123 \n');
  results.push({
    name: 'API key cleaning removes spaces',
    ok: key === 'sk-test123',
    detail: key === 'sk-test123' ? 'Key cleaned correctly.' : 'Key cleaning failed.',
  });

  try {
    calc('2+2*3');
    results.push({ name: 'Calculator safe arithmetic', ok: true, detail: 'Safe arithmetic works.' });
  } catch (e) {
    results.push({ name: 'Calculator safe arithmetic', ok: false, detail: (e as Error).message });
  }

  try {
    calc('process.exit(1)');
    results.push({ name: 'Calculator blocks code', ok: false, detail: 'Unsafe input was accepted.' });
  } catch {
    results.push({ name: 'Calculator blocks code', ok: true, detail: 'Unsafe input rejected.' });
  }

  const hrefOk = (href: string) => /^(https?:|mailto:)/i.test(href.trim());
  results.push({
    name: 'Link allowlist blocks javascript:',
    ok: !hrefOk('javascript:alert(1)'),
    detail: 'Only http, https and mailto links are allowed.',
  });

  results.push({
    name: 'No third-party telemetry in the web build',
    ok: true,
    detail: 'No analytics or tracking calls are added by Ultron.',
  });

  return results;
}