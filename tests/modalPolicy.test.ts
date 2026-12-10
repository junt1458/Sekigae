import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import { MODAL_SUPPORTED_ORIENTATIONS } from '../src/modalPolicy';

test('モーダルは左右横固定にも開いたDuoの縦横にも対応する', () => {
  assert.deepEqual(MODAL_SUPPORTED_ORIENTATIONS,
    ['portrait', 'portrait-upside-down', 'landscape-left', 'landscape-right']);
});

// Web rendering cannot reproduce UIKit's incompatible-orientation exception.
// Check the actual JSX props so forgetting to wire the native policy regresses
// on Node/CI rather than only when someone taps a button on an iPhone.
for (const filename of ['App.tsx', 'ResultExport.tsx']) {
  test(`${filename} のすべてのModalにネイティブの対応方向を渡す`, () => {
    const source = ts.createSourceFile(filename,
      readFileSync(new URL(`../src/${filename}`, import.meta.url), 'utf8'),
      ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    let modals = 0;
    function visit(node: ts.Node) {
      if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
          node.tagName.getText(source) === 'Modal') {
        modals++;
        const attribute = node.attributes.properties.find(prop =>
          ts.isJsxAttribute(prop) && prop.name.getText(source) === 'supportedOrientations');
        assert.ok(attribute && ts.isJsxAttribute(attribute) && attribute.initializer &&
          ts.isJsxExpression(attribute.initializer) &&
          attribute.initializer.expression?.getText(source) === 'MODAL_SUPPORTED_ORIENTATIONS',
        'Modal must explicitly use the shared orientation policy');
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
    assert.ok(modals > 0);
  });
}
