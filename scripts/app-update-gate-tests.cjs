#!/usr/bin/env node
/* global __dirname */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '..', 'hooks', 'useAppUpdateGate.ts'),
  'utf8',
);

assert.match(
  source,
  /if\s*\(\s*isWeb\s*\|\|\s*__DEV__\s*\)\s*return/,
  'app update gate should skip web and development builds',
);

assert.match(
  source,
  /logWarn\('App update check skipped'/,
  'recoverable update-gate failures should be logged as warnings',
);

assert.doesNotMatch(
  source,
  /logError\('App update check failed'/,
  'recoverable update-gate failures should not be logged as app errors',
);

console.log('app update gate checks passed');
