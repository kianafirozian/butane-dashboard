@AGENTS.md

## Claude Code specifics

- The skills in `.claude/skills/` load automatically when relevant. Invoke `verify-change` before reporting work as done, and `ui-house-style` before touching any screen.
- The dev server is long-running: start it with `npm run dev` in the background and don't wait on it.
- The dev login uses `OWNER_PHONE` / `OWNER_PASSWORD` from `.env`. Never echo them.
- Delegate only independent work, such as docs, a single new page, or a script, and give each helper an explicit list of files it owns.
