---
name: gitnexus-onboard
description: Minimal-intrusion onboarding for new projects to GitNexus. Use when the user wants to connect a new project to GitNexus, set up GitNexus for a repository, or index a codebase with minimal file changes.
---

# GitNexus Minimal Onboarding

Guide for connecting new projects to GitNexus with minimal repository changes (only one line in .gitignore).

**Git operation gate:** Do not run `git commit`, `git push`, merge, or create a PR unless the user explicitly asks for or confirms that exact operation. This onboarding flow may prepare `.gitignore` changes and a suggested commit message, but commit execution is confirmation-required.

## Prerequisites Check

Before starting, verify global setup:

```bash
# Check global GitNexus skills exist
ls ~/.Codex/skills/gitnexus-* 2>/dev/null

# Check MCP configuration exists
cat ~/.cursor/mcp.json 2>/dev/null | grep gitnexus
```

If missing, user needs to run `npx gitnexus setup` first.

## Onboarding Steps

### 1. Index the Repository

```bash
cd /path/to/project
npx gitnexus analyze --skip-agents-md
```

Flags explained:
- `--skip-agents-md`: Prevents creating AGENTS.md/AGENTS.md (redundant with global skills)
- Add `--force` if re-indexing existing project

### 2. Clean Auto-Generated Files

GitNexus may auto-generate project-level skills. Remove them (global skills already exist):

```bash
rm -rf .Codex/
```

### 3. Add .gitignore Entry

Add `.gitnexus` to .gitignore to keep the index local:

```bash
# Check if file ends with newline, add if needed
[ -n "$(tail -c 1 .gitignore)" ] && echo "" >> .gitignore
echo ".gitnexus" >> .gitignore
```

**Important**: Ensure proper newline before appending to avoid corrupting last line.

### 4. Verify Clean State

```bash
git status --short
# Should only show: M .gitignore
```

### 5. Optional: Prepare Commit Changes

Suggested file: `.gitignore`  
Suggested commit message: `chore: add .gitnexus to .gitignore`  
Do not run `git add` or `git commit` unless the user explicitly confirms the commit.

## Result

After onboarding:
- `.gitnexus/` directory exists locally (git-ignored)
- Project indexed in global registry (`npx gitnexus list`)
- No project-level AGENTS.md, AGENTS.md, or .Codex/ files
- Only change to repository: one line in .gitignore

## Verify Connection

After restarting Cursor, verify MCP access:

```bash
npx gitnexus status
# Should show: ✅ up-to-date
```

## Batch Onboarding

For multiple projects in one directory:

```bash
for d in */; do
  echo "===== $d ====="
  (cd "$d" && npx gitnexus analyze --skip-agents-md)
  rm -rf "$d/.Codex"
  [ -n "$(tail -c 1 "$d/.gitignore")" ] && echo "" >> "$d/.gitignore"
  echo ".gitnexus" >> "$d/.gitignore"
done
```

## Troubleshooting

**Q: .Codex/ keeps coming back after analyze**
A: Use `--skip-agents-md` flag. If it still appears, delete manually after indexing.

**Q: .gitignore line got corrupted (e.g., "projects.gitnexus")**
A: File didn't end with newline. Fix: `git checkout -- .gitignore` then re-add with newline check.

**Q: MCP shows "not ready"**
A: Restart Cursor to reload MCP configuration.

## What NOT to Do

- ❌ Don't commit `.gitnexus/` directory (large, auto-generated)
- ❌ Don't create project-level skills (use global ones)
- ❌ Don't add AGENTS.md/AGENTS.md (redundant with global skills)
- ❌ Don't manually edit `.gitnexus/` files (managed by gitnexus)
