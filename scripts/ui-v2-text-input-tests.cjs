const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const vm = require('node:vm');

const repoRoot = path.resolve('.');
const helperPath = path.join(
  repoRoot,
  'components/ui-v2/input/text-input/text-input-utils.ts',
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

const {
  getTextInputAutoCapitalize,
  getTextInputKeyboardType,
  sanitizeTextInputValue,
} = sandbox.module.exports;

assert.equal(sanitizeTextInputValue('pan', ' ab-12c34f!! '), 'AB12C34F');
assert.equal(sanitizeTextInputValue('phone', '+91 98765 43210'), '9876543210');
assert.equal(sanitizeTextInputValue('numeric', '12abc34'), '1234');
assert.equal(
  sanitizeTextInputValue('email', 'USER@EXAMPLE.COM'),
  'USER@EXAMPLE.COM',
);
assert.equal(getTextInputKeyboardType('phone'), 'phone-pad');
assert.equal(getTextInputKeyboardType('numeric'), 'numeric');
assert.equal(getTextInputKeyboardType('email'), 'email-address');
assert.equal(getTextInputAutoCapitalize('pan', undefined), 'characters');
assert.equal(getTextInputAutoCapitalize('email', undefined), 'none');
assert.equal(getTextInputAutoCapitalize('text', 'words'), 'words');

console.log('ui-v2 TextInput helper tests passed');
