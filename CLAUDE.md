# Shared workspace: Nirvana (Saurabh) + Glint (Niharika)

This folder holds two separate businesses:
- **Nirvana Overseas** (Saurabh): everything here except `glint-website/`. Context: `context_saurabh.md`.
- **Glint** (Niharika): `glint-website/`, its own git repo. Context: `glint-website/context_niharika.md`.

## Daily sync routine (every session)
1. **At the start**, read both context files. Briefly tell the user about anything new in the *other* person's daily log, and any idea from it that could improve this pipeline.
2. Work only in the project you were asked about. Don't edit the other person's files.
3. **At the end** of any session that changed something, update your own context file:
   - Set its "Last updated" date.
   - Add a dated entry at the top of its Daily log: what changed, plus anything the other site could reuse.
   - Keep its open items and structure accurate.
4. Never put passwords, API keys, personal emails or phone numbers in the context files. Both repos are public on GitHub.

## Keep the two projects apart
- Nirvana's repo ignores `glint-website/` (via `.git/info/exclude`), and its live site only publishes `site/`.
- Commit Glint changes from inside `glint-website/`, and Nirvana changes from the root.
