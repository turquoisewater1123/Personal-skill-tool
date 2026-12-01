import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const errors = [];
const warnings = [];
const checks = [];

function ok(msg) {
  checks.push(`PASS  ${msg}`);
}
function fail(msg) {
  errors.push(`FAIL  ${msg}`);
}
function warn(msg) {
  warnings.push(`WARN  ${msg}`);
}

// 1. Validate plugin.json strictly (allowed top-level fields only)
const ALLOWED_PLUGIN_KEYS = new Set([
  'name',
  'displayName',
  'description',
  'version',
  'logo',
  'suggestedPrompts',
  'author',
  'homepage',
  'repository',
  'disabled',
]);

const pluginJsonPath = path.join(ROOT, 'plugin.json');
if (!fs.existsSync(pluginJsonPath)) {
  fail('plugin.json is missing');
} else {
  const manifest = JSON.parse(fs.readFileSync(pluginJsonPath, 'utf8'));
  for (const key of Object.keys(manifest)) {
    if (!ALLOWED_PLUGIN_KEYS.has(key)) {
      fail(`plugin.json contains disallowed/unknown top-level key: "${key}"`);
    }
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manifest.name || '')) {
    fail(`plugin.json "name" must be lowercase kebab-case, got "${manifest.name}"`);
  } else {
    ok(`plugin.json name="${manifest.name}" is valid kebab-case`);
  }
  if (!manifest.description || typeof manifest.description !== 'string') {
    fail('plugin.json "description" is required');
  } else {
    ok('plugin.json description present');
  }
  if (manifest.logo) {
    if (/^https?:\/\//i.test(manifest.logo) || path.isAbsolute(manifest.logo)) {
      fail('plugin.json "logo" must be a relative path');
    } else if (!/\.(svg|png|jpg|jpeg|webp)$/i.test(manifest.logo)) {
      fail('plugin.json "logo" must have a valid image extension');
    } else if (!fs.existsSync(path.join(ROOT, manifest.logo))) {
      fail(`plugin.json logo file does not exist: ${manifest.logo}`);
    } else {
      ok(`plugin.json logo exists: ${manifest.logo}`);
    }
  }
  if (manifest.suggestedPrompts) {
    if (!Array.isArray(manifest.suggestedPrompts) || manifest.suggestedPrompts.length > 3) {
      warn('plugin.json suggestedPrompts should have at most 3 prompts');
    } else {
      ok(`plugin.json suggestedPrompts (${manifest.suggestedPrompts.length}) valid`);
    }
  }
}

// 2. Validate mcp_config.json
const mcpConfigPath = path.join(ROOT, 'mcp_config.json');
if (!fs.existsSync(mcpConfigPath)) {
  fail('mcp_config.json is missing');
} else {
  const cfg = JSON.parse(fs.readFileSync(mcpConfigPath, 'utf8'));
  const servers = cfg?.mcpServers || {};
  const names = Object.keys(servers);
  if (names.length === 0) {
    fail('mcp_config.json has no mcpServers entries');
  } else {
    for (const name of names) {
      const s = servers[name];
      if (!s.command || !Array.isArray(s.args)) {
        fail(`mcpServers.${name} must specify command and args[]`);
      } else {
        ok(`mcp_config.json server "${name}" configured (${s.command} ${s.args.join(' ')})`);
      }
    }
  }
}

// 3. Validate dist/app.html
const htmlPath = path.join(ROOT, 'dist', 'app.html');
if (!fs.existsSync(htmlPath)) {
  fail('dist/app.html is missing (run npm run build:ui)');
} else {
  const stat = fs.statSync(htmlPath);
  const content = fs.readFileSync(htmlPath, 'utf8');
  if (stat.size === 0) fail('dist/app.html is empty');
  else if (stat.size > 10 * 1024 * 1024) fail('dist/app.html exceeds 10 MiB MCP App limit');
  else ok(`dist/app.html exists (${(stat.size / 1024).toFixed(1)} KB < 10 MiB)`);
  if (/https?:\/\/(cdn|cdnjs|unpkg|fonts\.googleapis)/i.test(content)) {
    fail('dist/app.html references external CDN URLs that default CSP will block');
  } else {
    ok('dist/app.html is self-contained with zero external CDN dependencies');
  }
}

// 4. Live MCP stdio protocol smoke test
async function smokeTestMcp() {
  const serverPath = path.join(ROOT, 'bin', 'agy-glass-server.mjs');
  const child = spawn(process.execPath, ['--experimental-sqlite', '--no-warnings', serverPath], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  let buffer = '';
  const pending = new Map();

  child.stdout.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        if (msg.id != null && pending.has(msg.id)) {
          pending.get(msg.id)(msg);
          pending.delete(msg.id);
        }
      } catch {
        // ignore non-json
      }
    }
  });

  let stderrBuf = '';
  child.stderr.on('data', (d) => {
    stderrBuf += d.toString('utf8');
  });

  const rpc = (id, method, params = {}) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${method}`)), 5000);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });

  try {
    const init = await rpc(1, 'initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'validator', version: '1.0.0' },
    });
    if (init?.result?.capabilities?.resources && init?.result?.capabilities?.tools) {
      ok('MCP initialize succeeded with tools + resources capabilities');
    } else {
      fail('MCP initialize missing tools or resources capability');
    }

    child.stdin.write(
      JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} }) + '\n',
    );

    const toolsRes = await rpc(2, 'tools/list');
    const tools = toolsRes?.result?.tools || [];
    const openTool = tools.find((t) => t.name === 'open_glass_console');
    if (!openTool) {
      fail('Missing entrypoint tool open_glass_console');
    } else {
      const uiMeta = openTool._meta?.ui;
      const agyMeta = openTool._meta?.['com.google.antigravity/ui'];
      const types = (agyMeta?.entrypoints || []).map((e) => e.type).sort();
      if (uiMeta?.resourceUri === 'ui://agy-glass-console/app.html') {
        ok('open_glass_console declares ui://agy-glass-console/app.html');
      } else {
        fail('open_glass_console missing valid ui:// resourceUri');
      }
      if (types.join(',') === 'aux_pane,global') {
        ok('open_glass_console declares both aux_pane and global entrypoints');
      } else {
        fail(`Expected aux_pane and global entrypoints, got: ${types.join(',')}`);
      }
    }

    const pollingTools = tools.filter((t) => t.name !== 'open_glass_console');
    for (const pt of pollingTools) {
      const vis = pt._meta?.ui?.visibility;
      if (Array.isArray(vis) && vis.length === 1 && vis[0] === 'app') {
        ok(`Tool "${pt.name}" strictly declares visibility: ["app"] (zero model tokens)`);
      } else {
        fail(`Tool "${pt.name}" must declare _meta.ui.visibility = ["app"], got ${JSON.stringify(vis)}`);
      }
    }

    const resList = await rpc(3, 'resources/list');
    const uiRes = (resList?.result?.resources || []).find(
      (r) => r.uri === 'ui://agy-glass-console/app.html',
    );
    if (uiRes && uiRes.mimeType === 'text/html;profile=mcp-app') {
      ok('UI resource registered with MIME text/html;profile=mcp-app');
    } else {
      fail('UI resource missing or wrong MIME type');
    }

    const resRead = await rpc(4, 'resources/read', { uri: 'ui://agy-glass-console/app.html' });
    const htmlContent = resRead?.result?.contents?.[0]?.text || '';
    if (htmlContent.includes('Agy Glass Console') && htmlContent.length > 5000) {
      ok(`resources/read returned valid HTML (${(htmlContent.length / 1024).toFixed(1)} KB)`);
    } else {
      fail('resources/read returned empty or invalid HTML');
    }

    const callRes = await rpc(5, 'tools/call', { name: 'glass_get_telemetry', arguments: {} });
    if (callRes?.result?.structuredContent?.model?.displayName) {
      ok(
        `glass_get_telemetry succeeded on local data (model: ${callRes.result.structuredContent.model.displayName})`,
      );
    } else {
      fail('glass_get_telemetry did not return structuredContent');
    }
  } catch (err) {
    fail(`MCP smoke test error: ${err.message}${stderrBuf ? ` | stderr: ${stderrBuf}` : ''}`);
  } finally {
    child.kill();
  }
}

await smokeTestMcp();

console.log('\n=== Agy Glass Console Strict Validation ===');
for (const c of checks) console.log(c);
for (const w of warnings) console.log(w);
for (const e of errors) console.error(e);
console.log(`\nSummary: ${checks.length} passed, ${warnings.length} warnings, ${errors.length} failed.`);
if (errors.length > 0) process.exit(1);
