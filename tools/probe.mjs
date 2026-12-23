#!/usr/bin/env node
// Probe the live catalog the way a hub would meet it, without signing in anywhere and without changing anything.
//
//   node tools/probe.mjs                 the published catalog: its pages, the old catalog.json, the extra feeds it
//                                        names and the feeds pinned in work/pins/feeds.json (their addresses are never
//                                        printed); every archive downloaded and its sha256 and size compared, every
//                                        preview asked for, every connection's server asked once
//   node tools/probe.mjs --quick         archives only asked for their size, not downloaded
//   node tools/probe.mjs --no-servers    no connection servers asked
//   node tools/probe.mjs --only <text>   only packages whose id or title holds the text
//   node tools/probe.mjs --json <file>   the whole report as JSON too
//   --pins <file>                        the pins' feed addresses (work/pins/feeds.json of the main checkout, when this
//                                        is a worktree without work/)
//   --site <url>                         another site than https://packages.duowave.app (a local build: http://127.0.0.1:…)
//
// What a connection's server is asked (one request each, a plain MCP `initialize`, no key, no token):
// - auth "oauth": it should refuse with 401; then the hub's way in is read from its public OAuth documents
//   (protected resource → authorization server): the sign-in and token addresses, and how the hub gets a client —
//   its own key (`ownKey`/`client` in the card), dynamic registration, or our client document. No way in = fail.
// - auth "token": it should answer at all (401/403/400 without the key is right); 404, 5xx or silence = fail.
// - auth "none": it should answer `initialize` with a result.
// - stdio cards (a program run on the computer): the npm or PyPI package and version the card runs should exist.
//
// The report never hides or changes a card: what to do with a failed one is decided by hand (feed.config.json
// `unlisted`). Exit status 1 when anything failed. No dependencies: Node 18+, `minisign` on PATH for signatures.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { ROOT } from './check.mjs';

const SITE = 'https://packages.duowave.app';
const TIMEOUT_MS = 15_000;
const POOL = 8;
const AGENT = 'DuoWave-catalog-probe/1';
const MAX_ARCHIVE = 16 * 1024 * 1024;
const MAX_BODY = 256 * 1024;

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const value = (name) => {
  const at = argv.indexOf(name);
  return at >= 0 ? argv[at + 1] : undefined;
};
const quick = flag('--quick');
const servers = !flag('--no-servers');
const only = value('--only')?.toLowerCase();
const jsonOut = value('--json');
const site = (value('--site') ?? SITE).replace(/\/$/, '');

/** One request with a timeout; the body read up to `max` bytes (or not at all). */
async function request(url, { method = 'GET', headers = {}, body, max = MAX_BODY, read = true } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method,
      headers: { 'user-agent': AGENT, ...headers },
      body,
      signal: controller.signal,
      redirect: 'follow',
    });
    let bytes = Buffer.alloc(0);
    if (read && method !== 'HEAD') {
      const chunks = [];
      let size = 0;
      const reader = response.body?.getReader();
      while (reader) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        chunks.push(chunk);
        size += chunk.length;
        // An event stream that stays open: what came is enough once a JSON-RPC answer is in it.
        const sofar = Buffer.concat(chunks);
        if (size > max || (/event-stream/.test(response.headers.get('content-type') ?? '') && /"(result|error)"/.test(sofar))) {
          controller.abort();
          break;
        }
      }
      bytes = Buffer.concat(chunks);
    } else {
      response.body?.cancel().catch(() => {});
    }
    return { status: response.status, headers: response.headers, bytes, url: response.url };
  } catch (error) {
    if (error.name === 'AbortError') return { status: 0, error: `no answer in ${TIMEOUT_MS / 1000} s` };
    return { status: 0, error: error.cause?.code ?? error.message };
  } finally {
    clearTimeout(timer);
  }
}

const json = (bytes) => {
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    return undefined;
  }
};

async function getJson(url) {
  const answer = await request(url, { headers: { accept: 'application/json' }, max: 4 * 1024 * 1024 });
  if (answer.status !== 200) return { error: answer.error ?? `answer ${answer.status}` };
  const parsed = json(answer.bytes);
  return parsed === undefined ? { error: 'not JSON' } : { value: parsed, bytes: answer.bytes };
}

/** Run `work` over `items`, `POOL` at a time. */
async function pool(items, work) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(POOL, items.length) }, async () => {
      while (next < items.length) {
        const at = next++;
        results[at] = await work(items[at], at);
      }
    }),
  );
  return results;
}

// ---- signatures

const KEYS = readFileSync(join(ROOT, 'packages.pub'), 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => /^RW[A-Za-z0-9+/=]{50,}$/.test(line));

function signed(bytes, signature) {
  let minisign = true;
  try {
    execFileSync('minisign', ['-v'], { stdio: 'ignore' });
  } catch {
    minisign = false;
  }
  if (!minisign) return 'not checked: no minisign';
  const dir = mkdtempSync(join(tmpdir(), 'probe-'));
  try {
    writeFileSync(join(dir, 'file'), bytes);
    writeFileSync(join(dir, 'file.minisig'), signature);
    for (const key of KEYS) {
      try {
        execFileSync('minisign', ['-Vqm', join(dir, 'file'), '-P', key], { stdio: 'ignore' });
        return 'ok';
      } catch {
        // the other key
      }
    }
    return 'does not hold with packages.pub';
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ---- the report

const report = { site, at: new Date().toISOString(), feeds: [], packages: [], hidden: [] };
const add = (entry) => report.packages.push(entry);

function line(state, entry, why) {
  entry.checks.push({ state, why });
}

// ---- archives and previews

async function archive(entry, base, url, sha256, size, label) {
  const address = new URL(url, base).href;
  if (quick) {
    const answer = await request(address, { method: 'HEAD' });
    const length = Number(answer.headers?.get('content-length') ?? NaN);
    if (answer.status !== 200) return line('fail', entry, `${label}: archive answer ${answer.error ?? answer.status}`);
    if (Number.isFinite(length) && size && length !== size) return line('fail', entry, `${label}: archive ${length} bytes, the feed says ${size}`);
    return line('ok', entry, `${label}: archive answers`);
  }
  const answer = await request(address, { max: MAX_ARCHIVE });
  if (answer.status !== 200) return line('fail', entry, `${label}: archive answer ${answer.error ?? answer.status}`);
  const hash = createHash('sha256').update(answer.bytes).digest('hex');
  if (hash !== sha256) return line('fail', entry, `${label}: archive sha256 is not the feed's`);
  if (size && answer.bytes.length !== size) return line('fail', entry, `${label}: archive ${answer.bytes.length} bytes, the feed says ${size}`);
  return line('ok', entry, `${label}: archive and sha256 hold`);
}

async function preview(entry, base, pkg) {
  const image = pkg.preview?.image;
  if (!image) return;
  const answer = await request(new URL(image, base).href, { method: 'HEAD' });
  if (answer.status !== 200) line('warn', entry, `preview image answer ${answer.error ?? answer.status}`);
}

// ---- connection servers

const INITIALIZE = JSON.stringify({
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'duowave-catalog-probe', version: '1' } },
});

async function initialize(url) {
  const sse = /\/sse\/?$/.test(new URL(url).pathname);
  if (sse) return request(url, { headers: { accept: 'text/event-stream' }, read: false });
  const answer = await request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: INITIALIZE,
  });
  // A session opened by the answer: closed again, as a client would.
  const session = answer.headers?.get('mcp-session-id');
  if (session) request(url, { method: 'DELETE', headers: { 'mcp-session-id': session }, read: false }).catch(() => {});
  return answer;
}

/** `resource_metadata="…"` of a WWW-Authenticate header. */
function resourceMetadata(header) {
  return /resource_metadata="?([^",\s]+)"?/i.exec(header ?? '')?.[1];
}

/** The well-known addresses of a URL: with its path inserted after the well-known part, then at the root. */
function wellKnown(url, name) {
  const { origin, pathname } = new URL(url);
  const path = pathname.replace(/\/$/, '');
  return path ? [`${origin}/.well-known/${name}${path}`, `${origin}/.well-known/${name}`] : [`${origin}/.well-known/${name}`];
}

async function firstJson(urls) {
  for (const url of urls) {
    const got = await getJson(url);
    if (got.value && typeof got.value === 'object') return { url, value: got.value };
  }
  return undefined;
}

async function oauth(entry, card, answer) {
  const c = card.connection;
  // Some servers (Google's) answer `initialize` before the sign-in and ask for it at the first tool: that is fine.
  if (answer.status !== 401 && !(answer.status >= 200 && answer.status < 300)) {
    return line('fail', entry, `server answer ${answer.error ?? answer.status}, a sign-in server says 401`);
  }
  const header = answer.headers?.get('www-authenticate');
  const resource =
    (resourceMetadata(header) && (await firstJson([resourceMetadata(header)]))) ??
    (await firstJson(wellKnown(c.url, 'oauth-protected-resource')));
  const issuers = resource?.value?.authorization_servers ?? [new URL(c.url).origin];
  let server;
  for (const issuer of issuers) {
    server = await firstJson([
      ...wellKnown(issuer, 'oauth-authorization-server'),
      ...wellKnown(issuer, 'openid-configuration'),
      `${issuer.replace(/\/$/, '')}/.well-known/openid-configuration`,
    ]);
    if (server) break;
  }
  if (!server) return line('fail', entry, 'no OAuth documents: the hub would not find where to sign in');
  const meta = server.value;
  if (!meta.authorization_endpoint || !meta.token_endpoint) {
    return line('fail', entry, 'OAuth document without the sign-in or token address');
  }
  const methods = meta.code_challenge_methods_supported;
  if (Array.isArray(methods) && !methods.includes('S256')) line('warn', entry, 'the server does not list S256 for PKCE');
  const ways = [];
  if (c.ownKey !== undefined || c.client !== undefined) ways.push(c.client !== undefined ? 'our client' : 'own key');
  if (c.register !== false && meta.registration_endpoint) ways.push('registration');
  if (c.register !== false && meta.client_id_metadata_document_supported === true) ways.push('client document');
  if (!ways.length) return line('fail', entry, 'no way for the hub to get a client: no registration, no client document, no own key');
  line('ok', entry, `sign-in found (${ways.join(', ')})`);
}

async function connection(entry, card) {
  const c = card.connection;
  if (c.transport === 'stdio') return program(entry, c);
  if (!c.url) return line('fail', entry, 'no server address');
  // The person's own address: there is no server to ask until somebody gives theirs.
  if (c.url.includes('{ADDRESS}')) return line('ok', entry, "the person's own server: its address is asked in the hub");
  if (c.builtIn !== undefined) {
    // Served by the hub itself over the service's API (Microsoft 365 over Graph): the API should answer at all.
    const answer = await request(c.url);
    if (answer.status >= 200 && answer.status < 500 && answer.status !== 404) return line('ok', entry, `built into the hub, its API answers (${answer.status})`);
    return line('fail', entry, `built into the hub, its API answer ${answer.error ?? answer.status}`);
  }
  const answer = await initialize(c.url);
  if (c.auth === 'oauth') return oauth(entry, card, answer);
  if (answer.status === 0) return line('fail', entry, `server: ${answer.error}`);
  if (answer.status === 404 || answer.status >= 500) return line('fail', entry, `server answer ${answer.status}`);
  if (c.auth === 'token') {
    return line('ok', entry, `server answers (${answer.status} with no key)`);
  }
  // auth none: initialize should have a result.
  const text = answer.bytes?.toString('utf8') ?? '';
  if (answer.status >= 200 && answer.status < 300 && /"result"/.test(text)) {
    const name = /"serverInfo"\s*:\s*\{[^}]*"name"\s*:\s*"([^"]+)"/.exec(text)?.[1];
    return line('ok', entry, `server answers initialize${name ? ` (${name})` : ''}`);
  }
  line('fail', entry, `server answer ${answer.status} without a result to initialize`);
}

/** A program card: its npm or PyPI package and version exist. */
async function program(entry, c) {
  const args = (c.args ?? []).filter((arg) => !arg.startsWith('-'));
  const spec = args[0];
  if (!spec) return line('warn', entry, 'program card without a package name');
  if (c.command === 'npx') {
    const at = spec.lastIndexOf('@');
    const [name, version] = at > 0 ? [spec.slice(0, at), spec.slice(at + 1)] : [spec, 'latest'];
    const got = await getJson(`https://registry.npmjs.org/${name.replace('/', '%2F')}`);
    if (!got.value) return line('fail', entry, `npm ${name}: ${got.error}`);
    const known = version === 'latest' || got.value.versions?.[version] || got.value['dist-tags']?.[version];
    return known ? line('ok', entry, `npm ${name}@${version} exists`) : line('fail', entry, `npm ${name}@${version} not found`);
  }
  if (c.command === 'uvx') {
    const [name, version] = spec.split('==');
    const got = await getJson(`https://pypi.org/pypi/${name}/json`);
    if (!got.value) return line('fail', entry, `PyPI ${name}: ${got.error}`);
    const known = !version || got.value.releases?.[version];
    return known ? line('ok', entry, `PyPI ${spec} exists`) : line('fail', entry, `PyPI ${spec} not found`);
  }
  line('warn', entry, `program ${c.command}: not probed`);
}

// ---- feeds

function wanted(pkg) {
  if (!only) return true;
  return pkg.id.toLowerCase().includes(only) || String(pkg.title ?? '').toLowerCase().includes(only);
}

async function probeFeed(label, url, packages, { cards = false } = {}) {
  const base = url;
  // A `{ id, hidden: true }` entry is the feed's kill switch: no archive to probe, only named in the summary.
  for (const pkg of packages.filter((p) => p.hidden && wanted(p))) report.hidden.push({ feed: label, id: pkg.id });
  const list = packages.filter((p) => !p.hidden).filter(wanted);
  await pool(list, async (pkg) => {
    const entry = { feed: label, id: pkg.id, kind: pkg.kind, version: pkg.version, title: pkg.title, unlisted: !!pkg.unlisted, checks: [] };
    add(entry);
    if (pkg.url && pkg.sha256) await archive(entry, base, pkg.url, pkg.sha256, pkg.size, 'whole');
    for (const [platform, build] of Object.entries(pkg.platforms ?? {})) {
      await archive(entry, base, build.url, build.sha256, build.size, platform);
    }
    await preview(entry, base, pkg);
    if (cards && servers && pkg.kind === 'connection' && pkg.connection) await connection(entry, pkg);
  });
}

async function main() {
  // The pages (gateways 0.38.0+).
  const index = await request(`${site}/catalog/index.json`, { max: 4 * 1024 * 1024 });
  const indexSig = await request(`${site}/catalog/index.json.minisig`);
  if (index.status !== 200) throw new Error(`catalog/index.json: ${index.error ?? index.status}`);
  const pages = json(index.bytes);
  report.feeds.push({ feed: 'pages', signature: indexSig.status === 200 ? signed(index.bytes, indexSig.bytes) : 'missing' });
  const inPages = [];
  for (const page of pages.pages ?? []) {
    const got = await request(new URL(page.url, `${site}/catalog/`).href, { max: 4 * 1024 * 1024 });
    const hash = createHash('sha256').update(got.bytes ?? Buffer.alloc(0)).digest('hex');
    report.feeds.push({ feed: `page ${page.sha256.slice(0, 12)}`, size: got.bytes?.length, holds: hash === page.sha256 });
    inPages.push(...(json(got.bytes)?.packages ?? []));
  }

  // The old catalog.json (gateways before 0.38.0): each of its packages the same archive as in the pages.
  const old = await request(`${site}/catalog.json`, { max: 4 * 1024 * 1024 });
  const oldSig = await request(`${site}/catalog.json.minisig`);
  const oldFeed = json(old.bytes) ?? { packages: [] };
  const byId = new Map(inPages.map((pkg) => [pkg.id, pkg]));
  const differ = oldFeed.packages.filter((pkg) => byId.get(pkg.id)?.sha256 !== pkg.sha256).map((pkg) => pkg.id);
  report.feeds.push({
    feed: 'catalog.json',
    size: old.bytes?.length,
    ofLimit: `${Math.round(((old.bytes?.length ?? 0) / (1024 * 1024)) * 100)}% of 1 MiB`,
    packages: oldFeed.packages.length,
    signature: oldSig.status === 200 ? signed(old.bytes, oldSig.bytes) : 'missing',
    notAsInPages: differ,
  });

  await probeFeed('main', `${site}/catalog.json`, inPages, { cards: true });

  // The extra feeds the catalog names, and the feeds pins point at (addresses kept out of the report).
  const extras = (pages.feeds ?? []).map((feed) => ({ label: feed.title ?? feed.url, url: feed.url }));
  const pinned = value('--pins') ?? join(ROOT, 'work', 'pins', 'feeds.json');
  if (existsSync(pinned) && site === SITE) {
    const urls = [...new Set(Object.values(JSON.parse(readFileSync(pinned, 'utf8'))))];
    urls.forEach((url, at) => extras.push({ label: `pinned feed ${at + 1}`, url }));
  }
  for (const extra of extras) {
    const got = await getJson(extra.url);
    if (!got.value) {
      report.feeds.push({ feed: extra.label, error: got.error });
      continue;
    }
    report.feeds.push({ feed: extra.label, packages: got.value.packages?.length ?? 0 });
    await probeFeed(extra.label, extra.url, got.value.packages ?? []);
  }

  print();
  if (jsonOut) writeFileSync(jsonOut, `${JSON.stringify(report, null, 2)}\n`);
  const failed = report.packages.some((entry) => entry.checks.some((check) => check.state === 'fail'));
  process.exitCode = failed ? 1 : 0;
}

function print() {
  for (const feed of report.feeds) console.log(`feed ${JSON.stringify(feed)}`);
  const worst = (entry) =>
    entry.checks.some((c) => c.state === 'fail') ? 'fail' : entry.checks.some((c) => c.state === 'warn') ? 'warn' : 'ok';
  const groups = { fail: [], warn: [], ok: [] };
  for (const entry of report.packages) groups[worst(entry)].push(entry);
  for (const state of ['fail', 'warn']) {
    if (!groups[state].length) continue;
    console.log(`\n${state.toUpperCase()} (${groups[state].length})`);
    for (const entry of groups[state].sort((a, b) => Number(a.unlisted) - Number(b.unlisted) || a.title.localeCompare(b.title))) {
      const why = entry.checks.filter((c) => c.state === state).map((c) => c.why).join('; ');
      console.log(`  ${entry.unlisted ? '[unlisted] ' : ''}${entry.title} (${entry.id}, ${entry.kind}, ${entry.feed}): ${why}`);
    }
  }
  const count = (list) => `${list.length} (${list.filter((e) => !e.unlisted).length} listed)`;
  console.log(`\nok ${count(groups.ok)}, warn ${count(groups.warn)}, fail ${count(groups.fail)}`);
  if (report.hidden.length) console.log(`hidden (switched off by the feed): ${report.hidden.map((h) => `${h.id} (${h.feed})`).join(', ')}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 2;
});
