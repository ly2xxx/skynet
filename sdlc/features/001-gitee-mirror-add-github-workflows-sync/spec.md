<!-- sdlc stage=spec model=deepseek-v4.1-flash:cloud from=intent.md@21adf62 -->
## Summary
Add a GitHub Actions workflow that mirrors every push to `main` from `https://github.com/ly2xxx/skynet.git` to `git@gitee.com:victorlee2012vl/skynet.git` using `wearerequired/git-mirror-action@v1` and the `GITEE_SSH_KEY` secret. Add pytest checks that read the workflow file so a reviewer can prove offline, without secrets, that the trigger, action, endpoints and secret usage have not drifted.

## Behaviour
1. Given a checkout of this repository, when `.github/workflows/sync-to-gitee.yml` is read, then the file exists and parses as YAML.
2. Given the workflow is parsed, when its `push` trigger is inspected, then it triggers on pushes to branch `main` and lists no branch other than `main` in the branch filter.
3. Given the workflow is parsed, when its steps are inspected, then exactly one step uses `wearerequired/git-mirror-action@v1`.
4. Given that mirror step, when its configuration is inspected, then it contains the source repository value `https://github.com/ly2xxx/skynet.git`.
5. Given that mirror step, when its configuration is inspected, then it contains the destination repository value `git@gitee.com:victorlee2012vl/skynet.git`.
6. Given that mirror step, when its authentication configuration is inspected, then it references the secret expression `${{ secrets.GITEE_SSH_KEY }}`.
7. Given the workflow file text, when it is searched for credentials, then it contains no literal private-key block and no hard-coded value for the Gitee SSH key.
8. Given `.github/workflows/sync-to-gitee.yml` is absent, empty, or not valid YAML, when the pytest suite runs, then the workflow tests fail rather than passing.
9. Given the repository, when `python -m pytest -q` is run with no network access and no `GITEE_SSH_KEY` secret present in the environment, then the suite exits 0.

## Interfaces
No application code functions, parameters or return types are added.

- `.github/workflows/sync-to-gitee.yml` — new GitHub Actions workflow file.
  - Top-level workflow shape follows the existing workflow style shown: `name`, `on`, `jobs`.
  - Trigger: `on.push.branches` includes only `main`.
  - Job step: `uses: wearerequired/git-mirror-action@v1`.
  - Mirror step configuration must carry the source repository `https://github.com/ly2xxx/skynet.git`, the destination repository `git@gitee.com:victorlee2012vl/skynet.git`, and the secret expression `${{ secrets.GITEE_SSH_KEY }}`.
  - The action’s exact input key names, job identifier and runner label are not shown in the provided files; see Open questions. Tests must assert the configured values semantically rather than inventing those key names.
- `tests/` — new pytest test location (exact module and function names are plan-defined; see Open questions).
  - Tests take no parameters and expose no public callable interface.
  - They read `.github/workflows/sync-to-gitee.yml` from the repository and assert Behaviour criteria 1–8.
  - They require no network access, no repository secrets and no manual steps.

## Out of scope
- Creating the Gitee repository, generating the SSH key pair, or adding the `GITEE_SSH_KEY` secret.
- Mirroring branches other than `main`, tags, releases, issues or wiki content.
- Changing the existing `.github/workflows/sdlc.yml` and `.github/workflows/sdlc-phase.yml` workflows.
- README or other documentation updates announcing the mirror.
- Mirroring in the reverse direction from Gitee to GitHub.
- Adding retries, notifications or status reporting beyond the workflow action’s default behaviour.
- Adding GitHub authentication for the source repository.

## Open questions
- The Gitee repository and `GITEE_SSH_KEY` secret are assumed to be provisioned by the owner outside this change.
- No existing test suite is visible in the repository files. I assume a new `tests/` directory using pytest, with no pre-existing tests to migrate, and that the exact test module and test function names are chosen during planning.
- Tags and non-`main` branches are assumed not to be mirrored; only pushes to `main` are in scope.
- The GitHub repository is assumed to be publicly reachable over HTTPS, so no GitHub token or credential is needed.
- The provided files do not show the `wearerequired/git-mirror-action@v1` input key names, the workflow job identifier, the runner label, or any required `permissions` block. I assume the plan will use the action’s documented inputs and choose the job/runner details, while the tests assert the source, destination and secret values without inventing those keys.
