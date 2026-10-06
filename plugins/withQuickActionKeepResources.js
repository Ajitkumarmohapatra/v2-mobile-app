'use strict';

const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

const KEEP_FILE = 'app/src/main/res/raw/keep_quick_actions.xml';
const KEEP_XML = `<?xml version="1.0" encoding="utf-8"?>
<resources xmlns:tools="http://schemas.android.com/tools"
    tools:keep="@mipmap/quick_action_*,@drawable/quick_action_*,@color/quick_action_*" />
`;

module.exports = function withQuickActionKeepResources(config) {
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const file = path.join(mod.modRequest.platformProjectRoot, KEEP_FILE);
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, KEEP_XML);
      return mod;
    },
  ]);
};
