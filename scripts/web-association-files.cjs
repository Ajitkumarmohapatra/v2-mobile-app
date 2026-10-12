#!/usr/bin/env node
/* global __dirname */
'use strict';

/**
 * Post-export step for `npm run web:export`.
 *
 * Amplify Hosting treats an extensionless file as a folder and 301s
 * `/.well-known/apple-app-site-association` to a trailing-slash URL, and Apple
 * refuses an association file it had to follow a redirect to reach — so iOS
 * universal links on www.app.blinkmoney.in were dead. The fix on the hosting
 * side is a 200 rewrite from the extensionless path to a `.json` copy (see
 * `deployment/amplify/custom-rules.json`); this writes that copy.
 */
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '..', 'dist', '.well-known');
const source = path.join(dir, 'apple-app-site-association');
const target = `${source}.json`;

if (!fs.existsSync(source)) {
  console.error(`[web-association-files] missing ${source}`);
  process.exit(1);
}

JSON.parse(fs.readFileSync(source, 'utf8'));
fs.copyFileSync(source, target);
console.log(
  `[web-association-files] wrote ${path.relative(process.cwd(), target)}`,
);
