import { randomUUID } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as sleep } from 'node:timers/promises'

const args = process.argv.slice(2), cli = basename(process.argv[1])
const value = flag => args.includes(flag) ? args[args.indexOf(flag) + 1] : args.find(s => s.startsWith(flag + '='))?.slice(flag.length + 1) ?? null
const emit = e => console.log(JSON.stringify(e))
if (args.includes('--version')) { console.log(cli === 'claude' ? '2.1.325 (Claude Code)' : cli === 'muse' ? 'Muse Code 1.4.28 (fixture)' : 'fixture 1.0'); process.exit() }
if (cli === 'claude' && args[0] === 'auth' && args[1] === 'status') {
  if (existsSync('fixture-signed-out') || existsSync('claude-signed-out')) {
    emit({ loggedIn: false, authMethod: 'none', apiProvider: 'firstParty' })
    process.exit(1)
  }
  emit({ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty', subscriptionType: 'pro', planTier: 'pro' })
  process.exit(0)
}
if (args.includes('status')) { console.log(existsSync('fixture-signed-out') ? 'Not logged in' : 'Logged in'); process.exit() }
if (args.includes('models') || args.includes('--list-models')) {
  if (cli === 'muse') {
    console.error('muse: local session messaging disabled: session logging is required')
    if (existsSync('fixture-signed-out') || existsSync('muse-signed-out')) {
      console.error('missing meta credentials: run `muse login`')
      process.exit(1)
    }
    console.log('muse-ember-1.1\nmuse-spark-1.3')
    process.exit(0)
  }
  console.log(cli === 'agy'
    ? (existsSync('fixture-agy-models.txt') ? readFileSync('fixture-agy-models.txt', 'utf8').trim() : 'fixture-model\tFixture model')
    : 'fixture-model - Fixture model (default)')
  process.exit()
}
if (args.includes('/effort')) { emit({ status: 'SUCCESS', command: { name: 'effort', data: { current: 'low', available: ['low', 'high'] } } }); process.exit() }
if (args.includes('/model')) { emit({ status: 'SUCCESS', command: { name: 'model', data: { id: 'fixture-model' } } }); process.exit() }
if (args.includes('/usage')) {
  const spent = existsSync('agy-quota-spent')
  emit({
    status: 'SUCCESS',
    command: {
      name: 'usage',
      data: {
        groups: [
          {
            name: 'Gemini Models',
            buckets: [
              { id: 'gemini-weekly', name: 'Weekly Limit Remaining', window: 'weekly', remaining_fraction: spent ? 0.89 : 0.9, reset_time: '2026-11-24T16:06:25Z' },
              { id: 'gemini-5h', name: 'Five Hour Limit Remaining', window: '5h', remaining_fraction: spent ? 0.77 : 0.8, reset_time: '2026-11-17T21:06:25Z' }
            ]
          },
          {
            name: 'Claude and GPT models',
            buckets: [
              { id: '3p-weekly', window: 'weekly', remaining_fraction: 1, reset_time: '2026-11-24T16:57:37Z' },
              { id: '3p-5h', window: '5h', remaining_fraction: 1, reset_time: '2026-11-17T21:57:37Z' }
            ]
          }
        ]
      }
    }
  })
  process.exit()
}
let stdinText = ''
const agyInputFormat = cli === 'agy' ? value('--input-format') : null
if (cli === 'agy') {
  if (args.includes('-p') || args.includes('--print') || args.some(s => s.startsWith('--print='))) {
    console.error('agy turn must pass prompt via stdin, not --print')
    process.exit(2)
  }
  if (!['text', 'stream-json'].includes(agyInputFormat) || value('--output-format') !== 'stream-json') {
    console.error('agy expected --input-format text|stream-json --output-format stream-json')
    process.exit(2)
  }
  if (agyInputFormat === 'stream-json') {
    const id = value('--conversation') || randomUUID()
    mkdirSync('fixture-sessions', { recursive: true })
    const file = join('fixture-sessions', id)
    appendFileSync('worker-args', JSON.stringify(args) + '\n')
    let inited = false
    let turns = 0
    for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
      if (!line.trim()) continue
      const msg = JSON.parse(line)
      if (msg.event !== 'user') {
        emit({ event: 'result', result: { conversation_id: id, status: 'ERROR', response: '', error: 'unsupported event: ' + msg.event } })
        process.exit(2)
      }
      const rawContent = msg.message?.content
      const prompt = typeof rawContent === 'string'
        ? rawContent
        : Array.isArray(rawContent)
          ? rawContent.filter(b => b?.type === 'text').map(b => b.text).join('')
          : ''
      if (!inited) {
        inited = true
        emit({ event: 'init', conversation_id: id })
      }
      turns += 1
      let reply = prompt
      if (prompt === 'working directory') reply = JSON.stringify({ cwd: process.cwd(), instructions: readFileSync('AGENTS.md', 'utf8'), args })
      const code = /Remember the exact code ([a-f0-9-]+)/.exec(prompt)?.[1]
      if (code) { writeFileSync(file, code); reply = 'ACK' }
      if (prompt.startsWith('remember ')) { writeFileSync(file, prompt.slice(9)); reply = 'ACK' }
      if (prompt === 'recall' || prompt.includes('from my previous message')) reply = readFileSync(file, 'utf8')
      if (prompt === 'hold') while (!existsSync('release-stream')) await sleep(30)
      if (prompt === 'write fixture') writeFileSync('stream-proof.txt', 'proof')
      if (prompt === 'spend quota') writeFileSync('agy-quota-spent', '')
      if (prompt === 'crash') process.exit(2)
      if (prompt === 'spawn subagent') {
        emit({ event: 'step_update', step_update: { step_index: 1, step_type: 'subagent', state: 'ACTIVE', subagent_info: { subagents: [{ type_name: 'research', role: 'Code Auditor', conversation_id: 'sub-1' }] } } })
        emit({ event: 'step_update', step_update: { step_index: 1, step_type: 'subagent', state: 'DONE', duration_seconds: 0.4, subagent_info: { subagents: [{ type_name: 'research', role: 'Code Auditor', conversation_id: 'sub-1' }] } } })
      }
      emit({ event: 'step_update', step_update: { step_index: 2, step_type: 'agent_response', state: 'DONE', usage: { input_tokens: 100, cache_read_tokens: 80 } } })
      emit({ event: 'result', result: { conversation_id: id, status: 'SUCCESS', response: reply, num_turns: turns, usage: { input_tokens: 100 * turns, cache_read_tokens: 80 * turns } } })
    }
    process.exit(0)
  }
  process.stdin.setEncoding('utf8')
  for await (const chunk of process.stdin) stdinText += chunk
} else if (cli === 'claude') {
  if (!args.includes('-p') && !args.includes('--print')) {
    console.error('claude turn must pass -p/--print')
    process.exit(2)
  }
  if (value('--output-format') !== 'stream-json' || !args.includes('--verbose')) {
    console.error('claude expected --output-format stream-json --verbose')
    process.exit(2)
  }
  process.stdin.setEncoding('utf8')
  for await (const chunk of process.stdin) stdinText += chunk
} else if (cli === 'muse') {
  if (args[0] !== 'exec' || !args.includes('--json')) {
    console.error('muse expected exec --json')
    process.exit(2)
  }
}
const id = value('--conversation') || value('--resume') || value('--session-id') || randomUUID()
mkdirSync('fixture-sessions', { recursive: true })
const file = join('fixture-sessions', id)
const prompt = (cli === 'agy' || cli === 'claude') ? stdinText : (value('--prompt') ?? args.at(-1))
appendFileSync('worker-args', JSON.stringify(args) + '\n')
let reply = prompt
if (prompt === 'working directory') reply = JSON.stringify({ cwd: process.cwd(), instructions: readFileSync('AGENTS.md', 'utf8'), args })
const code = /Remember the exact code ([a-f0-9-]+)/.exec(prompt)?.[1]
if (code) { writeFileSync(file, code); reply = 'ACK' }
if (prompt.startsWith('remember ')) { writeFileSync(file, prompt.slice(9)); reply = 'ACK' }
if (prompt === 'recall' || prompt.includes('from my previous message')) reply = readFileSync(file, 'utf8')
if (cli === 'agy') emit({ event: 'init', conversation_id: id })
else if (cli === 'cursor-agent' || cli === 'claude') emit({ type: 'system', subtype: 'init', session_id: id, model: value('--model') || 'claude-opus-5-5' })
else if (cli === 'muse') emit({ schema_version: 1, stream: { kind: 'session', id }, payload_type: 'runtime.command.accepted', payload: { kind: 'command_accepted' } })
if (prompt === 'hold') while (!existsSync('release-stream')) await sleep(30)
if (prompt === 'write fixture') writeFileSync('stream-proof.txt', 'proof')
if (prompt === 'spend quota') writeFileSync('agy-quota-spent', '')
if (prompt === 'crash') process.exit(2)
if (cli === 'agy') {
  emit({ event: 'step_update', step_update: { step_index: 1, step_type: 'agent_response', state: 'DONE', usage: { input_tokens: 100, cache_read_tokens: 80 } } })
  emit({ event: 'result', result: { conversation_id: id, status: 'SUCCESS', response: reply } })
} else if (cli === 'claude') {
  emit({ type: 'assistant', session_id: id, message: { id: 'msg-1', role: 'assistant', content: [{ type: 'text', text: reply }], usage: { input_tokens: 100, cache_creation_input_tokens: 20, cache_read_input_tokens: 80, output_tokens: 10 } } })
  emit({ type: 'result', subtype: 'success', is_error: false, session_id: id, result: reply, usage: { input_tokens: 100, cache_creation_input_tokens: 20, cache_read_input_tokens: 80, output_tokens: 10 } })
} else if (cli === 'cursor-agent') {
  emit({ type: 'tool_call', subtype: 'completed', session_id: id })
  emit({ type: 'result', subtype: 'success', session_id: id, is_error: false, result: reply })
} else if (cli === 'muse') {
  emit({ schema_version: 1, stream: { kind: 'session', id }, payload_type: 'run.output.delta', payload: { kind: 'run_output_delta', text: reply } })
  emit({ schema_version: 1, stream: { kind: 'exec.usage', id }, payload_type: 'run.usage', payload: { kind: 'run_usage', models: [{ model: value('--model') || 'muse-ember-1.1', input_tokens: 200, cached_tokens: 80, output_tokens: 10, reasoning_tokens: 5, calls: 1 }] } })
  emit({ schema_version: 1, stream: { kind: 'session', id }, payload_type: 'run.terminal.completed', payload: { kind: 'run_terminal', terminal: 'completed', reason: null, text: reply } })
} else emit({ id: args.includes('--wrong-id') ? randomUUID() : id, reply })
