// Token lint rules: raw hex colours and raw px values are not allowed in files created by the visual-flex task.
const HEX = /#[0-9A-Fa-f]{3,8}\b/;
const PX = /(?<![\w.-])\d+(?:\.\d+)?px\b/;

/** Removes // and block comments (keeps line numbers) so prose in docs comments is never flagged. */
export const stripComments = (src) => {
  let out = '', i = 0, str = null;
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (str) { out += c; if (c === '\\') { out += n ?? ''; i += 2; continue; } if (c === str) str = null; i++; continue; }
    if (c === '"' || c === "'" || c === '`') { str = c; out += c; i++; continue; }
    if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && n === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') out += '\n'; i++; } i += 2; continue; }
    out += c; i++;
  }
  return out;
};

/** Violations of one file: [{file, line, message}]. A line containing `lint-allow` is skipped. `allowHex` files may define raw colours (token definitions). */
export const lintSource = (src, file, {allowHex = false, allowPx = false} = {}) => {
  const raw = src.split('\n');
  const out = [];
  stripComments(src).split('\n').forEach((line, i) => {
    if (raw[i].includes('lint-allow')) return;
    if (!allowHex && HEX.test(line)) out.push({file, line: i + 1, message: `raw hex colour \"${HEX.exec(line)[0]}\": use a theme token`});
    if (!allowPx && PX.test(line)) out.push({file, line: i + 1, message: `raw px value \"${PX.exec(line)[0]}\": use unit(theme) and theme tokens`});
  });
  return out;
};
