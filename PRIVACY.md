# Privacy and repository history

The current working tree keeps household values in ignored files, but older Git commits may still contain financial data or a literal PIN. Adding a file to `.gitignore` does not remove earlier versions from repository history.

Before making this repository public or sharing it with additional collaborators:

1. Rotate any PIN or credential that appeared in a commit. Do not reuse it elsewhere.
2. Make the GitHub repository private while cleanup is in progress.
3. Create a separate backup clone that will not be pushed.
4. Use `git filter-repo` or BFG Repo-Cleaner to remove the affected paths/strings from every branch and tag.
5. Verify the rewritten history with focused `git log -S` and `git grep` checks.
6. Force-push the rewritten branches and tags only after reviewing the new history.
7. Ask collaborators to delete old clones and clone again; old objects may remain in existing clones or caches.

History rewriting is destructive and changes commit IDs. It should be performed as a deliberate repository-administration step, not automatically during ordinary application development.
