---
trigger: always_on
description: Permanent multi-machine (Mac + Windows) GitHub Push & Sync workflow for taltola-game.
---

# `taltola-game` GitHub Push & Multi-Machine Sync Rule

`taltola-game` (`https://github.com/khairun4000-code/taltola-game.git`) is developed across **both Mac and Windows** machines. Always follow this workflow after finishing work or pushing updates:

## 1. Git Config & Auth Hygiene (Verify Once)
- Author identity:
  ```bash
  git config user.name "khairun4000-code"
  git config user.email "khairun4000-code@users.noreply.github.com"
  ```
- Remote `origin` must point to:
  `https://github.com/khairun4000-code/taltola-game.git`
- Authentication: keep `khairun4000-code` authenticated via Windows Git Credential Manager (`git config --global credential.helper manager`) or `gh auth login`.
- **Security:** NEVER leak tokens, credentials, or `.env` contents in source code, commits, or chat replies.

## 2. Standard GitHub Push Workflow (Every Update)
```bash
git status -s
git fetch origin
git pull --rebase origin main
git add <modified-files>
git commit -m "clear descriptive message"
git push origin main
git log -n 3 --oneline
```
- **Conflict resolution:** If a merge/rebase conflict occurs, cleanly preserve **both** the other machine's recent updates (`origin/main`) and the current machine's new features without dropping either side's work.
- **Ignore hygiene:** Respect `.gitignore` — **NEVER** commit `dist/`, `node_modules/`, `*.bundle`, `.env*`, or `*.log` files.

## 3. Fallback When Direct Push From Windows Is Blocked
- Create a compact delta bundle of local commits ahead of `origin/main` outside the repo (or clean it up immediately after):
  ```bash
  git bundle create taltola-delta.bundle origin/main..main
  ```
- Serve the bundle over local HTTP so the Mac can fetch, merge cleanly, and push to `origin/main`.
- Once the Mac confirms the push to `origin/main` is complete, stop the temporary HTTP bundle server and run `git fetch origin` on Windows so local `origin/main` stays aligned.
