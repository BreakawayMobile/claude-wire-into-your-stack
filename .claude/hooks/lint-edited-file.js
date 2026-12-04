#!/usr/bin/env node
// PostToolUse hook: after Claude edits or writes a .js file, run `eslint --fix`
// on it. Auto-fixable problems are fixed silently. If errors remain, exit 2 so
// Claude Code shows ESLint's output to Claude, which then fixes them — the same
// lint CI runs, enforced at edit time instead of at push time.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

let input = '';
process.stdin.on('data', (chunk) => { input += chunk; });
process.stdin.on('end', () => {
  let filePath;
  try {
    filePath = JSON.parse(input).tool_input?.file_path;
  } catch {
    process.exit(0); // not our concern; never block on a malformed payload
  }
  if (!filePath || !filePath.endsWith('.js') || filePath.includes('node_modules')) {
    process.exit(0);
  }

  const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const eslint = path.join(projectDir, 'node_modules', '.bin', 'eslint');
  if (!fs.existsSync(eslint)) {
    process.stderr.write('lint hook: ESLint not installed — run `npm install`.\n');
    process.exit(0); // warn, don't block, before deps are installed
  }

  const result = spawnSync(eslint, ['--fix', '--no-warn-ignored', filePath], {
    cwd: projectDir,
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    process.stderr.write(
      `ESLint found problems in ${path.relative(projectDir, filePath)} that --fix could not resolve:\n` +
      result.stdout + result.stderr
    );
    process.exit(2);
  }
  process.exit(0);
});
