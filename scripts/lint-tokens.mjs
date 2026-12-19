import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import ts from 'typescript';

// Use the CSS parser already shipped with Vite.
const require = createRequire(import.meta.url);
const postcss = createRequire(require.resolve('vite/package.json'))('postcss');
const root = fileURLToPath(new URL('../', import.meta.url));
const banned = /samplePoses|LauncherOverlay|launcherOpen|loadSampleFolder|builtin:\/\/sample/g;
const px = /(?:\d*\.)?\d+px\b/gi;
const hex = /#[\da-f]{3,8}\b/gi;
const colorFn = /\b(?:rgb|rgba|hsl|hsla)\s*\(/i;
const shellDimensions = new Set([32, 40, 46, 48, 240, 272, 300, 304, 424, 480, 720]);
const sizeProperty = /^(?:(?:min-|max-)?(?:width|height|inline-size|block-size)|grid-template-(?:rows|columns)|flex-basis)$/;
const inlineSize = /^(?:fontSize|lineHeight|(?:min|max)?(?:width|height)|(?:margin|padding|gap|rowGap|columnGap|inset|borderRadius|top|left|right|bottom).*)$/i;
// DESIGN.md §6 — Apple 2-layer material policy: Liquid Glass is a token, never a literal.
const glassMaterial = /^(?:none|var\(\s*--glass-blur-(?:regular|clear)\s*\))$/;
// DESIGN.md §5.2 — motion bans (UI never eases in, never animates `all`, never grows from nothing).
const easeIn = /(?<![-\w])ease-in(?![-\w])/i;
const scaleZero = /\bscale(?:X|Y|3d)?\(\s*0(?:\.0+)?\s*(?:[,)])/i;
const MAX_GLASS_BLUR = 28;

function motionErrors(prop, value, report) {
  if (/^transition(?:-property)?$/.test(prop) && /(?:^|[\s,])all(?:$|[\s,])/i.test(value)) report('transition: all is banned — list the properties');
  if (/^(?:transition|transition-timing-function|animation|animation-timing-function)$/.test(prop) && easeIn.test(value)) {
    report('ease-in is banned for UI motion — use var(--ease-out)');
  }
  if (/^(?:transform|scale)$/.test(prop) && (scaleZero.test(value) || (prop === 'scale' && /^0(?:\.0+)?$/.test(value.trim())))) {
    report('scale(0) is banned — enter from var(--pop-from-scale)');
  }
}

function cssErrors(file, source) {
  const issues = [];
  if (file.endsWith('app.css') && source.replace(/\r?\n$/, '').split(/\r?\n/).length > 950) {
    issues.push(file + ':951 app.css exceeds 950 lines');
  }
  postcss.parse(source, { from: file }).walkDecls(decl => {
    const { prop, value } = decl;
    const report = msg => issues.push(file + ':' + decl.source.start.line + ' ' + prop + ': ' + msg);
    const sizes = value.replace(/var\(\s*--[\w-]+/g, 'var(--token');
    for (const [literal] of sizes.matchAll(px)) {
      const n = Number.parseFloat(literal);
      if ([0, 1, 2].includes(n) || (sizeProperty.test(prop) && shellDimensions.has(n))) continue;
      report('use a size token for ' + literal);
    }
    for (const [literal] of value.matchAll(hex)) {
      const selector = decl.parent.selector || '';
      if (literal.toLowerCase() === '#e81123' && selector.split(',').every(s => /close/i.test(s) && /:hover\b/.test(s))) continue;
      report('use a color token for ' + literal);
    }
    if (colorFn.test(value)) report('use a color token');
    if (prop === 'font-weight' && /^(650|700|800)$/.test(value)) report('use a weight token');
    if (/^(?:-webkit-)?backdrop-filter$/.test(prop)) {
      if (!glassMaterial.test(value.trim())) report('use a glass material token: var(--glass-blur-regular) or var(--glass-blur-clear)');
    }
    if (/\blinear-gradient\s*\(/i.test(value)) report('legacy effect — declare gradients as tokens in tokens.css');
    motionErrors(prop, value, report);
    if (prop === 'z-index' && /^-?\d+$/.test(value)) report('use a layer token');
    if (prop === 'content' && /[가-힣ぁ-ヿ一-龥]/u.test(value)) report('translate text in the component');
  });
  return issues;
}

function styleErrors(file, source) {
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const issues = [];
  const declarations = new Map();
  function index(n) {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      declarations.set(n.name.text, n.initializer);
    }
    ts.forEachChild(n, index);
  }
  index(ast);
  function inspect(n, visited = new Set()) {
    if (!n || visited.has(n)) return;
    visited.add(n);
    if (ts.isIdentifier(n)) return inspect(declarations.get(n.text), visited);
    if (!ts.isObjectLiteralExpression(n)) {
      ts.forEachChild(n, child => inspect(child, visited));
      return;
    }
    for (const prop of n.properties) {
      if (ts.isSpreadAssignment(prop)) { inspect(prop.expression, visited); continue; }
      if (!ts.isPropertyAssignment(prop) && !ts.isShorthandPropertyAssignment(prop)) continue;
      const name = prop.name.getText(ast).replace(/^['"]|['"]$/g, '');
      const initial = ts.isPropertyAssignment(prop) ? prop.initializer : declarations.get(name);
      const seenValues = new Set();
      function check(v) {
        if (!v || seenValues.has(v)) return;
        seenValues.add(v);
        if (ts.isIdentifier(v)) { check(declarations.get(v.text)); return; }
        if (ts.isAsExpression(v) || ts.isSatisfiesExpression(v) || ts.isParenthesizedExpression(v)) {
          check(v.expression);
          return;
        }
        if (ts.isConditionalExpression(v)) { check(v.whenTrue); check(v.whenFalse); return; }
        const literal = ts.isStringLiteralLike(v) || ts.isTemplateExpression(v) || ts.isNumericLiteral(v) ||
          (ts.isPrefixUnaryExpression(v) && ts.isNumericLiteral(v.operand));
        if (!literal) return;
        const val = ts.isStringLiteralLike(v) ? v.text : v.getText(ast);
        const namedColor = /(?:color|background|fill|stroke)$/i.test(name) && /^[a-z]+$/i.test(val) &&
          !/^(?:transparent|currentcolor|inherit|none|unset)$/i.test(val);
        if (/\dpx\b/i.test(val) || /#[\da-f]{3,8}\b/i.test(val) || colorFn.test(val) || namedColor ||
          (inlineSize.test(name) && /^-?\d+(?:\.\d+)?$/.test(val) && Number(val) !== 0)) {
          issues.push(file + ':' + (ast.getLineAndCharacterOfPosition(v.getStart()).line + 1) + ' inline ' + name + ': ' + val);
        }
      }
      check(initial);
    }
  }
  function visit(n) {
    if (ts.isJsxAttribute(n) && n.name.getText(ast) === 'style' && n.initializer && ts.isJsxExpression(n.initializer)) {
      inspect(n.initializer.expression);
    }
    ts.forEachChild(n, visit);
  }
  visit(ast);
  return issues;
}

/** tokens.css is the one place raw values live — but its glass materials are bounded and must degrade for a11y. */
function tokenSheetErrors(file, source) {
  const issues = [];
  const tree = postcss.parse(source, { from: file });
  const glassTokens = new Set();
  tree.walkDecls(decl => {
    const report = msg => issues.push(file + ':' + decl.source.start.line + ' ' + decl.prop + ': ' + msg);
    if (/^--glass-blur-/.test(decl.prop)) glassTokens.add(decl.prop);
    for (const [, radius] of decl.value.matchAll(/\bblur\(\s*([\d.]+)px\s*\)/gi)) {
      if (Number(radius) > MAX_GLASS_BLUR) report('blur radius ' + radius + 'px exceeds the ' + MAX_GLASS_BLUR + 'px material cap');
    }
    if (/^(?:-webkit-)?backdrop-filter$/.test(decl.prop) && !glassMaterial.test(decl.value.trim())) {
      report('backdrop-filter must reference var(--glass-blur-regular|clear)');
    }
    motionErrors(decl.prop, decl.value, report);
  });
  for (const name of ['--glass-blur-regular', '--glass-blur-clear']) {
    if (!glassTokens.has(name)) issues.push(file + ':1 missing material token ' + name);
  }
  let reducedTransparency = false;
  tree.walkAtRules('media', rule => {
    if (!/prefers-reduced-transparency\s*:\s*reduce/i.test(rule.params)) return;
    rule.walkDecls(/^--glass-blur-/, decl => { if (decl.value.trim() === 'none') reducedTransparency = true; });
  });
  if (!reducedTransparency) {
    issues.push(file + ':1 needs @media (prefers-reduced-transparency: reduce) that sets --glass-blur-* to none');
  }
  return issues;
}

function checkFile(file, source) {
  const errors = [];
  for (const match of source.matchAll(banned)) {
    errors.push(file + ':' + source.slice(0, match.index).split('\n').length + ' legacy identifier ' + match[0]);
  }
  if (file.endsWith('.css') && path.basename(file) !== 'tokens.css') errors.push(...cssErrors(file, source));
  if (path.basename(file) === 'tokens.css') errors.push(...tokenSheetErrors(file, source));
  if (file.endsWith('.tsx')) errors.push(...styleErrors(file, source));
  return errors;
}

// Font guard: a family named in a --font* token must be shipped by an @font-face whose
// local url() resolves to a real file. This is the check that would have caught v3's
// silent Pretendard → Malgun Gothic fallback.
const fontSystemFamilies = new RegExp('^(?:' + [
  'segoe ui(?: variable (?:text|display))?', 'malgun gothic', 'yu gothic(?: ui)?', 'meiryo(?: ui)?', 'microsoft yahei(?: ui)?',
  'apple sd gothic neo', 'hiragino sans', 'pingfang sc', 'sf pro(?: text| display)?', '-apple-system', 'blinkmacsystemfont',
  'arial', 'helvetica(?: neue)?', 'tahoma', 'verdana', 'consolas', 'cascadia (?:code|mono)', 'menlo', 'monaco', 'courier new',
  'system-ui', 'ui-sans-serif', 'ui-monospace', 'sans-serif', 'serif', 'monospace', 'inherit',
].join('|') + ')$', 'i');
const unquote = s => s.trim().replace(/^['"]|['"]$/g, '');

function fontErrors(sheets, exists) {
  const issues = [];
  const shipped = new Set();
  const wanted = new Map();
  for (const { file, source } of sheets) {
    const tree = postcss.parse(source, { from: file });
    tree.walkAtRules('font-face', rule => {
      const line = file + ':' + rule.source.start.line;
      let family = '';
      const urls = [];
      rule.walkDecls(decl => {
        if (decl.prop === 'font-family') family = unquote(decl.value);
        if (decl.prop === 'src') for (const [, , u] of decl.value.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) urls.push(u);
      });
      if (!family) issues.push(line + ' @font-face without font-family');
      if (!urls.length) issues.push(line + ' @font-face ' + family + ' without url() source');
      const local = urls.filter(u => !/^(?:data:|https?:|\/\/)/i.test(u));
      if (urls.some(u => /^(?:https?:|\/\/)/i.test(u))) issues.push(line + ' @font-face ' + family + ' must be bundled offline, not fetched');
      const missing = local.filter(u => !exists(file, u.split(/[?#]/)[0]));
      for (const u of missing) issues.push(line + ' @font-face ' + family + ' source not found: ' + u);
      if (family && urls.length && !missing.length) shipped.add(family.toLowerCase());
    });
    tree.walkDecls(/^--font/, decl => {
      for (const name of decl.value.split(',').map(unquote)) {
        if (name && !name.startsWith('var(') && !fontSystemFamilies.test(name) && !wanted.has(name.toLowerCase())) {
          wanted.set(name.toLowerCase(), file + ':' + decl.source.start.line + ' ' + decl.prop);
        }
      }
    });
  }
  for (const [family, where] of wanted) {
    if (!shipped.has(family)) issues.push(where + ': font "' + family + '" is never shipped by a local @font-face');
  }
  return issues;
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(file) : [file];
  });
}

if (process.argv.includes('--self-test')) {
  for (const [file, sample] of [
    ['app.css', '.x { gap: 7px }'], ['app.css', '.x { color: #123456 }'],
    ['app.css', '.x { color: rgba(0,0,0,.5) }'], ['app.css', '.x { z-index: 5 }'],
    ['app.css', '.x { width: calc(var(--sp) + 9px) }'],
    ['app.css', '\n'.repeat(950) + '.x{}'], ['app.tsx', '<p style={{fontSize: 13}}/>'],
    ['app.tsx', 'const s = {color: "#fff"}; const p = <p style={s}/>;'],
    ['app.ts', 'const x = "builtin://sample/a"'],
  ]) assert.ok(checkFile(file, sample).length, 'accepted invalid input: ' + sample.trim());
  assert.deepEqual(checkFile('app.css', '@media(width < 879px){.x{gap:var(--sp);height:40px;width:calc(100% - var(--sp));border:1px solid var(--line)}}'), []);
  // v4: bundled Pretendard @font-face and tokenized footer/selection shadows are legal in component CSS…
  const face = "@font-face{font-family:'Pretendard';src:url('../assets/fonts/PretendardVariable.woff2') format('woff2-variations');" +
    'font-weight:400 700;font-style:normal;font-display:block}';
  assert.deepEqual(checkFile('app.css', face + '.sb-footer{box-shadow:var(--shadow-footer);border-top:1px solid var(--line-strong)}' +
    ".seg-item[aria-checked='true']{box-shadow:var(--shadow-selected)}.num{font-feature-settings:'tnum','ss06';letter-spacing:-0.005em}"), []);
  // …but raw shadow geometry/colors outside tokens.css still are not.
  for (const sample of ['.sb-footer{box-shadow:0 -8px 12px -8px var(--shadow-c)}', '.seg{box-shadow:0 0 0 1px var(--line),0 1px 2px rgba(0,0,0,.24)}',
    '.tag{backdrop-filter:blur(8px)}', '.sb-scroll{mask-image:linear-gradient(black,transparent)}']) {
    assert.ok(checkFile('app.css', sample).length, 'accepted invalid input: ' + sample);
  }
  const fontTokens = ":root{--font:'Pretendard','Malgun Gothic','Segoe UI Variable Text',sans-serif;--font-num:'Pretendard',system-ui}";
  // v5 material policy: semantic Liquid Glass tokens + specular highlight are legal in component CSS…
  assert.deepEqual(checkFile('app.css', '.ribbon{background:var(--glass-regular-bg);-webkit-backdrop-filter:var(--glass-blur-regular);' +
    'backdrop-filter:var(--glass-blur-regular);border-bottom:1px solid var(--glass-border);box-shadow:inset 0 1px 0 var(--glass-highlight),var(--glass-shadow)}' +
    '.pill{backdrop-filter:var(--glass-blur-clear)}.reduce{backdrop-filter:none}.range{background:var(--range-fill)}' +
    '.pop{transition:opacity var(--dur-pop) var(--ease-out),transform var(--dur-pop) var(--ease-in-out);transform:scale(var(--pop-from-scale))}'), []);
  // …but hand-rolled blur, foreign tokens and banned motion are not.
  for (const sample of ['.x{backdrop-filter:var(--my-blur)}', '.x{-webkit-backdrop-filter:blur(20px) saturate(180%)}',
    '.x{transition:all 200ms}', '.x{transition:opacity 200ms ease-in}', '.x{animation:fade 1s ease-in forwards}',
    '.x{transform:scale(0)}', '.x{transform:translateY(2px) scale(0, 0)}']) {
    assert.ok(checkFile('app.css', sample).length, 'accepted invalid input: ' + sample);
  }
  const goodTokens = ':root{--glass-blur-regular:blur(24px) saturate(160%);--glass-blur-clear:blur(14px)}' +
    '@media (prefers-reduced-transparency: reduce){:root{--glass-blur-regular:none;--glass-blur-clear:none}}';
  assert.deepEqual(checkFile('src/styles/tokens.css', goodTokens), []);
  assert.match(checkFile('src/styles/tokens.css', goodTokens.replace('blur(24px)', 'blur(40px)')).join(), /material cap/);
  assert.match(checkFile('src/styles/tokens.css', goodTokens.replace(/@media[\s\S]*$/, '')).join(), /prefers-reduced-transparency/);
  assert.match(checkFile('src/styles/tokens.css', ':root{--glass-blur-regular:blur(2px)}').join(), /--glass-blur-clear/);
  const yes = () => true, no = () => false;
  assert.deepEqual(fontErrors([{ file: 'src/styles/tokens.css', source: fontTokens + face }], yes), []);
  assert.deepEqual(fontErrors([{ file: 'src/styles/tokens.css', source: fontTokens }, { file: 'src/styles/fonts.css', source: face }], yes), []);
  assert.match(fontErrors([{ file: 'src/styles/tokens.css', source: fontTokens }], yes).join(), /"pretendard" is never shipped/);
  assert.match(fontErrors([{ file: 'src/styles/tokens.css', source: fontTokens + face }], no).join(), /source not found/);
  assert.match(fontErrors([{ file: 'a.css', source: "@font-face{font-family:X;src:url(https://cdn.example/x.woff2)}" }], yes).join(), /bundled offline/);
  console.log('Token guard self-test passed.');
} else {
  fs.accessSync(path.join(root, 'src/styles/app.css'));
  const errors = walk(path.join(root, 'src')).filter(f => /\.(?:tsx?|css)$/.test(f))
    .flatMap(f => checkFile(path.relative(root, f), fs.readFileSync(f, 'utf8')));
  const sheets = walk(path.join(root, 'src')).filter(f => f.endsWith('.css'))
    .map(f => ({ file: path.relative(root, f), source: fs.readFileSync(f, 'utf8') }));
  const html = path.join(root, 'index.html');
  if (fs.existsSync(html)) {
    for (const [, css] of fs.readFileSync(html, 'utf8').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) sheets.push({ file: 'index.html', source: css });
  }
  errors.push(...fontErrors(sheets, (file, url) => fs.existsSync(url.startsWith('/')
    ? path.join(root, url.replace(/^\/+/, '')) : path.resolve(root, path.dirname(file), url))));
  for (const error of errors) console.error(error);
  console.log('Token guard violations: ' + errors.length);
  process.exitCode = errors.length ? 1 : 0;
}
