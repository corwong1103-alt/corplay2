# GitHub Actions Trigger Policy — bazi-offline

Updated: 2026-11-17. This document explains the repository's actions controls and does not replace the test or release criteria.

## Automatic checks
- `.github/workflows/ci.yml`: `push` to `main` and PRs targeting `main`; report-only and handoff-only paths listed under `paths-ignore` do not trigger this workflow when they are the only changed paths.
- Keep the core development gate: `tools/ci.sh`, 144-case parity checks, acceptance checks. **A green CI is not full release approval.**
- Newer commits in the same PR cancel an obsolete in-progress run; only actual job execution consumes GitHub-hosted runner minutes.
- `wz-takeover-receipt.yml` remains a narrowly scoped receipt-to-Issue-#6 integration when `docs/wz-master/TAKEOVER-ZCODE.md` changes, because it serves an actual handoff dependency.

## Heavy jobs: explicit opt-in ONLY
The following workflows no longer execute on ordinary PR opens, updates, or pushes. To run a specific workflow against PR #7, apply its corresponding label to that PR; the `labeled` event enables jobs ONLY for the exact label. Create a label in GitHub repository Settings/Issues/Labels first if it does not exist.

| Workflow | Label to apply to PR | Use |
|---|---|---|
| `wz-master.yml` | `run-wz-master` | Full gateway / corpus / SDK / TLS / container integration |
| `wz-candidate.yml` | `run-installable-candidate` | Linux, macOS and Windows installation candidates (high cost) |
| `corplay-v8.yml` | `run-product-quality` | Product/report regressions |
| `wz-release.yml` | `run-release-gate` | Strict release audit (can intentionally fail while blocked) |

After these workflow files exist on the default branch, their existing `workflow_dispatch` entry also permits manual GitHub UI dispatch with an explicit ref. While files live only on a PR branch, use PR labels instead; do not assume dispatch is available on a branch-only workflow.

**Avoid accidental repeat billing:** remove a run label and re-add it only when a rerun is intentional. Other labels create skipped workflow checks but no heavy jobs. The macOS/Windows candidate matrix must not run automatically.

## Safety & deliverables
- Agent `git commit`/`git push`, reports, checkpoints and GitHub reviews work without Actions. Do not claim an unavailable Actions run equals a failed test.
- Continue local/agent tests and save exact commands, outputs and tool versions as evidence.
- Any agent's remaining quota <=20%: wrap up; <=15%: stop new development, commit/push and verify remote SHA.
- Actual GitHub Actions billing is shown only in account billing, not inferred from workflow-run count.
