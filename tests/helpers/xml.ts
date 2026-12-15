const TAG = /<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>/g;
const BAD_CHAR = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/;
const BAD_AMP = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/;

export function xmlProblems(doc: string): string[] {
  const src = doc.replace(/<!--[\s\S]*?-->/g, '');
  const problems: string[] = [];
  if (BAD_CHAR.test(doc)) problems.push('contains a character XML does not allow');
  const stack: string[] = [];
  let roots = 0;
  let at = 0;
  for (const m of src.matchAll(TAG)) {
    const text = src.slice(at, m.index);
    if (text.includes('<') || BAD_AMP.test(text)) problems.push(`bad text before offset ${m.index}: ${text.slice(0, 40)}`);
    if (BAD_AMP.test(m[3])) problems.push(`bad attribute at offset ${m.index}`);
    const [, closing, name, , selfClosing] = m;
    if (closing) {
      const open = stack.pop();
      if (open !== name) problems.push(`</${name}> closes <${open ?? 'nothing'}>`);
    } else {
      if (stack.length === 0) roots += 1;
      if (!selfClosing) stack.push(name);
    }
    at = m.index + m[0].length;
  }
  const tail = src.slice(at);
  if (tail.includes('<') || BAD_AMP.test(tail)) problems.push('bad text after the last tag');
  if (stack.length > 0) problems.push(`unclosed: ${stack.join(', ')}`);
  if (roots !== 1) problems.push(`expected one root element, found ${roots}`);
  return problems;
}
