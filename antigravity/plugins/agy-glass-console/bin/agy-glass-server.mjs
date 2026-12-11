#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { LocalTelemetryStore } from '../src/telemetry.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..');

const APP_URI = 'ui://agy-glass-console/app.html';
const APP_MIME = 'text/html;profile=mcp-app';

const store = new LocalTelemetryStore();

function loadAppHtml() {
  const overridePath = process.env.AGY_GLASS_APP_HTML;
  const htmlPath = overridePath
    ? path.resolve(overridePath)
    : path.join(PLUGIN_ROOT, 'dist', 'app.html');
  if (!fs.existsSync(htmlPath)) {
    throw new Error(`UI bundle not found at ${htmlPath}. Run "npm run build:ui" first.`);
  }
  return fs.readFileSync(htmlPath, 'utf8');
}

const server = new McpServer(
  {
    name: 'agy-glass-console',
    version: '1.0.0',
  },
  {
    capabilities: {
      resources: {},
      tools: {},
    },
  },
);

// 1. Register UI Resource (self-contained single-file Liquid Glass HTML)
server.registerResource(
  'agy_glass_console_ui',
  APP_URI,
  {
    title: 'Agy Glass Console UI',
    description: 'Apple Liquid Glass context, prompt cache, and model telemetry console.',
    mimeType: APP_MIME,
    _meta: {
      ui: {
        prefersBorder: false,
      },
    },
  },
  async () => {
    const html = loadAppHtml();
    return {
      contents: [
        {
          uri: APP_URI,
          mimeType: APP_MIME,
          text: html,
          _meta: {
            ui: {
              prefersBorder: false,
            },
          },
        },
      ],
    };
  },
);

// 2. Entrypoint Tool: aux_pane (side pane) & global (left sidebar full-screen workbench)
server.registerTool(
  'open_glass_console',
  {
    title: 'Agy Glass Console',
    description:
      'Open the local read-only Agy Glass Console workbench to inspect context window budget, prompt cache hit rate, model telemetry, and attach Context Chips. When invoking from a chat conversation, ALWAYS pass your current Conversation ID in conversationId so the panel locks to the current conversation.',
    inputSchema: {
      conversationId: z
        .string()
        .optional()
        .describe('Current conversation UUID (pass your Conversation ID from <user_information> so the console binds to this conversation). Defaults to the focused window session.'),
    },
    _meta: {
      ui: {
        resourceUri: APP_URI,
      },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Agy Glass Console' },
          { type: 'global', title: 'Agy Glass Console' },
        ],
      },
    },
  },
  async (args = {}) => {
    const telemetry = store.getTelemetry(args?.conversationId);
    const summaryText = `Agy Glass Console opened for "${telemetry.session.title}" (${telemetry.model.displayName}): ${telemetry.context.compactionPercent}% compaction budget, ${telemetry.cache.lastTurnHitRate}% cache hit.`;
    return {
      content: [{ type: 'text', text: summaryText }],
      structuredContent: telemetry,
    };
  },
);

// 3. App-only polling & session-list tools (visibility: ["app"] => zero model context tokens!)
server.registerTool(
  'glass_list_sessions',
  {
    title: 'List Local Antigravity Sessions',
    description: 'App-only read-only tool that lists local Antigravity sessions from SQLite and transcripts.',
    inputSchema: {
      limit: z.number().int().min(1).max(50).optional(),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async (args = {}) => {
    const sessions = store.listSessions(args?.limit ?? 20);
    return {
      content: [{ type: 'text', text: `Loaded ${sessions.length} local sessions.` }],
      structuredContent: {
        sessions,
        generatedAt: new Date().toISOString(),
      },
    };
  },
);

server.registerTool(
  'glass_get_telemetry',
  {
    title: 'Get Local Session Telemetry',
    description:
      'App-only read-only tool that incrementally parses local SQLite and transcript.jsonl telemetry for a session.',
    inputSchema: {
      conversationId: z.string().optional(),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async (args = {}) => {
    const telemetry = store.getTelemetry(args?.conversationId);
    return {
      content: [{ type: 'text', text: `Telemetry loaded for ${telemetry.session.conversationId}.` }],
      structuredContent: telemetry,
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  process.stderr.write(`[agy-glass-console] Fatal error: ${err?.stack || err}\n`);
  process.exit(1);
});
