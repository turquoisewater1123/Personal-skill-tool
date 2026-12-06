/**
 * 微信 / 抖音小游戏无 DOM 纯净度与包体上限自动体检脚本
 * 用法：node minigame-audit.mjs <runtimeDir> [distDir]
 */
import fs from 'node:fs';
import path from 'node:path';

const runtimeDir = process.argv[2];
const distDir = process.argv[3];

if (!runtimeDir) {
  console.error('Usage: node minigame-audit.mjs <runtimeDir> [distDir]');
  process.exit(1);
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

const forbidden = /\b(document|window|HTMLElement|localStorage)\b/;
const runtimeFiles = walkFiles(runtimeDir).filter((f) => /\.(ts|js|mjs|cjs)$/.test(f));
const violations = [];

for (const file of runtimeFiles) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;
    if (forbidden.test(trimmed)) {
      violations.push(`${path.relative(runtimeDir, file)}:${idx + 1} -> ${trimmed}`);
    }
  });
}

console.log(`Scanned ${runtimeFiles.length} runtime source files.`);
if (violations.length > 0) {
  console.error('FAIL: Forbidden DOM references found:\n' + violations.join('\n'));
  process.exitCode = 1;
} else {
  console.log('PASS: Zero DOM references in runtime source.');
}

if (distDir && fs.existsSync(distDir)) {
  const files = walkFiles(distDir);
  const totalBytes = files.reduce((s, f) => s + fs.statSync(f).size, 0);
  const mb = (totalBytes / (1024 * 1024)).toFixed(2);
  console.log(`Dist total size: ${mb} MB (${files.length} files)`);
  if (totalBytes > 4 * 1024 * 1024) {
    console.warn('WARN: Exceeds 4 MB single main-package limit — ensure subpackages are configured.');
  } else {
    console.log('PASS: Within 4 MB WeChat/Douyin main package limit.');
  }
}
