const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const vm = require('node:vm');

const repoRoot = path.resolve('.');
const helperPath = path.join(
  repoRoot,
  'components/ui-v2/input/otp-input/otp-input-utils.ts',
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

const { getOtpCompletionValue, isOtpBoxActive, sanitizeOtpInputValue } =
  sandbox.module.exports;

assert.equal(sanitizeOtpInputValue('12a 34-56', 6), '123456');
assert.equal(sanitizeOtpInputValue('1234567', 6), '123456');
assert.equal(sanitizeOtpInputValue('abc', 6), '');
assert.equal(isOtpBoxActive(0, 0, true, 6), true);
assert.equal(isOtpBoxActive(2, 2, true, 6), true);
assert.equal(isOtpBoxActive(5, 6, true, 6), true);
assert.equal(isOtpBoxActive(4, 6, true, 6), false);
assert.equal(isOtpBoxActive(2, 2, false, 6), false);
assert.equal(getOtpCompletionValue('12345', 6), null);
assert.equal(getOtpCompletionValue('123456', 6), '123456');
assert.equal(getOtpCompletionValue('1234567', 6), '123456');

console.log('ui-v2 OTPInput helper tests passed');
