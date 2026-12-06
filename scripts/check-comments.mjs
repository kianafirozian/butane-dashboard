#!/usr/bin/env node
// Usage: node scripts/check-comments.mjs [files...] | --staged | (no args: all tracked files)
// Exits 1 when any comment spans more than 3 lines.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const MAX = 3
const EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.css', '.sh', '.prisma'])
const JS_LIKE = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'])
const JSX_LIKE = new Set(['.tsx', '.jsx'])
const SKIP_DIRS = new Set(['node_modules', '.next', '.turbo'])
const FIXTURES_DIR = 'scripts/fixtures/check-comments'
const LOCKFILES = /^(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$/
const REGEX_KEYWORDS = new Set([
  'return', 'typeof', 'instanceof', 'in', 'of', 'throw', 'case', 'delete',
  'void', 'new', 'do', 'else', 'yield', 'await',
])
const REGEX_PREFIX_CHARS = '([{,;=:?!&|+-*%<>~^'
const JSX_KEYWORDS = new Set(['return', 'else', 'do', 'case', 'yield', 'await'])
const JSX_VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
])
const HEREDOC_START = /^<<-?\s*(?:'([A-Za-z_]\w*)'|"([A-Za-z_]\w*)"|\\([A-Za-z_]\w*)|([A-Za-z_]\w*))/

function isCheckable(file) {
  const base = path.basename(file)
  if (LOCKFILES.test(base) || base.endsWith('.d.ts')) return false
  if (file.split(/[\\/]/).some((part) => SKIP_DIRS.has(part))) return false
  return EXTENSIONS.has(path.extname(file))
}

function isFixture(file) {
  return file.replace(/\\/g, '/').includes(`${FIXTURES_DIR}/`)
}

function makeRunTracker(violations) {
  let run = null
  return {
    add(line, fullLine) {
      if (!fullLine) {
        this.flush()
        run = { start: line, end: line, count: 1 }
        return
      }
      if (run && run.end === line - 1) {
        run.count += 1
      } else {
        this.flush()
        run = { start: line, end: line, count: 1 }
      }
      run.end = line
    },
    flush() {
      if (run && run.count > MAX) violations.push([run.start, run.count])
      run = null
    },
  }
}

// State machine over the whole source so `//` and `/*` inside strings, templates and regexes are skipped.
// A trailing `//` comment continued by full-line comments counts as one run.
// With `jsx` on, text between JSX tags is plain text: quotes and `//` there are not code.
function scanBlockCommentLanguage(src, { lineComments, regex, templates, tripleQuotes, jsx = false }) {
  const violations = []
  const runs = makeRunTracker(violations)
  const closers = ['"""', "'", '"', '`'].filter((q) => q !== '`' || templates).filter((q) => q !== '"""' || tripleQuotes)
  let state = 'code'
  let quoteEnd = ''
  let quoteReturn = 'code'
  let escaped = false
  let inClass = false
  let blockStart = 0
  let templateDepths = []
  const jsxTags = []
  const jsxBraces = []
  let jsxTagClosing = false
  let jsxTagName = ''
  let jsxTagSawSpace = false
  let line = 1
  let lineHasCode = false
  let prevChar = ''
  let word = ''

  const openQuote = (closer, back = 'code') => {
    quoteEnd = closer
    quoteReturn = back
    escaped = false
    state = 'quote'
  }

  const enterExpression = (back) => {
    jsxBraces.push(back)
    prevChar = ''
    word = ''
    state = 'code'
  }

  // `>` ends a JSX tag; the stack of open tags tells children from top-level code.
  const endTag = (selfClosing) => {
    if (jsxTagClosing) {
      jsxTags.pop()
    } else if (!(selfClosing || JSX_VOID_TAGS.has(jsxTagName))) {
      jsxTags.push(true)
    }
    state = jsxTags.length > 0 ? 'jsxText' : 'code'
    if (state === 'code') {
      prevChar = '>'
      word = ''
    }
  }

  // `<` opens JSX only where an expression may start, so `a < b` and `foo<Bar>` stay code.
  const opensJsx = (next) => {
    if (!next || !/[A-Za-z>/]/.test(next)) return false
    return prevChar === '' || !/[\w$)\]]/.test(prevChar) || JSX_KEYWORDS.has(word)
  }

  for (let i = 0; i < src.length; i += 1) {
    const char = src[i]
    const next = src[i + 1]

    if (char === '\n') {
      line += 1
      lineHasCode = false
      if (state === 'line') state = 'code'
      continue
    }

    if (state === 'line') continue

    if (state === 'block') {
      if (char === '*' && next === '/') {
        if (line - blockStart + 1 > MAX) violations.push([blockStart, line - blockStart + 1])
        state = 'code'
        i += 1
      }
      continue
    }

    if (state === 'quote') {
      if (escaped) {
        escaped = false
      } else if (char === '\\') {
        escaped = true
      } else if (src.startsWith(quoteEnd, i)) {
        state = quoteReturn
        i += quoteEnd.length - 1
      } else if (quoteEnd === '`' && char === '$' && next === '{') {
        templateDepths.push(0)
        state = 'code'
        i += 1
      }
      continue
    }

    if (state === 'regex') {
      if (escaped) {
        escaped = false
      } else if (char === '\\') {
        escaped = true
      } else if (char === '[') {
        inClass = true
      } else if (char === ']') {
        inClass = false
      } else if (char === '/' && !inClass) {
        state = 'code'
      }
      continue
    }

    if (state === 'jsxText') {
      if (char === '<') {
        state = 'tag'
        jsxTagClosing = next === '/'
        jsxTagName = ''
        jsxTagSawSpace = false
        lineHasCode = true
        continue
      }
      if (char === '{') {
        enterExpression('jsxText')
        continue
      }
      if (char.trim()) lineHasCode = true
      continue
    }

    if (state === 'tag') {
      if (char === '"' || char === "'") {
        openQuote(char, 'tag')
        continue
      }
      if (char === '{') {
        enterExpression('tag')
        continue
      }
      if (char === '/' && next === '>') {
        endTag(true)
        i += 1
        continue
      }
      if (char === '>') {
        endTag(false)
        continue
      }
      if (char === ',') {
        state = 'code'
        continue
      }
      if (/\s/.test(char)) jsxTagSawSpace = true
      else if (!jsxTagSawSpace) jsxTagName += char
      continue
    }

    if (lineComments && char === '/' && next === '/') {
      runs.add(line, !lineHasCode)
      state = 'line'
      i += 1
      continue
    }

    if (char.trim()) lineHasCode = true

    if (char === '/' && next === '*') {
      blockStart = line
      state = 'block'
      i += 1
      continue
    }

    if (regex && char === '/') {
      const opensRegex = prevChar === '' || REGEX_PREFIX_CHARS.includes(prevChar) || REGEX_KEYWORDS.has(word)
      if (opensRegex) {
        state = 'regex'
        escaped = false
        inClass = false
        continue
      }
    }

    if (jsx && char === '<' && opensJsx(next)) {
      state = 'tag'
      jsxTagClosing = next === '/'
      jsxTagName = ''
      jsxTagSawSpace = false
      continue
    }

    const closer = closers.find((q) => q.length === 1 ? char === q : src.startsWith(q, i))
    if (closer) {
      openQuote(closer)
      i += closer.length - 1
      continue
    }

    if (templateDepths.length === 0 && jsxBraces.length > 0) {
      if (char === '{') {
        jsxBraces.push(null)
        continue
      }
      if (char === '}') {
        const back = jsxBraces.pop()
        if (back) state = back
        continue
      }
    }

    if (templateDepths.length > 0) {
      const depth = templateDepths[templateDepths.length - 1]
      if (char === '{') {
        templateDepths[templateDepths.length - 1] = depth + 1
      } else if (char === '}') {
        if (depth > 0) {
          templateDepths[templateDepths.length - 1] = depth - 1
        } else {
          templateDepths.pop()
          openQuote('`', quoteReturn)
        }
      }
    }

    if (char.trim()) {
      prevChar = char
      word = /\w/.test(char) ? word + char : ''
    }
  }

  runs.flush()
  if (state === 'block' && line - blockStart + 1 > MAX) violations.push([blockStart, line - blockStart + 1])
  return violations.sort((a, b) => a[0] - b[0])
}

// A `#` at the first non-space position starts a comment; the shebang line is ignored.
// Lines between a `<<EOF` opener and its closing delimiter are heredoc text, not comments.
function scanShell(src) {
  const violations = []
  const runs = makeRunTracker(violations)
  const heredocs = []
  src.split('\n').forEach((raw, index) => {
    const open = heredocs[heredocs.length - 1]
    if (open) {
      runs.flush()
      const body = open.dash ? raw.replace(/^\t+/, '') : raw
      if (body === open.name) heredocs.pop()
      return
    }
    if (index === 0 && raw.startsWith('#!')) {
      runs.flush()
      return
    }
    if (raw.trimStart().startsWith('#')) {
      runs.add(index + 1, true)
      return
    }
    runs.flush()
    heredocs.push(...heredocStarts(raw))
  })
  runs.flush()
  return violations
}

// Finds `<<EOF`, `<<'EOF'`, `<<"EOF"` and `<<-EOF` openers on one line, skipping quoted text.
function heredocStarts(raw) {
  const found = []
  let quote = ''
  let escaped = false
  for (let i = 0; i < raw.length; i += 1) {
    const char = raw[i]
    if (quote) {
      if (escaped) escaped = false
      else if (char === '\\' && quote === '"') escaped = true
      else if (char === quote) quote = ''
    } else if (char === "'" || char === '"') {
      quote = char
    } else if (char === '\\') {
      i += 1
    } else if (char === '<' && raw[i + 1] === '<' && raw[i + 2] !== '<') {
      const match = HEREDOC_START.exec(raw.slice(i))
      if (match) {
        found.push({ name: match[1] || match[2] || match[3] || match[4], dash: match[0].startsWith('<<-') })
        i += match[0].length - 1
      } else {
        i += 1
      }
    }
  }
  return found
}

function scanSource(src, file) {
  const ext = path.extname(file)
  if (ext === '.sh') return scanShell(src)
  const isJs = JS_LIKE.has(ext)
  return scanBlockCommentLanguage(src.replace(/\r\n?/g, '\n'), {
    lineComments: isJs || ext === '.prisma',
    regex: isJs,
    templates: isJs,
    tripleQuotes: ext === '.prisma',
    jsx: JSX_LIKE.has(ext),
  })
}

function scanFile(file) {
  return scanSource(readFileSync(file, 'utf8'), file)
}

// With --staged the content comes from the index, so later working-copy edits cannot hide a violation.
function scanStaged(file) {
  return scanSource(execFileSync('git', ['show', `:${file}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }), file)}

function gitFiles(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean)
}

// Fixtures hold deliberate violations, so discovery modes skip them; explicit paths are always checked.
function resolveFiles(args) {
  if (args.includes('--staged')) {
    return {
      staged: true,
      skipFixtures: true,
      files: gitFiles(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z']),
    }
  }
  if (args.length > 0) return { staged: false, skipFixtures: false, files: args }
  return { staged: false, skipFixtures: true, files: gitFiles(['ls-files', '-z']) }
}

function main() {
  const { staged, skipFixtures, files } = resolveFiles(process.argv.slice(2))
  let failed = false
  for (const file of files) {
    if (!isCheckable(file) || (skipFixtures && isFixture(file))) continue
    if (!staged && !existsSync(file)) continue
    for (const [line, count] of staged ? scanStaged(file) : scanFile(file)) {
      console.log(`${file}:${line}: comment is ${count} lines (max ${MAX})`)
      failed = true
    }
  }
  process.exit(failed ? 1 : 0)
}

main()
