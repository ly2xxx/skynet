<!-- sdlc stage=intent model=deepseek-v4.1-flash:cloud from=idea@327cbf5 -->
# Intent: Mirror main to Gitee on every push

**Owner:** @ly2xxx · **Status:** proposed (approving the review gate approves it)

## Problem
The project lives on GitHub at `https://github.com/ly2xxx/skynet.git`, which is slow or blocked for many users in mainland China, so they cannot reliably reach the code. Today nothing keeps a Gitee copy in sync, which means the mirror would go stale or require manual pushing after every change. That costs the owner recurring manual work and leaves Gitee visitors looking at outdated code.

## Outcome
Every push to `main` automatically mirrors this repository to `git@gitee.com:victorlee2012vl/skynet.git`, so the Gitee copy tracks the GitHub source without manual effort. The automation is guarded by pytest tests that fail if the workflow file drifts from the intended trigger, action, endpoints or secret.

## Done when
- `.github/workflows/sync-to-gitee.yml` exists and is triggered on every push to `main`.
- The workflow mirrors from `https://github.com/ly2xxx/skynet.git` to `git@gitee.com:victorlee2012vl/skynet.git` using `wearerequired/git-mirror-action@v1`.
- The workflow authenticates to Gitee with the `GITEE_SSH_KEY` secret and does not hard-code any credential.
- Pytest tests exist that read the workflow file and assert its trigger, action, source and destination URLs, and secret usage, and they pass.
- The existing tests still pass.

## Not in scope
- Creating the Gitee repository, generating the SSH key pair, or adding the `GITEE_SSH_KEY` secret — these are one-time setup done outside this change.
- Mirroring branches other than `main`, tags, releases, issues or wiki content.
- Changing the existing `sdlc.yml` and `sdlc-phase.yml` workflows.
- README or other documentation updates announcing the mirror.
- Mirroring in the reverse direction (Gitee to GitHub).

## Open questions
- The idea does not say whether the Gitee repository and `GITEE_SSH_KEY` secret already exist; assumed they are provisioned by the owner and only the workflow plus tests are in scope.
- No test suite is visible in the repository files, so where the pytest tests live is unstated; assumed a new `tests/` directory using pytest as the runner, with no pre-existing tests to migrate.
- Whether the mirror should carry tags or non-`main` branches is unstated; assumed only pushes to `main` are mirrored, with the action's default behaviour for content.
- Whether the GitHub repository is reachable anonymously over HTTPS is unstated; assumed it is public, so no GitHub token is needed.
- Revision note: this is a first version, so nothing was changed relative to an earlier intent.

