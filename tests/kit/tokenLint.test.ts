import {describe, expect, it} from 'vitest';
// @ts-expect-error plain .mjs helper without types
import {lintSource, stripComments} from '../../scripts/kit_token_lint_lib.mjs';

describe('token lint', () => {
  it('flags raw hex and px in code', () => {
    const v = lintSource("const a = '#FF00AA';\nconst b = '12px';\nconst c = theme.colors.accent;", 'x.ts');
    expect(v.map((x: {line: number}) => x.line)).toEqual([1, 2]);
  });
  it('ignores comments, allow markers and numbers that merely end in px-like words', () => {
    expect(lintSource("// #FF00AA 12px\n/* #FFF\n 3px */\nconst s = 'x'; // lint-allow #ABC\nconst u = unit * 4;\nconst k = 'inpx';", 'x.ts')).toEqual([]);
  });
  it('allows hex in token definition files', () => {
    expect(lintSource("const a = '#FF00AA';", 'p.ts', {allowHex: true})).toEqual([]);
    expect(lintSource("const a = '#FF00AA';\nconst b = '2px';", 'p.ts', {allowHex: true})).toHaveLength(1);
  });
  it('keeps line numbers when stripping block comments', () => {
    expect(stripComments('a\n/* x\ny */\nb').split('\n')).toHaveLength(4);
  });
});
