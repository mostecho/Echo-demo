import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import ts from 'typescript';

export function parse(file, text) {
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const error = src.parseDiagnostics[0];
  if (error)
    throw Error(
      `${file} 第 ${src.getLineAndCharacterOfPosition(error.start).line + 1} 行有语法错误，请先修复。`,
    );
  return src;
}

function unwrap(node) {
  while (
    node &&
    (ts.isAsExpression(node) || ts.isParenthesizedExpression(node) || ts.isSatisfiesExpression(node))
  ) {
    node = node.expression;
  }
  return node;
}

// The editor, setup CLI and build all read the same object literals without executing TS.
export function configValue(src, blockName, keyPath) {
  const block = src.statements
    .filter(ts.isVariableStatement)
    .flatMap((s) => [...s.declarationList.declarations])
    .find((d) => d.name.getText(src) === blockName);
  let node = unwrap(block?.initializer);
  if (keyPath === '') return node;
  for (const key of keyPath.split('.')) {
    if (!node || !ts.isObjectLiteralExpression(node)) return;
    const props = node.properties.filter((p) => ts.isPropertyAssignment(p) && p.name.text === key);
    if (props.length !== 1) return;
    // A later spread or computed key can override the literal at runtime.
    const later = node.properties.slice(node.properties.indexOf(props[0]) + 1);
    if (later.some((p) => ts.isSpreadAssignment(p) || (p.name && ts.isComputedPropertyName(p.name)))) return;
    node = unwrap(props[0].initializer);
  }
  return node;
}

export function sitemapEnabled(text) {
  const value = configValue(parse('src/config.ts', text), 'seoConfig', 'sitemap.enable');
  if (value?.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (value?.kind === ts.SyntaxKind.FalseKeyword) return false;
  throw new Error('请在 src/config.ts 中明确设置 seoConfig.sitemap.enable 为 true 或 false。');
}

// Stage all writes before replacing files. Restore earlier files on an ordinary write failure.
export function replaceConfig(root, old, next) {
  const prepared = [],
    written = [];
  function check(file) {
    if (fs.readFileSync(path.join(root, file), 'utf8') !== old.get(file))
      throw Error(file + ' 已在其他地方修改，请刷新。');
  }
  try {
    for (const [file, text] of next) {
      parse(file, text);
      const dest = path.join(root, file);
      const tmp = dest + '.' + randomUUID() + '.tmp';
      const backup = tmp + '.bak';
      prepared.push({ file, dest, tmp, backup });
      const opts = { flag: 'wx', mode: fs.statSync(dest).mode & 0o777 };
      fs.writeFileSync(tmp, text, opts);
      fs.writeFileSync(backup, old.get(file), opts);
    }
    for (const item of prepared) {
      check(item.file);
      fs.renameSync(item.tmp, item.dest);
      written.push(item);
    }
  } catch (error) {
    const failed = [];
    for (const item of written.reverse()) {
      try {
        fs.renameSync(item.backup, item.dest);
      } catch {
        failed.push(item.backup);
        item.keep = true;
      }
    }
    if (failed.length) throw Error('恢复失败，原文件保存在 ' + failed.join('、'), { cause: error });
    throw error;
  } finally {
    for (const item of prepared) {
      fs.rmSync(item.tmp, { force: true });
      if (!item.keep) fs.rmSync(item.backup, { force: true });
    }
  }
}
