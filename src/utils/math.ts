/**
 * Safe, deterministic recursive-descent arithmetic evaluator.
 * - Never uses eval() or Function().
 * - Never assumes or adds currency symbols.
 * - Defers to AI whenever the user explicitly mentions a currency or asks for a table/explanation.
 */

const CURRENCY_REGEX =
  /([$₹€£¥₩₽₱₺₫฿₪]|(?:\b(?:usd|inr|eur|gbp|jpy|cad|aud|cny|aed|sar|sgd|chf|rs\.?|rupees?|dollars?|euros?|pounds?|yen|dirhams?|currency|exchange\s+rate|convert)\b))/i;

const EXPLANATION_OR_TABLE_REGEX =
  /\b(explain|step\s+by\s+step|steps|show\s+work|how\s+to|why|table|sheet|spreadsheet|csv|excel|chart|graph)\b/i;

export function hasExplicitCurrency(raw: string): boolean {
  return CURRENCY_REGEX.test(raw);
}

class ExpressionParser {
  private pos = 0;

  constructor(private readonly input: string) {}

  parse(): number | null {
    const result = this.parseAddSub();
    this.skipSpaces();
    if (result === null || this.pos !== this.input.length || !Number.isFinite(result)) {
      return null;
    }
    return result;
  }

  private skipSpaces() {
    while (this.pos < this.input.length && this.input[this.pos] === ' ') {
      this.pos += 1;
    }
  }

  private parseAddSub(): number | null {
    let left = this.parseMulDiv();
    if (left === null) return null;

    while (true) {
      this.skipSpaces();
      const ch = this.input[this.pos];
      if (ch === '+' || ch === '-') {
        this.pos += 1;
        const right = this.parseMulDiv();
        if (right === null) return null;
        left = ch === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  private parseMulDiv(): number | null {
    let left = this.parsePower();
    if (left === null) return null;

    while (true) {
      this.skipSpaces();
      const ch = this.input[this.pos];
      if (ch === '*' || ch === '/' || ch === '%') {
        this.pos += 1;
        const right = this.parsePower();
        if (right === null) return null;
        if (ch === '*') {
          left *= right;
        } else if (ch === '/') {
          if (right === 0) return null;
          left /= right;
        } else {
          if (right === 0) return null;
          left %= right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  private parsePower(): number | null {
    let base = this.parseUnary();
    if (base === null) return null;

    this.skipSpaces();
    if (this.input[this.pos] === '^') {
      this.pos += 1;
      const exp = this.parsePower();
      if (exp === null) return null;
      base = Math.pow(base, exp);
    }
    return base;
  }

  private parseUnary(): number | null {
    this.skipSpaces();
    const ch = this.input[this.pos];
    if (ch === '+') {
      this.pos += 1;
      return this.parseUnary();
    }
    if (ch === '-') {
      this.pos += 1;
      const val = this.parseUnary();
      return val === null ? null : -val;
    }
    return this.parsePrimary();
  }

  private parsePrimary(): number | null {
    this.skipSpaces();
    const ch = this.input[this.pos];
    if (ch === '(') {
      this.pos += 1;
      const inner = this.parseAddSub();
      this.skipSpaces();
      if (inner === null || this.input[this.pos] !== ')') return null;
      this.pos += 1;
      return inner;
    }
    return this.parseNumber();
  }

  private parseNumber(): number | null {
    this.skipSpaces();
    const start = this.pos;
    let seenDot = false;
    let seenDigit = false;

    while (this.pos < this.input.length) {
      const ch = this.input[this.pos];
      if (ch >= '0' && ch <= '9') {
        seenDigit = true;
        this.pos += 1;
      } else if (ch === '.' && !seenDot) {
        seenDot = true;
        this.pos += 1;
      } else {
        break;
      }
    }

    if (!seenDigit) return null;
    const rawNum = this.input.slice(start, this.pos);
    const num = Number(rawNum);
    return Number.isFinite(num) ? num : null;
  }
}

function formatPlainNumber(value: number): string {
  if (Object.is(value, -0)) return '0';
  if (Number.isInteger(value) && Math.abs(value) < Number.MAX_SAFE_INTEGER) {
    return value.toString();
  }
  const abs = Math.abs(value);
  if (abs >= 1e15 || (abs > 0 && abs < 1e-8)) {
    return value.toPrecision(12).replace(/\.?0+(e[+-]?\d+)$/i, '$1');
  }
  // Eliminate classic IEEE-754 trailing dust like 478876454.19057298
  const fixed = value.toFixed(10).replace(/\.?0+$/, '');
  return fixed === '-0' ? '0' : fixed;
}

/**
 * Evaluates a plain math expression without currency assumptions.
 * Returns the plain numeric string (e.g. "478876454.19057298") or null if not pure math.
 */
export function evaluatePlainMath(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (CURRENCY_REGEX.test(trimmed) || EXPLANATION_OR_TABLE_REGEX.test(trimmed)) {
    return null;
  }

  // Handle "what is 25% of 400" / "25% of 400"
  const pctMatch = trimmed.match(
    /^(?:(?:what\s+is|calculate|compute|find|solve|eval(?:uate)?)\s+)?([+-]?\d+(?:,\d{3})*(?:\.\d+)?)\s*%\s+of\s+([+-]?\d+(?:,\d{3})*(?:\.\d+)?)[?=.\s]*$/i,
  );
  if (pctMatch?.[1] && pctMatch[2]) {
    const pct = Number(pctMatch[1].replace(/,/g, ''));
    const base = Number(pctMatch[2].replace(/,/g, ''));
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      return formatPlainNumber((pct / 100) * base);
    }
  }

  // Strip optional math lead-ins and trailing "=" or "?"
  let expr = trimmed
    .replace(/^(?:what(?:'s|\s+is)|calculate|compute|solve|eval(?:uate)?|calc)\s+/i, '')
    .replace(/[?=.\s]+$/, '')
    .trim();

  // Normalize visual math operators
  expr = expr
    .replace(/,/g, '')
    .replace(/[×xX](?=\s*[\d(])/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/\s+/g, ' ');

  // Must strictly contain digits, operators, parentheses, decimals, and spaces
  if (!/^[0-9+\-*/%^(). ]+$/.test(expr)) return null;
  // Must contain at least one arithmetic operator so bare phone numbers / dates aren't misread
  if (!/[+\-*/%^]/.test(expr)) return null;
  // Require at least two numbers (or a power/parenthesized expr)
  const numTokens = expr.match(/\d+(?:\.\d+)?/g);
  if (!numTokens || numTokens.length < 2) return null;

  // Reject bare phone-like or date-like patterns with only hyphens (e.g. "2026-12-22" or "98765-43210")
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(expr.trim())) return null;

  // Guard against accidental huge exponents
  if (/\^\s*\d{4,}/.test(expr)) return null;

  const parser = new ExpressionParser(expr);
  const value = parser.parse();
  if (value === null || !Number.isFinite(value)) return null;

  return formatPlainNumber(value);
}
