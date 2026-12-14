import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import test from 'node:test'
import { promisify } from 'node:util'
import { repo, socketFor } from '../lib/paths.mjs'
import { harness, prependPath, until, writeFakeCli } from './harness.mjs'

const exec = promisify(execFile)
const bin = join(repo, 'bin/broco')

async function runCli(args, { env, cwd }) {
  try {
    const res = await exec(process.execPath, [bin, ...args], { env, cwd, timeout: 100000 })
    return { code: 0, stdout: res.stdout, stderr: res.stderr }
  } catch (err) {
    return { code: err.code ?? 1, stdout: err.stdout ?? '', stderr: err.stderr ?? '' }
  }
}

function makeProxyAwareAgy(binDir, cwd) {
  const probeLog = join(cwd, 'probe-log.jsonl')
  const turnLog = join(cwd, 'turn-log.jsonl')
  const validProxyFile = join(cwd, 'valid-proxy.txt')
  writeFakeCli(binDir, 'agy', [
    "import { randomUUID } from 'node:crypto'",
    "import { appendFileSync, existsSync, readFileSync } from 'node:fs'",
    "import { createInterface } from 'node:readline'",
    'const args = process.argv.slice(2)',
    'const emit = e => console.log(JSON.stringify(e))',
    "const value = flag => args.includes(flag) ? args[args.indexOf(flag) + 1] : args.find(s => s.startsWith(flag + '='))?.slice(flag.length + 1) ?? null",
    'const probeLog = ' + JSON.stringify(probeLog),
    'const turnLog = ' + JSON.stringify(turnLog),
    'const validProxyFile = ' + JSON.stringify(validProxyFile),
    "if (args.includes('--version')) { console.log('agy-proxy-fixture 1.0'); process.exit(0) }",
    "if (args.includes('models')) {",
    "  appendFileSync(probeLog, JSON.stringify({ cmd: 'models', pid: process.pid, ppid: process.ppid, proxy: process.env.HTTPS_PROXY ?? null }) + '\\n')",
    "  console.log('fixture-model\\tFixture model')",
    '  process.exit(0)',
    '}',
    "if (args.includes('/effort')) { emit({ status: 'SUCCESS', command: { name: 'effort', data: { current: 'low', available: ['low', 'high'] } } }); process.exit(0) }",
    "if (args.includes('/model')) { emit({ status: 'SUCCESS', command: { name: 'model', data: { id: 'fixture-model' } } }); process.exit(0) }",
    "if (args.includes('/usage')) { emit({ status: 'SUCCESS', command: { name: 'usage', data: { groups: [] } } }); process.exit(0) }",
    "if (value('--input-format') !== 'stream-json' || value('--output-format') !== 'stream-json') { console.error('unexpected agy format'); process.exit(2) }",
    "const id = value('--conversation') || randomUUID()",
    'let inited = false',
    'let turns = 0',
    'for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {',
    '  if (!line.trim()) continue',
    '  const msg = JSON.parse(line)',
    "  const prompt = typeof msg.message?.content === 'string' ? msg.message.content : ''",
    '  const currentProxy = process.env.HTTPS_PROXY ?? ""',
    '  const expectedProxy = existsSync(validProxyFile) ? readFileSync(validProxyFile, "utf8").trim() : ""',
    "  appendFileSync(turnLog, JSON.stringify({ pid: process.pid, ppid: process.ppid, proxy: currentProxy || null, expectedProxy: expectedProxy || null, prompt }) + '\\n')",
    '  if (!inited) { inited = true; emit({ event: "init", conversation_id: id }) }',
    '  turns += 1',
    '  if (prompt.includes("trigger-policy")) {',
    '    emit({ event: "result", result: { conversation_id: id, status: "ERROR", response: "", error: "This content was flagged for possible cybersecurity risk." } })',
    '    process.exit(1)',
    '  }',
    '  if (!prompt.includes("bypass-proxy-check") && currentProxy !== expectedProxy) {',
    '    emit({ event: "result", result: { conversation_id: id, status: "ERROR", response: "", error: "Eligibility check failed: Post \\"https://daily-cloudcode-pa.googleapis.com/v1internal:loadCodeAssist\\": Proxy Authentication Required" } })',
    '    process.exit(1)',
    '  }',
    '  emit({ event: "step_update", step_update: { step_index: 1, step_type: "agent_response", state: "DONE", usage: { input_tokens: 100, cache_read_tokens: 50 } } })',
    '  emit({ event: "result", result: { conversation_id: id, status: "SUCCESS", response: "ok:" + prompt + ":proxy=" + currentProxy, num_turns: turns } })',
    '}'
  ])
  return { probeLog, turnLog, validProxyFile }
}

function readJsonLines(path) {
  if (!existsSync(path)) return []
  return readFileSync(path, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
}

test('proxy auth error on stale warm runner triggers one restart with fresh client env, retries once, succeeds, and records visible audit trail', async t => {
  const h = harness(t)
  const fakeBin = join(h.base, 'fake-bin')
  mkdirSync(fakeBin)
  const { probeLog, turnLog, validProxyFile } = makeProxyAwareAgy(fakeBin, h.cwd)
  const baseEnv = prependPath({ ...h.env }, fakeBin)
  const tokenV1 = 'http://user:token-v1@127.0.0.1:18080'
  const tokenV2 = 'http://user:token-v2@127.0.0.1:18080'
  const env1 = { ...baseEnv, HTTPS_PROXY: tokenV1 }
  const env2 = { ...baseEnv, HTTPS_PROXY: tokenV2 }

  writeFileSync(validProxyFile, tokenV1)
  const initRes = await runCli(['init', '--allow', 'agy', '--json'], { env: env1, cwd: h.cwd })
  assert.equal(initRes.code, 0, initRes.stderr)

  const turn1 = await runCli(['say', 'warm-job', 'turn one', '--json'], { env: env1, cwd: h.cwd })
  assert.equal(turn1.code, 0, turn1.stderr)
  assert.equal(JSON.parse(turn1.stdout).reply, 'ok:turn one:proxy=http://user:[redacted]@127.0.0.1:18080')
  const pid1 = await h.runnerPid()

  writeFileSync(validProxyFile, tokenV2)
  const turn2 = await runCli(['say', 'warm-job', 'turn two', '--json'], { env: env2, cwd: h.cwd })
  assert.equal(turn2.code, 0, turn2.stderr)
  const pid2 = await h.runnerPid()
  assert.notEqual(pid2, pid1)

  const parsed = JSON.parse(turn2.stdout)
  assert.equal(parsed.status, 'done')
  assert.equal(parsed.turn, 3)
  assert.equal(parsed.retriedTurn, 2)
  assert.equal(parsed.reply, 'ok:turn two:proxy=http://user:[redacted]@127.0.0.1:18080')
  assert.equal(parsed.runnerSelfHeal.triggered, true)
  assert.equal(parsed.runnerSelfHeal.restarted, true)
  assert.equal(parsed.runnerSelfHeal.alreadyRestarted, false)
  assert.equal(parsed.runnerSelfHeal.reason, 'proxy')
  assert.equal(parsed.runnerSelfHeal.previousPid, pid1)
  assert.equal(parsed.runnerSelfHeal.pid, pid2)
  assert.equal(parsed.runnerSelfHeal.retriedTurn, 2)
  assert.equal(parsed.runnerSelfHeal.retryTurn, 3)

  assert.match(turn2.stderr, /Runner self-heal:.*restarted runner/)
  assert.match(turn2.stderr, new RegExp(String(pid1) + '\\s*->\\s*' + String(pid2)))

  const shown = JSON.parse((await runCli(['show', 'warm-job', '--json'], { env: env2, cwd: h.cwd })).stdout)
  const healEvents = shown.timeline.filter(e => e.kind === 'bro.self_heal')
  assert.equal(healEvents.length, 1)
  assert.equal(healEvents[0].turn, 3)
  assert.match(healEvents[0].summary, new RegExp(String(pid1) + '\\s*->\\s*' + String(pid2)))

  const turnTwoLogs = readJsonLines(turnLog).filter(r => r.prompt === 'turn two')
  assert.equal(turnTwoLogs.length, 2)
  assert.equal(turnTwoLogs[0].proxy, tokenV1)
  assert.equal(turnTwoLogs[1].proxy, tokenV2)

  const rosterRes = await runCli(['roster', '--refresh', '--json'], { env: env2, cwd: h.cwd })
  assert.equal(rosterRes.code, 0, rosterRes.stderr)
  const probesAfter = readJsonLines(probeLog).filter(r => r.ppid === pid2)
  assert.ok(probesAfter.length >= 1)
  assert.equal(probesAfter.at(-1).proxy, tokenV2)
})

test('brand-new say heals runner-inherited stale proxy in text mode and done infers pass instead of rework', async t => {
  const h = harness(t)
  const fakeBin = join(h.base, 'fake-bin')
  mkdirSync(fakeBin)
  const { validProxyFile } = makeProxyAwareAgy(fakeBin, h.cwd)
  const baseEnv = prependPath({ ...h.env }, fakeBin)
  const staleProxy = 'http://user:expired@127.0.0.1:18080'
  const envStale = { ...baseEnv, HTTPS_PROXY: staleProxy }
  const envFresh = { ...baseEnv }
  delete envFresh.HTTPS_PROXY

  writeFileSync(validProxyFile, '')
  assert.equal((await runCli(['init', '--allow', 'agy', '--json'], { env: envStale, cwd: h.cwd })).code, 0)
  const pid1 = await h.runnerPid()

  const sayRes = await runCli(['say', 'fresh-job', 'first turn'], { env: envFresh, cwd: h.cwd })
  assert.equal(sayRes.code, 0, sayRes.stderr)
  const pid2 = await h.runnerPid()
  assert.notEqual(pid2, pid1)
  assert.equal(sayRes.stdout.trim(), 'ok:first turn:proxy=')
  assert.match(sayRes.stderr, /Runner self-heal:.*restarted runner/)
  assert.match(sayRes.stderr, new RegExp(String(pid1) + '\\s*->\\s*' + String(pid2)))

  const doneRes = await runCli(['done', 'fresh-job', '--json'], { env: envFresh, cwd: h.cwd })
  assert.equal(doneRes.code, 0, doneRes.stderr)
  assert.equal(JSON.parse(doneRes.stdout).outcome, 'pass')
})

test('persistent proxy error after restart reports original error and does not loop restarts', async t => {
  const h = harness(t)
  const fakeBin = join(h.base, 'fake-bin')
  mkdirSync(fakeBin)
  const { turnLog, validProxyFile } = makeProxyAwareAgy(fakeBin, h.cwd)
  const baseEnv = prependPath({ ...h.env }, fakeBin)
  const tokenV1 = 'http://user:token-v1@127.0.0.1:18080'
  const tokenV2 = 'http://user:token-v2@127.0.0.1:18080'
  const tokenV3 = 'http://user:token-v3@127.0.0.1:18080'
  const env1 = { ...baseEnv, HTTPS_PROXY: tokenV1 }
  const env2 = { ...baseEnv, HTTPS_PROXY: tokenV2 }

  writeFileSync(validProxyFile, tokenV3)
  assert.equal((await runCli(['init', '--allow', 'agy', '--json'], { env: env1, cwd: h.cwd })).code, 0)
  const pid1 = await h.runnerPid()

  const failedRes = await runCli(['say', 'still-bad', 'always fails', '--json'], { env: env2, cwd: h.cwd })
  assert.notEqual(failedRes.code, 0)
  const pid2 = await h.runnerPid()
  assert.notEqual(pid2, pid1)

  const parsed = JSON.parse(failedRes.stdout)
  assert.equal(parsed.status, 'error')
  assert.equal(parsed.turn, 2)
  assert.equal(parsed.retriedTurn, 1)
  assert.equal(parsed.problem.class, 'proxy')
  assert.equal(parsed.runnerSelfHeal.triggered, true)
  assert.equal(parsed.runnerSelfHeal.restarted, true)
  assert.equal(parsed.runnerSelfHeal.previousPid, pid1)
  assert.equal(parsed.runnerSelfHeal.pid, pid2)

  const notices = failedRes.stderr.match(/Runner self-heal:/g) ?? []
  assert.equal(notices.length, 1)
  assert.match(failedRes.stderr, /Problem: proxy/)
  assert.match(failedRes.stderr, /Proxy Authentication Required/)

  const attempts = readJsonLines(turnLog).filter(r => r.prompt === 'always fails')
  assert.equal(attempts.length, 2)
  assert.equal(await h.runnerPid(), pid2)

  const shown = JSON.parse((await runCli(['show', 'still-bad', '--json'], { env: env2, cwd: h.cwd })).stdout)
  assert.equal(shown.turn, 2)
  assert.equal(shown.status, 'error')
  assert.equal(shown.flag, 'error')
  assert.equal(shown.timeline.filter(e => e.kind === 'bro.self_heal').length, 1)
})

test('normal dispatch and non-proxy errors do not trigger runner restart', async t => {
  const h = harness(t)
  const fakeBin = join(h.base, 'fake-bin')
  mkdirSync(fakeBin)
  const { turnLog, validProxyFile } = makeProxyAwareAgy(fakeBin, h.cwd)
  const baseEnv = prependPath({ ...h.env }, fakeBin)
  const token = 'http://user:token-ok@127.0.0.1:18080'
  const env = { ...baseEnv, HTTPS_PROXY: token }

  writeFileSync(validProxyFile, token)
  assert.equal((await runCli(['init', '--allow', 'agy', '--json'], { env, cwd: h.cwd })).code, 0)
  const pid1 = await h.runnerPid()

  const okRes = await runCli(['say', 'normal-job', 'hello', '--json'], { env, cwd: h.cwd })
  assert.equal(okRes.code, 0, okRes.stderr)
  assert.equal(okRes.stderr, '')
  assert.equal(JSON.parse(okRes.stdout).runnerSelfHeal, undefined)
  assert.equal(await h.runnerPid(), pid1)

  const policyRes = await runCli(['say', 'policy-job', 'trigger-policy', '--json'], { env, cwd: h.cwd })
  assert.notEqual(policyRes.code, 0)
  assert.equal(await h.runnerPid(), pid1)
  assert.doesNotMatch(policyRes.stderr, /Runner self-heal/)
  const parsedPolicy = JSON.parse(policyRes.stdout)
  assert.equal(parsedPolicy.problem.class, 'policy')
  assert.equal(parsedPolicy.turn, 1)
  assert.equal(parsedPolicy.runnerSelfHeal, undefined)
  assert.equal(readJsonLines(turnLog).filter(r => r.prompt === 'trigger-policy').length, 1)
})

test('self-heal skips automatic restart when unrelated active work is running on the runner', async t => {
  const h = harness(t)
  const fakeBin = join(h.base, 'fake-bin')
  mkdirSync(fakeBin)
  const { validProxyFile } = makeProxyAwareAgy(fakeBin, h.cwd)
  const baseEnv = prependPath({ ...h.env }, fakeBin)
  const staleProxy = 'http://user:expired@127.0.0.1:18080'
  const envStale = { ...baseEnv, HTTPS_PROXY: staleProxy }
  const envFresh = { ...baseEnv }
  delete envFresh.HTTPS_PROXY

  writeFileSync(validProxyFile, '')
  assert.equal((await runCli(['init', '--allow', 'codex,agy', '--default-worker', 'codex', '--concurrency', '2', '--json'], { env: envStale, cwd: h.cwd })).code, 0)
  const pid1 = await h.runnerPid()

  const holdRes = await runCli(['say', 'busy-codex', 'hold', '--worker', 'codex', '--bg', '--json'], { env: envStale, cwd: h.cwd })
  assert.equal(holdRes.code, 0, holdRes.stderr)
  await until(() => h.query("SELECT status FROM conversations WHERE name='busy-codex'")[0]?.status === 'running')

  const failRes = await runCli(['say', 'blocked-agy', 'needs proxy', '--worker', 'agy', '--json'], { env: envFresh, cwd: h.cwd })
  assert.notEqual(failRes.code, 0)
  assert.equal(await h.runnerPid(), pid1)
  assert.match(failRes.stderr, /Runner self-heal skipped:.*active work \(running=1/)
  const parsed = JSON.parse(failRes.stdout)
  assert.equal(parsed.problem.class, 'proxy')
  assert.equal(parsed.runnerSelfHeal.restarted, false)
  assert.equal(parsed.runnerSelfHeal.skipped, 'active-work')

  const finishRes = await runCli(['say', 'busy-codex', 'finish', '--json'], { env: envFresh, cwd: h.cwd })
  assert.equal(finishRes.code, 0, finishRes.stderr)
  assert.equal(JSON.parse(finishRes.stdout).reply, 'released')

  const retryHealRes = await runCli(['retry', 'blocked-agy', '--json'], { env: envFresh, cwd: h.cwd })
  assert.equal(retryHealRes.code, 0, retryHealRes.stderr)
  const pid2 = await h.runnerPid()
  assert.notEqual(pid2, pid1)
  const parsedRetry = JSON.parse(retryHealRes.stdout)
  assert.equal(parsedRetry.status, 'done')
  assert.equal(parsedRetry.reply, 'ok:needs proxy:proxy=')
  assert.equal(parsedRetry.runnerSelfHeal.restarted, true)
  assert.equal(parsedRetry.runnerSelfHeal.previousPid, pid1)
  assert.equal(parsedRetry.runnerSelfHeal.pid, pid2)
  assert.match(retryHealRes.stderr, /Runner self-heal:.*restarted runner/)
})

test('review and map dispatch paths self-heal once without duplicating review tickets or re-running healthy shards', async t => {
  const h = harness(t)
  const fakeBin = join(h.base, 'fake-bin')
  mkdirSync(fakeBin)
  const { turnLog, validProxyFile } = makeProxyAwareAgy(fakeBin, h.cwd)
  const baseEnv = prependPath({ ...h.env }, fakeBin)
  const staleProxy = 'http://user:expired@127.0.0.1:18080'
  const envStale = { ...baseEnv, HTTPS_PROXY: staleProxy }
  const envFresh = { ...baseEnv }
  delete envFresh.HTTPS_PROXY

  writeFileSync(validProxyFile, '')
  assert.equal((await runCli(['init', '--allow', 'codex,agy', '--default-worker', 'codex', '--concurrency', '2', '--json'], { env: envStale, cwd: h.cwd })).code, 0)
  assert.equal((await runCli(['say', 'writer', 'write change', '--worker', 'codex', '--json'], { env: envStale, cwd: h.cwd })).code, 0)
  const pid1 = await h.runnerPid()

  const reviewRes = await runCli(['review', 'writer', '--by', 'agy', '--json'], { env: envFresh, cwd: h.cwd })
  assert.equal(reviewRes.code, 0, reviewRes.stderr)
  const pid2 = await h.runnerPid()
  assert.notEqual(pid2, pid1)
  const parsedReview = JSON.parse(reviewRes.stdout)
  assert.equal(parsedReview.status, 'done')
  assert.equal(parsedReview.reviewMode, 'blind')
  assert.equal(parsedReview.turn, 2)
  assert.equal(parsedReview.retriedTurn, 1)
  assert.equal(parsedReview.runnerSelfHeal.restarted, true)
  assert.match(reviewRes.stderr, /Runner self-heal:.*restarted runner/)

  const writerShow = JSON.parse((await runCli(['show', 'writer', '--json'], { env: envFresh, cwd: h.cwd })).stdout)
  assert.equal(writerShow.reviews.length, 1)
  assert.equal(writerShow.reviews[0].id, parsedReview.name)

  assert.equal((await runCli(['shutdown'], { env: envFresh, cwd: h.cwd })).code, 0)
  assert.equal((await runCli(['ls', '--json'], { env: envStale, cwd: h.cwd })).code, 0)
  const pid3 = await h.runnerPid()

  const mapRes = await runCli(['map', 'batch-heal', '--brief', '{input}', '--inputs', 'needs-heal,bypass-proxy-check', '--worker', 'agy', '--json'], { env: envFresh, cwd: h.cwd })
  assert.equal(mapRes.code, 0, mapRes.stderr)
  const pid4 = await h.runnerPid()
  assert.notEqual(pid4, pid3)
  const parsedMap = JSON.parse(mapRes.stdout)
  assert.equal(parsedMap.counts.review, 2)
  assert.equal(parsedMap.counts.error, 0)
  assert.equal(parsedMap.runnerSelfHeal.restarted, true)
  assert.deepEqual(parsedMap.runnerSelfHeal.retriedShards, ['batch-heal-1'])
  assert.equal(parsedMap.shards.find(s => s.name === 'batch-heal-1').turn, 2)
  assert.equal(parsedMap.shards.find(s => s.name === 'batch-heal-2').turn, 1)
  assert.equal(readJsonLines(turnLog).filter(r => r.prompt === 'bypass-proxy-check').length, 1)
})

test('restartRunner detects when another client already restarted the runner and avoids double-restart', async t => {
  const h = harness(t)
  assert.equal((await runCli(['init', '--allow', 'codex', '--json'], { env: h.env, cwd: h.cwd })).code, 0)
  const pid1 = await h.runnerPid()
  assert.equal((await runCli(['shutdown'], { env: h.env, cwd: h.cwd })).code, 0)
  assert.equal((await runCli(['ls', '--json'], { env: h.env, cwd: h.cwd })).code, 0)
  const pid2 = await h.runnerPid()
  assert.notEqual(pid2, pid1)

  const script = "import { restartRunner } from './lib/client.mjs'\n" +
    'const res = await restartRunner({ previousPid: Number(process.argv[1]) })\n' +
    'console.log(JSON.stringify(res))\n'
  const { stdout } = await exec(process.execPath, ['--input-type=module', '-e', script, String(pid1)], { cwd: repo, env: h.env, timeout: 15000 })
  const outcome = JSON.parse(stdout.trim())
  assert.equal(outcome.restarted, false)
  assert.equal(outcome.alreadyRestarted, true)
  assert.equal(outcome.previousPid, pid1)
  assert.equal(outcome.runner.pid, pid2)
  assert.equal(await h.runnerPid(), pid2)

  const stopScript = "import { shutdown } from './lib/client.mjs'\n" +
    "await shutdown({ reason: 'proxy-self-heal', previousPid: Number(process.argv[1]) })\n"
  await exec(process.execPath, ['--input-type=module', '-e', stopScript, String(pid2)], { cwd: repo, env: h.env, timeout: 15000 })
  const offlineStatus = JSON.parse((await runCli(['status', '--json'], { env: h.env, cwd: h.cwd })).stdout)
  assert.equal(offlineStatus.runner.online, false)
  assert.match(offlineStatus.runner.lastStopReason ?? '', /^shutdown-rpc:proxy-self-heal:caller=\d+$/)
})

test('active-work guard fails closed when /status is unreachable and dispatch-throw JSON retains runnerSelfHeal', async t => {
  const h = harness(t)
  const socket = socketFor(h.data)
  if (process.platform !== 'win32') rmSync(socket, { force: true })
  const fakePid = 999990
  let statusMode = 'error'
  const requests = []
  const server = createServer((req, res) => {
    requests.push([req.method, req.url])
    if (req.url === '/ready') {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ pid: fakePid, protocol: 15, credentialProxy: true }))
      return
    }
    if (req.url === '/status') {
      if (statusMode === 'reset') {
        req.socket.destroy()
        return
      }
      res.setHeader('Content-Type', 'application/json')
      if (statusMode === 'incomplete') {
        res.end(JSON.stringify({ runner: {}, totals: {} }))
        return
      }
      res.statusCode = 400
      res.end(JSON.stringify({ error: 'status probe unavailable' }))
      return
    }
    if (req.url === '/context') {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ found: true, projectId: 'proj-1', database: join(h.data, 'tickets.sqlite'), defaultCwd: h.cwd, implicit: false, globalConfigured: true }))
      return
    }
    if (req.url === '/say' || req.url === '/map') {
      res.setHeader('Content-Type', 'application/json')
      res.statusCode = 400
      res.end(JSON.stringify({ error: 'HTTP 407 Proxy Authentication Required' }))
      return
    }
    if (req.url === '/shutdown') {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ status: 'offline' }))
      return
    }
    res.statusCode = 400
    res.end(JSON.stringify({ error: 'unexpected endpoint: ' + req.url }))
  })
  server.listen(socket)
  await once(server, 'listening')
  try {
    const script = "import { restartRunner } from './lib/client.mjs'\n" +
      'const res = await restartRunner({ previousPid: Number(process.argv[1]) })\n' +
      'console.log(JSON.stringify(res))\n'

    for (const mode of ['error', 'reset', 'incomplete']) {
      statusMode = mode
      const { stdout } = await exec(process.execPath, ['--input-type=module', '-e', script, String(fakePid)], { cwd: repo, env: h.env, timeout: 15000 })
      const outcome = JSON.parse(stdout.trim())
      assert.equal(outcome.restarted, false, mode)
      assert.equal(outcome.alreadyRestarted, false, mode)
      assert.equal(outcome.skipped, 'status-unreachable', mode)
      assert.ok(outcome.statusError, mode)
    }
    assert.equal(requests.some(([, u]) => u === '/shutdown'), false)

    statusMode = 'error'
    const sayFail = await runCli(['say', 'blocked-by-status', 'hello', '--json'], { env: h.env, cwd: h.cwd })
    assert.notEqual(sayFail.code, 0)
    assert.equal(requests.some(([, u]) => u === '/shutdown'), false)
    assert.match(sayFail.stderr, /Runner self-heal skipped:.*status could not be verified/)
    const sayJson = JSON.parse(sayFail.stdout.trim())
    assert.match(sayJson.error, /407 Proxy Authentication Required/)
    assert.equal(sayJson.runnerSelfHeal.triggered, true)
    assert.equal(sayJson.runnerSelfHeal.restarted, false)
    assert.equal(sayJson.runnerSelfHeal.skipped, 'status-unreachable')
    assert.match(sayJson.runnerSelfHeal.statusError, /status probe unavailable/)

    statusMode = 'reset'
    const mapFail = await runCli(['map', 'blocked-map', '--brief', '{input}', '--inputs', 'a', '--json'], { env: h.env, cwd: h.cwd })
    assert.notEqual(mapFail.code, 0)
    assert.equal(requests.some(([, u]) => u === '/shutdown'), false)
    assert.match(mapFail.stderr, /Runner self-heal skipped:.*status could not be verified/)
    const mapJson = JSON.parse(mapFail.stdout.trim())
    assert.match(mapJson.error, /407 Proxy Authentication Required/)
    assert.equal(mapJson.runnerSelfHeal.triggered, true)
    assert.equal(mapJson.runnerSelfHeal.restarted, false)
    assert.equal(mapJson.runnerSelfHeal.skipped, 'status-unreachable')
  } finally {
    if (server.listening) await new Promise(resolve => server.close(resolve))
    if (process.platform !== 'win32') rmSync(socket, { force: true })
  }
})

test('sync dispatch-throw self-heal records bro.self_heal timeline on review re-send and batch retry', async t => {
  const h = harness(t)
  const fakeBin = join(h.base, 'fake-bin')
  mkdirSync(fakeBin)
  const { validProxyFile } = makeProxyAwareAgy(fakeBin, h.cwd)
  const envFresh = prependPath({ ...h.env }, fakeBin)
  delete envFresh.HTTPS_PROXY

  writeFileSync(validProxyFile, '')
  assert.equal((await runCli(['init', '--allow', 'codex,agy', '--default-worker', 'codex', '--concurrency', '2', '--json'], { env: envFresh, cwd: h.cwd })).code, 0)
  assert.equal((await runCli(['say', 'writer', 'write change', '--worker', 'codex', '--json'], { env: envFresh, cwd: h.cwd })).code, 0)

  const staleEnv = { ...envFresh, HTTPS_PROXY: 'http://user:expired@127.0.0.1:18080' }
  assert.equal((await runCli(['map', 'batch-sync', '--brief', '{input}', '--inputs', 'shard-a,shard-b', '--worker', 'agy', '--bg', '--json'], { env: staleEnv, cwd: h.cwd })).code, 0)
  await until(async () => {
    const res = await runCli(['show', 'batch-sync', '--json'], { env: envFresh, cwd: h.cwd })
    if (res.code !== 0) return false
    const detail = JSON.parse(res.stdout)
    return detail.finished && detail.counts.error === 2
  })

  const projectId = readFileSync(join(h.cwd, '.broco', 'project-id'), 'utf8').trim()
  const database = join(h.data, 'projects', projectId, 'tickets.sqlite')
  assert.equal((await runCli(['shutdown'], { env: envFresh, cwd: h.cwd })).code, 0)

  const startProxyFailMock = async (failPath, fakePid) => {
    const socket = socketFor(h.data)
    if (process.platform !== 'win32') rmSync(socket, { force: true })
    const server = createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json')
      if (req.url === '/ready') {
        res.end(JSON.stringify({ pid: fakePid, protocol: 15, credentialProxy: true }))
        return
      }
      if (req.url === '/context') {
        res.end(JSON.stringify({ found: true, projectId, database, defaultCwd: h.cwd, implicit: false, globalConfigured: true }))
        return
      }
      if (req.url === '/status') {
        res.end(JSON.stringify({ runner: { activeProxies: 0 }, totals: { running: 0, queued: 0 } }))
        return
      }
      if (req.url === failPath) {
        res.statusCode = 400
        res.end(JSON.stringify({ error: 'HTTP 407 Proxy Authentication Required' }))
        return
      }
      if (req.url === '/shutdown') {
        res.once('finish', () => server.close())
        res.end(JSON.stringify({ status: 'offline' }))
        return
      }
      res.statusCode = 400
      res.end(JSON.stringify({ error: 'unexpected endpoint: ' + req.url }))
    })
    server.listen(socket)
    await once(server, 'listening')
    t.after(async () => {
      if (server.listening) await new Promise(resolve => server.close(resolve))
    })
    return server
  }

  const fakeReviewPid = 999991
  await startProxyFailMock('/review', fakeReviewPid)
  const reviewRes = await runCli(['review', 'writer', '--by', 'agy', '--json'], { env: envFresh, cwd: h.cwd })
  assert.equal(reviewRes.code, 0, reviewRes.stderr)
  const realPid1 = await h.runnerPid()
  assert.notEqual(realPid1, fakeReviewPid)
  const parsedReview = JSON.parse(reviewRes.stdout)
  assert.equal(parsedReview.status, 'done')
  assert.equal(parsedReview.reviewMode, 'blind')
  assert.equal(parsedReview.runnerSelfHeal.restarted, true)
  assert.equal(parsedReview.runnerSelfHeal.previousPid, fakeReviewPid)
  assert.equal(parsedReview.runnerSelfHeal.pid, realPid1)
  assert.match(reviewRes.stderr, /Runner self-heal:.*restarted runner/)
  const reviewShow = JSON.parse((await runCli(['show', parsedReview.name, '--json'], { env: envFresh, cwd: h.cwd })).stdout)
  const reviewHealEvents = reviewShow.timeline.filter(e => e.kind === 'bro.self_heal')
  assert.equal(reviewHealEvents.length, 1)
  assert.equal(reviewHealEvents[0].turn, 1)
  assert.match(reviewHealEvents[0].summary, new RegExp(String(fakeReviewPid) + '\\s*->\\s*' + String(realPid1)))

  assert.equal((await runCli(['shutdown'], { env: envFresh, cwd: h.cwd })).code, 0)
  const fakeBatchPid = 999992
  await startProxyFailMock('/retry', fakeBatchPid)
  const batchRetryRes = await runCli(['retry', 'batch-sync', '--json'], { env: envFresh, cwd: h.cwd })
  assert.equal(batchRetryRes.code, 0, batchRetryRes.stderr)
  const realPid2 = await h.runnerPid()
  assert.notEqual(realPid2, fakeBatchPid)
  const parsedBatch = JSON.parse(batchRetryRes.stdout)
  assert.equal(parsedBatch.counts.review, 2)
  assert.equal(parsedBatch.counts.error, 0)
  assert.equal(parsedBatch.runnerSelfHeal.restarted, true)
  assert.equal(parsedBatch.runnerSelfHeal.previousPid, fakeBatchPid)
  assert.equal(parsedBatch.runnerSelfHeal.pid, realPid2)
  assert.deepEqual(parsedBatch.runnerSelfHeal.retriedShards, ['batch-sync-1', 'batch-sync-2'])
  assert.match(batchRetryRes.stderr, /Runner self-heal:.*restarted runner/)

  for (const shardName of ['batch-sync-1', 'batch-sync-2']) {
    const shardShow = JSON.parse((await runCli(['show', shardName, '--json'], { env: envFresh, cwd: h.cwd })).stdout)
    const healEvents = shardShow.timeline.filter(e => e.kind === 'bro.self_heal')
    assert.equal(healEvents.length, 1, shardName)
    assert.equal(healEvents[0].turn, 2, shardName)
    assert.match(healEvents[0].summary, new RegExp(String(fakeBatchPid) + '\\s*->\\s*' + String(realPid2)))
  }
})
