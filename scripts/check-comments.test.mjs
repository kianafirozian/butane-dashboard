import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./check-comments.mjs', import.meta.url))
const fixtures = fileURLToPath(new URL('./fixtures/check-comments/', import.meta.url))

const CASES = [
  { file: 'staged-long-comment.ts', violations: [[2, 4]] },
  { file: 'staged-fine.ts', violations: [] },
  { file: 'jsx-text-not-comment.tsx', violations: [] },
  { file: 'jsx-comment-runs.tsx', violations: [[2, 4], [12, 4]] },
  { file: 'jsx-apostrophe-block.tsx', violations: [[5, 4]] },
  { file: 'jsx-apostrophe-fine.tsx', violations: [] },
  { file: 'shell-heredoc.sh', violations: [] },
  { file: 'shell-comment-run.sh', violations: [[2, 4]] },
]

const LONG_COMMENT = [
  'export const value = 1',
  '// one',
  '// two',
  '// three',
  '// four',
].join('\n')

function run(args, cwd) {
  const result = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' })
  return { status: result.status, output: result.stdout + result.stderr }
}

function violationsOf(output) {
  return [...output.matchAll(/:(\d+): comment is (\d+) lines/g)].map(([, line, count]) => [Number(line), Number(count)])
}

function git(dir, ...args) {
  const result = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

for (const { file, violations } of CASES) {
  test(`${file} ${violations.length ? 'fails' : 'passes'}`, () => {
    const { status, output } = run([path.join(fixtures, file)])
    assert.equal(status, violations.length ? 1 : 0, output)
    assert.deepEqual(violationsOf(output), violations)
  })
}

function inTempRepo(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'check-comments-'))
  try {
    git(dir, 'init', '-q')
    fn(dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// The hook runs from the repo root, so the script must live in the throwaway repo.
function staged(dir) {
  return run(['--staged'], dir)
}

test('--staged checks the index, not the working copy', () => {
  inTempRepo((dir) => {
    mkdirSync(path.join(dir, 'scripts'))
    copyFileSync(script, path.join(dir, 'scripts', 'check-comments.mjs'))
    writeFileSync(path.join(dir, 'long.ts'), LONG_COMMENT)
    writeFileSync(path.join(dir, 'fine.ts'), 'export const fine = 1\n')
    git(dir, 'add', 'long.ts', 'fine.ts')
    rmSync(path.join(dir, 'long.ts'))

    let result = staged(dir)
    assert.equal(result.status, 1, result.output)
    assert.deepEqual(violationsOf(result.output), [[2, 4]])

    writeFileSync(path.join(dir, 'fine.ts'), LONG_COMMENT)
    result = staged(dir)
    assert.equal(result.status, 1, result.output)
    assert.deepEqual(violationsOf(result.output), [[2, 4]])

    git(dir, 'rm', '--cached', '-q', 'long.ts')
    result = staged(dir)
    assert.equal(result.status, 0, result.output)
  })
})

test('--staged follows renames to the destination path', () => {
  inTempRepo((dir) => {
    mkdirSync(path.join(dir, 'scripts'))
    copyFileSync(script, path.join(dir, 'scripts', 'check-comments.mjs'))
    writeFileSync(path.join(dir, 'fine.ts'), 'export const fine = 1\n')
    git(dir, 'add', 'fine.ts')
    git(dir, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'init')

    git(dir, 'mv', 'fine.ts', 'moved.ts')
    writeFileSync(path.join(dir, 'moved.ts'), LONG_COMMENT)
    git(dir, 'add', 'moved.ts')
    rmSync(path.join(dir, 'moved.ts'))

    const result = staged(dir)
    assert.equal(result.status, 1, result.output)
    assert.match(result.output, /^moved\.ts:2: comment is 4 lines/m)
  })
})

test('--staged passes when the staged blob is clean', () => {
  inTempRepo((dir) => {
    mkdirSync(path.join(dir, 'scripts'))
    copyFileSync(script, path.join(dir, 'scripts', 'check-comments.mjs'))
    writeFileSync(path.join(dir, 'fine.ts'), 'export const fine = 1\n')
    git(dir, 'add', 'fine.ts')
    writeFileSync(path.join(dir, 'fine.ts'), LONG_COMMENT)

    const result = staged(dir)
    assert.equal(result.status, 0, result.output)
  })
})
