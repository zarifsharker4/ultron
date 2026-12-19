// Small local tools that work with no network and no API key.

/** Safe arithmetic evaluator (no eval): + - * / % ^ and parentheses. */
export function calc(expr: string): number {
  const s = expr.replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/\^/g, '^');
  if (!s) throw new Error('Put a math expression after /calc, e.g. /calc 12*8+4');
  if (!/^[0-9+\-*/%^().]+$/.test(s)) throw new Error('Only numbers and + - * / % ^ ( ) are allowed.');
  let i = 0;
  const peek = () => s[i];
  const num = (): number => {
    const start = i;
    while (i < s.length && /[0-9.]/.test(s[i])) i++;
    if (start === i) throw new Error('Expected a number.');
    const v = Number(s.slice(start, i));
    if (!Number.isFinite(v)) throw new Error('Bad number.');
    return v;
  };
  const factor = (): number => {
    if (peek() === '+') {
      i++;
      return factor();
    }
    if (peek() === '-') {
      i++;
      return -factor();
    }
    if (peek() === '(') {
      i++;
      const v = expression();
      if (peek() !== ')') throw new Error('Missing closing bracket.');
      i++;
      return v;
    }
    return num();
  };
  const power = (): number => {
    const base = factor();
    if (peek() === '^') {
      i++;
      return Math.pow(base, power());
    }
    return base;
  };
  const term = (): number => {
    let v = power();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = s[i++];
      const r = power();
      if ((op === '/' || op === '%') && r === 0) throw new Error('Cannot divide by zero.');
      v = op === '*' ? v * r : op === '/' ? v / r : v % r;
    }
    return v;
  };
  const expression = (): number => {
    let v = term();
    while (peek() === '+' || peek() === '-') {
      const op = s[i++];
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };
  const out = expression();
  if (i !== s.length) throw new Error('Could not read all of the expression.');
  if (!Number.isFinite(out)) throw new Error('Result is not a finite number.');
  return out;
}

export function nowText(): string {
  const d = new Date();
  return d.toLocaleString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
