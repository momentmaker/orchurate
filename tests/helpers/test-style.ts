const REGEX_PRECEDERS = '(,=:[!&|?{};+-*%<>~^';
const REGEX_KEYWORDS = /(?:^|[^\w$.])(?:return|typeof|case|in|of|delete|void|throw|instanceof|new|yield|await|else|do)\s*$/;

function skipLineComment(source: string, from: number): number {
  const newline = source.indexOf('\n', from);
  return newline === -1 ? source.length : newline;
}

function skipBlockComment(source: string, from: number): number {
  const close = source.indexOf('*/', from + 2);
  return close === -1 ? source.length : close + 2;
}

function skipQuoted(source: string, from: number): number {
  const quote = source[from];
  for (let i = from + 1; i < source.length; i++) {
    if (source[i] === '\\') i += 1;
    else if (source[i] === quote) return i + 1;
  }
  return source.length;
}

function skipTemplate(source: string, from: number): number {
  for (let i = from + 1; i < source.length; i++) {
    if (source[i] === '\\') i += 1;
    else if (source[i] === '`') return i + 1;
    else if (source[i] === '$' && source[i + 1] === '{') i = matchClose(source, i + 1);
  }
  return source.length;
}

function skipRegex(source: string, from: number): number {
  let inClass = false;
  for (let i = from + 1; i < source.length; i++) {
    const c = source[i];
    if (c === '\\') i += 1;
    else if (c === '[') inClass = true;
    else if (c === ']') inClass = false;
    else if (c === '/' && !inClass) return i + 1;
    else if (c === '\n') return from + 1;
  }
  return source.length;
}

function previousCodeChar(source: string, from: number): string {
  for (let i = from - 1; i >= 0; i--) if (!/\s/.test(source[i])) return source[i];
  return '';
}

function skipNonCode(source: string, i: number): number {
  const c = source[i];
  if (c === '"' || c === "'") return skipQuoted(source, i);
  if (c === '`') return skipTemplate(source, i);
  if (c === '/' && source[i + 1] === '/') return skipLineComment(source, i);
  if (c === '/' && source[i + 1] === '*') return skipBlockComment(source, i);
  if (c === '/') {
    const before = previousCodeChar(source, i);
    if (before === '' || REGEX_PRECEDERS.includes(before) || REGEX_KEYWORDS.test(source.slice(Math.max(0, i - 16), i))) {
      return skipRegex(source, i);
    }
  }
  return i;
}

export function matchClose(source: string, open: number): number {
  const opening = source[open];
  const closing = opening === '(' ? ')' : opening === '[' ? ']' : '}';
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    const skipped = skipNonCode(source, i);
    if (skipped !== i) {
      i = skipped - 1;
      continue;
    }
    if (source[i] === opening) depth += 1;
    else if (source[i] === closing) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return source.length;
}

function lineOf(source: string, index: number): number {
  return source.slice(0, index).split('\n').length;
}

export function bodiesWithoutThen(source: string): string[] {
  const missing: string[] = [];
  const opener = /^\s*(?:it|test)(?:\.(?:skip|only|fixme|concurrent))*(\.each)?(?=[(`])/gm;
  let match: RegExpExecArray | null;
  while ((match = opener.exec(source)) !== null) {
    let open = match.index + match[0].length;
    if (match[1]) {
      const tableEnd = source[open] === '`' ? skipNonCode(source, open) : matchClose(source, open) + 1;
      open = source.indexOf('(', tableEnd);
    }
    const close = matchClose(source, open);
    const call = source.slice(open + 1, close);
    const conditional = /^\.(?:skip|fixme)/.test(match[0].trim().replace(/^(?:it|test)/, '')) && !/^\s*['"`]/.test(call);
    if (conditional) continue;
    const title = /^\s*(['"`])((?:\\.|(?!\1).)*)\1\s*(?=[,)]|$)/s.exec(call);
    if (!title) {
      throw new Error(`test title at line ${lineOf(source, open)} is not a plain string literal`);
    }
    const name = title[2];
    const afterTitle = open + 1 + title[0].length;
    const callback = /=>|\bfunction\b/.exec(source.slice(afterTitle, close));
    const brace = callback ? source.indexOf('{', afterTitle + callback.index) : -1;
    if (brace === -1 || brace > close) {
      missing.push(name);
      continue;
    }
    if (!hasThenComment(source, brace, matchClose(source, brace))) missing.push(name);
  }
  return missing;
}

function hasThenComment(source: string, from: number, to: number): boolean {
  for (let i = from; i < to; i++) {
    const skipped = skipNonCode(source, i);
    if (skipped === i) continue;
    if (source.startsWith('//', i) && /^\/\/ #then\b/.test(source.slice(i, skipped))) return true;
    i = skipped - 1;
  }
  return false;
}
