---
name: committer
description: Generate Conventional Commits messages (feat, fix, chore, ci, style, docs, refactor, test, perf, build) from git diffs—short subject line only, no commit body. Split unrelated domains into separate commits with one message per commit. Run git commit only when the user explicitly asks to commit. Use when the user runs /committer, asks for commit messages from a diff, wants commits split by domain/area, or says to commit with conventional prefixes.
---

# Committer

Prepare and optionally apply **Conventional Commits** from the current working tree. **Never commit unless the user explicitly says to commit** (e.g. "commit", "go ahead and commit", "create the commits").

## Message format

- **One line only**: `<type>(<optional-scope>): <short description>`
- **Types**: `feat`, `fix`, `chore`, `style`, `ci`, `docs`, `refactor`, `test`, `perf`, `build`, `revert` — pick the best fit.
- **Subject**: imperative, lowercase after the colon, ~72 chars max, no trailing period.
- **No body**: do not add a second paragraph or bullet list to `git commit -m` unless the user explicitly asks for a body.

Examples:

```
feat(chat): add room membership check on send
fix(auth): reject expired refresh tokens
docs: document websocket auth handshake
chore(deps): pin django-redis
```

## Workflow

### 1. Inspect (always)

Run in parallel:

```bash
git status
git diff
git diff --staged
```

Use `git log -5 --oneline` if you need message style from recent history.

### 2. Partition by domain

Split changes into **separate commits** when they belong to different concerns. Typical boundaries (use judgment):

| Domain | Examples in tree |
| --- | --- |
| `docs` | `docs/`, `AGENTS.md`, `*.md` only |
| `server` / scope | `server/` application, migrations, settings |
| `frontend` | `frontend/` |
| `ci` | `.github/`, workflows only |
| `chore` | tooling, ignore files, meta |

One logical change per commit. Do **not** mix docs-only updates with feature code in one commit unless the user insists on a single commit.

### 3. Propose

For each partition, output:

1. **Files** (brief list or pattern)
2. **Suggested message** (full conventional line)

If nothing to commit, say so.

### 4. Commit (only on explicit user request)

When the user asks to commit:

1. Re-run `git status` and `git diff` — state may have changed.
2. **Do not commit** secrets (`.env`, credentials). Warn if requested.
3. For **each** partition, in order:
   - `git add` only paths for that commit (not `git add -A` unless one domain).
   - Commit with HEREDOC:

```bash
git commit -m "$(cat <<'EOF'
feat(scope): short description
EOF
)"
```

4. After all commits: `git status`.

Never `git push` unless the user explicitly asks. Never change git config. Never `--no-verify` unless the user asks.

## User rules

Follow the repo's existing **committing-changes-with-git** user rule when present; this skill adds **conventional types**, **short subjects only**, and **domain-split commits** on top.

## Slash command

`/committer`