# Plan: remove private documents from public Git history

The GitHub repository is public. Deleting files from the current worktree does not remove older copies from commit history or existing clones. This is a plan only; no history has been rewritten or pushed.

## Proposed scope

Review the complete history before execution, including renames. Initial paths to remove from every commit:

- `My Mentor Phase 1a - signed2.docx`
- `public/3 summarized books/`
- `public/text to audio books/` (including earlier Christian and Religious source files)
- `src/app/admin/flow/Uprooting Drug Abuse Course Christianity led.docx`
- `src/app/admin/flow/Uprooting Drug Abuse Religious led.docx`

Keep private copies in access-controlled, backed-up storage. The local `private-documents/` folder is Git-ignored but is neither encrypted nor backed up automatically.

## Before rewriting

1. Obtain explicit approval for the final path list and the history rewrite. Confirm repository-owner access and identify everyone with a clone or fork. Pause pushes and deployments.
2. Make a verified, access-controlled backup of the repository and private documents. Do not publish the backup.
3. Review all branches, tags, GitHub pull requests, releases, and other file paths for additional copies. Decide what to do with exposed private material in forks and clones.
4. Reconcile all pending local changes and create a separate disposable mirror clone. Do not run a history rewrite in the current working directory.

## Execution after approval

1. In the separate mirror, use `git-filter-repo` with the approved exact paths and `--invert-paths`, including every historical rename found in the review.
2. Verify all branches and tags no longer contain the approved paths or their content. Verify the application, documentation, and commit history still contain the intended non-private changes.
3. Force-push the rewritten branches and tags only after repository-owner approval. This changes commit IDs and invalidates old clones and references; coordinate a fresh clone or carefully documented recovery for collaborators.
4. Ask GitHub support about removing cached views and inaccessible pull-request references. Contact owners of forks or copies; rewriting the main repository cannot erase those copies or material already downloaded.
5. Confirm the deployed site no longer serves the old public URLs, independently of the Git history rewrite.

## Important limits

Do not rewrite the history until the approved path list has been verified. Removing a file from Git history does not revoke information already copied. Test recovery and deployment with the rewritten repository before resuming normal work.
