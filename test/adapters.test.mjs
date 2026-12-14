import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import test from 'node:test'
import { promisify } from 'node:util'
import { claudeAttachments, describeAttachments, formatAttachmentPrompt } from '../lib/attachments.mjs'
import { Crew, workerVendor } from '../lib/crew.mjs'
import { loadCatalog, matchModel, modelCapabilities } from '../lib/model-catalog.mjs'
import { repo } from '../lib/paths.mjs'
import { classify, infra } from '../lib/problems.mjs'
import { museEnv, resolveCli } from '../lib/spawn-cli.mjs'
import { Store } from '../lib/store.mjs'
import { AgySession, agyModel, buildMuseArgs, claudeResetEpoch, handleAgyEvent, handleMuseEvent } from '../lib/stream-workers.mjs'
import { presets, validateTemplate } from '../lib/templates.mjs'
import { createTree } from '../lib/worktree.mjs'
import { writeFakeCli } from './harness.mjs'

const exec = promisify(execFile)

function makeTemp(t, prefix = 'cc-bro-adapters-') {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), prefix)))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

async function runInChild(env, code, argObj = {}) {
  const sandbox = join(repo, '.sandbox')
  mkdirSync(sandbox, { recursive: true })
  const home = realpathSync.native(mkdtempSync(join(sandbox, 'adapter-home-')))
  try {
    const { stdout } = await exec(
      process.execPath,
      ['--input-type=module', '-e', code, JSON.stringify(argObj)],
      {
        cwd: repo,
        env: { ...process.env, BROCO_HOME: join(home, 'data'), ...env },
        timeout: 25000
      }
    )
    return JSON.parse(stdout.trim().split('\n').at(-1))
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

test('agyModel resolves effort variants, family base IDs, 3p effort flags, and default agy', () => {
  const catalog = [
    'gemini-4-argon-low',
    'gemini-4-argon-medium',
    'gemini-4-argon-high',
    'gemini-pro-orchestrator',
    'gemini-pro-orchestrator-argon',
    'claude-sonnet-4-6'
  ]
  assert.deepEqual(agyModel('agy', null, catalog), { model: null, effortFlag: null })
  assert.deepEqual(agyModel('agy', 'high', catalog), { model: null, effortFlag: 'high' })
  assert.deepEqual(agyModel('gemini-4-argon-medium', 'high', catalog), { model: 'gemini-4-argon-high', effortFlag: null })
  assert.deepEqual(agyModel('gemini-4-argon', 'high', catalog), { model: 'gemini-4-argon-high', effortFlag: null })
  assert.deepEqual(agyModel('gemini-4-argon', null, catalog), { model: 'gemini-4-argon-medium', effortFlag: null })
  assert.deepEqual(agyModel('gemini-4-argon', null, ['gemini-4-argon-low', 'gemini-4-argon-high']), { model: 'gemini-4-argon-low', effortFlag: null })
  assert.deepEqual(agyModel('gemini-pro-orchestrator', null, catalog), { model: 'gemini-pro-orchestrator', effortFlag: null })
  assert.deepEqual(agyModel('claude-sonnet-4-6', 'high', catalog), { model: 'claude-sonnet-4-6', effortFlag: 'high' })
  assert.deepEqual(agyModel('gemini-4-argon-medium', 'high', []), { model: 'gemini-4-argon-high', effortFlag: null })
  assert.deepEqual(agyModel('gemini-4-argon', 'low', []), { model: 'gemini-4-argon-low', effortFlag: null })
})

test('built-in custom presets validate cleanly and attachments accept extended audio/video types', t => {
  for (const preset of Object.values(presets)) {
    assert.ok(validateTemplate(preset))
  }
  const dir = makeTemp(t)
  const specs = [
    ['pic.png', 'image', 'image/png'],
    ['clip.ogg', 'audio', 'audio/ogg'],
    ['lossless.flac', 'audio', 'audio/flac'],
    ['voice.aac', 'audio', 'audio/aac'],
    ['movie.mkv', 'video', 'video/x-matroska'],
    ['doc.pdf', 'pdf', 'application/pdf']
  ]
  const paths = specs.map(([name]) => {
    const p = join(dir, name)
    writeFileSync(p, 'fixture-bytes')
    return p
  })
  const described = describeAttachments(paths)
  assert.deepEqual(
    described.map(d => [d.name, d.kind, d.mimeType]),
    specs
  )
  const claudeOk = claudeAttachments(described.filter(d => d.kind === 'image' || d.kind === 'pdf'))
  assert.equal(claudeOk.length, 2)
  assert.match(formatAttachmentPrompt('Check these', claudeOk, 'Read'), /^Attached files \(inspect directly with Read\):\n- \[image\] pic\.png: .*\n- \[pdf\] doc\.pdf: .*\n\nCheck these/)
  assert.throws(() => claudeAttachments(described), /image and pdf/)
  assert.equal(claudeResetEpoch('Claude AI usage limit reached|1795000000'), 1795000000)
  assert.equal(claudeResetEpoch('Limit reached, resets at 2026-11-20T08:00:00Z'), Math.floor(Date.parse('2026-11-20T08:00:00Z') / 1000))
  assert.equal(claudeResetEpoch('no timestamp'), null)
})

test('agy streamTurn hides prompt from argv/ps, resolves models, deduplicates active chunks, extracts tool_info, delivers multimodal --attach, and tracks quota', async t => {
  const dir = makeTemp(t)
  const bin = join(dir, 'bin')
  const work = join(dir, 'work')
  const attachA = join(dir, 'attach-a')
  const attachB = join(dir, 'attach-b')
  mkdirSync(bin)
  mkdirSync(work)
  mkdirSync(attachA)
  mkdirSync(attachB)

  writeFakeCli(bin, 'agy', [
    "import { execFileSync } from 'node:child_process'",
    "import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'",
    "import { join } from 'node:path'",
    'const args = process.argv.slice(2)',
    'const emit = o => console.log(JSON.stringify(o))',
    "const val = f => args.includes(f) ? args[args.indexOf(f) + 1] : null",
    "if (args[0] === 'models') {",
    "  console.log(['Fetching available models...', 'gemini-4-argon-low\\tArgon Low', 'gemini-4-argon-medium\\tArgon Medium', 'gemini-4-argon-high\\tArgon High', 'claude-sonnet-4-6\\tClaude Sonnet 4.6'].join('\\n'))",
    '  process.exit(0)',
    '}',
    "if (args.includes('/usage')) {",
    "  const n = existsSync('usage-count') ? Number(readFileSync('usage-count', 'utf8')) + 1 : 1",
    "  writeFileSync('usage-count', String(n))",
    "  if (n === 1) console.log('Reading account usage...')",
    '  emit({',
    "    status: 'SUCCESS',",
    '    command: {',
    "      name: 'usage',",
    '      data: {',
    '        groups: [',
    "          { name: 'Gemini Models', buckets: [",
    "            { id: 'gemini-5h', window: '5h', remaining_fraction: n >= 2 ? 0.77 : 0.80, reset_time: '2026-11-18T06:00:00Z' },",
    "            { id: 'gemini-weekly', window: 'weekly', remaining_fraction: n >= 2 ? 0.89 : 0.90, reset_time: '2026-11-24T06:00:00Z' }",
    '          ] },',
    "          { name: 'Claude and GPT models', buckets: [",
    "            { id: '3p-5h', window: '5h', remaining_fraction: n >= 4 ? 0.90 : 0.95, reset_time: '2026-11-18T08:00:00Z' }",
    '          ] }',
    '        ]',
    '      }',
    '    }',
    '  })',
    '  process.exit(0)',
    '}',
    "if (args.some(a => a === '-p' || a === '--print' || a.startsWith('--print='))) {",
    "  console.error('unexpected print flag')",
    '  process.exit(2)',
    '}',
    "let stdin = ''",
    "process.stdin.setEncoding('utf8')",
    'for await (const c of process.stdin) stdin += c',
    "let psCmd = ''",
    "try { psCmd = execFileSync('ps', ['-o', 'command=', '-p', String(process.pid)], { encoding: 'utf8' }).trim() } catch {}",
    "const addDirs = args.flatMap((a, i) => a === '--add-dir' ? [args[i + 1]] : [])",
    "appendFileSync(join(process.cwd(), 'invocations.jsonl'), JSON.stringify({ args, stdin, psCmd, addDirs }) + '\\n')",
    "const cid = val('--conversation') || 'conv-fixed-1'",
    "emit({ event: 'init', conversation_id: cid, init: { model: val('--model') } })",
    "if (stdin.includes('TRIGGER_QUOTA_ERROR')) {",
    "  emit({ event: 'result', result: { conversation_id: cid, status: 'ERROR', response: '', error: 'RESOURCE_EXHAUSTED: quota exceeded for model', usage: { input_tokens: 50, output_tokens: 0, thinking_tokens: 0, cache_read_tokens: 25, total_tokens: 50 } } })",
    '  process.exit(1)',
    '}',
    "emit({ event: 'step_update', step_update: { conversation_id: cid, step_index: 0, state: 'DONE', step_type: 'user_input' } })",
    'for (let i = 0; i < 10; i++) {',
    "  emit({ event: 'step_update', step_update: { conversation_id: cid, step_index: 1, state: 'ACTIVE', step_type: 'agent_response', text_delta: 'chunk-' + i } })",
    '}',
    "emit({ event: 'step_update', step_update: { conversation_id: cid, step_index: 1, state: 'DONE', step_type: 'agent_response', duration_seconds: 0.4 } })",
    "emit({ event: 'step_update', step_update: { conversation_id: cid, step_index: 2, state: 'ACTIVE', step_type: 'tool', tool_name: 'read_file', tool_info: { name: 'read_file', parameters: { Path: '/tmp/probe.txt' } } } })",
    "emit({ event: 'step_update', step_update: { conversation_id: cid, step_index: 2, state: 'DONE', step_type: 'tool', tool_name: 'read_file', duration_seconds: 0.05, tool_info: { name: 'read_file', parameters: { Path: '/tmp/probe.txt' }, output: '1 lines, 20 bytes' } } })",
    "emit({ event: 'step_update', step_update: { conversation_id: cid, step_index: 3, state: 'ACTIVE', step_type: 'tool', tool_name: 'run_command', tool_info: { name: 'run_command', parameters: { CommandLine: 'uv run   scripts/02_filter.py' } } } })",
    "emit({ event: 'step_update', step_update: { conversation_id: cid, step_index: 3, state: 'DONE', step_type: 'tool', tool_name: 'run_command', duration_seconds: 0.09, tool_info: { name: 'run_command', parameters: { CommandLine: 'uv run   scripts/02_filter.py' }, output: 'Created At: 2026-11-18T01:14:13+08:00\\nCompleted At: 2026-11-18T01:14:13+08:00\\nCommand exited with code 0.\\n\\nCommand output:\\nprobe-ok\\r\\n' } } })",
    'for (let i = 0; i < 6; i++) {',
    "  emit({ event: 'step_update', step_update: { conversation_id: cid, step_index: 4, state: 'ACTIVE', step_type: 'agent_response', text_delta: 'tail-' + i } })",
    '}',
    "emit({ event: 'step_update', step_update: { conversation_id: cid, step_index: 4, state: 'DONE', step_type: 'agent_response', duration_seconds: 0.3 } })",
    "emit({ event: 'result', result: { conversation_id: cid, status: 'SUCCESS', response: 'final-answer', usage: { input_tokens: 120, output_tokens: 20, thinking_tokens: 0, cache_read_tokens: 300, total_tokens: 140 } } })"
  ])

  const attachments = [
    { path: join(attachA, 'chart.png'), kind: 'image', name: 'chart.png' },
    { path: join(attachA, 'memo.ogg'), kind: 'audio', name: 'memo.ogg' },
    { path: join(attachB, 'demo.mp4'), kind: 'video', name: 'demo.mp4' },
    { path: join(attachB, 'paper.pdf'), kind: 'pdf', name: 'paper.pdf' }
  ]
  for (const a of attachments) writeFileSync(a.path, 'data')

  const childCode = [
    "import { streamTurn } from './lib/stream-workers.mjs'",
    'const cfg = JSON.parse(process.argv[1])',
    'const events1 = [], events2 = [], eventsErr = []',
    'let session = null',
    'const reply1 = await streamTurn({',
    "  provider: 'agy', model: 'gemini-4-argon-medium', thinking: 'high',",
    '  cwd: cfg.work, marker: cfg.marker, text: cfg.secretPrompt, attachments: cfg.attachments,',
    '  signal: new AbortController().signal, owner() {}, ready() {},',
    '  bind: id => { session = id },',
    '  event: (kind, payload, detail) => events1.push({ kind, payload, detail })',
    '})',
    'const reply2 = await streamTurn({',
    "  provider: 'agy', model: 'claude-sonnet-4-6', thinking: 'high', session,",
    "  cwd: cfg.work, marker: cfg.marker, text: 'Second turn secret prompt',",
    '  signal: new AbortController().signal, owner() {}, ready() {},',
    '  bind: id => { session = id },',
    '  event: (kind, payload, detail) => events2.push({ kind, payload, detail })',
    '})',
    'let errInfo = null',
    'try {',
    '  await streamTurn({',
    "    provider: 'agy', model: 'gemini-4-argon', thinking: null, session,",
    "    cwd: cfg.work, marker: cfg.marker, text: 'TRIGGER_QUOTA_ERROR',",
    '    signal: new AbortController().signal, owner() {}, ready() {}, bind() {},',
    '    event: (kind, payload, detail) => eventsErr.push({ kind, payload, detail })',
    '  })',
    '} catch (err) { errInfo = { message: err.message, problem: err.problem ?? null } }',
    'console.log(JSON.stringify({ reply1, reply2, session, events1, events2, eventsErr, errInfo }))'
  ].join('\n')

  const secretPrompt = 'TOP_SECRET_PROMPT_88421\nInspect all attached files.'
  const out = await runInChild(
    { PATH: bin + delimiter + process.env.PATH },
    childCode,
    { work, marker: join(dir, 'marker'), secretPrompt, attachments }
  )

  assert.equal(out.reply1, 'final-answer')
  assert.equal(out.reply2, 'final-answer')
  assert.equal(out.session, 'conv-fixed-1')

  const calls = readFileSync(join(work, 'invocations.jsonl'), 'utf8').trim().split('\n').map(JSON.parse)
  assert.equal(calls.length, 3)

  assert.equal(calls[0].args.some(a => a.includes('TOP_SECRET_PROMPT_88421')), false)
  assert.equal(calls[0].psCmd.includes('TOP_SECRET_PROMPT_88421'), false)
  assert.ok(calls[0].args.includes('--dangerously-skip-permissions'))
  assert.ok(calls[0].args.includes('gemini-4-argon-high'))
  assert.equal(calls[0].args.includes('--effort'), false)
  assert.deepEqual(calls[0].addDirs, [attachA, attachB])
  assert.match(calls[0].stdin, /^Attached files \(inspect directly with read_file\):\n- \[image\] chart\.png: .*\n- \[audio\] memo\.ogg: .*\n- \[video\] demo\.mp4: .*\n- \[pdf\] paper\.pdf: .*\n\nTOP_SECRET_PROMPT_88421/)

  assert.ok(calls[1].args.includes('--conversation'))
  assert.equal(calls[1].args[calls[1].args.indexOf('--conversation') + 1], 'conv-fixed-1')
  assert.equal(calls[1].args[calls[1].args.indexOf('--model') + 1], 'claude-sonnet-4-6')
  assert.equal(calls[1].args[calls[1].args.indexOf('--effort') + 1], 'high')
  assert.equal(calls[1].args.some(a => a.includes('Second turn secret')), false)

  assert.equal(calls[2].args[calls[2].args.indexOf('--model') + 1], 'gemini-4-argon-medium')
  assert.equal(calls[2].args.includes('--effort'), false)

  const writingEvents = out.events1.filter(e => e.detail === 'Writing reply')
  assert.equal(writingEvents.length, 2)
  assert.deepEqual(writingEvents.map(e => e.payload.step), [1, 4])

  const runStart = out.events1.find(e => e.kind === 'tool.started' && e.payload.tool === 'run_command')
  assert.equal(runStart.detail, 'run_command: uv run scripts/02_filter.py')
  assert.equal(runStart.payload.target, 'uv run scripts/02_filter.py')

  const runDone = out.events1.find(e => e.kind === 'tool.completed' && e.payload.tool === 'run_command')
  assert.equal(runDone.detail, 'run_command done (0.1s): probe-ok')
  assert.equal(runDone.payload.outputPreview, 'probe-ok')

  const usageEvent = out.events1.find(e => e.kind === 'usage')
  assert.deepEqual(usageEvent.payload, { cachedInputTokens: 300, inputTokens: 420 })

  const quotaEvents1 = out.events1.filter(e => e.kind === 'quota')
  assert.equal(quotaEvents1.length, 2)
  const store = new Store(false, join(dir, 'quota.sqlite'))
  try {
    const c = store.create('q', work, 'gemini-4-argon-high', 'q', null, 'agy')
    store.accept(c, 'go')
    for (const q of quotaEvents1) store.event(c.id, 1, 'quota', q.payload, '')
    assert.deepEqual(store.quota(c.id, 1).spent, [
      { minutes: 300, percent: 3 },
      { minutes: 10080, percent: 1 }
    ])
  } finally {
    store.db.close()
  }

  const quotaEvents2 = out.events2.filter(e => e.kind === 'quota')
  assert.equal(quotaEvents2.length, 2)
  assert.equal(quotaEvents2[0].payload.windows[0].usedPercent, 5)
  assert.equal(quotaEvents2[1].payload.windows[0].usedPercent, 10)

  assert.match(out.errInfo.message, /RESOURCE_EXHAUSTED: quota exceeded/)
  assert.equal(classify(out.errInfo.message).class, 'quota')
  assert.equal(out.errInfo.problem.class, 'quota')
  assert.equal(out.errInfo.problem.resetsAt, '2026-11-18T06:00:00.000Z')
})

test('codex worktree turns grant writable access to main repo commonGitDir in app-server and exec modes, never in review mode', async t => {
  const dir = makeTemp(t)
  const bin = join(dir, 'bin')
  const mainRepo = join(dir, 'repo')
  const stateDir = join(dir, 'state')
  mkdirSync(bin)
  mkdirSync(mainRepo)
  mkdirSync(stateDir)

  execFileSync('git', ['init', '-q'], { cwd: mainRepo })
  writeFileSync(join(mainRepo, 'README.md'), 'seed\n')
  execFileSync('git', ['add', 'README.md'], { cwd: mainRepo })
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@localhost', 'commit', '-qm', 'init'], { cwd: mainRepo })

  const tree = createTree(mainRepo, stateDir, 'wt-commit')
  const expectedCommonGit = realpathSync.native(join(mainRepo, '.git'))

  writeFakeCli(bin, 'codex', [
    "import { appendFileSync } from 'node:fs'",
    "import { createInterface } from 'node:readline'",
    'const args = process.argv.slice(2)',
    'const logFile = process.env.FAKE_CODEX_LOG',
    'const send = o => console.log(JSON.stringify(o))',
    "if (args[0] === 'app-server') {",
    '  const rl = createInterface({ input: process.stdin })',
    '  for await (const line of rl) {',
    '    const r = JSON.parse(line)',
    '    if (!r.id) continue',
    "    if (r.method === 'initialize') send({ id: r.id, result: {} })",
    "    else if (r.method === 'thread/start') {",
    "      appendFileSync(logFile, JSON.stringify({ mode: 'app-server', params: r.params }) + '\\n')",
    "      send({ id: r.id, result: { thread: { id: 't-1' } } })",
    '    }',
    "    else if (r.method === 'account/rateLimits/read' || r.method === 'thread/name/set') send({ id: r.id, result: {} })",
    "    else if (r.method === 'turn/start') {",
    "      send({ id: r.id, result: { turn: { id: 'turn-1' } } })",
    "      send({ method: 'item/completed', params: { threadId: 't-1', item: { type: 'agentMessage', text: 'committed' } } })",
    "      send({ method: 'turn/completed', params: { threadId: 't-1', turn: { id: 'turn-1', status: 'completed' } } })",
    '    }',
    '  }',
    '  process.exit(0)',
    '}',
    "if (args[0] === 'exec') {",
    "  appendFileSync(logFile, JSON.stringify({ mode: 'exec', args }) + '\\n')",
    "  for await (const _ of process.stdin) {}",
    "  send({ type: 'thread.started', thread_id: 't-exec' })",
    "  send({ type: 'item.completed', item: { type: 'agent_message', text: 'exec-committed' } })",
    "  send({ type: 'turn.completed', usage: { cached_input_tokens: 0, input_tokens: 10 } })",
    '  process.exit(0)',
    '}',
    'process.exit(2)'
  ])

  const logFile = join(dir, 'codex-calls.jsonl')
  const code = [
    "import { nativeTurn } from './lib/native.mjs'",
    'const cfg = JSON.parse(process.argv[1])',
    'const base = { provider: "codex", model: "gpt-6-astra", name: "wt", cwd: cfg.cwd, worktree: cfg.cwd, marker: cfg.marker, text: "commit work", signal: new AbortController().signal, owner() {}, ready() {}, bind() {}, event() {} }',
    'await nativeTurn(base)',
    'await nativeTurn({ ...base, transport: "exec" })',
    'await nativeTurn({ ...base, review: true })',
    'console.log(JSON.stringify({ ok: true }))'
  ].join('\n')

  await runInChild(
    { PATH: bin + delimiter + process.env.PATH, FAKE_CODEX_LOG: logFile },
    code,
    { cwd: tree.cwd, marker: join(dir, 'codex-marker') }
  )

  const logged = readFileSync(logFile, 'utf8').trim().split('\n').map(JSON.parse)
  assert.equal(logged.length, 3)

  assert.equal(logged[0].mode, 'app-server')
  assert.equal(logged[0].params.sandbox, 'workspace-write')
  assert.deepEqual(logged[0].params.writableRoots, [expectedCommonGit])
  assert.deepEqual(logged[0].params.config, { sandbox_workspace_write: { writable_roots: [expectedCommonGit] } })

  assert.equal(logged[1].mode, 'exec')
  assert.ok(logged[1].args.includes('--add-dir'))
  assert.equal(logged[1].args[logged[1].args.indexOf('--add-dir') + 1], expectedCommonGit)
  assert.ok(logged[1].args.includes('sandbox_workspace_write.writable_roots=' + JSON.stringify([expectedCommonGit])))

  assert.equal(logged[2].mode, 'app-server')
  assert.equal(logged[2].params.sandbox, 'read-only')
  assert.equal(logged[2].params.writableRoots, undefined)
  assert.equal(logged[2].params.config, undefined)
})

test('site/deploy.sh remote verification block logs unified diff and HTTP status before rollback', { skip: process.platform === 'win32' }, async t => {
  const dir = makeTemp(t)
  const deployText = readFileSync(join(repo, 'site/deploy.sh'), 'utf8')
  const remoteScript = deployText.split("<<'REMOTE'\n")[1].split('\nREMOTE')[0]
  assert.match(remoteScript, /diff -u/)
  assert.match(remoteScript, /http_code/)

  const bin = join(dir, 'bin')
  mkdirSync(bin)
  const fakeCurl = join(bin, 'curl')
  writeFileSync(fakeCurl, [
    '#!/usr/bin/env node',
    "import { writeFileSync } from 'node:fs'",
    'const args = process.argv.slice(2)',
    "const out = args[args.indexOf('-o') + 1]",
    'const url = args.at(-1)',
    "if (url.includes('/healthz') || url.includes('/docs/')) {",
    "  writeFileSync(out, 'upstream gateway failed\\n')",
    "  process.stdout.write(process.env.MOCK_HEALTH_STATUS || '200')",
    '  process.exit(0)',
    '}',
    "writeFileSync(out, process.env.MOCK_LIVE_HTML || '<h1>expected</h1>\\n')",
    "process.stdout.write(process.env.MOCK_INDEX_STATUS || '200')"
  ].join('\n'))
  chmodSync(fakeCurl, 0o755)

  const probeSnippet = remoteScript.slice(remoteScript.indexOf('index_rc=0'))
  const harnessSh = join(dir, 'run-probe.sh')
  const backup = join(dir, 'backup')
  const release = join(dir, 'release')
  mkdirSync(backup)
  mkdirSync(release)
  writeFileSync(join(release, 'index.html'), '<h1>expected</h1>\n')
  writeFileSync(harnessSh, [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    'domain=broco.example.com',
    `backup=${JSON.stringify(backup)}`,
    `release=${JSON.stringify(release)}`,
    'rolled_back=0',
    'trap \'rc=$?; if (( rc )); then echo "ROLLED_BACK" >&2; fi; exit $rc\' EXIT',
    probeSnippet
  ].join('\n'))
  chmodSync(harnessSh, 0o755)

  await assert.rejects(
    exec(harnessSh, [], { env: { ...process.env, PATH: bin + ':' + process.env.PATH, MOCK_LIVE_HTML: '<h1>stale</h1>\n' } }),
    err => /Deployed index\.html diff/.test(err.stderr) && /-<h1>expected<\/h1>/.test(err.stderr) && /\+<h1>stale<\/h1>/.test(err.stderr) && /ROLLED_BACK/.test(err.stderr)
  )

  await assert.rejects(
    exec(harnessSh, [], { env: { ...process.env, PATH: bin + ':' + process.env.PATH, BROCO_HEALTH_PROBE_URL: 'https://broco.example.com/healthz', MOCK_HEALTH_STATUS: '502' } }),
    err => /Health probe failed .* http=502/.test(err.stderr) && /upstream gateway failed/.test(err.stderr) && /ROLLED_BACK/.test(err.stderr)
  )

  const ok = await exec(harnessSh, [], { env: { ...process.env, PATH: bin + ':' + process.env.PATH } })
  assert.match(ok.stdout, /Verified/)
})

test('handleAgyEvent recovers streamed text_delta when result.response is empty and surfaces denied_actions clearly', () => {
  const events = []
  let bound = null
  const ctx = {
    bind: (id, transport) => { bound = { id, transport } },
    event: (kind, payload, detail) => events.push({ kind, payload, detail })
  }
  const makeState = () => ({
    transport: 'agy-stream',
    persistent: true,
    turnCount: 1,
    conversationId: null,
    seenActiveResponse: new Set(),
    stepTexts: new Map(),
    lastAssistantText: '',
    sawUsage: false,
    completed: false,
    reply: undefined,
    failure: undefined,
    resultError: ''
  })

  const s1 = makeState()
  handleAgyEvent({ event: 'init', conversation_id: 'conv-delta' }, s1, ctx)
  handleAgyEvent({ event: 'step_update', step_update: { step_index: 1, state: 'ACTIVE', step_type: 'agent_response', text_delta: 'Fixed ' } }, s1, ctx)
  handleAgyEvent({ event: 'step_update', step_update: { step_index: 1, state: 'DONE', step_type: 'agent_response', text_delta: 'price.js\n', duration_seconds: 1.2, usage: { input_tokens: 100, cache_read_tokens: 50 } } }, s1, ctx)
  handleAgyEvent({ event: 'result', result: { conversation_id: 'conv-delta', status: 'SUCCESS', response: '', num_turns: 1 } }, s1, ctx)
  assert.equal(bound.id, 'conv-delta')
  assert.equal(s1.completed, true)
  assert.equal(s1.reply, 'Fixed price.js\n')
  assert.equal(s1.failure, undefined)

  const s2 = makeState()
  handleAgyEvent({ event: 'init', conversation_id: 'conv-denied' }, s2, ctx)
  handleAgyEvent({ event: 'step_update', step_update: { step_index: 2, state: 'ERROR', step_type: 'tool', tool_name: 'run_command', tool_info: { name: 'run_command', parameters: { CommandLine: 'node --test' }, error: { type: 'TOOL_ERROR', message: 'permission check failed for unsandboxed "node --test"' } } } }, s2, ctx)
  handleAgyEvent({ event: 'result', result: { conversation_id: 'conv-denied', status: 'SUCCESS', response: '', denied_actions: [{ action: 'command', display_name: 'Bash' }] } }, s2, ctx)
  assert.equal(s2.completed, true)
  assert.equal(s2.reply, '')
  assert.match(s2.failure, /agy permission denied \(Bash\)/)
  assert.equal(classify(s2.failure).class, 'adapter')
  assert.ok(infra.includes(classify(s2.failure).class))
})

test('AgySession passes --dangerously-skip-permissions by default and allows opting out via skipPermissions=false', async t => {
  const dir = makeTemp(t)
  const bin = join(dir, 'bin')
  const work = join(dir, 'work')
  mkdirSync(bin)
  mkdirSync(work)
  writeFakeCli(bin, 'agy', [
    "import { appendFileSync } from 'node:fs'",
    "import { createInterface } from 'node:readline'",
    "import { join } from 'node:path'",
    'const args = process.argv.slice(2)',
    'const emit = o => console.log(JSON.stringify(o))',
    "if (args.includes('/usage')) { emit({ status: 'SUCCESS', command: { name: 'usage', data: { groups: [] } } }); process.exit(0) }",
    "appendFileSync(join(process.cwd(), 'agy-args.jsonl'), JSON.stringify(args) + '\\n')",
    "emit({ event: 'init', conversation_id: 'conv-perm-1' })",
    'for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {',
    '  if (!line.trim()) continue',
    "  emit({ event: 'step_update', step_update: { step_index: 1, state: 'DONE', step_type: 'agent_response', text_delta: 'ok\\n' } })",
    "  emit({ event: 'result', result: { conversation_id: 'conv-perm-1', status: 'SUCCESS', response: 'ok\\n' } })",
    '}'
  ])

  const code = [
    "import { AgySession } from './lib/stream-workers.mjs'",
    'const cfg = JSON.parse(process.argv[1])',
    'const ctx = { cwd: cfg.work, signal: new AbortController().signal, owner() {}, ready() {}, bind() {}, event() {} }',
    'const s1 = AgySession.launch({ cwd: cfg.work, marker: cfg.marker + "1", review: false, addDirs: [] })',
    'const r1 = await s1.runTurn(ctx, "hi", { model: null, effortFlag: null })',
    'const matchesTrue = s1.matches({ cwd: cfg.work, model: undefined, effortFlag: undefined, review: false, skipPermissions: true, addDirs: [] })',
    'const matchesFalse = s1.matches({ cwd: cfg.work, model: undefined, effortFlag: undefined, review: false, skipPermissions: false, addDirs: [] })',
    'await s1.close()',
    'const s2 = AgySession.launch({ cwd: cfg.work, marker: cfg.marker + "2", review: true, skipPermissions: false, addDirs: [] })',
    'const r2 = await s2.runTurn(ctx, "review", { model: null, effortFlag: null })',
    'await s2.close()',
    'console.log(JSON.stringify({ r1, r2, matchesTrue, matchesFalse }))'
  ].join('\n')

  const out = await runInChild(
    { PATH: bin + delimiter + process.env.PATH },
    code,
    { work, marker: join(dir, 'marker') }
  )
  assert.equal(out.r1, 'ok\n')
  assert.equal(out.r2, 'ok\n')
  assert.equal(out.matchesTrue, true)
  assert.equal(out.matchesFalse, false)
  const logged = readFileSync(join(work, 'agy-args.jsonl'), 'utf8').trim().split('\n').map(JSON.parse)
  assert.equal(logged.length, 2)
  assert.equal(logged[0].includes('--dangerously-skip-permissions'), true)
  assert.equal(logged[1].includes('--dangerously-skip-permissions'), false)
})

test('crew.review allows reviewing an errored writer turn with verifiable worktree changes after adapter/infra failure, while still refusing errored turns with no work', async t => {
  const dir = makeTemp(t)
  const mainRepo = join(dir, 'repo')
  const stateDir = join(dir, 'state')
  mkdirSync(mainRepo)
  mkdirSync(stateDir)
  execFileSync('git', ['init', '-q'], { cwd: mainRepo })
  writeFileSync(join(mainRepo, 'price.js'), 'export const p = 1\n')
  execFileSync('git', ['add', 'price.js'], { cwd: mainRepo })
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@localhost', 'commit', '-qm', 'init'], { cwd: mainRepo })

  const store = new Store(false, join(stateDir, 'tickets.sqlite'))
  t.after(() => store.db.close())
  const crew = new Crew(store, { reserve: () => false, release() {} }, () => ({
    worker: 'agy',
    allow: ['agy', 'codex'],
    repoPath: mainRepo,
    entries: {}
  }))

  const tree = createTree(mainRepo, stateDir, 'fix-price')
  const w1 = store.create('fix-price', tree.cwd, 'gemini-4-neon-high', 'fix-price', 'high', 'agy')
  store.stmt('INSERT INTO collaboration(cid,worktree,branch,baseline) VALUES (?,?,?,?)').run(
    w1.id, tree.worktree, tree.branch, JSON.stringify({ head: 'HEAD', branch: tree.branch, files: {} })
  )
  store.accept(w1, 'Fix price calculation')
  writeFileSync(join(tree.cwd, 'price.js'), 'export const p = 2\n')
  store.finish(w1.id, 1, 'error', 'CLI returned no final result')
  assert.equal(store.problem(w1.id, 1).class, 'adapter')

  const reviewReceipt = await crew.review({ name: 'fix-price', by: 'codex' })
  assert.equal(reviewReceipt.reviewMode, 'blind')
  assert.equal(store.meta(store.byName(reviewReceipt.name).id).parent, w1.id)

  const w2 = store.create('no-work', mainRepo, 'gemini-4-neon-high', 'no-work', 'high', 'agy')
  store.stmt('INSERT INTO collaboration(cid,files) VALUES (?,?)').run(w2.id, JSON.stringify([]))
  store.accept(w2, 'Attempt with no diff')
  store.finish(w2.id, 1, 'error', 'CLI returned no final result')
  await assert.rejects(crew.review({ name: 'no-work', by: 'codex' }), /Review needs a completed writer turn/)

  const w3 = store.create('worker-err', mainRepo, 'gemini-4-neon-high', 'worker-err', 'high', 'agy')
  store.stmt('INSERT INTO collaboration(cid,files) VALUES (?,?)').run(w3.id, JSON.stringify([{ path: 'price.js', status: 'M' }]))
  store.accept(w3, 'Worker failure')
  store.finish(w3.id, 1, 'error', 'pi settled without an assistant message')
  await assert.rejects(crew.review({ name: 'worker-err', by: 'codex' }), /Review needs a completed writer turn/)
})

test('resolveCli probes ~/.local/bin fallback when PATH omits it while keeping PATH priority', { skip: process.platform === 'win32' }, async t => {
  const dir = makeTemp(t)
  const fakeHome = join(dir, 'home')
  const localBin = join(fakeHome, '.local', 'bin')
  const pathBin = join(dir, 'path-bin')
  const emptyBin = join(dir, 'empty-bin')
  mkdirSync(localBin, { recursive: true })
  mkdirSync(pathBin, { recursive: true })
  mkdirSync(emptyBin, { recursive: true })

  const localAgy = writeFakeCli(localBin, 'agy', [
    'const args = process.argv.slice(2)',
    "if (args.includes('--version')) { console.log('1.5.30'); process.exit(0) }",
    "if (args.includes('models')) { console.log('gemini-4-neon-high\\tGemini 4 Neon'); process.exit(0) }",
    "console.log('{}')"
  ])
  const pathAgy = writeFakeCli(pathBin, 'agy', ["console.log('path-agy')"])

  assert.equal(
    resolveCli('agy', { env: { PATH: emptyBin, HOME: fakeHome }, platform: 'linux' }),
    localAgy
  )
  assert.equal(
    resolveCli('agy', { env: { PATH: pathBin + ':' + emptyBin, HOME: fakeHome }, platform: 'linux' }),
    pathAgy
  )

  const detected = await runInChild(
    { PATH: emptyBin + ':' + join(process.execPath, '..'), HOME: fakeHome, BROCO_HOST_HOME: fakeHome },
    [
      "import { detectCli } from './lib/detect.mjs'",
      'const info = await detectCli("agy", process.cwd(), { refresh: true })',
      'console.log(JSON.stringify({ installed: info.installed, loginStatus: info.loginStatus, version: info.version, models: info.models.map(m => m.id) }))'
    ].join('\n')
  )
  assert.equal(detected.installed, true)
  assert.equal(detected.loginStatus, 'ready')
  assert.equal(detected.version, '1.5.30')
  assert.deepEqual(detected.models, ['gemini-4-neon-high'])
})

test('buildMuseArgs and museEnv construct muse exec commands, GCP XDG paths, and validate attachments', () => {
  assert.deepEqual(
    buildMuseArgs({ model: 'muse-ember-1.1', text: 'Implement feature' }),
    ['exec', '--yolo', '--json', '--model', 'muse-ember-1.1', '--', 'Implement feature']
  )
  assert.deepEqual(
    buildMuseArgs({
      model: 'muse-spark-1.3',
      session: '01a27333-e7ad-7722-b472-93d37cd92e7c',
      thinking: 'high',
      attachments: [{ path: '/tmp/shot.png', kind: 'image' }],
      text: '- Leading dash prompt'
    }),
    [
      'exec', '--yolo', '--json',
      '--session-id', '01a27333-e7ad-7722-b472-93d37cd92e7c',
      '--model', 'muse-spark-1.3',
      '--reasoning-effort', 'high',
      '--image', '/tmp/shot.png',
      '--', '- Leading dash prompt'
    ]
  )
  assert.deepEqual(
    buildMuseArgs({ model: 'muse', skipPermissions: false, text: 'hello' }),
    ['exec', '--json', '--', 'hello']
  )
  assert.throws(
    () => buildMuseArgs({ model: 'muse-ember-1.1', attachments: [{ path: '/tmp/doc.pdf', kind: 'pdf' }], text: 'read' }),
    /only supports image/
  )

  const envPosix = museEnv({ HOME: '/home/tester', XDG_CONFIG_HOME: '/wrong/cfg', XDG_DATA_HOME: '/wrong/data' }, 'linux')
  assert.deepEqual(envPosix, {
    XDG_CONFIG_HOME: join('/home/tester', '.config', 'muse-gcp'),
    XDG_DATA_HOME: join('/home/tester', '.local', 'share', 'muse-gcp')
  })
  const envHostHome = museEnv({ HOME: '/ignored', BROCO_HOST_HOME: '/host/home' }, 'linux')
  assert.deepEqual(envHostHome, {
    XDG_CONFIG_HOME: join('/host/home', '.config', 'muse-gcp'),
    XDG_DATA_HOME: join('/host/home', '.local', 'share', 'muse-gcp')
  })

  const catalog = loadCatalog('/nonexistent/overrides')
  const ember = matchModel('muse-ember-1.1', catalog)
  const spark = matchModel('muse-spark-1.3', catalog)
  assert.equal(ember?.vendor, 'Meta')
  assert.equal(spark?.vendor, 'Meta')
  assert.equal(ember?.modalities?.context_tokens, 1007997)
  assert.equal(workerVendor('muse', 'muse-ember-1.1', catalog), 'meta')
  assert.equal(workerVendor('muse', null, catalog), 'meta')
  assert.deepEqual(modelCapabilities('muse', {}, ember).input, { text: true, image: true, audio: false, video: false, pdf: false })
})

test('handleMuseEvent parses session IDs, tool lifecycle, usage, delta fallback, empty-reply errors, and failures', () => {
  const events = []
  const bound = []
  const ctx = {
    bind: (id, transport) => bound.push({ id, transport }),
    event: (kind, payload, detail) => events.push({ kind, payload, detail })
  }
  const makeState = () => ({
    transport: 'stream-json',
    sessionId: null,
    taskTools: new Map(),
    stepDeltaText: '',
    lastAssistantText: '',
    sawAnyRecord: false,
    sawMuseEvent: false,
    sawOutputDelta: false,
    sawUsage: false,
    completed: false,
    reply: undefined,
    failure: undefined,
    lastTaskError: '',
    resultError: ''
  })

  // Normal turn with tool call + usage + terminal reply
  const s1 = makeState()
  handleMuseEvent({ schema_version: 1, stream: { kind: 'session', id: 'sess-1' }, payload_type: 'runtime.command.accepted', payload: { kind: 'command_accepted' } }, s1, ctx)
  handleMuseEvent({ schema_version: 1, stream: { kind: 'session', id: 'sess-1' }, payload_type: 'task.lifecycle.proposed', payload: { kind: 'task_lifecycle', task_id: 't-1', event: { kind: 'proposed', task_id: 't-1', task_kind: 'tool.read_file' } } }, s1, ctx)
  handleMuseEvent({ schema_version: 1, stream: { kind: 'session', id: 'sess-1' }, payload_type: 'task.lifecycle.started', payload: { kind: 'task_lifecycle', task_id: 't-1', event: { kind: 'started', task_id: 't-1' } } }, s1, ctx)
  handleMuseEvent({ schema_version: 1, stream: { kind: 'session', id: 'sess-1' }, payload_type: 'tool.result', payload: { kind: 'tool_result', call_id: 'call-1', correlation_facts: { tool_name: 'read_file', outcome: 'success' }, text: 'Read text file `a.txt`.\n1|hello-from-file' } }, s1, ctx)
  handleMuseEvent({ schema_version: 1, stream: { kind: 'session', id: 'sess-1' }, payload_type: 'run.output.delta', payload: { kind: 'run_output_delta', text: 'hello-' } }, s1, ctx)
  handleMuseEvent({ schema_version: 1, stream: { kind: 'session', id: 'sess-1' }, payload_type: 'run.output.delta', payload: { kind: 'run_output_delta', text: 'from-file' } }, s1, ctx)
  handleMuseEvent({ schema_version: 1, stream: { kind: 'exec.usage', id: 'sess-1' }, payload_type: 'run.usage', payload: { kind: 'run_usage', models: [{ model: 'muse-ember-1.1', input_tokens: 33281, cached_tokens: 32756, output_tokens: 53 }] } }, s1, ctx)
  handleMuseEvent({ schema_version: 1, stream: { kind: 'session', id: 'sess-1' }, payload_type: 'run.terminal.completed', payload: { kind: 'run_terminal', terminal: 'completed', reason: null, text: 'hello-from-file' } }, s1, ctx)

  assert.deepEqual(bound, [{ id: 'sess-1', transport: 'stream-json' }])
  assert.equal(s1.completed, true)
  assert.equal(s1.reply, 'hello-from-file')
  assert.equal(s1.failure, undefined)
  assert.ok(events.some(e => e.kind === 'tool.started' && e.payload.tool === 'read_file'))
  assert.ok(events.some(e => e.kind === 'tool.completed' && e.payload.tool === 'read_file' && e.payload.outputPreview === '1|hello-from-file'))
  assert.equal(events.filter(e => e.detail === 'Writing reply').length, 1)
  assert.deepEqual(events.find(e => e.kind === 'usage')?.payload, { cachedInputTokens: 32756, inputTokens: 33281 })

  // Delta recovery when terminal text is empty
  const s2 = makeState()
  handleMuseEvent({ stream: { kind: 'session', id: 'sess-2' }, payload_type: 'run.output.delta', payload: { kind: 'run_output_delta', text: 'Recovered ' } }, s2, ctx)
  handleMuseEvent({ stream: { kind: 'session', id: 'sess-2' }, payload_type: 'run.output.delta', payload: { kind: 'run_output_delta', text: 'answer' } }, s2, ctx)
  handleMuseEvent({ stream: { kind: 'session', id: 'sess-2' }, payload_type: 'run.terminal.completed', payload: { kind: 'run_terminal', terminal: 'completed', reason: null, text: '' } }, s2, ctx)
  assert.equal(s2.completed, true)
  assert.equal(s2.reply, 'Recovered answer')
  assert.equal(s2.failure, undefined)

  // Empty completed reply without delta must surface as adapter failure, never empty success
  const s3 = makeState()
  handleMuseEvent({ stream: { kind: 'session', id: 'sess-3' }, payload_type: 'run.terminal.completed', payload: { kind: 'run_terminal', terminal: 'completed', reason: null, text: '' } }, s3, ctx)
  assert.equal(s3.completed, true)
  assert.equal(s3.reply, '')
  assert.match(s3.failure, /CLI returned no final result/)
  assert.equal(classify(s3.failure).class, 'adapter')
  assert.ok(infra.includes(classify(s3.failure).class))

  // Failed terminal with reason
  const s4 = makeState()
  handleMuseEvent({ stream: { kind: 'session', id: 'sess-4' }, payload_type: 'run.terminal.failed', payload: { kind: 'run_terminal', terminal: 'failed', reason: 'HTTP 429 Too Many Requests', text: '' } }, s4, ctx)
  assert.equal(s4.completed, true)
  assert.match(s4.failure, /muse turn failed: HTTP 429 Too Many Requests/)
  assert.equal(classify(s4.failure).class, 'quota')

  // Non-object JSON record throws protocol error
  assert.throws(() => handleMuseEvent(['not-an-object'], makeState(), ctx), /CLI output did not match its expected protocol/)
  assert.throws(() => handleMuseEvent(null, makeState(), ctx), /CLI output did not match its expected protocol/)
})

test('muse streamTurn injects GCP XDG env, supports --session-id resume, and classifies parse/protocol/API errors', async t => {
  const dir = makeTemp(t)
  const bin = join(dir, 'bin')
  const work = join(dir, 'work')
  const fakeHome = join(dir, 'home')
  mkdirSync(bin)
  mkdirSync(work)
  mkdirSync(fakeHome)

  writeFakeCli(bin, 'muse', [
    "import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'",
    "import { join } from 'node:path'",
    'const args = process.argv.slice(2)',
    'const emit = o => console.log(JSON.stringify(o))',
    "const val = f => args.includes(f) ? args[args.indexOf(f) + 1] : null",
    "const prompt = args.at(-1)",
    'const envCheck = {',
    '  XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME ?? null,',
    '  XDG_DATA_HOME: process.env.XDG_DATA_HOME ?? null,',
    '  BROCO_IN_WORKER: process.env.BROCO_IN_WORKER ?? null,',
    '  CLAUDECODE: process.env.CLAUDECODE ?? null,',
    '  CODEX_THREAD_ID: process.env.CODEX_THREAD_ID ?? null',
    '}',
    "appendFileSync(join(process.cwd(), 'muse-calls.jsonl'), JSON.stringify({ args, envCheck }) + '\\n')",
    "if (prompt === 'BAD_JSON') { console.log('not valid json at all'); process.exit(0) }",
    "if (prompt === 'WRONG_SCHEMA') { emit({ unrelated: true }); process.exit(0) }",
    "if (prompt === 'TRUNCATED_STREAM') {",
    "  emit({ schema_version: 1, stream: { kind: 'session', id: 'muse-sess-trunc' }, payload_type: 'run.lifecycle.started', payload: { kind: 'run_started' } })",
    '  process.exit(0)',
    '}',
    "if (prompt === 'EMPTY_REPLY') {",
    "  emit({ schema_version: 1, stream: { kind: 'session', id: 'muse-sess-empty' }, payload_type: 'run.terminal.completed', payload: { kind: 'run_terminal', terminal: 'completed', reason: null, text: '' } })",
    '  process.exit(0)',
    '}',
    "if (prompt === 'TRIGGER_429') {",
    "  emit({ schema_version: 1, stream: { kind: 'session', id: 'muse-sess-429' }, payload_type: 'run.terminal.failed', payload: { kind: 'run_terminal', terminal: 'failed', reason: 'HTTP 429 rate limit exceeded', text: '' } })",
    "  console.error('run ended with Failed: HTTP 429 rate limit exceeded')",
    '  process.exit(1)',
    '}',
    "if (prompt === 'TRIGGER_AUTH') {",
    "  console.error('missing meta credentials: run `muse login`')",
    '  process.exit(1)',
    '}',
    "const sid = val('--session-id') || 'muse-sess-fixed-1'",
    "emit({ schema_version: 1, stream: { kind: 'session', id: sid }, payload_type: 'runtime.command.accepted', payload: { kind: 'command_accepted' } })",
    "if (!val('--session-id')) {",
    "  writeFileSync(join(process.cwd(), 'muse-memo.txt'), prompt)",
    "  emit({ schema_version: 1, stream: { kind: 'session', id: sid }, payload_type: 'run.output.delta', payload: { kind: 'run_output_delta', text: 'ACK secret-muse-7788' } })",
    "  emit({ schema_version: 1, stream: { kind: 'exec.usage', id: sid }, payload_type: 'run.usage', payload: { kind: 'run_usage', models: [{ model: val('--model'), input_tokens: 33000, cached_tokens: 0, output_tokens: 15 }] } })",
    "  emit({ schema_version: 1, stream: { kind: 'session', id: sid }, payload_type: 'run.terminal.completed', payload: { kind: 'run_terminal', terminal: 'completed', reason: null, text: 'ACK secret-muse-7788' } })",
    '} else {',
    "  const saved = readFileSync(join(process.cwd(), 'muse-memo.txt'), 'utf8')",
    "  const reply = 'recalled:' + (saved.includes('MUSE_CODE_55') ? 'yes' : 'no')",
    "  emit({ schema_version: 1, stream: { kind: 'exec.usage', id: sid }, payload_type: 'run.usage', payload: { kind: 'run_usage', models: [{ model: val('--model'), input_tokens: 33200, cached_tokens: 32700, output_tokens: 20 }] } })",
    "  emit({ schema_version: 1, stream: { kind: 'session', id: sid }, payload_type: 'run.terminal.completed', payload: { kind: 'run_terminal', terminal: 'completed', reason: null, text: reply } })",
    '}'
  ])

  const childCode = [
    "import { streamTurn } from './lib/stream-workers.mjs'",
    'const cfg = JSON.parse(process.argv[1])',
    'const events1 = [], events2 = []',
    'let session = null',
    'const reply1 = await streamTurn({',
    "  provider: 'muse', model: 'muse-ember-1.1', thinking: 'high',",
    "  cwd: cfg.work, marker: cfg.marker, text: 'Remember MUSE_CODE_55',",
    '  signal: new AbortController().signal, owner() {}, ready() {},',
    '  bind: id => { session = id },',
    '  event: (kind, payload, detail) => events1.push({ kind, payload, detail })',
    '})',
    'const reply2 = await streamTurn({',
    "  provider: 'muse', model: 'muse-spark-1.3', session,",
    "  cwd: cfg.work, marker: cfg.marker, text: 'Recall code',",
    '  signal: new AbortController().signal, owner() {}, ready() {},',
    '  bind: id => { session = id },',
    '  event: (kind, payload, detail) => events2.push({ kind, payload, detail })',
    '})',
    'const errs = {}',
    "for (const key of ['BAD_JSON', 'WRONG_SCHEMA', 'TRUNCATED_STREAM', 'EMPTY_REPLY', 'TRIGGER_429', 'TRIGGER_AUTH']) {",
    '  try {',
    '    await streamTurn({',
    "      provider: 'muse', model: 'muse-ember-1.1', cwd: cfg.work, marker: cfg.marker, text: key,",
    '      signal: new AbortController().signal, owner() {}, ready() {}, bind() {}, event() {}',
    '    })',
    '  } catch (err) { errs[key] = { message: err.message, problem: err.problem ?? null } }',
    '}',
    'console.log(JSON.stringify({ reply1, reply2, session, events1, events2, errs }))'
  ].join('\n')

  const out = await runInChild(
    {
      PATH: bin + delimiter + process.env.PATH,
      HOME: fakeHome,
      BROCO_HOST_HOME: fakeHome,
      XDG_CONFIG_HOME: '/wrong/xdg/config',
      XDG_DATA_HOME: '/wrong/xdg/data',
      CLAUDECODE: '1',
      CODEX_THREAD_ID: 'host-codex',
      TEST_MUSE_SECRET: 'secret-muse-7788'
    },
    childCode,
    { work, marker: join(dir, 'marker') }
  )

  assert.equal(out.session, 'muse-sess-fixed-1')
  assert.equal(out.reply1, 'ACK [redacted]')
  assert.equal(out.reply2, 'recalled:yes')
  assert.deepEqual(out.events2.find(e => e.kind === 'usage')?.payload, { cachedInputTokens: 32700, inputTokens: 33200 })

  const calls = readFileSync(join(work, 'muse-calls.jsonl'), 'utf8').trim().split('\n').map(JSON.parse)
  assert.equal(calls.length, 8)
  assert.deepEqual(calls[0].args, ['exec', '--yolo', '--json', '--model', 'muse-ember-1.1', '--reasoning-effort', 'high', '--', 'Remember MUSE_CODE_55'])
  assert.deepEqual(calls[0].envCheck, {
    XDG_CONFIG_HOME: join(fakeHome, '.config', 'muse-gcp'),
    XDG_DATA_HOME: join(fakeHome, '.local', 'share', 'muse-gcp'),
    BROCO_IN_WORKER: '1',
    CLAUDECODE: null,
    CODEX_THREAD_ID: null
  })
  assert.deepEqual(calls[1].args, ['exec', '--yolo', '--json', '--session-id', 'muse-sess-fixed-1', '--model', 'muse-spark-1.3', '--', 'Recall code'])

  assert.equal(out.errs.BAD_JSON.problem.class, 'adapter')
  assert.match(out.errs.BAD_JSON.message, /expected protocol/)
  assert.equal(out.errs.WRONG_SCHEMA.problem.class, 'adapter')
  assert.match(out.errs.WRONG_SCHEMA.message, /expected protocol/)
  assert.equal(out.errs.TRUNCATED_STREAM.problem.class, 'adapter')
  assert.match(out.errs.TRUNCATED_STREAM.message, /CLI returned no final result/)
  assert.equal(out.errs.EMPTY_REPLY.problem.class, 'adapter')
  assert.match(out.errs.EMPTY_REPLY.message, /CLI returned no final result/)
  assert.equal(out.errs.TRIGGER_429.problem.class, 'quota')
  assert.equal(out.errs.TRIGGER_429.problem.retryable, true)
  assert.equal(out.errs.TRIGGER_AUTH.problem.class, 'auth')
  assert.equal(out.errs.TRIGGER_AUTH.problem.retryable, false)
})

test('detectCli probes ~/.local/bin/muse fallback with GCP XDG env, ignores stderr noise, hides secrets, and leaves quota unreported', { skip: process.platform === 'win32' }, async t => {
  const dir = makeTemp(t)
  const fakeHome = join(dir, 'home')
  const localBin = join(fakeHome, '.local', 'bin')
  const museCfgDir = join(fakeHome, '.config', 'muse-gcp', 'muse')
  const emptyBin = join(dir, 'empty-bin')
  mkdirSync(localBin, { recursive: true })
  mkdirSync(museCfgDir, { recursive: true })
  mkdirSync(emptyBin, { recursive: true })

  writeFileSync(join(museCfgDir, 'settings.json'), JSON.stringify({
    provider: 'meta',
    model: 'muse-ember-1.1',
    endpoint_transport: { auth: 'bearer', bearer_command: 'secret-token-never-leak-4411' },
    model_catalog: [
      { model_id: 'muse-spark-1.3', display_label: 'Muse Spark 1.3 (Google Cloud)', context_limit: 1007997 },
      {
        model_id: 'muse-ember-1.1',
        display_label: 'Muse Ember 1.1 (Google Cloud)',
        context_limit: 1007997,
        is_default: true,
        reasoning_effort_variants: [{ tier: 'minimal' }, { tier: 'low' }, { tier: 'medium' }, { tier: 'high' }, { tier: 'xhigh' }, { tier: 'max' }]
      }
    ]
  }))

  const modeFile = join(dir, 'muse-mode.txt')
  writeFileSync(modeFile, 'ready')

  writeFakeCli(localBin, 'muse', [
    "import { readFileSync } from 'node:fs'",
    'const args = process.argv.slice(2)',
    "if (!process.env.XDG_CONFIG_HOME?.endsWith('/.config/muse-gcp') || !process.env.XDG_DATA_HOME?.endsWith('/.local/share/muse-gcp')) {",
    "  console.error('wrong XDG env: ' + process.env.XDG_CONFIG_HOME + ' / ' + process.env.XDG_DATA_HOME)",
    '  process.exit(1)',
    '}',
    "if (args.includes('--version')) { console.log('Muse Code 1.4.28 (1.4.28-R10562.1)'); process.exit(0) }",
    "if (args[0] === 'exec' && args.includes('--list-models')) {",
    "  console.error('muse: local session messaging disabled: session logging is required')",
    `  if (readFileSync(${JSON.stringify(modeFile)}, 'utf8').trim() === 'signed-out') {`,
    "    console.error('missing meta credentials: run `muse login`')",
    '    process.exit(1)',
    '  }',
    "  console.log('muse-ember-1.1\\nmuse-spark-1.3')",
    '  process.exit(0)',
    '}',
    'process.exit(2)'
  ])

  const detected = await runInChild(
    {
      PATH: emptyBin + ':' + join(process.execPath, '..'),
      HOME: fakeHome,
      BROCO_HOST_HOME: fakeHome,
      XDG_CONFIG_HOME: '/wrong/config',
      XDG_DATA_HOME: '/wrong/data'
    },
    [
      "import { writeFileSync } from 'node:fs'",
      "import { detectCli } from './lib/detect.mjs'",
      'const cfg = JSON.parse(process.argv[1])',
      'const ready = await detectCli("muse", process.cwd(), { refresh: true })',
      'writeFileSync(cfg.modeFile, "signed-out")',
      'const signedOut = await detectCli("muse", process.cwd(), { refresh: true })',
      'console.log(JSON.stringify({ ready, signedOut }))'
    ].join('\n'),
    { modeFile }
  )

  assert.equal(detected.ready.installed, true)
  assert.equal(detected.ready.version, 'Muse Code 1.4.28 (1.4.28-R10562.1)')
  assert.equal(detected.ready.loginStatus, 'ready')
  assert.equal(detected.ready.defaultModel, 'muse-ember-1.1')
  assert.deepEqual(detected.ready.efforts, ['minimal', 'low', 'medium', 'high', 'xhigh', 'max'])
  assert.deepEqual(detected.ready.models.map(m => m.id), ['muse-ember-1.1', 'muse-spark-1.3'])
  assert.equal(detected.ready.models[0].contextWindow, 1007997)
  assert.equal(detected.ready.quota, undefined)
  assert.equal(JSON.stringify(detected.ready).includes('secret-token-never-leak-4411'), false)
  assert.equal(detected.signedOut.loginStatus, 'signed-out')
})
