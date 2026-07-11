const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const vm = require('node:vm');

const repoRoot = path.resolve('.');
const helperPath = path.join(
  repoRoot,
  'components/ui-v2/input/checkbox-input/checkbox-input-utils.ts',
);

const source = fs.readFileSync(helperPath, 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
});

const sandbox = {
  exports: {},
  module: { exports: {} },
  require,
};
sandbox.module.exports = sandbox.exports;
vm.runInNewContext(compiled.outputText, sandbox, { filename: helperPath });

const { getNextCheckboxValue, getNextSelectedValues, isCheckboxValueSelected } =
  sandbox.module.exports;

function normalize(value) {
  return JSON.parse(JSON.stringify(value));
}

assert.equal(getNextCheckboxValue(false), true);
assert.equal(getNextCheckboxValue(true), false);
assert.deepEqual(normalize(getNextSelectedValues(['grow'], 'borrow')), [
  'grow',
  'borrow',
]);
assert.deepEqual(normalize(getNextSelectedValues(['grow', 'borrow'], 'grow')), [
  'borrow',
]);
assert.deepEqual(normalize(getNextSelectedValues([], 'grow')), ['grow']);
assert.equal(isCheckboxValueSelected(['grow', 'borrow'], 'borrow'), true);
assert.equal(isCheckboxValueSelected(['grow'], 'borrow'), false);

console.log('ui-v2 CheckboxInput helper tests passed');
