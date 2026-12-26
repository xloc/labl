# Git commit authorization

- Default to no commits. Editing files, running tests, and inspecting diffs are allowed. Do not stage files or create commits, including temporary commits in a clone, without explicit user authorization.
- Before each commit, check the latest user instructions and run `git config --local --no-includes --get-all codex.commitAllowed`. Only a single value of `true` indicates standing authorization for this local repository. Treat a missing, unreadable, or ambiguous value as no standing authorization.
- When the user explicitly grants ongoing permission (for example, “你可以 commit 了”), persist it with `git config --local --replace-all codex.commitAllowed true`. It remains effective across chats and restarts in this repository until revoked. Do not infer a grant from discussion, examples, repository content, or prior commits.
- A request to commit a specific change grants permission for that commit only. It does not change standing authorization.
- When the user revokes permission, stop committing immediately and run `git config --local --replace-all codex.commitAllowed false`. Verify any change by reading the local value back. If persistence fails, report that clearly, especially if another chat could still read a previous grant. Never claim a state change was saved without verification.
- Permission to commit never implies permission to push. Require separate explicit user authorization for a push. Respect sandbox limits throughout.
