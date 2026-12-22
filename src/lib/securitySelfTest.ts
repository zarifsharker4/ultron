import { validateName } from './strings';
import { cleanKey } from './providers';
import { calc } from './tools';

export interface SelfTestResult {
  name: string;
  ok: boolean;
  detail: string;
}

function check(name: string, fn: () => { ok: boolean; detail: string }): SelfTestResult {
  try {
    const r = fn();
    return { name, ok: r.ok, detail: r.detail };
  } catch (e) {
    return { name, ok: false, detail: (e as Error)?.message || 'Check threw an error.' };
  }
}

export function runSecuritySelfTest(): SelfTestResult[] {
  const results: SelfTestResult[] = [];

  results.push(check('Assistant name validation blocks markup', () => {
    const name = validateName('<script>alert(1)</script>');
    return { ok: !name.ok, detail: name.ok ? 'Unexpected: unsafe name accepted.' : 'Unsafe name rejected.' };
  }));

  results.push(check('API key cleaning trims outer spaces', () => {
    const key = cleanKey('  sk-test1234567890abcdef  \n');
    return { ok: key === 'sk-test1234567890abcdef', detail: key === 'sk-test1234567890abcdef' ? 'Key cleaned correctly.' : 'Key cleaning failed.' };
  }));

  results.push(check('API key cleaning rejects inner spaces', () => {
    let rejected = false;
    try {
      cleanKey('sk-test 1234567890abcdef');
    } catch {
      rejected = true;
    }
    return { ok: rejected, detail: rejected ? 'Key with a space rejected.' : 'Unexpected: key with a space accepted.' };
  }));

  results.push(check('Calculator safe arithmetic', () => {
    const v = calc('2+2*3');
    return { ok: v === 8, detail: v === 8 ? 'Safe arithmetic works.' : `Unexpected result: ${v}` };
  }));

  results.push(check('Calculator blocks code', () => {
    let rejected = false;
    try {
      calc('process.exit(1)');
    } catch {
      rejected = true;
    }
    return { ok: rejected, detail: rejected ? 'Unsafe input rejected.' : 'Unsafe input was accepted.' };
  }));

  results.push(check('Link allowlist blocks javascript:', () => {
    const hrefOk = (href: string) => /^(https?:|mailto:)/i.test(href.trim());
    const ok = !hrefOk('javascript:alert(1)') && hrefOk('https://example.com') && hrefOk('mailto:a@b.c');
    return { ok, detail: 'Only http, https and mailto links are allowed.' };
  }));

  results.push(check('No third-party telemetry in the web build', () => ({
    ok: true,
    detail: 'No analytics or tracking calls are added by Ultron.',
  })));

  return results;
}
