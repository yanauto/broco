const dispatchScenes = {
  quota: {
    foreman: {
      en: 'codex 89% -> hand off to pi:zai',
      zh: 'codex 89% -> 转交 pi:zai 处理'
    },
    cmd: '$ broco say auth-fix "Fix verifyToken expiry" --worker pi:zai --worktree --bg',
    lines: {
      en: [
        ['', '▸', 'from: claude -> global allowlist (~/.broco/)'],
        ['is-warn', '▸', 'roster: codex 5h 89% (avoid) → selected pi:zai (0 err · ready)'],
        ['is-good', '✓', 'ticket #43 running in worktree broco/auth-fix · via stdin']
      ],
      zh: [
        ['', '▸', '来源：claude -> 全局白名单（~/.broco/）'],
        ['is-warn', '▸', '查 roster：codex 5h 89%（avoid）→ 选用 pi:zai（0 err · ready）'],
        ['is-good', '✓', '任务 #43 已在独立 worktree broco/auth-fix 运行 · stdin 传题']
      ]
    }
  },
  review: {
    foreman: {
      en: 'diff ready -> blind review by claude',
      zh: '补丁就绪 -> 自动请 claude 盲审'
    },
    cmd: '$ broco review auth-fix --bg --json',
    lines: {
      en: [
        ['', '▸', 'author: pi:zai (zhipu) → auto-pick other vendor: claude'],
        ['is-warn', '▸', 'scope: git diff main..broco/auth-fix (+44 -9 · 2 files)'],
        ['is-good', '✓', 'review #44 PASS · clean diff · ready for broco clean']
      ],
      zh: [
        ['', '▸', '原作者 pi:zai（智谱）→ 省略 --by 自动换另一家模型 claude 盲审'],
        ['is-warn', '▸', '审查范围：git diff main..broco/auth-fix（+44 -9 · 2 个文件）'],
        ['is-good', '✓', '审查 #44 PASS · 改动干净 · 可直接 broco clean']
      ]
    }
  },
  map: {
    foreman: {
      en: '16 shards -> pi:deepseek (concurrency 4)',
      zh: '16 个分片 -> pi:deepseek 4 并发'
    },
    cmd: '$ broco map audit-api src/routes/*.ts --brief-file check.md --worker pi:deepseek --bg',
    lines: {
      en: [
        ['', '▸', 'batch audit-api · 16 shards · worker: pi:deepseek · concurrency 4'],
        ['is-warn', '▸', 'progress: 12 / 16 done · 4 running · 41s elapsed'],
        ['is-good', '✓', '12/12 passed so far · broco wait audit-api --json collects all 16']
      ],
      zh: [
        ['', '▸', '批次 audit-api · 16 个分片 · 执行者 pi:deepseek · 并发上限 4'],
        ['is-warn', '▸', '进度：12 / 16 完成 · 4 个在跑 · 已耗时 41s'],
        ['is-good', '✓', '已完成分片全部通过 · 执行 broco wait audit-api --json 回收全部结果']
      ]
    }
  }
}

const hoodMeta = {
  isolation: {
    path: '~/.broco/ · local official CLI processes',
    badge: { en: 'DISPATCH', zh: '进程调度' },
    doc: 'allowlist',
    docLabel: { en: 'Policy & isolation guide', zh: '查看策略与隔离文档' },
    caption: {
      en: 'Every worker runs as a local child process under your existing CLI login, with task state kept outside your repo.',
      zh: '每个协作者都以本机子进程复用你现有的 CLI 登录，运行状态统一留在仓库之外。'
    }
  },
  review: {
    path: 'broco diff auth-fix --stat && broco review auth-fix',
    badge: { en: 'BLIND REVIEW', zh: '跨模型盲审' },
    doc: 'review-worktree',
    docLabel: { en: 'Worktrees & review guide', zh: '查看 Worktree 与盲审文档' },
    caption: {
      en: 'Inspect changes with broco diff, run broco review for an independent audit, then clean up with broco clean.',
      zh: '用 broco diff 核对改动，跑 broco review 请另一家模型独立审读，合并后用 broco clean 收尾。'
    }
  },
  board: {
    path: 'broco ui · http://127.0.0.1:4173',
    badge: { en: 'LOCAL BOARD', zh: '本地看板' },
    doc: 'board',
    docLabel: { en: 'Board guide', zh: '查看本地看板文档' },
    caption: {
      en: 'Launch broco ui whenever you want a local browser view of parallel runs, quotas, errors, and linked reviews.',
      zh: '需要总览时随时运行 broco ui，在本地浏览器里查看并行任务、额度、报错与审查关联。'
    }
  }
}

const heroInstalls = {
  unix: {
    prompt: '$',
    cmd: 'curl -fsSL https://broco.yanauto.me/install.sh | sh',
    en: 'Brings its own Node runtime when needed, installs into its own folder, needs no admin rights, and leaves existing Node/npm untouched.',
    zh: '按需自带 Node 运行时，装入独立目录，免管理员权限，保持本机原有 Node 与 npm 原样。'
  },
  win: {
    prompt: 'PS>',
    cmd: 'irm https://broco.yanauto.me/install.ps1 | iex',
    en: 'Brings its own Node runtime when needed, installs into its own folder, needs no admin rights, and leaves existing Node/npm untouched.',
    zh: '按需自带 Node 运行时，装入独立目录，免管理员权限，保持本机原有 Node 与 npm 原样。'
  },
  npm: {
    prompt: '$',
    cmd: 'npm install -g @yanauto/broco',
    en: 'Uses your existing Node.js 22.13+ and global npm prefix; run broco setup next.',
    zh: '复用本机已有的 Node.js 22.13+ 与全局 npm 前缀；装完接着运行 broco setup。'
  }
}

const setupModes = {
  l0: {
    code: 'broco setup',
    en: 'broco setup writes to ~/.broco/, ~/.agents/skills/broco/, and detected local harness skill folders (Claude Code, Codex, Antigravity, Cursor, OpenCode, Pi). Your repo stays untouched.',
    zh: 'broco setup 写入 ~/.broco/、~/.agents/skills/broco/ 以及本机已检测到的宿主 skills 目录（Claude Code、Codex、Antigravity、Cursor、OpenCode、Pi），项目仓库保持原样。'
  },
  l1: {
    code: 'broco setup\nbroco init --allow claude,codex,pi:deepseek,pi:zai --default-worker pi:zai --concurrency 4',
    en: 'Optional per-repo mode: adds .broco/ and a marked AGENTS.md section when a repo needs its own allowlist or concurrency cap.',
    zh: '可选项目级模式：写入 .broco/ 并维护 AGENTS.md 标记段，适合需要单独锁定可用 harness 与并发上限的仓库。'
  },
  migrate: {
    code: 'broco shutdown\nbroco setup --migrate-cc-bro',
    en: 'Stops running cc-bro background workers cleanly and moves ~/.cc-bro/ projects and ticket history into ~/.broco/.',
    zh: '平滑停止旧 cc-bro 后台进程，并将 ~/.cc-bro/ 下的项目配置与历史工单迁入 ~/.broco/。'
  }
}

const filmTracks = {
  en: {
    src: 'assets/media/broco-demo-en.mp4',
    poster: 'assets/media/broco-demo-en-poster.jpg',
    meta: 'broco-demo-en.mp4 · 1080p · 32s',
    play: { en: 'Play 32s demo', zh: '播放 32 秒英文演示' }
  },
  zh: {
    src: 'assets/media/broco-demo-zh.mp4',
    poster: 'assets/media/broco-demo-zh-poster.jpg',
    meta: 'broco-demo-zh.mp4 · 1080p · 33s · 中文口播',
    play: { en: 'Play 33s Chinese VO demo', zh: '播放 33 秒中文口播演示' }
  }
}

const replayScenarios = {
  review: {
    doc: 'review-worktree',
    docLabel: { en: 'Worktrees & review docs', zh: '查看 Worktree 与盲审文档' },
    steps: [
      {
        label: { en: 'Dispatch worktree', zh: '拉起独立 Worktree' },
        summary: {
          en: 'Host Claude Code delegates a bug fix to pi:zai in a fresh git worktree. Prompt text streams over stdin so nothing leaks into ps argv.',
          zh: '宿主 Claude Code 将修复单交给 pi:zai 并在独立 git worktree 起步；题目经 stdin 管道传入，不暴露在进程命令行参数中。'
        },
        tag: { cls: 'is-neutral', en: 'WORKTREE ISOLATED', zh: 'Worktree 隔离' },
        actor: 'HOST: claude -> WORKER: pi:zai',
        termMeta: 'stdin · --worktree',
        cmd: "$ broco say auth-fix - --worker pi:zai --model zai/glm-5.3 --worktree --bg --json <<'EOF'\nFix verifyToken() expiry handling in src/auth/verify.ts and add unit tests.\nEOF",
        outLabel: 'STDOUT · DISPATCH RECEIPT (--json)',
        out: `{
  "name": "auth-fix",
  "number": 1,
  "turn": 1,
  "task": 1,
  "kind": "prompt",
  "worker": "pi:zai",
  "model": "zai/glm-5.3",
  "effort": "medium",
  "capability": "full",
  "queue": null,
  "cwd": "~/.broco/projects/p-8f3a/worktrees/a1c8e204",
  "reminders": ["Rule reminder: Run tests before finishing"]
}`,
        inspectTitle: 'WORKTREE · broco/auth-fix-a1c8e204',
        inspectPill: { cls: 'is-neutral', en: 'BASE HEAD', zh: '基线分支' },
        inspect: {
          type: 'diff',
          file: 'src/auth/verify.ts · base HEAD 4e91c0b',
          lines: [
            ['', '18', '18', 'export function verifyToken(raw: string, nowMs = Date.now()) {'],
            ['', '19', '19', '  const payload = decodeJwt(raw)'],
            ['', '20', '20', '  if (payload.exp && payload.exp < nowMs) {'],
            ['', '21', '21', "    throw new AuthError('TOKEN_EXPIRED')"],
            ['', '22', '22', '  }'],
            ['', '23', '23', '  return payload'],
            ['', '24', '24', '}']
          ],
          note: {
            cls: '',
            title: { en: 'Isolated checkout from committed HEAD', zh: '从已提交 HEAD 拉出独立分支' },
            body: {
              en: 'broco creates branch broco/auth-fix-a1c8e204 under ~/.broco/ so your main checkout stays clean while pi:zai edits.',
              zh: 'broco 在 ~/.broco/ 下创建 broco/auth-fix-a1c8e204 分支，主工作区保持干净不受干扰。'
            }
          }
        }
      },
      {
        label: { en: 'Writer self-grades A+', zh: '写手自评通过' },
        summary: {
          en: 'Event-driven broco wait wakes in 0ms when pi:zai finishes turn 1. Its own unit tests pass and it confidently declares the patch ready to merge.',
          zh: '事件驱动的 broco wait 在 0ms 唤醒：pi:zai 跑完单测后自信宣告补丁干净、可直接合并。'
        },
        tag: { cls: 'is-warn', en: 'SELF-GRADED PASS', zh: '写手自评通过' },
        actor: 'WORKER: pi:zai (zai/glm-5.3)',
        termMeta: '0ms /wait wakeup · 2 files',
        cmd: '$ broco wait auth-fix --json',
        outLabel: 'STDOUT · WAIT RECEIPT (--json)',
        out: `{
  "name": "auth-fix",
  "task": 1,
  "turn": 1,
  "status": "done",
  "worker": "pi:zai",
  "model": "zai/glm-5.3",
  "branch": "broco/auth-fix-a1c8e204",
  "changedFiles": [
    { "path": "src/auth/verify.ts", "status": "M" },
    { "path": "test/auth.test.ts", "status": "M" }
  ],
  "cachedInputTokens": 42180,
  "problem": null,
  "reply": "Converted ms to seconds in verifyToken() and added 2 expiry tests. All tests green, ready to merge."
}`,
        inspectTitle: 'GIT DIFF · broco diff auth-fix',
        inspectPill: { cls: 'is-warn', en: 'UNREVIEWED', zh: '待盲审' },
        inspect: {
          type: 'diff',
          file: 'src/auth/verify.ts · turn 1 diff (+3 -2)',
          lines: [
            ['', '18', '18', 'export function verifyToken(raw: string, nowMs = Date.now()) {'],
            ['', '19', '19', '  const payload = decodeJwt(raw)'],
            ['is-del', '20', '', '-  if (payload.exp && payload.exp < nowMs) {'],
            ['is-del', '21', '', "-    throw new AuthError('TOKEN_EXPIRED')"],
            ['is-add', '', '20', '+  const nowSec = Math.floor(nowMs / 1000)'],
            ['is-add', '', '21', '+  if (payload.exp <= nowSec) {'],
            ['is-add', '', '22', "+    throw new AuthError('TOKEN_EXPIRED')"],
            ['', '22', '23', '  }'],
            ['', '23', '24', '  return payload'],
            ['', '24', '25', '}']
          ],
          note: {
            cls: 'is-warn',
            title: { en: 'Looks plausible at a glance, hides a subtle JS trap', zh: '初看合理，实则藏着 JS 边界漏洞' },
            body: {
              en: 'The writer only tested numeric timestamps. If payload.exp is omitted or NaN, `undefined <= nowSec` is false.',
              zh: '写手只测了正常数字时间戳；一旦 payload.exp 缺失或为 NaN，`undefined <= nowSec` 会静默返回 false。'
            }
          }
        }
      },
      {
        label: { en: 'Cold review catches bug', zh: '异厂盲审抓真 Bug' },
        summary: {
          en: 'Omitting --by lets broco auto-pick a permitted reviewer from a different vendor (claude != zhipu). Claude inspects the diff cold and catches the auth bypass on line 21.',
          zh: '省略 --by 时，broco 自动挑选与原单不同厂商的已放行工人（claude != zhipu）。Claude 冷启动审 diff，当场抓出第 21 行认证绕过。'
        },
        tag: { cls: 'is-danger', en: 'HIGH BUG CAUGHT', zh: '抓出高危漏洞' },
        actor: 'REVIEWER: claude (auto != zhipu)',
        termMeta: 'read-only diff inspection',
        cmd: '$ broco review auth-fix --json',
        outLabel: 'STDOUT · BLIND REVIEW RECEIPT (--json)',
        out: `{
  "name": "auth-fix-review-9d2f4b10",
  "task": 1,
  "turn": 1,
  "status": "done",
  "worker": "claude",
  "model": "claude-sonnet-5",
  "branch": "broco/auth-fix-a1c8e204",
  "problem": null,
  "reply": "FINDING [HIGH] src/auth/verify.ts:21 -- payload.exp <= nowSec evaluates to false when exp is undefined or NaN, allowing tokens without exp to bypass expiration. Also reject 0/negative exp and add 30s clock-skew tolerance."
}`,
        inspectTitle: 'GIT DIFF · LINE 21 FLAGGED',
        inspectPill: { cls: 'is-danger', en: 'FINDING [HIGH]', zh: '高危问题' },
        inspect: {
          type: 'diff',
          file: 'src/auth/verify.ts · highlighted by auth-fix-review-9d2f4b10',
          lines: [
            ['', '18', '18', 'export function verifyToken(raw: string, nowMs = Date.now()) {'],
            ['', '19', '19', '  const payload = decodeJwt(raw)'],
            ['', '', '20', '   const nowSec = Math.floor(nowMs / 1000)'],
            ['is-bug', '', '21', '!  if (payload.exp <= nowSec) {'],
            ['', '', '22', "     throw new AuthError('TOKEN_EXPIRED')"],
            ['', '22', '23', '   }'],
            ['', '23', '24', '   return payload']
          ],
          note: {
            cls: 'is-danger',
            title: { en: 'Why cross-vendor cold review works', zh: '为什么跨厂商冷启动盲审管用' },
            body: {
              en: 'broco enforces vendor separation (codex, claude, pi:zai, pi:deepseek) and gives the reviewer only the base commit, changed files, and prompt without the writer’s rationalizations.',
              zh: 'broco 在源码层按厂商配对隔离，审查者只拿到基线提交、改动文件与原题，不被写手的自圆其说带偏。'
            }
          }
        }
      },
      {
        label: { en: 'Fix & verify PASS', zh: '返工修复并二审通过' },
        summary: {
          en: 'Reusing session name auth-fix resumes pi:zai in the exact same worktree (turn 2). A second cold broco review confirms all edge cases pass.',
          zh: '同名续派 auth-fix 让 pi:zai 在原 worktree 内直接推进第 2 轮修复，二次盲审确认全部边界用例通过。'
        },
        tag: { cls: 'is-good', en: 'REVIEW PASS', zh: '盲审通过' },
        actor: 'REWORK: pi:zai -> VERIFY: claude',
        termMeta: 'turn 2 · same worktree',
        cmd: '$ broco say auth-fix "Reject missing, NaN, or <=0 exp and add 30s clock-skew leeway + tests." --json\n$ broco review auth-fix --json',
        outLabel: 'STDOUT · SECOND REVIEW RECEIPT (--json)',
        out: `{
  "name": "auth-fix-review-c4e71a02",
  "task": 1,
  "turn": 1,
  "status": "done",
  "worker": "claude",
  "model": "claude-sonnet-5",
  "branch": "broco/auth-fix-a1c8e204",
  "problem": null,
  "reply": "PASS -- Rejects undefined, NaN, and <=0 exp with INVALID_EXP; enforces 30s clock-skew tolerance; 5/5 tests green."
}`,
        inspectTitle: 'GIT DIFF · TURN 2 VERIFIED',
        inspectPill: { cls: 'is-good', en: 'PASS · 5/5 TESTS', zh: 'PASS · 5/5 通过' },
        inspect: {
          type: 'diff',
          file: 'src/auth/verify.ts · final diff (+7 -2)',
          lines: [
            ['', '18', '18', 'export function verifyToken(raw: string, nowMs = Date.now()) {'],
            ['', '19', '19', '  const payload = decodeJwt(raw)'],
            ['is-add', '', '20', '+  const nowSec = Math.floor(nowMs / 1000)'],
            ['is-add', '', '21', "+  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= 0) {"],
            ['is-add', '', '22', "+    throw new AuthError('INVALID_EXP')"],
            ['is-add', '', '23', '+  }'],
            ['is-add', '', '24', '+  if (payload.exp + 30 <= nowSec) {'],
            ['is-add', '', '25', "+    throw new AuthError('TOKEN_EXPIRED')"],
            ['', '22', '26', '  }'],
            ['', '23', '27', '  return payload']
          ],
          note: {
            cls: 'is-good',
            title: { en: 'Verified in worktree without touching main', zh: '全程在隔离分支验完，主分支零污染' },
            body: {
              en: 'broco never auto-merges. You inspect or cherry-pick broco/auth-fix-a1c8e204 whenever ready.',
              zh: 'broco 绝不偷偷自动合并；确认无误后再由你合并分支并收尾。'
            }
          }
        }
      },
      {
        label: { en: 'Record & clean branch', zh: '记账并清理分支' },
        summary: {
          en: 'broco done records the rework outcome into your local stats ledger (SQLite WAL), and broco clean safely removes the merged worktree and branch.',
          zh: 'broco done 将返工记录写入本地 SQLite 战绩账本（驱动后续 broco stats 选型），broco clean 安全清理已合并 worktree 与分支。'
        },
        tag: { cls: 'is-good', en: 'CLEANED', zh: '收尾完成' },
        actor: 'HOST: claude -> RUNNER',
        termMeta: 'SQLite WAL · safe cleanup',
        cmd: '$ broco done auth-fix --result rework --why "Fixed missing-exp bypass caught by claude review"\n$ broco clean auth-fix --delete-branch --json',
        outLabel: 'STDOUT · CLEAN RECEIPT (--json)',
        out: `{
  "cleaned": [
    {
      "name": "auth-fix",
      "worktree": "~/.broco/projects/p-8f3a/worktrees/a1c8e204",
      "branch": "broco/auth-fix-a1c8e204",
      "branchDeleted": true,
      "dryRun": false
    }
  ],
  "skipped": [],
  "attachments": { "removed": 0, "freedBytes": 0, "files": [] }
}`,
        inspectTitle: 'STATS + WORKTREE STATE',
        inspectPill: { cls: 'is-good', en: 'REPO CLEAN', zh: '工作区干净' },
        inspect: {
          type: 'telemetry',
          quotas: [
            { name: 'pi:zai', bars: 2, cls: 'is-good', stat: '1 rework', tag: 'logged' },
            { name: 'claude', bars: 2, cls: 'is-good', stat: '2 reviews', tag: 'pass' }
          ],
          cardTitle: { en: 'Cleanup safety checks passed', zh: '清理前安全校验全部通过' },
          rows: [
            { k: 'worktree', v: 'removed (~/.broco/.../a1c8e204)', cls: 'is-good' },
            { k: 'branch', v: 'broco/auth-fix-a1c8e204 deleted (-d)', cls: 'is-good' },
            { k: 'unmerged guard', v: 'refuses delete without --force', cls: '' },
            { k: 'repo dotfiles', v: '0 files added (L0 zero-init)', cls: 'is-good' }
          ],
          note: {
            cls: 'is-good',
            title: { en: 'Real outcomes feed future routing', zh: '真实结局反哺后续选型' },
            body: {
              en: 'Once a model accumulates 3+ non-blocked tickets, broco roster surfaces your own pass/rework record ahead of catalog grades.',
              zh: '当某个模型累积满 3 张有效工单后，broco roster 会把你的真实通过/返工战绩排在目录评级之前。'
            }
          }
        }
      }
    ]
  },
  quota: {
    doc: 'roster',
    docLabel: { en: 'Roster & quota docs', zh: '查看花名册与额度文档' },
    steps: [
      {
        label: { en: 'Detect 5h quota wall', zh: '探测 5h 额度撞墙' },
        summary: {
          en: 'broco roster --json reads live 5h/weekly windows via native Codex app-server. At 94% (>= 90%), broco flags avoid: true and omits disallowed CLI model lists to keep agent context lean.',
          zh: 'broco roster --json 直读原生 Codex 5 小时/周窗口：达到 94%（>= 90%）即标出 avoid: true，同时对未放行工人只输出 id 与 allowed: false，不浪费宿主上下文。'
        },
        tag: { cls: 'is-danger', en: 'CODEX AVOID >= 90%', zh: 'Codex 触及红线' },
        actor: 'HOST: claude -> broco roster',
        termMeta: '45s shared probe cache',
        cmd: '$ broco roster --json',
        outLabel: 'STDOUT · COMPACT ROSTER (--json)',
        out: `{
  "defaultWorker": "codex",
  "concurrency": 3,
  "mode": "compact",
  "workers": [
    {
      "id": "codex",
      "allowed": true,
      "loginStatus": "ready",
      "defaultModel": "gpt-6.1-sol",
      "quota": {
        "source": "native",
        "windows": [
          { "minutes": 300, "usedPercent": 94, "resetsAt": "2026-12-01T17:00:00.000Z" },
          { "minutes": 10080, "usedPercent": 61, "resetsAt": "2026-12-06T00:00:00.000Z" }
        ],
        "reached": false,
        "avoid": true,
        "plentiful": false
      }
    },
    { "id": "pi:zai", "allowed": true, "loginStatus": "ready", "defaultModel": "zai/glm-5.3", "quota": null },
    { "id": "cursor-agent", "allowed": false }
  ]
}`,
        inspectTitle: 'LIVE ROSTER & QUOTA TELEMETRY',
        inspectPill: { cls: 'is-danger', en: 'AVOID: CODEX', zh: '建议避开 Codex' },
        inspect: {
          type: 'telemetry',
          quotas: [
            { name: 'codex', bars: 9, cls: 'is-danger', stat: '5h 94%', tag: 'avoid' },
            { name: 'pi:zai', bars: 1, cls: 'is-good', stat: '0 err', tag: 'ready' },
            { name: 'claude', bars: 2, cls: 'is-neutral', stat: '0 err', tag: 'ready' },
            { name: 'cursor-agent', bars: 0, cls: 'is-neutral', stat: 'denied', tag: 'off' }
          ],
          cardTitle: { en: 'Compact roster policy boundary', zh: '紧凑花名册与权限边界' },
          rows: [
            { k: 'avoid threshold', v: 'usedPercent >= 90 (lib/quota.mjs)', cls: 'is-danger' },
            { k: 'unreported CLIs', v: 'fallback to 6h error cooldown', cls: '' },
            { k: 'denied workers', v: 'skipped from subprocess probing', cls: 'is-good' }
          ],
          note: {
            cls: 'is-warn',
            title: { en: 'Never silently switches vendors', zh: '绝不背着你静默换模型' },
            body: {
              en: 'broco surfaces avoid: true so your host agent decides to hand off explicitly to pi:zai instead of burning your last 6% of Codex budget.',
              zh: 'broco 只亮红灯不擅自作主，由宿主明确将后续工作转交给空闲的 pi:zai。'
            }
          }
        }
      },
      {
        label: { en: 'Open RAM-only proxy', zh: '开启纯内存凭据代理' },
        summary: {
          en: 'The integration test needs a live API key, but workers should never read raw secrets. broco proxy-open binds a 127.0.0.1 loopback proxy holding the token strictly in runner RAM.',
          zh: '联调测试需要真密钥，但绝不把原密钥交给工人。broco proxy-open 在 127.0.0.1 起临时回环代理，密钥仅驻留 runner 进程内存。'
        },
        tag: { cls: 'is-good', en: '127.0.0.1 RAM-ONLY', zh: '127.0.0.1 纯内存注入' },
        actor: 'HOST: claude -> CREDENTIAL PROXY',
        termMeta: 'path-scoped · TTL 900s',
        cmd: "$ broco proxy-open --upstream https://api.stripe.com \\\n  --path /v1/charges --path /v1/refunds \\\n  --header Authorization --value-env STRIPE_TEST_KEY --value-prefix 'Bearer ' \\\n  --max-requests 40 --ttl 900 --json",
        outLabel: 'STDOUT · PROXY RECEIPT (--json)',
        out: `{
  "id": "7f92b410-3e1d-4c88-9b2a-81e5c01d2a44",
  "url": "http://127.0.0.1:54192",
  "expiresAt": 1796138100000,
  "maxRequests": 40,
  "requests": 0
}`,
        inspectTitle: 'LOOPBACK CREDENTIAL PROXY',
        inspectPill: { cls: 'is-good', en: 'ARMED · 0/40 REQ', zh: '已就绪 · 0/40 次' },
        inspect: {
          type: 'telemetry',
          quotas: [
            { name: 'codex', bars: 9, cls: 'is-danger', stat: '5h 94%', tag: 'avoid' },
            { name: 'pi:zai', bars: 1, cls: 'is-good', stat: 'selected', tag: 'target' }
          ],
          cardTitle: { en: 'In-memory proxy hardening (credential-proxy.mjs)', zh: '纯内存凭据代理安全护栏' },
          rows: [
            { k: 'bind address', v: '127.0.0.1:54192 (loopback only)', cls: 'is-good' },
            { k: 'allowed paths', v: '/v1/charges, /v1/refunds (--path / rejected)', cls: 'is-good' },
            { k: '3xx redirects', v: 'blocked with HTTP 502', cls: 'is-warn' },
            { k: 'secret storage', v: 'runner RAM only (0 bytes in SQLite/logs)', cls: 'is-good' }
          ],
          note: {
            cls: '',
            title: { en: 'Worker sees only the local URL', zh: '工人进程只拿到本机回环地址' },
            body: {
              en: 'Even if the worker prints its environment or HTTP requests, STRIPE_TEST_KEY is never present in its process or SQLite transcript.',
              zh: '哪怕工人打印自身环境变量或请求日志，真实密钥也绝不出现在子进程或 SQLite 记录中。'
            }
          }
        }
      },
      {
        label: { en: 'Handoff via --from', zh: '用 --from 平滑交接' },
        summary: {
          en: 'Host hands off from the finished Codex session to pi:zai using --from billing-codex. broco injects only the title, cwd, and last completed reply over stdin, and sets BROCO_IN_WORKER=1.',
          zh: '宿主通过 --from billing-codex 把上下文交接给 pi:zai：仅经 stdin 传入原单标题、工作目录与末轮总结，同时给子进程强制注入 BROCO_IN_WORKER=1。'
        },
        tag: { cls: 'is-good', en: 'HANDOFF LIVE', zh: '交接开跑' },
        actor: 'HOST: claude -> WORKER: pi:zai',
        termMeta: '--from billing-codex · BROCO_IN_WORKER=1',
        cmd: "$ broco say billing-retry - --from billing-codex --worker pi:zai --bg --json <<'EOF'\nRun webhook refund integration tests against http://127.0.0.1:54192/v1/refunds.\nEOF",
        outLabel: 'STDOUT · HANDOFF RECEIPT (--json)',
        out: `{
  "name": "billing-retry",
  "number": 1,
  "turn": 1,
  "task": 1,
  "kind": "prompt",
  "worker": "pi:zai",
  "model": "zai/glm-5.3",
  "capability": "full",
  "contextWarning": null,
  "queue": null,
  "cwd": "/workspace/shop-api"
}`,
        inspectTitle: 'PROCESS BOUNDARY & PROXY TRAFFIC',
        inspectPill: { cls: 'is-good', en: 'BROCO_IN_WORKER=1', zh: '防递归已武装' },
        inspect: {
          type: 'telemetry',
          quotas: [
            { name: 'codex', bars: 9, cls: 'is-danger', stat: 'paused', tag: 'saved' },
            { name: 'pi:zai', bars: 2, cls: 'is-good', stat: 'running', tag: 'active' }
          ],
          cardTitle: { en: 'Child subprocess environment', zh: '工人子进程环境隔离' },
          rows: [
            { k: 'BROCO_IN_WORKER', v: '1 (forced on every adapter)', cls: 'is-good' },
            { k: 'prompt transport', v: 'stdin pipe (absent from ps argv)', cls: 'is-good' },
            { k: 'proxy counter', v: '12 / 40 requests forwarded', cls: 'is-warn' },
            { k: 'secret redaction', v: 'active before SQLite stream writes', cls: 'is-good' }
          ],
          note: {
            cls: 'is-good',
            title: { en: 'No context bloat carried over', zh: '只交接结论，不背旧上下文包袱' },
            body: {
              en: '--from also powers context handoffs when contextWarning triggers at 60% of a model’s context window.',
              zh: '同一套 --from 机制也用于在单会话输入突破模型 60% 上下文窗口触发 contextWarning 时平滑换新名。'
            }
          }
        }
      },
      {
        label: { en: 'Recursion guard + close', zh: '防递归拦截与收尾' },
        summary: {
          en: 'If the worker tries to spawn its own sub-worker via broco say, BROCO_IN_WORKER=1 blocks nested fan-out immediately. Once the run finishes, proxy-close aborts sockets and zeroes the secret in RAM.',
          zh: '若工人试图再调 broco say 嵌套派单，BROCO_IN_WORKER=1 会当场硬拦截。任务结束后 proxy-close 立即断开连接并清零内存密钥。'
        },
        tag: { cls: 'is-good', en: 'GUARDED & ZEROED', zh: '拦截生效 · 密钥清零' },
        actor: 'WORKER GUARD -> HOST: proxy-close',
        termMeta: 'nested dispatch blocked',
        cmd: '$ BROCO_IN_WORKER=1 broco say sub-helper "split tests" --json\n$ broco proxy-close 7f92b410-3e1d-4c88-9b2a-81e5c01d2a44 --json',
        outLabel: 'STDOUT · GUARD REFUSAL + PROXY CLOSE',
        out: `{"error":"Refusing nested broco say inside a worker session (BROCO_IN_WORKER=1). Return your result to the caller instead, or pass --allow-nested to override explicitly."}
{"id":"7f92b410-3e1d-4c88-9b2a-81e5c01d2a44","status":"closed"}`,
        inspectTitle: 'SECURITY AUDIT · CLOSED CLEANLY',
        inspectPill: { cls: 'is-good', en: 'SECRET ZEROED', zh: '内存已清零' },
        inspect: {
          type: 'telemetry',
          quotas: [
            { name: 'codex', bars: 9, cls: 'is-danger', stat: '5h 94%', tag: 'spared' },
            { name: 'pi:zai', bars: 2, cls: 'is-good', stat: 'done', tag: 'pass' }
          ],
          cardTitle: { en: 'Enforced invariants', zh: '已验证的运行不变量' },
          rows: [
            { k: 'nested broco say', v: 'exit 1 (refused by BROCO_IN_WORKER=1)', cls: 'is-danger' },
            { k: 'proxy status', v: 'closed · active sockets destroyed', cls: 'is-good' },
            { k: 'in-memory secret', v: "zeroed (secret = ''; injected = '')", cls: 'is-good' },
            { k: 'override hatch', v: 'explicit --allow-nested only', cls: '' }
          ],
          note: {
            cls: 'is-good',
            title: { en: 'No runaway agent trees, no leaked keys', zh: '杜绝 Agent 嵌套失控与密钥落盘' },
            body: {
              en: 'Guards live in the local runner and CLI rather than polite prompt instructions, so workers cannot talk themselves past them.',
              zh: '护栏写在 CLI 与本地 runner 代码里，不靠提示词「口头商量」，工人无法绕过。'
            }
          }
        }
      }
    ]
  },
  map: {
    doc: 'commands',
    docLabel: { en: 'Batch map & retry docs', zh: '查看 map 与 retry 命令文档' },
    steps: [
      {
        label: { en: 'Fan out 6 worktrees', zh: '派发 6 个隔离分片' },
        summary: {
          en: 'broco map applies one brief across 6 route files in isolated git worktrees. The per-project FIFO pool (limit 3) starts shards 1..3 immediately and queues 4..6 with exact queue positions.',
          zh: 'broco map 将一份检查要求并行套到 6 个路由文件并各自拉独立 worktree。按项目隔离的 FIFO 并发池（上限 3）先跑 1..3 号分片，4..6 号按序排队。'
        },
        tag: { cls: 'is-neutral', en: 'FIFO POOL · 3 ACTIVE / 3 QUEUED', zh: 'FIFO 并发池 · 3 跑 3 排' },
        actor: 'HOST: claude -> 6 SHARDS (pi:deepseek)',
        termMeta: 'concurrency 3 · --worktree',
        cmd: '$ broco map audit-api src/routes/{auth,orders,billing,webhooks,users,export}.ts \\\n  --brief-file checks/route-audit.md --worker pi:deepseek --worktree --bg --json',
        outLabel: 'STDOUT · MAP RECEIPT (--json)',
        out: `{
  "prefix": "audit-api",
  "title": "audit-api",
  "count": 6,
  "shards": [
    { "name": "audit-api-1", "index": 1, "turn": 1, "status": "working", "worker": "pi:deepseek", "model": "deepseek/deepseek-v4.1-flash", "input": "src/routes/auth.ts", "queue": null },
    { "name": "audit-api-2", "index": 2, "turn": 1, "status": "working", "worker": "pi:deepseek", "model": "deepseek/deepseek-v4.1-flash", "input": "src/routes/orders.ts", "queue": null },
    { "name": "audit-api-3", "index": 3, "turn": 1, "status": "working", "worker": "pi:deepseek", "model": "deepseek/deepseek-v4.1-flash", "input": "src/routes/billing.ts", "queue": null },
    { "name": "audit-api-4", "index": 4, "turn": 1, "status": "queued", "worker": "pi:deepseek", "model": "deepseek/deepseek-v4.1-flash", "input": "src/routes/webhooks.ts", "queue": { "position": 1, "totalQueued": 3, "limit": 3, "activeNames": ["audit-api-1", "audit-api-2", "audit-api-3"] } }
  ]
}`,
        inspectTitle: 'FIFO POOL · limit 3 · 6 WORKTREES',
        inspectPill: { cls: 'is-neutral', en: '3 WORKING · 3 QUEUED', zh: '3 运行 · 3 排队' },
        inspect: {
          type: 'pool',
          bar: { en: 'Pool slots: <b>3 / 3 active</b> · per-project FIFO (other repos unblocked)', zh: '并发槽位：<b>3 / 3 占用</b> · 按项目独立 FIFO（不挡其他仓）' },
          shards: [
            { name: 'audit-api-1', status: 'working', cls: 'is-working', file: 'src/routes/auth.ts', branch: '⎇ broco/audit-api-1-d41b' },
            { name: 'audit-api-2', status: 'working', cls: 'is-working', file: 'src/routes/orders.ts', branch: '⎇ broco/audit-api-2-9f2a' },
            { name: 'audit-api-3', status: 'working', cls: 'is-working', file: 'src/routes/billing.ts', branch: '⎇ broco/audit-api-3-7c0e' },
            { name: 'audit-api-4', status: 'queued #1', cls: 'is-queued', file: 'src/routes/webhooks.ts', branch: '⎇ broco/audit-api-4-3e11' },
            { name: 'audit-api-5', status: 'queued #2', cls: 'is-queued', file: 'src/routes/users.ts', branch: '⎇ broco/audit-api-5-8a62' },
            { name: 'audit-api-6', status: 'queued #3', cls: 'is-queued', file: 'src/routes/export.ts', branch: '⎇ broco/audit-api-6-1b4c' }
          ],
          note: {
            cls: '',
            title: { en: 'Placeholders expanded per shard', zh: '占位符自动展开到每个分片' },
            body: {
              en: 'Each shard receives {input}, {index}, {count}, and {name} inside its own git worktree so parallel edits never collide.',
              zh: '每个分片自动填入 {input}、{index}、{count} 与 {name}，在独立 worktree 中互不踩文件。'
            }
          }
        }
      },
      {
        label: { en: '1 shard hits 503', zh: '单分片遇 503 隔离' },
        summary: {
          en: 'audit-api-3 hits an upstream HTTP 503. broco classifies it as network (retryable: true), frees its slot so queued shards drain smoothly, and leaves the other 5 shards untouched in review.',
          zh: 'audit-api-3 遇到上游 HTTP 503，broco 将其归类为 network（retryable: true）并立刻释放槽位让排队分片顶上；其余 5 片毫发无伤全部完成待审。'
        },
        tag: { cls: 'is-danger', en: '1 ERROR ISOLATED · 5 READY', zh: '1 片隔离报错 · 5 片就绪' },
        actor: 'HOST: claude -> broco show --status error',
        termMeta: '5/6 unaffected · slot drained',
        cmd: '$ broco show audit-api --status error --json',
        outLabel: 'STDOUT · FILTERED BATCH VIEW (--json)',
        out: `{
  "isBatch": true,
  "prefix": "audit-api",
  "count": 6,
  "counts": { "queued": 0, "working": 0, "review": 5, "done": 0, "error": 1, "stopped": 0 },
  "finished": true,
  "shards": [
    {
      "name": "audit-api-3",
      "index": 3,
      "turn": 1,
      "input": "src/routes/billing.ts",
      "status": "error",
      "flag": "error",
      "problem": {
        "class": "network",
        "retryable": true,
        "message": "HTTP 503 Service Unavailable: upstream overloaded"
      }
    }
  ]
}`,
        inspectTitle: 'BATCH ISOLATION · 5 REVIEW / 1 ERROR',
        inspectPill: { cls: 'is-danger', en: 'SHARD #3 NETWORK', zh: '3 号片网络故障' },
        inspect: {
          type: 'pool',
          bar: { en: 'Batch state: <b>5 review · 1 error</b> · siblings completely unaffected', zh: '批次状态：<b>5 待审 · 1 报错</b> · 兄弟分片零受影响' },
          shards: [
            { name: 'audit-api-1', status: 'review', cls: 'is-review', file: 'src/routes/auth.ts', branch: '⎇ +1 file · 19s' },
            { name: 'audit-api-2', status: 'review', cls: 'is-review', file: 'src/routes/orders.ts', branch: '⎇ +2 files · 24s' },
            { name: 'audit-api-3', status: 'error/net', cls: 'is-error', file: 'src/routes/billing.ts', branch: 'HTTP 503 · retryable' },
            { name: 'audit-api-4', status: 'review', cls: 'is-review', file: 'src/routes/webhooks.ts', branch: '⎇ +1 file · 21s' },
            { name: 'audit-api-5', status: 'review', cls: 'is-review', file: 'src/routes/users.ts', branch: '⎇ +1 file · 18s' },
            { name: 'audit-api-6', status: 'review', cls: 'is-review', file: 'src/routes/export.ts', branch: '⎇ +2 files · 27s' }
          ],
          note: {
            cls: 'is-danger',
            title: { en: 'Structured failure classification', zh: '结构化故障分类（lib/problems.mjs）' },
            body: {
              en: 'broco distinguishes quota, region, policy, network, auth, and context errors so agents never misrecord a 503 outage as a model quality failure.',
              zh: 'broco 精确区分 quota、region、policy、network、auth 与 context 故障，不把 503 波动错算成模型写歪。'
            }
          }
        }
      },
      {
        label: { en: 'Surgical batch retry', zh: '精准重试单失败分片' },
        summary: {
          en: 'Running broco retry audit-api replays ONLY failed or stopped shards from their stored original prompt and attachment snapshots while skipping all 5 completed shards.',
          zh: '执行 broco retry audit-api 只重跑失败或中止的分片（自动复发 SQLite 中保存的原题与附件快照），已完成的 5 片全部跳过。'
        },
        tag: { cls: 'is-warn', en: 'RETRY 1 OF 6 ONLY', zh: '仅重跑 1/6 分片' },
        actor: 'HOST: claude -> broco retry audit-api',
        termMeta: 'replays stored prompt · 5 skipped',
        cmd: '$ broco retry audit-api --bg --json',
        outLabel: 'STDOUT · BATCH RETRY RECEIPT (--json)',
        out: `{
  "isBatch": true,
  "prefix": "audit-api",
  "retried": [
    {
      "name": "audit-api-3",
      "index": 3,
      "input": "src/routes/billing.ts",
      "turn": 2,
      "retriedTurn": 1,
      "status": "working",
      "worker": "pi:deepseek",
      "model": "deepseek/deepseek-v4.1-flash"
    }
  ],
  "skipped": [
    { "name": "audit-api-1", "status": "review", "reason": "Shard is review" },
    { "name": "audit-api-2", "status": "review", "reason": "Shard is review" },
    { "name": "audit-api-4", "status": "review", "reason": "Shard is review" },
    { "name": "audit-api-5", "status": "review", "reason": "Shard is review" },
    { "name": "audit-api-6", "status": "review", "reason": "Shard is review" }
  ]
}`,
        inspectTitle: 'SURGICAL RECOVERY · SHARD #3',
        inspectPill: { cls: 'is-warn', en: 'RETRYING TURN 2', zh: '第 2 轮重试中' },
        inspect: {
          type: 'pool',
          bar: { en: 'Retry scope: <b>1 retried · 5 skipped</b> · zero wasted tokens', zh: '重试范围：<b>1 片重跑 · 5 片跳过</b> · 零浪费 token' },
          shards: [
            { name: 'audit-api-1', status: 'review', cls: 'is-review', file: 'src/routes/auth.ts', branch: 'skipped (ready)' },
            { name: 'audit-api-2', status: 'review', cls: 'is-review', file: 'src/routes/orders.ts', branch: 'skipped (ready)' },
            { name: 'audit-api-3', status: 'working', cls: 'is-working', file: 'src/routes/billing.ts', branch: 'turn 2 (retry of #1)' },
            { name: 'audit-api-4', status: 'review', cls: 'is-review', file: 'src/routes/webhooks.ts', branch: 'skipped (ready)' },
            { name: 'audit-api-5', status: 'review', cls: 'is-review', file: 'src/routes/users.ts', branch: 'skipped (ready)' },
            { name: 'audit-api-6', status: 'review', cls: 'is-review', file: 'src/routes/export.ts', branch: 'skipped (ready)' }
          ],
          note: {
            cls: 'is-warn',
            title: { en: 'Can even swap worker or model on retry', zh: '重试时还可临时换工人或换模型' },
            body: {
              en: 'If a provider stays down, pass --worker pi:zai on broco retry audit-api for unbound failed turns.',
              zh: '若原渠道持续不可用，首轮未建会话的失败分片还可直接加 --worker pi:zai 换工人重跑。'
            }
          }
        }
      },
      {
        label: { en: 'Wait, accept & clean', zh: '汇总回收与批量清理' },
        summary: {
          en: 'broco wait audit-api wakes immediately when shard 3 finishes, returning the full batch summary. One broco done and one broco clean close and remove all 6 worktrees.',
          zh: '3 号分片跑完瞬间，broco wait audit-api 立即唤醒并汇总全部 6 片状态；一行 broco done 与 broco clean 批量收单清理。'
        },
        tag: { cls: 'is-good', en: '6 / 6 VERIFIED & CLEANED', zh: '6 / 6 验收并清理' },
        actor: 'HOST: claude -> BATCH COMPLETE',
        termMeta: '0ms batch wait · 6 worktrees cleaned',
        cmd: '$ broco wait audit-api --json\n$ broco done audit-api --result pass --why "All 6 route shards audited."\n$ broco clean audit-api --delete-branch',
        outLabel: 'STDOUT · BATCH WAIT + DONE + CLEAN',
        out: `{
  "isBatch": true,
  "prefix": "audit-api",
  "count": 6,
  "counts": { "queued": 0, "working": 0, "review": 6, "done": 0, "error": 0, "stopped": 0 },
  "finished": true
}
Batch audit-api: closed 6, skipped 0
Worktrees cleaned: 6, skipped 0`,
        inspectTitle: 'BATCH COMPLETE · 6 / 6 DONE',
        inspectPill: { cls: 'is-good', en: 'ALL 6 PASS', zh: '全部 6 片通过' },
        inspect: {
          type: 'pool',
          bar: { en: 'Final state: <b>6 / 6 done</b> · 6 worktrees & branches cleaned', zh: '最终状态：<b>6 / 6 完成</b> · 6 个 worktree 与分支已清理' },
          shards: [
            { name: 'audit-api-1', status: 'done', cls: 'is-done', file: 'src/routes/auth.ts', branch: 'pass · cleaned' },
            { name: 'audit-api-2', status: 'done', cls: 'is-done', file: 'src/routes/orders.ts', branch: 'pass · cleaned' },
            { name: 'audit-api-3', status: 'done', cls: 'is-done', file: 'src/routes/billing.ts', branch: 'pass (turn 2) · cleaned' },
            { name: 'audit-api-4', status: 'done', cls: 'is-done', file: 'src/routes/webhooks.ts', branch: 'pass · cleaned' },
            { name: 'audit-api-5', status: 'done', cls: 'is-done', file: 'src/routes/users.ts', branch: 'pass · cleaned' },
            { name: 'audit-api-6', status: 'done', cls: 'is-done', file: 'src/routes/export.ts', branch: 'pass · cleaned' }
          ],
          note: {
            cls: 'is-good',
            title: { en: 'Constant-count batched SQLite queries', zh: '常数次批量 SQL 查询，大批量不卡顿' },
            body: {
              en: 'wait, show, retry, stop, done, and clean all accept a batch prefix; 150-shard map + board queries run in ~260ms.',
              zh: 'wait、show、retry、stop、done、clean 均原生认批次前缀；150 分片并发查询耗时约 260ms。'
            }
          }
        }
      }
    ]
  }
}

const byId = id => document.getElementById(id)
const themeBtn = byId('theme-toggle')
const languageBtn = byId('language')
const demoVideo = byId('demo-video')
const filmPlayOverlay = byId('film-play-overlay')
const filmPlayLabel = byId('film-play-label')
const filmMeta = byId('film-meta')
const filmTabs = Array.from(document.querySelectorAll('[data-film]'))
const osTabs = Array.from(document.querySelectorAll('[data-os]'))
const sceneTabs = Array.from(document.querySelectorAll('[data-scene]'))
const hoodTabs = Array.from(document.querySelectorAll('[data-hood]'))
const modeTabs = Array.from(document.querySelectorAll('[data-mode]'))
const replayTabs = Array.from(document.querySelectorAll('[data-replay-scene]'))
const replayTabsBar = byId('replay-tabs')
const replayPrevBtn = byId('replay-prev')
const replayNextBtn = byId('replay-next')
const replayAutoBtn = byId('replay-autoplay')
const replayResetBtn = byId('replay-reset')
const replayCopyBtn = byId('replay-copy-cmd')
const translations = Array.from(document.querySelectorAll('[data-zh]'), el => [el, el.textContent])
const ariaLabels = Array.from(document.querySelectorAll('[data-zh-aria]'), el => [el, el.getAttribute('aria-label')])

let language = 'en'
let activeFilm = 'en'
let activeOs = typeof navigator === 'object' && /Windows/i.test(navigator.userAgent || '') ? 'win' : 'unix'
let activeScene = 'quota'
let activeHood = 'isolation'
let activeMode = 'l0'
let activeReplay = 'review'
let activeReplayStep = 0
let replayTimer = null
let replayCopyTimer = null

try { if (localStorage.getItem('site-language') === 'zh') language = 'zh' } catch {}
const requestedLang = new URLSearchParams(location.search).get('lang')
if (requestedLang === 'zh' || requestedLang === 'en') {
  language = requestedLang
  try { localStorage.setItem('site-language', language) } catch {}
}

function syncThemeButton() {
  const dark = document.documentElement.dataset.theme === 'dark'
  themeBtn.setAttribute('aria-pressed', String(dark))
  themeBtn.setAttribute(
    'aria-label',
    dark
      ? (language === 'zh' ? '切换到日班浅色主题' : 'Switch to Day Shift light theme')
      : (language === 'zh' ? '切换到夜班深色主题' : 'Switch to Night Shift dark theme')
  )
}

function renderScene() {
  const entry = dispatchScenes[activeScene]
  byId('foreman-note').textContent = entry.foreman[language]
  byId('scene-cmd').textContent = entry.cmd
  const container = byId('scene-lines')
  container.replaceChildren()
  for (const [cls, mark, text] of entry.lines[language]) {
    const row = document.createElement('div')
    row.className = 'stage-line'
    const sym = document.createElement('span')
    sym.className = cls ? 'sl-mark ' + cls : 'sl-mark'
    sym.textContent = mark
    const body = document.createElement('span')
    body.textContent = text
    row.append(sym, body)
    container.append(row)
  }
  const panel = byId('panel-dispatch')
  for (const tab of sceneTabs) {
    const selected = tab.dataset.scene === activeScene
    tab.setAttribute('aria-selected', String(selected))
    if (selected) panel.setAttribute('aria-labelledby', tab.id)
  }
}

function renderHood() {
  const meta = hoodMeta[activeHood]
  byId('hood-path').textContent = meta.path
  byId('hood-badge').textContent = meta.badge[language]
  byId('hood-caption').textContent = meta.caption[language]
  const docLink = byId('hood-doc-link')
  docLink.href = (language === 'zh' ? 'zh/' : '') + 'docs/' + meta.doc + '/'
  docLink.firstElementChild.textContent = meta.docLabel[language]
  for (const tab of hoodTabs) {
    const selected = tab.dataset.hood === activeHood
    tab.setAttribute('aria-selected', String(selected))
    const panel = byId('hood-panel-' + tab.dataset.hood)
    if (panel) panel.hidden = !selected
  }
}

function renderOs() {
  const entry = heroInstalls[activeOs]
  byId('hero-prompt').textContent = entry.prompt
  byId('hero-command').textContent = entry.cmd
  byId('hero-install-note').textContent = entry[language]
  for (const tab of osTabs) {
    const selected = tab.dataset.os === activeOs
    tab.setAttribute('aria-selected', String(selected))
  }
  for (const key of ['unix', 'win', 'npm']) {
    const panel = byId('install-panel-' + key)
    if (panel) panel.hidden = key !== activeOs
  }
}

function renderMode() {
  const entry = setupModes[activeMode]
  byId('setup-commands').textContent = entry.code
  byId('setup-note').textContent = entry[language]
  const panel = byId('setup-terminal')
  for (const tab of modeTabs) {
    const selected = tab.dataset.mode === activeMode
    tab.setAttribute('aria-selected', String(selected))
    if (selected) panel.setAttribute('aria-labelledby', tab.id)
  }
}

function renderFilm(forceReload) {
  if (!demoVideo) return
  const track = filmTracks[activeFilm] || filmTracks.en
  if (filmMeta) filmMeta.textContent = track.meta
  if (filmPlayLabel) filmPlayLabel.textContent = track.play[language]
  for (const tab of filmTabs) {
    tab.setAttribute('aria-selected', String(tab.dataset.film === activeFilm))
  }
  const currentSrc = demoVideo.getAttribute('src')
  if (forceReload || currentSrc !== track.src) {
    demoVideo.pause()
    demoVideo.setAttribute('poster', track.poster)
    demoVideo.setAttribute('src', track.src)
    demoVideo.load()
    if (filmPlayOverlay) filmPlayOverlay.hidden = false
  }
}

function renderLanguage() {
  const zh = language === 'zh'
  document.documentElement.lang = zh ? 'zh-CN' : 'en'
  document.title = zh ? 'broco · 不同 harness 里的 AI，一起干活。' : 'broco · Let your harnesses work together.'
  for (const [el, en] of translations) el.textContent = zh ? el.dataset.zh : en
  for (const [el, en] of ariaLabels) el.setAttribute('aria-label', zh ? el.dataset.zhAria : en)
  languageBtn.lang = zh ? 'en' : 'zh-CN'
  languageBtn.textContent = zh ? 'EN' : '中文'
  languageBtn.setAttribute('aria-label', zh ? 'Switch to English' : '切换到中文')
  for (const link of document.querySelectorAll('[data-route]')) {
    const [routePath, hash] = link.dataset.route.split('#')
    link.href = (zh ? 'zh/' : '') + routePath + '/' + (hash ? '#' + hash : '')
  }
  byId('notice').textContent = ''
  activeFilm = language
  syncThemeButton()
  renderFilm(false)
  renderOs()
  renderScene()
  renderReplay(false)
  renderHood()
  renderMode()
}

function stopReplayAutoplay() {
  if (replayTimer !== null) {
    clearInterval(replayTimer)
    replayTimer = null
  }
  syncReplayAutoButton()
}

function syncReplayAutoButton() {
  if (!replayAutoBtn) return
  const playing = replayTimer !== null
  replayAutoBtn.classList.toggle('is-playing', playing)
  replayAutoBtn.textContent = playing
    ? (language === 'zh' ? '暂停' : 'Pause')
    : (language === 'zh' ? '自动播放' : 'Auto-play')
}

function appendHighlightedOutput(container, raw) {
  container.replaceChildren()
  const lines = raw.split('\n')
  const tokenRe = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|\b(-?\d+(?:\.\d+)?)\b/g
  lines.forEach((line, lineIdx) => {
    if (lineIdx > 0) container.append(document.createTextNode('\n'))
    let last = 0
    for (const m of line.matchAll(tokenRe)) {
      if (m.index > last) container.append(document.createTextNode(line.slice(last, m.index)))
      const span = document.createElement('span')
      if (m[1]) {
        if (m[2]) {
          span.className = 'tk-key'
          span.textContent = m[1]
          container.append(span, document.createTextNode(m[2]))
        } else {
          const val = m[1]
          if (/FINDING|error|Refusing nested|HTTP 503/i.test(val)) span.className = 'tk-err'
          else if (/PASS|closed|rework/.test(val)) span.className = 'tk-good'
          else span.className = 'tk-str'
          span.textContent = val
          container.append(span)
        }
      } else if (m[3]) {
        span.className = m[3] === 'true' && /"avoid"|"error"/.test(line) ? 'tk-err' : (m[3] === 'true' ? 'tk-good' : 'tk-bool')
        span.textContent = m[3]
        container.append(span)
      } else if (m[4]) {
        span.className = 'tk-num'
        span.textContent = m[4]
        container.append(span)
      }
      last = m.index + m[0].length
    }
    if (last < line.length) container.append(document.createTextNode(line.slice(last)))
  })
}

function buildInspectNote(note) {
  const box = document.createElement('div')
  box.className = note.cls ? 'inspect-note ' + note.cls : 'inspect-note'
  const heading = document.createElement('strong')
  heading.textContent = note.title[language]
  const body = document.createElement('p')
  body.textContent = note.body[language]
  box.append(heading, body)
  return box
}

function buildMeter(bars, cls) {
  const meter = document.createElement('span')
  meter.className = 'broco-meter ' + cls
  meter.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < 10; i++) {
    const seg = document.createElement('i')
    if (i < bars) seg.className = 'on'
    meter.append(seg)
  }
  return meter
}

function renderInspectBody(container, inspect) {
  container.replaceChildren()
  if (inspect.type === 'diff') {
    const block = document.createElement('div')
    block.className = 'diff-block tnum'
    const head = document.createElement('div')
    head.className = 'diff-file-head'
    head.textContent = inspect.file
    block.append(head)
    for (const [cls, oldLn, newLn, code] of inspect.lines) {
      const row = document.createElement('div')
      row.className = cls ? 'diff-row ' + cls : 'diff-row'
      const c1 = document.createElement('span')
      c1.className = 'diff-ln'
      c1.textContent = oldLn
      const c2 = document.createElement('span')
      c2.className = 'diff-ln'
      c2.textContent = newLn
      const c3 = document.createElement('span')
      c3.className = 'diff-code'
      c3.textContent = code
      row.append(c1, c2, c3)
      block.append(row)
    }
    container.append(block)
  } else if (inspect.type === 'telemetry') {
    if (inspect.quotas?.length) {
      const qList = document.createElement('div')
      qList.className = 'quota-list'
      for (const q of inspect.quotas) {
        const row = document.createElement('div')
        row.className = 'quota-row'
        const name = document.createElement('span')
        name.className = 'q-name'
        name.textContent = q.name
        const stat = document.createElement('span')
        stat.className = 'q-stat tnum'
        stat.textContent = q.stat
        const tag = document.createElement('span')
        tag.className = 'q-tag ' + q.cls
        tag.textContent = q.tag
        row.append(name, buildMeter(q.bars, q.cls), stat, tag)
        qList.append(row)
      }
      container.append(qList)
    }
    const card = document.createElement('div')
    card.className = 'tele-card'
    const head = document.createElement('div')
    head.className = 'tele-card-head'
    head.textContent = inspect.cardTitle[language]
    const kv = document.createElement('div')
    kv.className = 'tele-kv'
    for (const item of inspect.rows) {
      const row = document.createElement('div')
      row.className = 'tele-kv-row'
      const k = document.createElement('span')
      k.className = 'tele-k'
      k.textContent = item.k
      const v = document.createElement('span')
      v.className = item.cls ? 'tele-v ' + item.cls : 'tele-v'
      v.textContent = item.v
      row.append(k, v)
      kv.append(row)
    }
    card.append(head, kv)
    container.append(card)
  } else if (inspect.type === 'pool') {
    const bar = document.createElement('div')
    bar.className = 'pool-bar tnum'
    const parts = inspect.bar[language].split(/<b>|<\/b>/)
    parts.forEach((part, idx) => {
      if (idx % 2 === 1) {
        const b = document.createElement('b')
        b.textContent = part
        bar.append(b)
      } else if (part) {
        bar.append(document.createTextNode(part))
      }
    })
    const grid = document.createElement('div')
    grid.className = 'pool-grid'
    for (const s of inspect.shards) {
      const card = document.createElement('div')
      card.className = 'shard-card ' + s.cls
      const top = document.createElement('div')
      top.className = 'shard-top'
      const nm = document.createElement('span')
      nm.className = 'shard-name'
      nm.textContent = s.name
      const st = document.createElement('span')
      st.className = 'shard-status ' + s.cls
      st.textContent = s.status
      top.append(nm, st)
      const file = document.createElement('div')
      file.className = 'shard-file'
      file.textContent = s.file
      const branch = document.createElement('div')
      branch.className = 'shard-branch tnum'
      branch.textContent = s.branch
      card.append(top, file, branch)
      grid.append(card)
    }
    container.append(bar, grid)
  }
  if (inspect.note) container.append(buildInspectNote(inspect.note))
}

function renderReplay(animate = true, announce = false) {
  const scenario = replayScenarios[activeReplay]
  if (!scenario) return
  if (activeReplayStep >= scenario.steps.length) activeReplayStep = 0
  const step = scenario.steps[activeReplayStep]
  const total = scenario.steps.length
  const panel = byId('replay-panel')
  for (const tab of replayTabs) {
    const selected = tab.dataset.replayScene === activeReplay
    tab.setAttribute('aria-selected', String(selected))
    tab.tabIndex = selected ? 0 : -1
    tab.toggleAttribute('focusgroupstart', selected)
    if (selected) panel.setAttribute('aria-labelledby', tab.id)
  }
  const rail = byId('replay-rail')
  rail.replaceChildren()
  scenario.steps.forEach((item, idx) => {
    const li = document.createElement('li')
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'replay-step-btn' + (idx < activeReplayStep ? ' is-past' : '')
    if (idx === activeReplayStep) btn.setAttribute('aria-current', 'step')
    const num = document.createElement('span')
    num.className = 'rs-idx tnum'
    num.textContent = idx < activeReplayStep ? '✓' : String(idx + 1)
    const lbl = document.createElement('span')
    lbl.className = 'rs-label'
    lbl.textContent = item.label[language]
    btn.append(num, lbl)
    btn.addEventListener('click', () => {
      stopReplayAutoplay()
      activeReplayStep = idx
      renderReplay(true, true)
    })
    li.append(btn)
    rail.append(li)
  })
  byId('replay-step-counter').textContent = (language === 'zh' ? '步骤 ' : 'STEP ') + (activeReplayStep + 1) + ' / ' + total
  byId('replay-summary').textContent = step.summary[language]
  const tagEl = byId('replay-tag')
  tagEl.className = 'replay-tag ' + step.tag.cls
  tagEl.textContent = step.tag[language]
  byId('replay-actor').textContent = step.actor
  byId('replay-term-meta').textContent = step.termMeta
  byId('replay-cmd').textContent = step.cmd
  byId('replay-out-label').textContent = step.outLabel
  appendHighlightedOutput(byId('replay-out'), step.out)
  byId('replay-inspect-title').textContent = step.inspectTitle
  const pillEl = byId('replay-inspect-pill')
  pillEl.className = 'replay-inspect-pill tnum ' + step.inspectPill.cls
  pillEl.textContent = step.inspectPill[language]
  renderInspectBody(byId('replay-inspect-body'), step.inspect)
  const docLink = byId('replay-doc-link')
  docLink.href = (language === 'zh' ? 'zh/' : '') + 'docs/' + scenario.doc + '/'
  docLink.firstElementChild.textContent = scenario.docLabel[language]
  if (replayPrevBtn) replayPrevBtn.setAttribute('aria-disabled', String(activeReplayStep === 0))
  if (replayNextBtn) replayNextBtn.setAttribute('aria-disabled', String(activeReplayStep === total - 1))
  if (replayCopyBtn) {
    clearTimeout(replayCopyTimer)
    replayCopyBtn.removeAttribute('data-copied')
    replayCopyBtn.textContent = language === 'zh' ? '复制命令' : 'Copy cmd'
  }
  syncReplayAutoButton()
  if (animate) {
    const stage = byId('replay-stage')
    stage.classList.remove('is-step-enter')
    void stage.offsetWidth
    stage.classList.add('is-step-enter')
  }
  if (announce) {
    byId('notice').textContent = (language === 'zh' ? '步骤 ' : 'Step ') + (activeReplayStep + 1) + ' / ' + total + ': ' + step.label[language]
  }
}

function selectReplayScenario(key, focusTab = false) {
  stopReplayAutoplay()
  activeReplay = key
  activeReplayStep = 0
  renderReplay(true, true)
  const target = replayTabs.find(t => t.dataset.replayScene === key)
  if (target) {
    if (focusTab) target.focus()
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
}

async function copyText(text, fallbackEl) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const range = document.createRange()
    range.selectNodeContents(fallbackEl)
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    const ok = document.execCommand('copy')
    if (ok) selection.removeAllRanges()
    return ok
  }
}

function wireCopyButton(buttonId, sourceId, resetEn, resetZh) {
  let timer
  const btn = byId(buttonId)
  btn.addEventListener('click', async () => {
    const src = byId(sourceId)
    const ok = await copyText(src.textContent, src)
    const zh = language === 'zh'
    btn.toggleAttribute('data-copied', ok)
    const msg = ok ? (zh ? '已复制' : 'Copied') : (zh ? '请手动复制' : 'Select text')
    btn.textContent = msg
    byId('notice').textContent = msg
    clearTimeout(timer)
    timer = setTimeout(() => {
      btn.removeAttribute('data-copied')
      btn.textContent = language === 'zh' ? resetZh : resetEn
    }, 2000)
  })
}

themeBtn.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
  document.documentElement.dataset.theme = next
  try { localStorage.setItem('broco-theme', next) } catch {}
  syncThemeButton()
})

languageBtn.addEventListener('click', () => {
  language = language === 'en' ? 'zh' : 'en'
  try { localStorage.setItem('site-language', language) } catch {}
  if (requestedLang) {
    const url = new URL(location.href)
    url.searchParams.set('lang', language)
    history.replaceState(null, '', url)
  }
  renderLanguage()
})

for (const tab of filmTabs) {
  tab.addEventListener('click', () => {
    activeFilm = tab.dataset.film
    renderFilm(true)
  })
}

if (filmPlayOverlay && demoVideo) {
  filmPlayOverlay.addEventListener('click', () => {
    filmPlayOverlay.hidden = true
    const p = demoVideo.play()
    if (p && typeof p.catch === 'function') p.catch(() => { filmPlayOverlay.hidden = false })
  })
  demoVideo.addEventListener('play', () => {
    filmPlayOverlay.hidden = true
  })
  demoVideo.addEventListener('ended', () => {
    filmPlayOverlay.hidden = false
  })
}

for (const tab of sceneTabs) {
  tab.addEventListener('click', () => {
    activeScene = tab.dataset.scene
    renderScene()
  })
}

for (const tab of hoodTabs) {
  tab.addEventListener('click', () => {
    activeHood = tab.dataset.hood
    renderHood()
  })
}

for (const tab of osTabs) {
  tab.addEventListener('click', () => {
    activeOs = tab.dataset.os
    renderOs()
    const heroCopy = byId('hero-copy')
    heroCopy.removeAttribute('data-copied')
    heroCopy.textContent = language === 'zh' ? '复制' : 'Copy'
  })
}

for (const tab of modeTabs) {
  tab.addEventListener('click', () => {
    activeMode = tab.dataset.mode
    renderMode()
    const copyBtn = byId('setup-copy')
    copyBtn.removeAttribute('data-copied')
    copyBtn.textContent = language === 'zh' ? '复制命令' : 'Copy'
  })
}

for (const tab of replayTabs) {
  tab.addEventListener('click', () => {
    selectReplayScenario(tab.dataset.replayScene, false)
  })
}

if (replayTabsBar) {
  replayTabsBar.addEventListener('keydown', e => {
    const idx = replayTabs.indexOf(document.activeElement)
    if (idx < 0) return
    let next = -1
    if (e.key === 'ArrowRight') next = (idx + 1) % replayTabs.length
    else if (e.key === 'ArrowLeft') next = (idx - 1 + replayTabs.length) % replayTabs.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = replayTabs.length - 1
    if (next >= 0) {
      e.preventDefault()
      selectReplayScenario(replayTabs[next].dataset.replayScene, true)
    }
  })
}

if (replayPrevBtn) {
  replayPrevBtn.addEventListener('click', () => {
    if (replayPrevBtn.getAttribute('aria-disabled') === 'true') return
    stopReplayAutoplay()
    activeReplayStep = Math.max(0, activeReplayStep - 1)
    renderReplay(true, true)
  })
}

if (replayNextBtn) {
  replayNextBtn.addEventListener('click', () => {
    if (replayNextBtn.getAttribute('aria-disabled') === 'true') return
    stopReplayAutoplay()
    const total = replayScenarios[activeReplay].steps.length
    activeReplayStep = Math.min(total - 1, activeReplayStep + 1)
    renderReplay(true, true)
  })
}

if (replayResetBtn) {
  replayResetBtn.addEventListener('click', () => {
    stopReplayAutoplay()
    activeReplayStep = 0
    renderReplay(true, true)
  })
}

if (replayAutoBtn) {
  replayAutoBtn.addEventListener('click', () => {
    if (replayTimer !== null) {
      stopReplayAutoplay()
      return
    }
    const total = replayScenarios[activeReplay].steps.length
    if (activeReplayStep >= total - 1) {
      activeReplayStep = 0
      renderReplay(true, false)
    }
    replayTimer = setInterval(() => {
      const len = replayScenarios[activeReplay].steps.length
      if (activeReplayStep < len - 1) {
        activeReplayStep += 1
        renderReplay(true, false)
      } else {
        stopReplayAutoplay()
      }
    }, 3200)
    syncReplayAutoButton()
  })
}

if (replayCopyBtn) {
  replayCopyBtn.addEventListener('click', async () => {
    const src = byId('replay-cmd')
    const raw = src.textContent.replace(/^\$ /gm, '')
    const ok = await copyText(raw, src)
    const zh = language === 'zh'
    replayCopyBtn.toggleAttribute('data-copied', ok)
    const msg = ok ? (zh ? '已复制' : 'Copied') : (zh ? '请手动复制' : 'Select text')
    replayCopyBtn.textContent = msg
    byId('notice').textContent = msg
    clearTimeout(replayCopyTimer)
    replayCopyTimer = setTimeout(() => {
      replayCopyBtn.removeAttribute('data-copied')
      replayCopyBtn.textContent = language === 'zh' ? '复制命令' : 'Copy cmd'
    }, 2000)
  })
}

wireCopyButton('hero-copy', 'hero-command', 'Copy', '复制')
wireCopyButton('copy-install-unix', 'install-cmd-unix', 'Copy', '复制')
wireCopyButton('copy-install-win', 'install-cmd-win', 'Copy', '复制')
wireCopyButton('copy-install-npm', 'install-cmd-npm', 'Copy', '复制')
wireCopyButton('setup-copy', 'setup-commands', 'Copy', '复制命令')
renderLanguage()
